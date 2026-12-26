import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseQuestion } from '../src/chat/parser.js';

const TODAY = '2026-12-26'; // a Saturday
const range = (question, today = TODAY) => {
  const parsed = parseQuestion(question, today);
  assert.equal(parsed.type, 'query', `${question} -> ${parsed.reason ?? parsed.type}`);
  return [parsed.range.startDate, parsed.range.endDate];
};

const EXAMPLES = [
  ['How much fee was collected in the last 2 weeks?', 'collected', '2026-12-13', '2026-12-26'],
  ['Total fees collected in the last 3 months.', 'collected', '2026-09-27', '2026-12-26'],
  ['How much fee is still due overall?', 'outstanding'],
  ['How much fee is still due per section?', 'outstanding'],
  ['Which students have not paid anything yet?', 'unpaid'],
  ['Fee collected this month vs last month.', 'monthly'],
  ['What was the attendance percentage last week?', 'percentage', '2026-12-14', '2026-12-20'],
  ['Which section had the lowest attendance in the last 7 days?', 'sectionComparison', '2026-12-20', '2026-12-26'],
  ['How many students were absent yesterday?', 'absences', '2026-12-25', '2026-12-25'],
  ['Attendance percentage for Section A in December.', 'percentage', '2026-12-01', '2026-12-31'],
];

for (const [question, intent, startDate, endDate] of EXAMPLES) {
  test(`assignment example: ${question}`, () => {
    const parsed = parseQuestion(question, TODAY);
    assert.equal(parsed.intent, intent, parsed.reason);
    if (startDate) assert.deepEqual([parsed.range.startDate, parsed.range.endDate], [startDate, endDate]);
  });
}

test('unseen date expressions', () => {
  const cases = {
    'fees collected yesterday': ['2026-12-25', '2026-12-25'],
    'fees collected today': ['2026-12-26', '2026-12-26'],
    'fees collected this week': ['2026-12-21', '2026-12-26'],
    'fees collected this month': ['2026-12-01', '2026-12-26'],
    'fees collected last month': ['2026-11-01', '2026-11-30'],
    'fees collected in the last ten days': ['2026-12-17', '2026-12-26'],
    'fees collected from 1 to 10 December': ['2026-12-01', '2026-12-10'],
    'fees collected from 1st Dec to 10th Dec': ['2026-12-01', '2026-12-10'],
    'fees collected between 25 November and 5 December': ['2026-11-25', '2026-12-05'],
    'fees collected between 2026-11-03 and 2026-11-09': ['2026-11-03', '2026-11-09'],
    'fees collected from 05/11/2026 to 12/11/2026': ['2026-11-05', '2026-11-12'],
    'fees collected from December 20 to January 5': ['2025-12-20', '2026-01-05'],
    'fees collected since 1 November': ['2026-11-01', '2026-12-26'],
    'fees collected from October to November': ['2026-10-01', '2026-11-30'],
    'fees collected on 5th December': ['2026-12-05', '2026-12-05'],
    'fees collected in March': ['2026-03-01', '2026-03-31'],
    'fees collected in May': ['2026-05-01', '2026-05-31'],
    'fees collected in December 2025': ['2025-12-01', '2025-12-31'],
  };
  for (const [question, expected] of Object.entries(cases)) assert.deepEqual(range(question), expected, question);
});

test('calendar edges: year boundary, month clamping and leap years', () => {
  assert.deepEqual(range('fees collected last month', '2027-01-15'), ['2026-12-01', '2026-12-31']);
  assert.deepEqual(range('attendance in December', '2027-01-15'), ['2026-12-01', '2026-12-31']);
  assert.deepEqual(range('fees collected in the last 3 months', '2027-05-31'), ['2027-03-01', '2027-05-31']);
  assert.deepEqual(range('fees collected in February', '2028-03-10'), ['2028-02-01', '2028-02-29']);
  assert.deepEqual(range('attendance last week', '2027-01-01'), ['2026-12-21', '2026-12-27']);
});

test('asks for clarification instead of guessing', () => {
  const questions = [
    'How much fee was collected?',
    'How many students were absent?',
    'fees collected in cash last week',
    'fees collected except section A last week',
    'fees above 5000 last week',
    'attendance last quarter',
    'attendance this week vs last week',
    'attendance and fees last week',
    'who has not paid this month',
    'who has not paid in full',
    'how much is still due this month',
    'which student had the lowest attendance last week',
    'how many students paid last week',
    'fees collected on 31 November',
    'attendance tomorrow',
  ];
  for (const question of questions) assert.equal(parseQuestion(question, TODAY).type, 'clarification', question);
});

test('off-topic questions are unsupported', () => {
  for (const question of ['What is the weather?', 'Who is the best teacher?', 'hello']) {
    assert.equal(parseQuestion(question, TODAY).type, 'unsupported', question);
  }
});
