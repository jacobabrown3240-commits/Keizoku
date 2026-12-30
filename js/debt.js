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

// ---- payoff plan loaded from a file ----

const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && keyOf(fromKey(s)) === s;

// Turns a plan file (amounts in dollars) into a debt for the store (amounts in cents).
export function parsePlan(text, now = today()) {
  const data = JSON.parse(text);
  const fail = (what) => { throw new Error(what); };
  const cents = (v, what) => (typeof v === 'number' && v >= 0 && Number.isFinite(v) ? Math.round(v * 100) : fail(`bad amount for ${what}`));
  const date = (v, what) => (typeof v === 'string' && isDate(v) ? v : fail(`bad date for ${what}`));

  if (!Array.isArray(data.debts) || !data.debts.length || !Array.isArray(data.schedule) || !data.schedule.length) fail('this isn’t a debt plan file');
  const parts = data.debts.map((d) => ({
    name: String(d.name),
    start: cents(d.startingBalance, 'a starting balance'),
    apr: Number(d.apr) || 0,
    promoEnd: d.promoEndDate ? date(d.promoEndDate, 'the promo end') : null,
    promoEstimate: !!d.promoEndDateIsEstimate,
    aprAfter: Number(d.aprAfterPromo) || 0,
  }));
  const start = parts.reduce((s, p) => s + p.start, 0) || fail('the starting balance is zero');
  const startDate = date(data.asOf, 'asOf');
  if (startDate > now) fail('the plan starts in the future');

  const schedule = data.schedule.map((s, i) => ({
    n: i + 1,
    date: date(s.date, `payment ${i + 1}`),
    payment: cents(s.plannedPayment, `payment ${i + 1}`),
    interest: cents(s.interestAdded ?? 0, `interest ${i + 1}`),
    balance: cents(s.totalBalance, `balance ${i + 1}`),
  }));
  if (schedule.some((s, i) => s.date < (schedule[i - 1]?.date ?? startDate))) fail('the payments are out of order');

  const entries = [];
  data.schedule.forEach((s, i) => {
    if (!s.paid) return;
    const amount = s.actualPayment == null ? schedule[i].payment : cents(s.actualPayment, `payment ${i + 1}`);
    entries.push(...plannedEntries(schedule[i], { amount, interest: schedule[i].interest, date: schedule[i].date }));
  });
  const promo = parts.find((p) => p.promoEnd);
  return {
    name: 'My credit card', start, startDate, monthly: null, promoEnd: promo?.promoEnd ?? null, entries,
    plan: {
      parts, schedule,
      estimate: data.status?.transferConfirmed === false,
      fee: data.totals?.transferFee ? cents(data.totals.transferFee, 'the transfer fee') : 0,
      whatIf: (data.whatIf || []).map((w) => ({
        payment: cents(w.paymentPerPayday, 'what-if'), doneBy: date(w.payoffDate, 'what-if'), interest: cents(w.totalInterest, 'what-if'),
      })),
    },
  };
}

// A scheduled payment is stored as the interest since last time plus the payment itself.
export function plannedEntries(item, { amount, interest, date, note = '' }) {
  const out = [];
  if (interest) out.push({ type: 'charge', amount: interest, date, note: 'Interest', plan: item.n });
  if (amount) out.push({ type: 'payment', amount, date, note, plan: item.n });
  return out;
}

// Where things stand against the plan. `ahead` is in cents (negative = behind).
export function planStatus(debt, left) {
  const { schedule } = debt.plan;
  const paid = new Set(debt.entries.filter((e) => e.type === 'payment' && e.plan).map((e) => e.plan));
  const last = schedule.filter((s) => paid.has(s.n)).pop();
  return {
    done: paid.size,
    next: left ? schedule.find((s) => !paid.has(s.n)) || null : null,
    ahead: (last ? last.balance : debt.plan.parts.reduce((t, p) => t + p.start, 0)) - left,
    interest: schedule.reduce((t, s) => t + s.interest, 0),
    doneBy: schedule.at(-1).date,
  };
}

// The planned balance on a given day.
export function plannedBalance(debt, date) {
  const s = debt.plan.schedule.filter((x) => x.date <= date).pop();
  return s ? s.balance : debt.plan.parts.reduce((t, p) => t + p.start, 0);
}
