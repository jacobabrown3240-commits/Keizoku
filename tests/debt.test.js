import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMoney, money, summarize, crossedMilestone, timeline, monthsBetween, forecast, parsePlan, planStatus, plannedEntries, plannedBalance } from '../js/debt.js';

const debt = (entries = [], extra = {}) => ({ start: 100000, startDate: '2026-01-01', entries, ...extra });
const pay = (amount, date = '2026-02-01') => ({ type: 'payment', amount, date });
const charge = (amount, date = '2026-02-01') => ({ type: 'charge', amount, date });

test('parseMoney accepts normal amounts and rejects ambiguous ones', () => {
  assert.equal(parseMoney('$1,234.56'), 123456);
  assert.equal(parseMoney('19.99'), 1999);
  assert.equal(parseMoney('.5'), 50);
  for (const bad of ['', '$', '.', '12,50', '-5', 'abc', '1.234']) assert.equal(parseMoney(bad), null, bad);
});

test('money hides cents only when there are none', () => {
  assert.equal(money(840000), '$8,400');
  assert.equal(money(1050), '$10.50');
});

test('charges count against what is paid off', () => {
  const s = summarize(debt([pay(30000), charge(5000)]));
  assert.equal(s.left, 75000);
  assert.equal(s.paid, 25000);
  assert.deepEqual(s.next, { percent: 50, amount: 25000 });
  assert.equal(summarize(debt([charge(5000)])).paid, 0);
});

test('percent never rounds up to 100 early', () => {
  assert.equal(summarize(debt([pay(99999)])).percent, 99.9);
  assert.equal(summarize(debt([pay(100000)])).percent, 100);
  assert.equal(summarize(debt([pay(100000)])).next, null);
});

test('crossedMilestone reports the biggest one passed', () => {
  assert.equal(crossedMilestone(100000, 0, 26000), 25);
  assert.equal(crossedMilestone(100000, 25000, 26000), null);
  assert.equal(crossedMilestone(100000, 24999, 25000), 25);
});

test('timeline sorts by date and keeps a running balance', () => {
  const t = timeline(debt([pay(10000, '2026-03-01'), pay(20000, '2026-02-01')]));
  assert.deepEqual(t.map((e) => e.balance), [80000, 70000]);
});

test('monthsBetween counts whole months', () => {
  assert.equal(monthsBetween('2026-01-15', '2026-03-14'), 1);
  assert.equal(monthsBetween('2026-01-15', '2027-01-15'), 12);
  assert.equal(monthsBetween('2026-01-15', '2025-01-15'), 0);
});

test('forecast', () => {
  const f = forecast(debt([], { monthly: 30000, promoEnd: '2026-06-10' }), 100000, '2026-01-31');
  assert.equal(f.payments, 4);
  assert.equal(f.doneBy, '2026-05-01');
  assert.equal(f.needed, 25000);
  assert.equal(f.onTrack, true);
  assert.equal(forecast(debt([], { promoEnd: '2026-01-01' }), 100000, '2026-01-31').promoOver, true);
});

const planFile = (extra = {}) => ({
  asOf: '2026-01-01',
  status: { transferConfirmed: false },
  debts: [
    { name: 'Regular', startingBalance: 600, apr: 0.2 },
    { name: 'Promo', startingBalance: 400, apr: 0, promoEndDate: '2027-01-01', aprAfterPromo: 0.2 },
  ],
  schedule: [
    { date: '2026-01-15', plannedPayment: 505, interestAdded: 5, totalBalance: 500, paid: false },
    { date: '2026-01-29', plannedPayment: 502.5, interestAdded: 2.5, totalBalance: 0, paid: false },
  ],
  ...extra,
});
const load = (extra) => parsePlan(JSON.stringify(planFile(extra)), '2026-01-02');

test('following a plan to the end lands exactly on zero', () => {
  const d = load();
  assert.equal(d.start, 100000);
  assert.equal(d.plan.estimate, true);
  for (const s of d.plan.schedule) {
    assert.equal(planStatus(d, summarize(d).left).next.n, s.n);
    d.entries.push(...plannedEntries(s, { amount: s.payment, interest: s.interest, date: s.date }));
    assert.equal(summarize(d).left, s.balance);
    assert.equal(planStatus(d, s.balance).ahead, 0);
  }
  assert.equal(planStatus(d, 0).next, null);
});

test('plan status notices extra and short payments', () => {
  const d = load();
  assert.equal(planStatus(d, 90000).ahead, 10000);
  assert.equal(planStatus(d, 105000).ahead, -5000);
  assert.equal(plannedBalance(d, '2026-01-14'), 100000);
  assert.equal(plannedBalance(d, '2026-01-15'), 50000);
});

test('payments already marked paid are loaded', () => {
  const schedule = planFile().schedule;
  Object.assign(schedule[0], { paid: true, actualPayment: 605 });
  const d = load({ schedule });
  assert.equal(summarize(d).left, 40000);
});

test('bad plan files are rejected', () => {
  assert.throws(() => parsePlan('{}'), /isn’t a debt plan/);
  assert.throws(() => load({ asOf: '2026-02-31' }), /bad date/);
  assert.throws(() => load({ asOf: '2026-01-03' }), /future/);
  assert.throws(() => load({ schedule: [{ date: '2026-01-15', plannedPayment: '<b>', totalBalance: 0 }] }), /bad amount/);
});
