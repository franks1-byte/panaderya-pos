// Calendar days as text, like "2026-12-22", in the time zone of the phone.

export function dayOf(date) {
  const two = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

export function isDay(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const [y, m, d] = text.split('-').map(Number);
  return dayOf(new Date(y, m - 1, d)) === text;
}

const format = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
export function showDay(text) {
  const [y, m, d] = text.split('-').map(Number);
  return format.format(new Date(y, m - 1, d));
}
