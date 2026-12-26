/**
 * Demo data, generated relative to today so that "yesterday", "last week" and
 * similar questions always have something to report. WIPES existing data.
 */
import bcrypt from 'bcrypt';
import { prisma } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { addDays, toDbDate, todayIn } from '../src/utils/dates.js';

let state = 20260101;
const random = () => ((state = (state * 48271) % 2147483647) / 2147483647); // repeatable

const STUDENTS = {
  'Section A': ['Aarav Sharma', 'Ananya Iyer', 'Vihaan Gupta', 'Diya Patel', 'Aditya Rao', 'Ishita Nair', 'Kabir Singh', 'Meera Joshi', 'Rohan Das'],
  'Section B': ['Saanvi Reddy', 'Arjun Menon', 'Kiara Kapoor', 'Reyansh Verma', 'Anika Bose', 'Dhruv Mehta', 'Pari Chatterjee', 'Yash Kulkarni', 'Zoya Khan'],
};
// Payments per student as [days ago, rupees]. Three students have paid nothing.
const PAYMENTS = [
  [[85, 10000], [40, 10000], [3, 5000]], [[70, 15000], [12, 10000]], [[95, 5000]], [], [[33, 12000], [1, 8000]],
  [[60, 30000]], [[25, 7000]], [[8, 9000]], [[110, 10000], [50, 5000]],
  [[80, 10000], [20, 10000]], [[45, 14000]], [], [[5, 11000]], [[65, 8000], [36, 8000]],
  [[10, 6000]], [], [[90, 28000]], [[55, 9000], [0, 4000]],
];

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Refusing to seed a production database.');
  const today = todayIn(env.timeZone);

  await prisma.$transaction([
    prisma.payment.deleteMany(), prisma.studentFee.deleteMany(), prisma.attendance.deleteMany(),
    prisma.student.deleteMany(), prisma.teacherSection.deleteMany(), prisma.section.deleteMany(), prisma.user.deleteMany(),
  ]);

  const createUser = async (name, email, password, role) =>
    prisma.user.create({ data: { name, email, role, passwordHash: await bcrypt.hash(password, 10) } });
  const admin = await createUser('Super Admin', 'admin@school.test', 'Admin@123', 'SUPER_ADMIN');
  const teachers = [
    await createUser('Priya Teacher', 'priya@school.test', 'Teacher@123', 'TEACHER'),
    await createUser('Rahul Teacher', 'rahul@school.test', 'Teacher@123', 'TEACHER'),
  ];

  let index = 0;
  for (const [sectionIndex, [sectionName, names]] of Object.entries(STUDENTS).entries()) {
    const teacher = teachers[sectionIndex];
    const section = await prisma.section.create({ data: { name: sectionName, teachers: { create: { teacherId: teacher.id } } } });
    for (const [i, name] of names.entries()) {
      const student = await prisma.student.create({
        data: {
          name,
          rollNo: `${sectionName.at(-1)}${String(i + 1).padStart(2, '0')}`,
          sectionId: section.id,
          fee: { create: { totalPaise: (sectionIndex === 0 ? 30000 : 28000) * 100 } },
        },
      });
      await prisma.payment.createMany({
        data: PAYMENTS[index++].map(([daysAgo, rupees]) => ({
          studentId: student.id, amountPaise: rupees * 100, paidOn: toDbDate(addDays(today, -daysAgo)), recordedById: admin.id,
        })),
      });
      // 100 days up to yesterday, Sundays off. Today is left for you to mark.
      const attendance = [];
      for (let daysAgo = 100; daysAgo >= 1; daysAgo -= 1) {
        const date = toDbDate(addDays(today, -daysAgo));
        if (date.getUTCDay() === 0) continue;
        const presentChance = sectionIndex === 0 ? 0.92 : 0.83;
        attendance.push({ studentId: student.id, date, status: random() < presentChance ? 'PRESENT' : 'ABSENT', markedById: teacher.id });
      }
      await prisma.attendance.createMany({ data: attendance });
    }
  }
  console.log(`Seeded 1 admin, 2 teachers, 2 sections and ${index} students (attendance up to ${addDays(today, -1)}).`);
}

main()
  .catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
