import { z } from 'zod';
import { isValidDate, todayIn } from '../utils/dates.js';
import { env } from '../config/env.js';

const MAX_RUPEES = 10_000_000;

const id = z.coerce.number().int().positive().max(2_147_483_647);
const date = z.string().refine(isValidDate, 'Must be a valid date in YYYY-MM-DD format');
const pastDate = date
  .refine((value) => value <= todayIn(env.timeZone), 'Date cannot be in the future')
  .refine((value) => value >= '2000-01-01', 'Date is too far in the past');
const money = (minimum, message) =>
  z
    .number({ invalid_type_error: 'Amount must be a number' })
    .finite()
    .min(minimum, message)
    .max(MAX_RUPEES, 'Amount is too large')
    .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, 'Use at most 2 decimal places');

const ordered = (value) => !value.startDate || !value.endDate || value.startDate <= value.endDate;
const orderedMessage = { message: 'startDate must be on or before endDate', path: ['startDate'] };

export const loginBody = z.object({ email: z.string().email().max(200), password: z.string().min(1).max(72) });
export const idParams = z.object({ id });
export const studentQuery = z.object({ sectionId: id.optional(), search: z.string().trim().max(100).optional() });

export const attendanceQuery = z.object({ sectionId: id, date });
export const historyQuery = z.object({ sectionId: id });
export const attendanceBody = z.object({
  sectionId: id,
  date: pastDate,
  records: z
    .array(z.object({ studentId: id, status: z.enum(['PRESENT', 'ABSENT']) }))
    .min(1)
    .max(200)
    .refine((rows) => new Set(rows.map((r) => r.studentId)).size === rows.length, 'Each student may appear only once'),
});

export const feeBody = z.object({ totalFee: money(0, 'Total fee cannot be negative') });
export const paymentBody = z.object({
  studentId: id,
  amount: money(0.01, 'Payment amount must be greater than zero'),
  paidOn: pastDate,
});
export const paymentQuery = z.object({ studentId: id.optional(), sectionId: id.optional() });

export const rangeQuery = z
  .object({ startDate: date, endDate: date, sectionId: id.optional() })
  .refine(ordered, orderedMessage);
export const sectionOnlyQuery = z.object({ sectionId: id.optional() });
export const comparisonQuery = z.object({ asOf: date.optional(), sectionId: id.optional() });

export const chatBody = z.object({
  message: z.string().trim().min(1, 'Type a question').max(500),
  pending: z.string().max(500).optional(),
});
