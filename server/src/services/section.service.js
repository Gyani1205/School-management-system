import { prisma } from '../config/db.js';
import { AppError } from '../utils/errors.js';

/** Which sections a user may see. A role not named here sees nothing. */
function visibleSections(user) {
  if (user.role === 'SUPER_ADMIN') return {};
  if (user.role === 'TEACHER') return { teachers: { some: { teacherId: user.id } } };
  throw new AppError(403, 'You do not have permission to do this');
}

export async function listSections(user) {
  const sections = await prisma.section.findMany({
    where: visibleSections(user),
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
      section: visibleSections(user),
    },
    include: { section: true },
    orderBy: [{ section: { name: 'asc' } }, { rollNo: 'asc' }],
  });
  return students.map((s) => ({ id: s.id, rollNo: s.rollNo, name: s.name, sectionId: s.sectionId, section: s.section.name }));
}
