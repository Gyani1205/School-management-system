import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { authenticate, requireRole } from '../middleware/auth.js';
import { requireSectionAccess } from '../middleware/sectionAccess.js';
import { validate } from '../middleware/validate.js';
import { env } from '../config/env.js';
import * as v from '../validators/schemas.js';
import {
  attendanceController as attendance,
  authController as auth,
  chatController as chat,
  directoryController as directory,
  feeController as fees,
  reportController as reports,
} from '../controllers/index.js';

export const router = Router();

const loginLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 30, skipSuccessfulRequests: true, skip: () => env.isTest });
const admin = [authenticate, requireRole('SUPER_ADMIN')];
const staff = [authenticate, requireRole('SUPER_ADMIN', 'TEACHER')];
const query = (schema) => validate(schema, 'query');

router.post('/auth/login', loginLimiter, validate(v.loginBody), auth.login);
router.get('/auth/me', authenticate, auth.me);

router.get('/sections', staff, directory.sections);
router.get('/students', staff, query(v.studentQuery), directory.students);

router.get('/attendance', staff, query(v.attendanceQuery), requireSectionAccess, attendance.sheet);
router.get('/attendance/history', staff, query(v.historyQuery), requireSectionAccess, attendance.history);
router.post('/attendance', staff, validate(v.attendanceBody), requireSectionAccess, attendance.save);

router.get('/fees/summary', admin, fees.summary);
router.get('/fees/students', admin, query(v.studentQuery), fees.students);
router.get('/fees/students/:id', admin, validate(v.idParams, 'params'), fees.detail);
router.put('/fees/students/:id', admin, validate(v.idParams, 'params'), validate(v.feeBody), fees.setFee);
router.get('/payments', admin, query(v.paymentQuery), fees.payments);
router.post('/payments', admin, validate(v.paymentBody), fees.recordPayment);

router.get('/reports/fees/collected', admin, query(v.rangeQuery), reports.collected);
router.get('/reports/fees/outstanding', admin, query(v.sectionOnlyQuery), reports.outstanding);
router.get('/reports/fees/unpaid-students', admin, query(v.sectionOnlyQuery), reports.unpaid);
router.get('/reports/fees/monthly-comparison', admin, query(v.comparisonQuery), reports.monthly);
router.get('/reports/attendance/percentage', admin, query(v.rangeQuery), reports.percentage);
router.get('/reports/attendance/absences', admin, query(v.rangeQuery), reports.absences);
router.get('/reports/attendance/section-comparison', admin, query(v.rangeQuery), reports.comparison);

router.post('/chat', admin, validate(v.chatBody), chat.ask);
