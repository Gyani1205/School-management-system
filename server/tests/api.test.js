import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { addDays, addMonths, startOfMonth, startOfWeek, toDbDate, todayIn } from '../src/utils/dates.js';

const today = todayIn(env.timeZone);
const ago = (n) => addDays(today, -n);
let server;
let api;
const tokens = {};
const ids = {};
const as = (who) => ({ Authorization: `Bearer ${tokens[who]}` });

before(async () => {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "Payment","StudentFee","Attendance","Student","TeacherSection","Section","User" RESTART IDENTITY CASCADE',
  );
  const passwordHash = await bcrypt.hash('Secret@123', 4);
  const user = (key, role) => prisma.user.create({ data: { name: key, email: `${key}@t.test`, role, passwordHash } });
  await user('admin', 'SUPER_ADMIN');
  const teacherA = await user('teacherA', 'TEACHER');
  const teacherB = await user('teacherB', 'TEACHER');
  for (const [key, teacher] of [['A', teacherA], ['B', teacherB]]) {
    const section = await prisma.section.create({ data: { name: `Section ${key}`, teachers: { create: { teacherId: teacher.id } } } });
    ids[key] = section.id;
    for (const n of [1, 2]) {
      const student = await prisma.student.create({ data: { name: `${key}${n}`, rollNo: `${key}${n}`, sectionId: section.id } });
      ids[`${key}${n}`] = student.id;
    }
  }
  server = app.listen(0);
  api = request(server);
  for (const [key, email] of [['admin', 'admin'], ['teacher', 'teacherA']]) {
    const res = await api.post('/api/auth/login').send({ email: `${email.toLowerCase()}@t.test`, password: 'Secret@123' });
    tokens[key] = res.body.token;
  }
  // Emails are matched in lower case.
  if (!tokens.teacher) {
    await prisma.user.update({ where: { id: teacherA.id }, data: { email: 'ta@t.test' } });
    tokens.teacher = (await api.post('/api/auth/login').send({ email: 'ta@t.test', password: 'Secret@123' })).body.token;
  }
});

after(async () => {
  server.close();
  await prisma.$disconnect();
});

test('authentication: valid, invalid, missing and forged tokens', async () => {
  assert.ok(tokens.admin);
  assert.ok(tokens.teacher);
  await api.post('/api/auth/login').send({ email: 'admin@t.test', password: 'wrong' }).expect(401);
  await api.post('/api/auth/login').send({ email: 'nobody@t.test', password: 'wrong' }).expect(401);
  await api.get('/api/sections').expect(401);
  await api.get('/api/sections').set('Authorization', 'Bearer not.a.token').expect(401);
  const stored = await prisma.user.findFirst({ where: { role: 'SUPER_ADMIN' } });
  assert.match(stored.passwordHash, /^\$2[aby]\$/);
});

test('attendance: saving twice updates instead of duplicating', async () => {
  const body = (status) => ({
    sectionId: ids.A, date: ago(1),
    records: [{ studentId: ids.A1, status }, { studentId: ids.A2, status: 'PRESENT' }],
  });
  await api.post('/api/attendance').set(as('teacher')).send(body('PRESENT')).expect(200);
  await api.post('/api/attendance').set(as('teacher')).send(body('ABSENT')).expect(200);
  assert.equal(await prisma.attendance.count(), 2);
  const sheet = await api.get(`/api/attendance?sectionId=${ids.A}&date=${ago(1)}`).set(as('teacher')).expect(200);
  assert.equal(sheet.body.students[0].status, 'ABSENT');
  const history = await api.get(`/api/attendance/history?sectionId=${ids.A}`).set(as('teacher')).expect(200);
  assert.deepEqual(history.body, [{ date: ago(1), present: 1, absent: 1 }]);
});

test('attendance: the database itself rejects a duplicate', async () => {
  const marker = await prisma.user.findFirst();
  await assert.rejects(
    prisma.attendance.create({ data: { studentId: ids.A1, date: toDbDate(ago(1)), status: 'PRESENT', markedById: marker.id } }),
    { code: 'P2002' },
  );
});

test('attendance: a teacher cannot reach another section by any route', async () => {
  await api.get(`/api/attendance?sectionId=${ids.B}&date=${ago(1)}`).set(as('teacher')).expect(403);
  await api.get(`/api/attendance/history?sectionId=${ids.B}`).set(as('teacher')).expect(403);
  await api.post('/api/attendance').set(as('teacher'))
    .send({ sectionId: ids.B, date: ago(1), records: [{ studentId: ids.B1, status: 'PRESENT' }] }).expect(403);
  // Smuggling another section's student into an allowed section
  await api.post('/api/attendance').set(as('teacher'))
    .send({ sectionId: ids.A, date: ago(1), records: [{ studentId: ids.B1, status: 'PRESENT' }] }).expect(400);
  const students = await api.get(`/api/students?sectionId=${ids.B}`).set(as('teacher')).expect(200);
  assert.deepEqual(students.body, []);
  const sections = await api.get('/api/sections').set(as('teacher')).expect(200);
  assert.deepEqual(sections.body.map((s) => s.id), [ids.A]);
});

