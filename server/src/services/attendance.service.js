import { prisma } from '../config/db.js';
import { AppError } from '../utils/errors.js';
import { fromDbDate, toDbDate } from '../utils/dates.js';

export async function getSheet({ sectionId, date }) {
  const students = await prisma.student.findMany({
    where: { sectionId },
    include: { attendance: { where: { date: toDbDate(date) } } },
    orderBy: { rollNo: 'asc' },
  });
  return {
    sectionId,
    date,
    students: students.map((s) => ({ id: s.id, rollNo: s.rollNo, name: s.name, status: s.attendance[0]?.status ?? null })),
  };
}

/** Upserts on the (studentId, date) unique key, so saving twice never duplicates. */
export async function saveSheet(user, { sectionId, date, records }) {
  const inSection = await prisma.student.count({
    where: { sectionId, id: { in: records.map((r) => r.studentId) } },
  });
  if (inSection !== records.length) throw new AppError(400, 'Every student must belong to the selected section');

  const day = toDbDate(date);
  await prisma.$transaction(
    records.map(({ studentId, status }) =>
      prisma.attendance.upsert({
        where: { studentId_date: { studentId, date: day } },
        create: { studentId, date: day, status, markedById: user.id },
        update: { status, markedById: user.id },
      }),
    ),
  );
  return { saved: records.length };
}

export async function getHistory({ sectionId }) {
  const rows = await prisma.attendance.groupBy({
    by: ['date', 'status'],
    where: { student: { sectionId } },
    _count: { _all: true },
    orderBy: { date: 'desc' },
  });
  const days = new Map();
  for (const row of rows) {
    const date = fromDbDate(row.date);
    const day = days.get(date) ?? { date, present: 0, absent: 0 };
    day[row.status === 'PRESENT' ? 'present' : 'absent'] = row._count._all;
    days.set(date, day);
  }
  return [...days.values()];
}
