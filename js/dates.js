// Dates are stored as local "YYYY-MM-DD" keys so streaks follow the user's own midnight.

export function keyOf(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key, n) {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return keyOf(d);
}

export const today = () => keyOf();

export function lastNDays(n, end = today()) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) out.push(addDays(end, -i));
  return out;
}

export const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function prettyDate(key, opts = { weekday: 'long', month: 'short', day: 'numeric' }) {
  return fromKey(key).toLocaleDateString(undefined, opts);
}
