// All calendar dates are handled as "YYYY-MM-DD" strings. UTC is used purely for
// arithmetic, so the server's own timezone can never shift a date.
const toUtc = (iso) => new Date(`${iso}T00:00:00.000Z`);
const fromUtc = (date) => date.toISOString().slice(0, 10);

export const isValidDate = (iso) =>
  /^\d{4}-\d{2}-\d{2}$/.test(iso) && !Number.isNaN(toUtc(iso).getTime()) && fromUtc(toUtc(iso)) === iso;

/** Today's calendar date in the school's timezone. */
export const todayIn = (timeZone, now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

export const addDays = (iso, days) => {
  const date = toUtc(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return fromUtc(date);
};

/** Month arithmetic that clamps to month end (31 May - 3 months = 28/29 Feb). */
export const addMonths = (iso, months) => {
  const [y, m, d] = iso.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return fromUtc(new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay))));
};

export const startOfMonth = (iso) => `${iso.slice(0, 7)}-01`;
export const endOfMonth = (iso) => addDays(addMonths(startOfMonth(iso), 1), -1);
/** Weeks run Monday to Sunday. */
export const startOfWeek = (iso) => addDays(iso, -((toUtc(iso).getUTCDay() + 6) % 7));

export const toDbDate = toUtc;
export const fromDbDate = fromUtc;
