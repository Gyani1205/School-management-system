import { extractRange } from './dateParser.js';

const FEE = /\b(fee|fees|collect(ed|ion|ions)?|payments?|paid|unpaid|dues?|outstanding|pending|balances?|owe[ds]?|money|received|pay)\b/;
const ATTENDANCE = /\b(attendance|present|absent|absentees?|absences?|turnout)\b/;
const SUPERLATIVE = /\b(lowest|highest|least|most|worst|best|poorest)\b/;
const UNPAID =
  /\b(?:(?:not|never)(?: yet)? (?:paid|made)(?: a| any)?(?: single)?(?: fees?| payments?| amount)?(?: anything| at all| yet| so far)*|paid (?:nothing|no fees?|zero)|unpaid|(?:no|zero) payments?)\b/;
const MONTH_VS = /\bthis month(?:'s)?\b.*\b(?:vs|versus|compared (?:to|with)|than|and|against|with|to)\b.*\b(?:last|previous) month\b|\b(?:last|previous) month\b.*\b(?:vs|versus|compared (?:to|with)|than|and|against|with|to)\b.*\bthis month\b|\bmonth[- ](?:on|over)[- ]month\b/;
const ALL_TIME = /\b(so far|till date|till now|to date|all[- ]time|ever|since the beginning)\b/;

// Every other word in a question must be listed here. An unlisted word may be a
// filter the reports cannot apply ("cash", "grade", "above"), so we ask instead of ignoring it.
const KNOWN = new Set(
  `a an the is are was were be been am do does did has have had can could would will please pls kindly tell me us show give get got find list
  what what's which who how much many number count of for in on at to from by with and or per each every any all there our we i you my this that
  these those it its their them school total overall altogether still yet so far now currently as about during class section sections wise breakdown
  split report details detail figure figures summary student students children pupils name names hi hello hey thanks
  fee fees collected collect collection collections payment payments paid pay due dues outstanding pending balance balances owe owes owed unpaid
  amount money received remaining left
  attendance present absent absentee absentees absence absences turnout percentage percent % rate average
  lowest highest least most worst best poorest low high compare comparison compared vs versus than against between month`.split(/\s+/),
);

export const normalise = (message) =>
  message
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\b(has|have|did|was|were|is|are)n'?t\b/g, '$1 not')
    .replace(/\bvs\./g, 'vs')
    .replace(/[?!,;:()"]|\.(?!\d)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const hasTopic = (message) => {
  const text = normalise(message);
  return FEE.test(text) || ATTENDANCE.test(text);
};

const clarify = (reason, needsPeriod = false) => ({ type: 'clarification', reason, needsPeriod });

/** Turns a question into { type: 'query', intent, range, sectionLetter, ... } without touching any data. */
export function parseQuestion(message, today) {
  let text = normalise(message);
  const isFee = FEE.test(text);
  const isAttendance = ATTENDANCE.test(text);
  if (!isFee && !isAttendance) return { type: 'unsupported' };
  if (isFee && isAttendance) return clarify('Your question mentions both fees and attendance. Please ask about one at a time.');

  // Sections
  const sections = new Set();
  text = text.replace(/\b(?:sections|section|class) ([a-z]|\d{1,2})(?:(?: and| vs| versus| or| &) (?:section )?([a-z]|\d{1,2}))?(?![\w/-])/g,
    (whole, first, second) => {
      // "which class a student..." is not a section reference.
      if (first === 'a' && /^ (student|pupil)/.test(text.slice(text.indexOf(whole) + whole.length))) return whole;
      sections.add(first);
      if (second) sections.add(second);
      return ' ';
    });

  // Month-on-month comparison is a single report, so handle it before date extraction.
  const monthComparison = MONTH_VS.test(text);
  if (monthComparison) {
    text = text.replace(/\bthis month(?:'s)?\b|\b(?:last|previous) month\b|\bmonth[- ](?:on|over)[- ]month\b/g, ' ');
  }

  const unpaidPhrase = isFee && UNPAID.test(text);
  if (unpaidPhrase) text = text.replace(UNPAID, ' unpaid ');

  const dates = extractRange(text, today);
  if (dates.error) return clarify(dates.error);
  let { range } = dates;
  let rest = dates.rest;
  const allTime = ALL_TIME.test(rest);
  rest = rest.replace(ALL_TIME, ' ');

  const unknown = rest.split(/\s+/).filter((word) => word && word !== '-' && !KNOWN.has(word));
  if (unknown.length) {
    return clarify(`I'm not sure how to apply "${unknown.join(' ')}" to a report, so I haven't guessed. Please rephrase the question.`);
  }
  if (range && range.startDate > today) return clarify('That period is in the future, so there is no data for it yet.');

  const asksStudents = /\b(who|students?|children|pupils|names?)\b/.test(rest);
  const asksCount = /\b(how many|number of|count)\b/.test(rest);
  const superlative = rest.match(SUPERLATIVE)?.[1];
  const base = { type: 'query', range, sections: [...sections], asksStudents, asksCount, superlative };

  return isFee ? feeIntent(rest, { ...base, today, allTime, monthComparison }) : attendanceIntent(rest, { ...base, monthComparison });
}

function feeIntent(text, q) {
  if (/\baverage\b/.test(text)) return clarify("I don't have a report for average fees.");
  if (q.superlative && !/\bsections?\b/.test(text)) {
    return clarify('I can compare sections, but I cannot rank individual students or payments.');
  }
  if (q.monthComparison) {
    return q.range ? clarify('I can compare this month with last month, without other dates.') : { ...q, intent: 'monthly' };
  }
  if (/\b(compare|comparison|compared|vs|versus)\b/.test(text)) {
    return clarify('For fee comparisons I can compare this month with last month.');
  }

  const unpaid = /\bunpaid\b/.test(text);
  if (unpaid && q.asksStudents && !/\bhow much\b/.test(text)) {
    return q.range
      ? clarify('The unpaid list shows students who have never paid anything. It cannot be limited to a period.')
      : { ...q, intent: 'unpaid' };
  }

  const wantsDue = unpaid || /\b(dues?|outstanding|pending|balances?|owe[ds]?|remaining|left)\b/.test(text);
  const wantsCollected = /\b(collect(ed|ion|ions)?|received|paid|payments?)\b/.test(text);
  if (wantsDue && wantsCollected) return clarify('Do you want the fee collected, or the fee still due?');
  if (wantsDue) {
    const isNow = !q.range || (q.range.startDate === q.today && q.range.endDate === q.today);
    return isNow ? { ...q, range: null, intent: 'outstanding' } : clarify('Outstanding fees are reported as of now, not for a period.');
  }
  if (!wantsCollected) return clarify('Do you want the fee collected, the fee still due, or students who have not paid?');
  if (q.asksCount) return clarify('I cannot count paying students. I can report the amount collected, or list students who have not paid anything.');

  if (q.range) return { ...q, intent: 'collected' };
  if (q.allTime || /\boverall\b/.test(text)) {
    return { ...q, intent: 'collected', range: { startDate: '2000-01-01', endDate: q.today } };
  }
  return clarify('For which period? For example "last 2 weeks", "this month" or "1 to 15 December".', true);
}

function attendanceIntent(text, q) {
  if (q.monthComparison) return clarify('Month-on-month comparison is only available for fees. Ask about one period for attendance.');
  if (q.superlative && /\b(student|pupil|who)\b/.test(text)) return clarify('I cannot rank individual students. I can rank sections.');

  const comparing = q.superlative || /\b(compare|comparison|compared|vs|versus)\b/.test(text);
  const absent = /\b(absent|absentees?|absences?)\b/.test(text);
  let intent = 'percentage';
  if (comparing) {
    if (absent) return clarify('I rank sections by attendance percentage. Try "which section had the lowest attendance last week?"');
    if (q.sections.length === 1) return clarify('A comparison needs more than one section. Ask without naming a single section.');
    intent = 'sectionComparison';
  } else if (absent && !/\b(percentage|percent|rate)\b|%/.test(text)) {
    intent = 'absences';
  } else if (absent) {
    return clarify('I report attendance percentage (share present) or absence counts. Which do you need?');
  }
  if (!q.range) return clarify('For which period? For example "yesterday", "last 7 days" or "December".', true);
  return { ...q, intent };
}
