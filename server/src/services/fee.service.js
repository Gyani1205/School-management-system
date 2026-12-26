import { prisma } from '../config/db.js';
import { AppError } from '../utils/errors.js';
import { fromDbDate, toDbDate } from '../utils/dates.js';
import { toPaise, toRupees } from '../utils/money.js';

export const sumPaise = (rows) => rows.reduce((total, row) => total + row.amountPaise, 0);

export const toPaymentDto = (p) => ({
  id: p.id,
  amount: toRupees(p.amountPaise),
  paidOn: fromDbDate(p.paidOn),
  studentId: p.studentId,
  student: p.student?.name,
  rollNo: p.student?.rollNo,
  section: p.student?.section?.name,
  recordedBy: p.recordedBy?.name,
});

/** Balance is always derived from payment rows; it is never stored. */
export async function getAccounts({ sectionId, search, studentId } = {}) {
  const students = await prisma.student.findMany({
    where: { id: studentId, sectionId, ...(search && { name: { contains: search, mode: 'insensitive' } }) },
    include: { section: true, fee: true, payments: { select: { amountPaise: true } } },
    orderBy: [{ section: { name: 'asc' } }, { rollNo: 'asc' }],
  });
  return students.map((s) => {
    const paid = sumPaise(s.payments);
    return {
      id: s.id,
      rollNo: s.rollNo,
      name: s.name,
      sectionId: s.sectionId,
      section: s.section.name,
      totalPaise: s.fee?.totalPaise ?? null,
      paidPaise: paid,
      balancePaise: s.fee ? s.fee.totalPaise - paid : null,
      paymentCount: s.payments.length,
    };
  });
}

export const toAccountDto = ({ totalPaise, paidPaise, balancePaise, ...rest }) => ({
  ...rest,
  totalFee: totalPaise === null ? null : toRupees(totalPaise),
  paid: toRupees(paidPaise),
  balance: balancePaise === null ? null : toRupees(balancePaise),
});

export function totals(accounts) {
  const add = (key) => accounts.reduce((sum, a) => sum + (a[key] ?? 0), 0);
  return {
    totalStudents: accounts.length,
    totalFee: toRupees(add('totalPaise')),
    totalPaid: toRupees(add('paidPaise')),
    outstanding: toRupees(add('balancePaise')),
  };
}

export async function getStudentDetail(studentId) {
  const [account] = await getAccounts({ studentId });
  if (!account) throw new AppError(404, 'Student not found');
  const payments = await listPayments({ studentId });
  return { ...toAccountDto(account), payments };
}

export async function listPayments({ studentId, sectionId } = {}) {
  const rows = await prisma.payment.findMany({
    where: { studentId, student: sectionId ? { sectionId } : undefined },
    include: { student: { include: { section: true } }, recordedBy: true },
    orderBy: [{ paidOn: 'desc' }, { id: 'desc' }],
  });
  return rows.map(toPaymentDto);
}

/** Row lock: serialises concurrent fee edits and payments for one student. */
const lockFee = (tx, studentId) => tx.$queryRaw`SELECT id FROM "StudentFee" WHERE "studentId" = ${studentId} FOR UPDATE`;

export async function setTotalFee(studentId, totalFee) {
  const totalPaise = toPaise(totalFee);
  await prisma.$transaction(async (tx) => {
    if (!(await tx.student.findUnique({ where: { id: studentId } }))) throw new AppError(404, 'Student not found');
    await lockFee(tx, studentId);
    const paid = sumPaise(await tx.payment.findMany({ where: { studentId } }));
    if (totalPaise < paid) {
      throw new AppError(409, `Total fee cannot be less than the ₹${toRupees(paid)} already paid`);
    }
    await tx.studentFee.upsert({ where: { studentId }, create: { studentId, totalPaise }, update: { totalPaise } });
  });
  return getStudentDetail(studentId);
}

export async function recordPayment(user, { studentId, amount, paidOn }) {
  const amountPaise = toPaise(amount);
  await prisma.$transaction(async (tx) => {
    if (!(await tx.student.findUnique({ where: { id: studentId } }))) throw new AppError(404, 'Student not found');
    await lockFee(tx, studentId);
    const fee = await tx.studentFee.findUnique({ where: { studentId } });
    if (!fee) throw new AppError(409, 'Set a total fee for this student before recording a payment');
    const balance = fee.totalPaise - sumPaise(await tx.payment.findMany({ where: { studentId } }));
    if (amountPaise > balance) {
      throw new AppError(409, `Payment exceeds the outstanding balance of ₹${toRupees(balance)}`);
    }
    await tx.payment.create({ data: { studentId, amountPaise, paidOn: toDbDate(paidOn), recordedById: user.id } });
  });
  return getStudentDetail(studentId);
}
