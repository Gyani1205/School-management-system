import { prisma } from '../config/db.js';
import { AppError } from '../utils/errors.js';

/** Must run after validate(). Access is denied unless a role is explicitly allowed here. */
export async function requireSectionAccess(req, _res, next) {
  const { sectionId } = req.valid;
  if (req.user.role === 'TEACHER') {
    const assigned = await prisma.teacherSection.findUnique({
      where: { teacherId_sectionId: { teacherId: req.user.id, sectionId } },
    });
    // Same answer whether or not the section exists.
    if (!assigned) throw new AppError(403, 'You are not assigned to this section');
  } else if (req.user.role === 'SUPER_ADMIN') {
    if (!(await prisma.section.findUnique({ where: { id: sectionId } }))) throw new AppError(404, 'Section not found');
  } else {
    throw new AppError(403, 'You do not have permission to do this');
  }
  next();
}
