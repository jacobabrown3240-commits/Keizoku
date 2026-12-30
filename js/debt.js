// Debt math. Pure functions with no DOM or storage, so they can be unit tested.
// Every amount is a whole number of cents, so sums never pick up rounding errors.
import { fromKey, keyOf, today } from './dates.js';

export const MILESTONES = [5, 10, 25, 50, 75, 90, 100];

// "$1,234.50" -> 123450. Returns null for anything that isn't clearly an amount
// (so "12,50" is rejected instead of being read as 1250).
export function parseMoney(text) {
  const s = String(text).replace(/[$\s]/g, '');
  if (!/^(\d+|\d{1,3}(,\d{3})+)?(\.\d{1,2})?$/.test(s) || !/\d/.test(s)) return null;
  const cents = Math.round(Number(s.replace(/,/g, '')) * 100);
  return Number.isSafeInteger(cents) ? cents : null;
}

export function money(cents) {
  const whole = cents % 100 === 0;
  return (cents / 100).toLocaleString('en-US', {
    style: 'currency', currency: 'USD',
    minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2,
  });
}

const signed = (e) => (e.type === 'charge' ? e.amount : -e.amount);

// "Paid off" is how far the balance has dropped, so interest and new charges
// count against it. It matches what the card statement says.
export function summarize(debt) {
  const left = Math.max(0, debt.entries.reduce((b, e) => b + signed(e), debt.start));
  const paid = Math.max(0, debt.start - left);
  const payments = debt.entries.filter((e) => e.type !== 'charge');
  const month = today().slice(0, 7);
  return {
    left,
    paid,
    ratio: paid / debt.start,
    // Rounded down: 99.99% must never read as 100%.
    percent: Math.floor((paid * 1000) / debt.start) / 10,
    paymentCount: payments.length,
    paidThisMonth: payments.filter((e) => e.date.startsWith(month)).reduce((s, e) => s + e.amount, 0),
    next: nextMilestone(debt.start, paid),
  };
}

const reached = (start, paid, m) => paid * 100 >= start * m;

function nextMilestone(start, paid) {
  const percent = MILESTONES.find((m) => !reached(start, paid, m));
  return percent ? { percent, amount: Math.ceil((start * percent) / 100) - paid } : null;
}

// The biggest milestone passed when "paid" went from `before` to `after`, if any.
export function crossedMilestone(start, before, after) {
  return MILESTONES.filter((m) => !reached(start, before, m) && reached(start, after, m)).pop() || null;
}

// Entries oldest first, each with the balance after it.
export function timeline(debt) {
  let balance = debt.start;
  return debt.entries
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.date.localeCompare(b.e.date) || a.i - b.i)
    .map(({ e }) => ({ ...e, balance: Math.max(0, (balance += signed(e))) }));
}

// Whole months from one date key to another (never negative).
export function monthsBetween(from, to) {
  const a = fromKey(from), b = fromKey(to);
  const n = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
  return Math.max(0, b.getDate() < a.getDate() ? n - 1 : n);
}

// Payoff estimate. It doesn't add interest, and the page says so.
export function forecast(debt, left, now = today()) {
  const out = {};
  if (debt.monthly && left) {
    out.payments = Math.ceil(left / debt.monthly);
    const d = fromKey(now);
    out.doneBy = keyOf(new Date(d.getFullYear(), d.getMonth() + out.payments, 1));
  }
  if (debt.promoEnd && left) {
    out.promoOver = debt.promoEnd < now;
    if (!out.promoOver) {
      out.needed = Math.ceil(left / Math.max(1, monthsBetween(now, debt.promoEnd)));
      out.onTrack = debt.monthly ? debt.monthly >= out.needed : null;
    }
  }
  return out;
}