test('attendance: future and impossible dates are rejected', async () => {
  for (const date of [addDays(today, 1), '2026-02-30']) {
    await api.post('/api/attendance').set(as('teacher'))
      .send({ sectionId: ids.A, date, records: [{ studentId: ids.A1, status: 'PRESENT' }] }).expect(400);
  }
});

test('teacher is refused every fee, report and chat endpoint', async () => {
  const gets = ['/fees/summary', '/fees/students', `/fees/students/${ids.A1}`, '/payments', '/reports/fees/outstanding',
    '/reports/fees/unpaid-students', '/reports/fees/monthly-comparison',
    ...['fees/collected', 'attendance/percentage', 'attendance/absences', 'attendance/section-comparison']
      .map((r) => `/reports/${r}?startDate=${ago(7)}&endDate=${today}`)];
  for (const path of gets) await api.get(`/api${path}`).set(as('teacher')).expect(403);
  await api.put(`/api/fees/students/${ids.A1}`).set(as('teacher')).send({ totalFee: 1 }).expect(403);
  await api.post('/api/payments').set(as('teacher')).send({ studentId: ids.A1, amount: 1, paidOn: today }).expect(403);
  await api.post('/api/chat').set(as('teacher')).send({ message: 'fees due' }).expect(403);
  await api.post('/api/chat').send({ message: 'fees due' }).expect(401);
});

test('fees: validation, balance arithmetic and history', async () => {
  const pay = (studentId, amount, paidOn = today) => api.post('/api/payments').set(as('admin')).send({ studentId, amount, paidOn });
  const setFee = (studentId, totalFee) => api.put(`/api/fees/students/${studentId}`).set(as('admin')).send({ totalFee });

  await pay(ids.A1, 100).expect(409); // no fee set yet
  await setFee(ids.A1, -1).expect(400);
  for (const key of ['A1', 'A2', 'B1', 'B2']) await setFee(ids[key], 1000).expect(200);
  for (const amount of [-5, 0, 10.001, '50']) await pay(ids.A1, amount).expect(400);
  await pay(ids.A1, 50, addDays(today, 1)).expect(400);
  await pay(999999, 50).expect(404);
  await pay(ids.A1, 1000.01).expect(409);

  await pay(ids.A1, 0.1, ago(2)).expect(201);
  await pay(ids.A1, 0.2, ago(2)).expect(201);
  await pay(ids.A2, 400, ago(20)).expect(201);
  await pay(ids.B1, 250, addDays(startOfMonth(today), -1)).expect(201);
  const detail = await api.get(`/api/fees/students/${ids.A1}`).set(as('admin')).expect(200);
  assert.equal(detail.body.paid, 0.3);
  assert.equal(detail.body.balance, 999.7);
  assert.equal(detail.body.payments.length, 2);
  await setFee(ids.A2, 399).expect(409);

  const summary = await api.get('/api/fees/summary').set(as('admin')).expect(200);
  assert.deepEqual(summary.body, { totalStudents: 4, totalFee: 4000, totalPaid: 650.3, outstanding: 3349.7 });
});

test('fees: concurrent payments cannot exceed the balance', async () => {
  const send = () => api.post('/api/payments').set(as('admin')).send({ studentId: ids.B1, amount: 500, paidOn: ago(40) });
  const results = await Promise.all([send(), send(), send()]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409, 409]);
});

const ask = async (message, extra = {}) =>
  (await api.post('/api/chat').set(as('admin')).send({ message, ...extra }).expect(200)).body;

/** Sum straight from the database, independent of the report code. */
const paidBetween = async (start, end) =>
  ((await prisma.payment.aggregate({ _sum: { amountPaise: true }, where: { paidOn: { gte: toDbDate(start), lte: toDbDate(end) } } }))
    ._sum.amountPaise ?? 0) / 100;
const inr = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n);

/** Opening the link's filters on the report API must give the same data the agent used. */
const assertLink = (answer, page, endpoint) => {
  assert.equal(answer.type, 'answer', answer.text);
  assert.ok(answer.link.url.startsWith(`${page}?`), answer.link.url);
  assert.ok(answer.apiCalls.some((c) => c.startsWith(`GET /api/reports/${endpoint}`)), answer.apiCalls.join());
  return Object.fromEntries(new URLSearchParams(answer.link.url.split('?')[1]));
};

