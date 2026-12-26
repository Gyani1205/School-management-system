export const money = (value) =>
  value === null || value === undefined
    ? 'Not set'
    : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value);

// Dates can come from a hand-edited URL, so an unparseable one is shown as typed.
export const day = (iso) => {
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(date.getTime())
    ? String(iso)
    : new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date);
};

export const today = () => new Intl.DateTimeFormat('en-CA').format(new Date());
export const monthStart = () => `${today().slice(0, 7)}-01`;
export const percent = (value) => (value === null ? 'Not marked' : `${value}%`);
