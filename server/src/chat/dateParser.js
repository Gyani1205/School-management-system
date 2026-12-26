import { addDays, addMonths, endOfMonth, isValidDate, startOfMonth, startOfWeek } from '../utils/dates.js';

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const MONTH = `(?:${MONTHS.join('|')}|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec)`;
const ORD = '(?:st|nd|rd|th)?';
const DAY = [
  '\\d{4}-\\d{2}-\\d{2}',
  '\\d{1,2}/\\d{1,2}/\\d{4}',
  `\\d{1,2}${ORD}(?: of)? ${MONTH}\\b(?: \\d{4})?`,
  `${MONTH} \\d{1,2}${ORD}(?!\\d)(?: \\d{4})?`,
  'day before yesterday',
  'yesterday',
  'today',
].join('|');
const NUMBER_WORDS = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirty: 30 };
const COUNT = `\\d+|${Object.keys(NUMBER_WORDS).join('|')}|couple of`;

class DateError extends Error {}

const monthNumber = (word) => MONTHS.findIndex((m) => m.startsWith(word.slice(0, 3))) + 1;
const pad = (n) => String(n).padStart(2, '0');
const build = (y, m, d, text) => {
  const iso = `${y}-${pad(m)}-${pad(d)}`;
  if (!isValidDate(iso)) throw new DateError(`"${text}" is not a real calendar date.`);
  return iso;
};

/** Splits one day expression into parts; `year` is undefined when the user omitted it. */
function readDay(text, today) {
  if (text === 'today') return { iso: today };
  if (text === 'yesterday') return { iso: addDays(today, -1) };
  if (text === 'day before yesterday') return { iso: addDays(today, -2) };
  let m;
  if (/^\d{4}-/.test(text)) return { iso: build(...text.split('-').map(Number), text) };
  if ((m = text.match(/^(\d+)\/(\d+)\/(\d{4})$/))) return { iso: build(+m[3], +m[2], +m[1], text) }; // day/month/year
  if ((m = text.match(/^(\d+)(?:st|nd|rd|th)?(?: of)? ([a-z]+)(?: (\d{4}))?$/))) {
    return { day: +m[1], month: monthNumber(m[2]), year: m[3] && +m[3], text };
  }
  m = text.match(/^([a-z]+) (\d+)(?:st|nd|rd|th)?(?: (\d{4}))?$/);
  return { day: +m[2], month: monthNumber(m[1]), year: m[3] && +m[3], text };
}

/** A date without a year means its most recent occurrence that is not in the future. */
function latest(part, today) {
  if (part.iso) return part.iso;
  const y = +today.slice(0, 4);
  if (part.year) return build(part.year, part.month, part.day, part.text);
  const thisYear = build(y, part.month, part.day, part.text);
  return thisYear <= today ? thisYear : build(y - 1, part.month, part.day, part.text);
}

function dayRange(first, second, today) {
  const a = readDay(first, today);
  const b = readDay(second, today);
  let start = latest(a, today);
  let end;
  if (b.iso || b.year) {
    end = latest(b, today);
    if (!a.iso && !a.year) {
      start = build(+end.slice(0, 4), a.month, a.day, a.text);
      if (start > end) start = build(+end.slice(0, 4) - 1, a.month, a.day, a.text);
    }
  } else {
    const y = +start.slice(0, 4);
    end = build(y, b.month, b.day, b.text);
    if (end < start) {
      // The range crosses New Year. Prefer the occurrence that has already begun and finished.
      end = build(y + 1, b.month, b.day, b.text);
      if (end > today && !a.year && !a.iso) {
        start = build(y - 1, a.month, a.day, a.text);
        end = build(y, b.month, b.day, b.text);
      }
    }
  }
  if (start > end) throw new DateError('The start date is after the end date.');
  return { startDate: start, endDate: end };
}

function monthRange(word, year, today) {
  const month = monthNumber(word);
  const currentYear = +today.slice(0, 4);
  const y = year ? +year : month <= +today.slice(5, 7) ? currentYear : currentYear - 1;
  const startDate = `${y}-${pad(month)}-01`;
  return { startDate, endDate: endOfMonth(startDate) };
}

function rolling(count, unit, today) {
  if (count < 1 || count > 3650) throw new DateError('That period is not something I can report on.');
  if (unit === 'day') return { startDate: addDays(today, 1 - count), endDate: today };
  if (unit === 'week') return { startDate: addDays(today, 1 - 7 * count), endDate: today };
  const months = unit === 'year' ? 12 * count : count;
  return { startDate: addDays(addMonths(today, -months), 1), endDate: today };
}