test('chat: fee questions match the database', async () => {
  for (const [question, start] of [
    ['How much fee was collected in the last 2 weeks?', ago(13)],
    ['Total fees collected in the last 3 months.', addDays(addMonths(today, -3), 1)],
  ]) {
    const answer = await ask(question);
    const link = assertLink(answer, '/admin/fees/reports', 'fees/collected');
    assert.deepEqual([link.startDate, link.endDate], [start, today]);
    assert.ok(answer.text.startsWith(inr(await paidBetween(start, today))), answer.text);
  }

  for (const question of ['How much fee is still due overall?', 'How much fee is still due per section?']) {
    const answer = await ask(question);
    assertLink(answer, '/admin/fees/reports', 'fees/outstanding');
    assert.ok(answer.text.startsWith(inr(2849.7)), answer.text);
    assert.equal(answer.breakdown.length, 2);
  }

  const unpaid = await ask('Which students have not paid anything yet?');
  assertLink(unpaid, '/admin/fees/reports', 'fees/unpaid-students');
  assert.match(unpaid.text, /^1 student has not paid/);
  assert.match(unpaid.breakdown[0], /^B2 /);
  assert.equal(unpaid.total, `Total unpaid amount: ${inr(1000)}`);

  const monthly = await ask('Fee collected this month vs last month.');
  assertLink(monthly, '/admin/fees/reports', 'fees/monthly-comparison');
  const lastStart = addMonths(startOfMonth(today), -1);
  assert.ok(monthly.text.startsWith(inr(await paidBetween(startOfMonth(today), today))), monthly.text);
  assert.ok(monthly.text.includes(inr(await paidBetween(lastStart, addDays(startOfMonth(today), -1)))), monthly.text);
});

test('chat: the unpaid total is the sum of every unpaid student', async () => {
  const add = (rollNo, fee) =>
    prisma.student.create({ data: { name: rollNo, rollNo, sectionId: ids.A, ...(fee && { fee: { create: { totalPaise: fee } } }) } });
  const extra = [await add('X1', 50_010), await add('X2', 20), await add('X3')]; // X3 has no fee set
  try {
    const report = await api.get('/api/reports/fees/unpaid-students').set(as('admin')).expect(200);
    assert.equal(report.body.totalUnpaid, 1500.3);
    assert.equal(report.body.totalUnpaid, report.body.students.reduce((paise, s) => paise + Math.round((s.balance ?? 0) * 100), 0) / 100);

    const answer = await ask('Which students have not paid anything yet?');
    assert.equal(answer.total, `Total unpaid amount: ${inr(1500.3)} (excludes 1 student with no fee set)`);
  } finally {
    await prisma.student.deleteMany({ where: { id: { in: extra.map((s) => s.id) } } });
  }
});

test('chat: attendance questions match the database', async () => {
  // Fresh, known data: in Section B one of two students was absent yesterday.
  const marker = await prisma.user.findFirst();
  await prisma.attendance.createMany({
    data: [[ids.B1, 'ABSENT'], [ids.B2, 'ABSENT']].map(([studentId, status]) => ({
      studentId, status, date: toDbDate(ago(1)), markedById: marker.id,
    })),
  });

  const absent = await ask('How many students were absent yesterday?');
  assertLink(absent, '/admin/attendance/reports', 'attendance/absences');
  assert.match(absent.text, /^3 students were absent/);

  const lowest = await ask('Which section had the lowest attendance in the last 7 days?');
  assertLink(lowest, '/admin/attendance/reports', 'attendance/section-comparison');
  assert.match(lowest.text, /^Section B had the lowest .* 0%/);

  const lastWeek = await ask('What was the attendance percentage last week?');
  const link = assertLink(lastWeek, '/admin/attendance/reports', 'attendance/percentage');
  assert.equal(link.startDate, addDays(startOfWeek(today), -7));

  const december = await ask('Attendance percentage for Section A in December.');
  const filters = assertLink(december, '/admin/attendance/reports', 'attendance/percentage');
  assert.equal(filters.sectionId, String(ids.A));
  assert.match(filters.startDate, /-12-01$/);
});

test('chat: follow-ups, unknown sections and off-topic questions', async () => {
  const first = await ask('How much fee was collected?');
  assert.equal(first.type, 'clarification');
  const second = await ask('last 2 weeks', { pending: first.pending });
  assert.equal(second.type, 'answer');
  assert.equal((await ask('attendance in section Z last week')).type, 'clarification');
  const offTopic = await ask('Tell me a joke');
  assert.equal(offTopic.type, 'unsupported');
  assert.deepEqual(offTopic.apiCalls, []);
});

test('chat folder never imports the database layer', () => {
  const dir = new URL('../src/chat/', import.meta.url);
  for (const file of readdirSync(dir)) {
    const imports = [...readFileSync(new URL(file, dir), 'utf8').matchAll(/(?:from|import\()\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
    for (const source of imports) assert.doesNotMatch(source, /prisma|db\.js|services|controllers/, `${file} imports ${source}`);
  }
});
