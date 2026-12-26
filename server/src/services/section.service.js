import { prisma } from '../config/db.js';

export async function listSections(user) {
  const sections = await prisma.section.findMany({
    where: user.role === 'TEACHER' ? { teachers: { some: { teacherId: user.id } } } : {},
    include: { _count: { select: { students: true } } },
    orderBy: { name: 'asc' },
  });
  return sections.map((s) => ({ id: s.id, name: s.name, studentCount: s._count.students }));
}

export async function listStudents(user, { sectionId, search }) {
  const students = await prisma.student.findMany({
    where: {
      sectionId,
      ...(search && { name: { contains: search, mode: 'insensitive' } }),
      ...(user.role === 'TEACHER' && { section: { teachers: { some: { teacherId: user.id } } } }),
    },
    include: { section: true },
    orderBy: [{ section: { name: 'asc' } }, { rollNo: 'asc' }],
  });
  return students.map((s) => ({ id: s.id, rollNo: s.rollNo, name: s.name, sectionId: s.sectionId, section: s.section.name }));
}
