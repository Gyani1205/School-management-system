import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

// Compared against when the email is unknown, so timing does not reveal which accounts exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

export async function login({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw new AppError(401, 'Incorrect email or password');

  const token = jwt.sign({ role: user.role }, env.jwtSecret, {
    algorithm: 'HS256',
    subject: String(user.id),
    expiresIn: '8h',
  });
  return { token, user: { id: user.id, name: user.name, email: user.email, role: user.role } };
}