function calendar(which, unit, today) {
  if (which === 'this') {
    const startDate = unit === 'week' ? startOfWeek(today) : unit === 'month' ? startOfMonth(today) : `${today.slice(0, 4)}-01-01`;
    return { startDate, endDate: today };
  }
  if (unit === 'week') {
    const startDate = addDays(startOfWeek(today), -7);
    return { startDate, endDate: addDays(startDate, 6) };
  }
  if (unit === 'month') {
    const startDate = addMonths(startOfMonth(today), -1);
    return { startDate, endDate: endOfMonth(startDate) };
  }
  const y = +today.slice(0, 4) - 1;
  return { startDate: `${y}-01-01`, endDate: `${y}-12-31` };
}

// Ordered from most to least specific.
const RULES = [
  [`(?:from |between )?\\b(\\d{1,2})${ORD} (?:to|and|-) (\\d{1,2})${ORD} (${MONTH})\\b(?: (\\d{4}))?`,
    (m, t) => dayRange(`${m[1]} ${m[3]}${m[4] ? ` ${m[4]}` : ''}`, `${m[2]} ${m[3]}${m[4] ? ` ${m[4]}` : ''}`, t)],
  [`between (${DAY}) and (${DAY})`, (m, t) => dayRange(m[1], m[2], t)],
  [`(?:from )?(${DAY})(?: to | till | until | through | - )(${DAY})`, (m, t) => dayRange(m[1], m[2], t)],
  [`(?:from|between) (${MONTH})(?: (\\d{4}))? (?:to|and|till|until) (${MONTH})\\b(?: (\\d{4}))?`,
    (m, t) => {
      const end = monthRange(m[3], m[4], t);
      let start = monthRange(m[1], m[2] ?? end.startDate.slice(0, 4), t);
      if (!m[2] && start.startDate > end.startDate) start = monthRange(m[1], +end.startDate.slice(0, 4) - 1, t);
      if (start.startDate > end.startDate) throw new DateError('The start month is after the end month.');
      return { startDate: start.startDate, endDate: end.endDate };
    }],
  [`since (${DAY})`, (m, t) => ({ startDate: latest(readDay(m[1], t), t), endDate: t })],
  [`since (${MONTH})\\b(?: (\\d{4}))?`, (m, t) => ({ startDate: monthRange(m[1], m[2], t).startDate, endDate: t })],
  [`\\b(last|past|previous) (${COUNT}) (day|week|month|year)s?\\b`,
    (m, t) => rolling(m[2] === 'couple of' ? 2 : NUMBER_WORDS[m[2]] ?? +m[2], m[3], t)],
  [`\\bpast (week|month|year)\\b`, (m, t) => rolling(1, m[1], t)],
  [`\\b(last|previous) (week|month|year)\\b`, (m, t) => calendar('last', m[2], t)],
  [`\\b(?:this|current) (week|month|year)\\b`, (m, t) => calendar('this', m[1], t)],
  [`(${DAY})`, (m, t) => { const d = latest(readDay(m[1], t), t); return { startDate: d, endDate: d }; }],
  // "may" is also a verb, so it needs a preposition or a year.
  [`\\b(?:(?:in|for|during|of|month of) (may)\\b(?: (\\d{4}))?|(may) (\\d{4}))`, (m, t) => monthRange('may', m[2] ?? m[4], t)],
  [`\\b(?!may\\b)(${MONTH})\\b(?: (\\d{4}))?`, (m, t) => monthRange(m[1], m[2], t)],
].map(([source, resolve]) => [new RegExp(source), resolve]);

/**
 * Extracts at most one date range from normalised (lower-case) text.
 * Returns { range, rest } or { error }.
 */
export function extractRange(text, today) {
  let rest = text;
  let range = null;
  try {
    for (const [pattern, resolve] of RULES) {
      let match;
      while ((match = rest.match(pattern))) {
        if (range) return { error: 'I found more than one period in that question. Please ask about one period at a time.' };
        range = resolve(match, today);
        rest = `${rest.slice(0, match.index)} ${rest.slice(match.index + match[0].length)}`;
      }
    }
  } catch (error) {
    if (error instanceof DateError) return { error: error.message };
    throw error;
  }
  return { range, rest };
}
