export const money = (value) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value);

export const day = (iso) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));

export const period = ({ startDate, endDate }) =>
  startDate === endDate ? `on ${day(startDate)}` : `between ${day(startDate)} and ${day(endDate)}`;

export const percent = (value) => (value === null ? 'not marked' : `${value}%`);

export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** Keeps long lists readable; the linked report always shows everything. */
export const capped = (lines, limit = 20) =>
  lines.length > limit ? [...lines.slice(0, limit), `…and ${lines.length - limit} more in the full report`] : lines;
