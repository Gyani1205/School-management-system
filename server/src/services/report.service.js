import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import { addDays, addMonths, endOfMonth, fromDbDate, startOfMonth, toDbDate, todayIn } from '../utils/dates.js';
import { toRupees } from '../utils/money.js';
import { getAccounts, sumPaise, toAccountDto, toPaymentDto, totals } from './fee.service.js';

const between = (startDate, endDate) => ({ gte: toDbDate(startDate), lte: toDbDate(endDate) });
const getSections = (sectionId) => prisma.section.findMany({ where: { id: sectionId }, orderBy: { name: 'asc' } });

export async function feesCollected({ startDate, endDate, sectionId }) {
  const [sections, payments] = await Promise.all([
    getSections(sectionId),
    prisma.payment.findMany({
      where: { paidOn: between(startDate, endDate), student: sectionId ? { sectionId } : undefined },
      include: { student: { include: { section: true } }, recordedBy: true },
      orderBy: [{ paidOn: 'desc' }, { id: 'desc' }],
    }),
  ]);
  return {
    startDate,
    endDate,
    total: toRupees(sumPaise(payments)),
    paymentCount: payments.length,
    bySection: sections.map((s) => ({
      sectionId: s.id,
      name: s.name,
      total: toRupees(sumPaise(payments.filter((p) => p.student.sectionId === s.id))),
    })),
    payments: payments.map(toPaymentDto),
  };
}

export async function feesOutstanding({ sectionId }) {
  const [sections, accounts] = await Promise.all([getSections(sectionId), getAccounts({ sectionId })]);
  return {
    ...totals(accounts),
    bySection: sections.map((s) => ({ sectionId: s.id, name: s.name, ...totals(accounts.filter((a) => a.sectionId === s.id)) })),
    studentsWithBalance: accounts.filter((a) => a.balancePaise > 0).length,
    students: accounts.filter((a) => a.balancePaise > 0).map(toAccountDto),
    studentsWithoutFee: accounts.filter((a) => a.totalPaise === null).length,
  };
}

export async function unpaidStudents({ sectionId }) {
  const accounts = await getAccounts({ sectionId });
  // A student whose fee is zero owes nothing, so is not "unpaid".
  const unpaid = accounts.filter((a) => a.paymentCount === 0 && a.totalPaise !== 0);
  return {
    count: unpaid.length,
    totalUnpaid: totals(unpaid).outstanding, // summed in paise; students with no fee set add nothing
    studentsWithoutFee: unpaid.filter((a) => a.totalPaise === null).length,
    students: unpaid.map(toAccountDto),
  };
}

/** Month to date (up to asOf) against the whole of the previous month. */
export async function monthlyComparison({ asOf = todayIn(env.timeZone), sectionId }) {
  const previousStart = addMonths(startOfMonth(asOf), -1);
  const [current, previous] = await Promise.all([
    feesCollected({ startDate: startOfMonth(asOf), endDate: asOf, sectionId }),
    feesCollected({ startDate: previousStart, endDate: endOfMonth(previousStart), sectionId }),
  ]);
  const difference = toRupees(Math.round((current.total - previous.total) * 100));
  return {
    asOf,
    current,
    previous,
    difference,
    percentChange: previous.total ? Math.round((difference / previous.total) * 1000) / 10 : null,
  };
}

const percentage = (present, marked) => (marked ? Math.round((present / marked) * 1000) / 10 : null);

const summarise = (rows) => {
  const present = rows.filter((r) => r.status === 'PRESENT').length;
  return {
    present,
    absent: rows.length - present,
    marked: rows.length,
    percentage: percentage(present, rows.length),
    daysMarked: new Set(rows.map((r) => fromDbDate(r.date))).size,
  };
};

async function loadAttendance({ startDate, endDate, sectionId }) {
  const [sections, rows] = await Promise.all([
    getSections(sectionId),
    prisma.attendance.findMany({
      where: { date: between(startDate, endDate), student: sectionId ? { sectionId } : undefined },
      include: { student: { include: { section: true } } },
      orderBy: [{ date: 'desc' }, { student: { rollNo: 'asc' } }],
    }),
  ]);
  const bySection = sections.map((s) => ({
    sectionId: s.id,
    name: s.name,
    ...summarise(rows.filter((r) => r.student.sectionId === s.id)),
  }));
  return { rows, bySection };
}

export async function attendancePercentage(filters) {
  const { rows, bySection } = await loadAttendance(filters);
  const dates = [];
  for (let d = filters.endDate; d >= filters.startDate && dates.length < 3660; d = addDays(d, -1)) dates.push(d);
  const byDate = dates
    .map((date) => ({ date, ...summarise(rows.filter((r) => fromDbDate(r.date) === date)) }))
    .filter((d) => d.marked);
  return { startDate: filters.startDate, endDate: filters.endDate, ...summarise(rows), bySection, byDate };
}

export async function attendanceAbsences(filters) {
  const { rows, bySection } = await loadAttendance(filters);
  const absent = rows.filter((r) => r.status === 'ABSENT');
  return {
    startDate: filters.startDate,
    endDate: filters.endDate,
    ...summarise(rows),
    absentStudents: new Set(absent.map((r) => r.studentId)).size,
    bySection: bySection.map((s) => ({
      ...s,
      absentStudents: new Set(absent.filter((r) => r.student.sectionId === s.sectionId).map((r) => r.studentId)).size,
    })),
    records: absent.map((r) => ({
      date: fromDbDate(r.date),
      studentId: r.studentId,
      student: r.student.name,
      rollNo: r.student.rollNo,
      section: r.student.section.name,
    })),
  };
}

export async function sectionComparison({ startDate, endDate }) {
  const { bySection } = await loadAttendance({ startDate, endDate });
  const ranked = bySection.filter((s) => s.marked).sort((a, b) => a.percentage - b.percentage);
  const at = (value) => ranked.filter((s) => s.percentage === value).map((s) => s.name);
  return {
    startDate,
    endDate,
    sections: ranked,
    noData: bySection.filter((s) => !s.marked).map((s) => s.name),
    lowest: at(ranked[0]?.percentage),
    highest: at(ranked.at(-1)?.percentage),
  };
}
