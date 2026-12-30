// Debt: how much of the credit card is paid off, and how much is left.
import * as S from '../store.js';
import { today, fromKey, prettyDate } from '../dates.js';
import { parseMoney, money, summarize, crossedMilestone, timeline, forecast, parsePlan, planStatus, plannedEntries, plannedBalance } from '../debt.js';
import { esc, openSheet, toast, confetti, celebrate, buzz } from '../ui.js';

const SHORT = { month: 'short', day: 'numeric', year: 'numeric' };
const CHEERS = {
  5: 'The hardest part is starting, and you started.',
  10: 'One tenth of it is gone for good.',
  25: 'A quarter of it is gone!',
  50: 'Halfway there! It’s all downhill from here.',
  75: 'Three quarters done. The end is in sight.',
  90: 'Only the last little bit to go!',
  100: 'You paid it all off. You’re debt-free!',
};

let filledBefore = null; // squares filled before the latest payment, to animate the new ones

export function render(view, params) {
  const { debt } = S.getState();
  if (!debt) renderEmpty(view);
  else renderDebt(view, debt);

  if (params?.get('pay')) {
    history.replaceState(null, '', '#/debt');
    if (debt) logPayment(); else editDebt();
  }
}

export const refresh = (view) => render(view);

function renderEmpty(view) {
  view.innerHTML = `
    <header class="page-head"><h1>Debt</h1></header>
    <div class="empty">
      <div class="empty-emoji">🏔️</div>
      <p>Add your card balance, then watch it shrink with every payment.</p>
      <button class="btn btn-primary btn-block" data-act="setup">Add my card</button>
      ${importButton}
    </div>`;
  view.querySelector('[data-act="setup"]').addEventListener('click', editDebt);
  wireImport(view);
}

const importButton = '<label class="btn btn-plain btn-block">Load a plan file<input type="file" accept="application/json,.json" hidden data-act="plan-file"></label>';

function wireImport(root, done) {
  root.querySelector('[data-act="plan-file"]').addEventListener('change', async (ev) => {
    const input = ev.target;
    const file = input.files[0];
    if (!file) return;
    try {
      const debt = parsePlan(await file.text());
      if (S.getState().debt && !confirm('Replace your current card and all its payments with this plan?')) return;
      S.loadDebt(debt);
      done?.();
      toast('Plan loaded ✅');
    } catch (err) {
      toast(err instanceof SyntaxError ? 'That file isn’t valid JSON' : `Couldn’t load: ${err.message}`);
    } finally {
      input.value = '';
    }
  });
}

function renderDebt(view, debt) {
  const s = summarize(debt);
  const rows = timeline(debt);
  const ps = debt.plan && planStatus(debt, s.left);

  view.innerHTML = `
    <header class="page-head">
      <h1>${esc(debt.name)}</h1>
      <button class="icon-btn" data-act="edit" aria-label="Edit card">⚙️</button>
    </header>

    <section class="debt-hero">
      <p class="eyebrow">${s.left ? 'Left to pay' : 'All paid off'}</p>
      <p class="debt-left">${s.left ? money(s.left) : 'Debt-free 🎉'}</p>
      <p class="debt-paid"><b>${money(s.paid)}</b> paid off of ${money(debt.start)}</p>
    </section>
    ${debt.plan?.estimate ? '<button class="debt-notice" data-act="confirm">⏳ <span>These are estimates until your transfer posts. <b>Tap when it does.</b></span></button>' : ''}

    <section class="card">
      ${squares(debt, s)}
      <div class="debt-key">
        <span><b>${s.percent}%</b> paid off</span>
        <span class="muted small">1 square = ${money(Math.round(debt.start / 100))}</span>
      </div>
    </section>
    ${s.next ? `<p class="debt-next">🎯 <b>${money(s.next.amount)}</b> more to reach <b>${s.next.percent}%</b></p>` : ''}

    ${ps?.next ? nextCard(ps.next, s) : ''}
    <button class="btn btn-primary btn-block debt-pay" data-act="pay">${s.left ? (ps?.next ? 'I made this payment' : 'Log a payment') : 'Add an entry'}</button>
    ${ps?.next ? '<button class="btn btn-plain btn-block debt-other" data-act="other">Log something else</button>' : ''}

    <div class="stats debt-stats">
      <div class="stat"><span class="stat-ico">📆</span><b>${money(s.paidThisMonth)}</b><span>paid this month${debt.monthly ? ` (goal ${money(debt.monthly)})` : ''}</span></div>
      <div class="stat"><span class="stat-ico">💪</span><b>${s.paymentCount}</b><span>payment${s.paymentCount === 1 ? '' : 's'} made${ps ? ` (plan: ${debt.plan.schedule.length})` : ''}</span></div>
    </div>

    ${ps ? payoffPlan(debt, s, ps) : plan(debt, s)}
    ${chart(debt, rows)}

    <h2 class="section-title">Activity</h2>
    <div class="card list">
      ${rows.slice().reverse().map(entryRow).join('')}
      <div class="row debt-row debt-origin">
        <span>🏁</span>
        <span class="debt-row-main"><b>Starting balance</b><small class="muted">${prettyDate(debt.startDate, SHORT)}</small></span>
        <span class="debt-row-num"><b>${money(debt.start)}</b></span>
      </div>
    </div>`;

  filledBefore = null;
  view.querySelector('[data-act="edit"]').addEventListener('click', editDebt);
  view.querySelector('[data-act="pay"]').addEventListener('click', logPayment);
  view.querySelector('[data-act="other"]')?.addEventListener('click', () => editEntry());
  view.querySelector('[data-act="confirm"]')?.addEventListener('click', confirmTransfer);
  view.querySelectorAll('[data-entry]').forEach((el) => el.addEventListener('click', () => editEntry(el.dataset.entry)));
  wireChart(view, debt, rows);
}

// 100 squares, each 1% of the starting balance.
function squares(debt, s) {
  const exact = (s.paid * 100) / debt.start;
  const cells = Array.from({ length: 100 }, (_, i) => {
    const fill = Math.min(1, Math.max(0, exact - i));
    const fresh = filledBefore !== null && fill > 0 && i >= Math.floor(filledBefore);
    const delay = fresh ? `;animation-delay:${Math.min(i - Math.floor(filledBefore), 40) * 25}ms` : '';
    return `<i class="${fresh ? 'fresh' : ''}" style="--f:${(fill * 100).toFixed(1)}%${delay}"></i>`;
  }).join('');
  return `<div class="squares" role="img" aria-label="${s.percent}% paid off: ${money(s.paid)} of ${money(debt.start)}">${cells}</div>`;
}

function plan(debt, s) {
  const f = forecast(debt, s.left);
  const lines = [];
  if (f.payments) {
    lines.push(`🗓️ At ${money(debt.monthly)} a month, you’ll be debt-free around <b>${prettyDate(f.doneBy, { month: 'long', year: 'numeric' })}</b> (${f.payments} more payment${f.payments === 1 ? '' : 's'}).`);
  }
  if (f.promoOver) {
    lines.push(`⚠️ Your low intro rate ended on ${prettyDate(debt.promoEnd, SHORT)}. If you’re charged interest, log it as “Balance went up”.`);
  } else if (f.needed) {
    const end = prettyDate(debt.promoEnd, SHORT);
    if (f.onTrack) lines.push(`✅ That’s before your intro rate ends on ${end}.`);
    else lines.push(`${f.onTrack === false ? '⚠️' : '⏳'} Pay <b>${money(f.needed)}</b> a month to finish before your intro rate ends on ${end}.`);
  }
  if (!lines.length) return '';
  return `
    <h2 class="section-title">The plan</h2>
    <div class="card debt-plan">
      ${lines.map((l) => `<p>${l}</p>`).join('')}
      <p class="muted small">Estimates don’t include interest or new purchases.</p>
    </div>`;
}

// The next scheduled payment never asks for more than what's owed.
const dueAmount = (item, left) => Math.min(item.payment, left + item.interest);

function nextCard(item, s) {
  const late = item.date < today();
  return `
    <section class="card debt-due">
      <span><small class="muted">${late ? 'Was due' : 'Next payment'}</small><b>${prettyDate(item.date, { weekday: 'short', month: 'short', day: 'numeric' })}</b></span>
      <b class="debt-due-num">${money(dueAmount(item, s.left))}</b>
    </section>`;
}

const pct = (r) => `${+(r * 100).toFixed(2)}%`;

function payoffPlan(debt, s, ps) {
  const { parts, schedule, whatIf, fee } = debt.plan;
  const off = Math.abs(ps.ahead) < 100 ? '' : ps.ahead > 0
    ? `<p>🚀 You’re <b>${money(ps.ahead)} ahead</b> of the plan.</p>`
    : `<p>🐢 You’re <b>${money(-ps.ahead)} behind</b> the plan. An extra payment catches you up.</p>`;
  const paid = new Set(debt.entries.filter((e) => e.type === 'payment' && e.plan).map((e) => e.plan));
  return `
    <h2 class="section-title">The plan</h2>
    <div class="card debt-plan">
      ${s.left ? `<p>🗓️ Stick to it and you’re debt-free on <b>${prettyDate(ps.doneBy, { month: 'long', day: 'numeric', year: 'numeric' })}</b>.</p>${off}` : '<p>🏆 Done!</p>'}
      <p class="muted small">Planned interest: ${money(ps.interest)}${fee ? `. Transfer fee: ${money(fee)}, already in your balance` : ''}.</p>
      <details>
        <summary>All ${schedule.length} payments</summary>
        <table class="debt-table">
          <thead><tr><th>Date</th><th>Pay</th><th>Left after</th></tr></thead>
          <tbody>${schedule.map((p) => `<tr class="${paid.has(p.n) ? 'is-paid' : ''}"><td>${paid.has(p.n) ? '✅ ' : ''}${prettyDate(p.date, { month: 'short', day: 'numeric' })}</td><td>${money(p.payment)}</td><td>${money(p.balance)}</td></tr>`).join('')}</tbody>
        </table>
      </details>
      ${whatIf.length ? `<details>
        <summary>What if I paid more or less?</summary>
        <table class="debt-table">
          <thead><tr><th>Each payday</th><th>Debt-free</th><th>Interest</th></tr></thead>
          <tbody>${whatIf.map((w) => `<tr><td>${money(w.payment)}</td><td>${prettyDate(w.doneBy, SHORT)}</td><td>${money(w.interest)}</td></tr>`).join('')}</tbody>
        </table>
      </details>` : ''}
    </div>

    <h2 class="section-title">What it’s made of</h2>
    <div class="card list">
      ${parts.map((p) => `
        <div class="row debt-row debt-origin">
          <span class="debt-row-main"><b>${esc(p.name)}</b><small class="muted">${pct(p.apr)} interest${p.promoEnd ? ` until ${p.promoEstimate ? 'about ' : ''}${prettyDate(p.promoEnd, SHORT)}, then ${pct(p.aprAfter)}` : ''}</small></span>
          <span class="debt-row-num"><b>${money(p.start)}</b><small class="muted">at the start</small></span>
        </div>`).join('')}
    </div>`;
}

function entryRow(e) {
  const up = e.type === 'charge';
  return `
    <button class="row debt-row" data-entry="${esc(e.id)}">
      <span>${up ? '📈' : '💸'}</span>
      <span class="debt-row-main"><b>${esc(e.note || (up ? 'Balance went up' : 'Payment'))}</b><small class="muted">${prettyDate(e.date, SHORT)}</small></span>
      <span class="debt-row-num"><b>${up ? '+' : '−'}${money(e.amount)}</b><small class="muted">${money(e.balance)} left</small></span>
    </button>`;
}

// ---- balance chart ----

const CARD_PAD = 16; // .card padding, which offsets the tooltip
const W = 340, H = 180, PAD = { l: 48, r: 12, t: 12, b: 24 };

function chartPoints(debt, rows) {
  // One point per day (the closing balance), starting at the first day.
  const byDay = new Map([[debt.startDate, debt.start]]);
  rows.forEach((r) => byDay.set(r.date, r.balance));
  if (!byDay.has(today())) byDay.set(today(), rows.at(-1)?.balance ?? debt.start);
  const point = ([date, balance]) => ({ date, balance, t: fromKey(date).getTime() });
  const pts = [...byDay].map(point);
  const planned = debt.plan ? [[debt.startDate, plannedBalance(debt, '')], ...debt.plan.schedule.map((s) => [s.date, s.balance])].map(point) : [];
  const all = [...pts, ...planned];
  const t0 = pts[0].t, span = Math.max(...all.map((p) => p.t)) - t0;
  const top = Math.max(...all.map((p) => p.balance));
  const step = niceStep(top / 3);
  const max = Math.ceil(top / step) * step;
  for (const p of all) {
    p.x = PAD.l + (span ? (p.t - t0) / span : 0) * (W - PAD.l - PAD.r);
    p.y = PAD.t + (1 - p.balance / max) * (H - PAD.t - PAD.b);
  }
  return { pts, planned, max, step, span };
}

function niceStep(raw) {
  const p = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].find((m) => m * p >= raw) * p;
}

function chart(debt, rows) {
  if (!rows.length && !debt.plan) return '';
  const { pts, planned, max, step, span } = chartPoints(debt, rows);
  if (!span) return ''; // everything happened today: nothing to plot yet
  const base = H - PAD.b;
  // Stepped line: the balance holds until the day something changes it.
  const path = (ps) => ps.map((p, i) => (i ? `H${p.x.toFixed(1)}V${p.y.toFixed(1)}` : `M${p.x},${p.y}`)).join('');
  const line = path(pts);
  const end = planned.length ? prettyDate(planned.at(-1).date > today() ? planned.at(-1).date : today(), { month: 'short', day: 'numeric' }) : 'Today';
  const last = pts.at(-1);
  const ticks = [];
  for (let v = 0; v <= max + step / 2; v += step) ticks.push(v);
  return `
    <h2 class="section-title">Balance over time</h2>
    <div class="card debt-chart">
      ${planned.length ? '<div class="debt-legend small muted"><span><i></i>You</span><span><i class="is-plan"></i>The plan</span></div>' : ''}
      <svg viewBox="0 0 ${W} ${H}" tabindex="0" role="img" aria-label="Balance went from ${money(debt.start)} on ${prettyDate(debt.startDate, SHORT)} to ${money(last.balance)} today. Every change is listed under Activity.">
        ${ticks.map((v) => {
          const y = PAD.t + (1 - v / max) * (base - PAD.t);
          return `<line class="grid" x1="${PAD.l}" x2="${W - PAD.r}" y1="${y}" y2="${y}"/><text x="${PAD.l - 6}" y="${y + 3.5}" text-anchor="end">${axisMoney(v, max)}</text>`;
        }).join('')}
        <path class="area" d="${line}V${base}H${PAD.l}Z"/>
        ${planned.length ? `<path class="line plan" d="${path(planned)}"/>` : ''}
        <path class="line" d="${line}"/>
        <line class="cross" y1="${PAD.t}" y2="${base}" hidden/>
        <circle class="dot" cx="${last.x}" cy="${last.y}" r="4.5"/>
        <text x="${PAD.l}" y="${H - 6}">${prettyDate(debt.startDate, { month: 'short', day: 'numeric' })}</text>
        <text x="${W - PAD.r}" y="${H - 6}" text-anchor="end">${end}</text>
      </svg>
      <div class="chart-tip" hidden><b></b><span></span><span></span></div>
    </div>`;
}

const axisMoney = (cents, max) => (max >= 1000000 && cents ? `$${+(cents / 100000).toFixed(1)}K` : money(cents));

function wireChart(view, debt, rows) {
  const svg = view.querySelector('.debt-chart svg');
  if (!svg) return;
  // Stops for the crosshair: every day you have a balance for, then the planned days ahead.
  const { pts: mine, planned } = chartPoints(debt, rows);
  const nowAt = mine.length - 1;
  const pts = [...mine, ...planned.filter((p) => p.date > mine[nowAt].date).map((p) => ({ ...p, future: true }))];
  const tip = view.querySelector('.chart-tip');
  const cross = svg.querySelector('.cross');
  const dot = svg.querySelector('.dot');
  let at = nowAt;

  const move = (p) => {
    dot.setAttribute('cx', p.x);
    dot.setAttribute('cy', p.y);
    cross.setAttribute('x1', p.x);
    cross.setAttribute('x2', p.x);
  };
  const show = (i) => {
    at = Math.min(pts.length - 1, Math.max(0, i));
    const p = pts[at];
    move(p);
    cross.removeAttribute('hidden');
    tip.hidden = false;
    tip.children[0].textContent = money(p.balance);
    tip.children[1].textContent = `${p.future ? 'Planned, ' : ''}${prettyDate(p.date, SHORT)}`;
    tip.children[2].textContent = debt.plan && !p.future ? `Plan: ${money(plannedBalance(debt, p.date))}` : '';
    tip.classList.toggle('low', p.y < 60 && !!debt.plan);
    const k = svg.clientWidth / W;
    const half = tip.offsetWidth / 2;
    tip.style.left = `${CARD_PAD + Math.min(svg.clientWidth - half, Math.max(half, p.x * k))}px`;
  };
  const hide = () => {
    at = nowAt;
    move(pts[at]);
    cross.setAttribute('hidden', '');
    tip.hidden = true;
  };
  const track = (ev) => {
    const r = svg.getBoundingClientRect();
    const x = ((ev.clientX - r.left) / r.width) * W;
    show(pts.reduce((best, p, i) => (Math.abs(p.x - x) < Math.abs(pts[best].x - x) ? i : best), 0));
  };
  svg.addEventListener('pointerdown', track);
  svg.addEventListener('pointermove', track);
  svg.addEventListener('pointerleave', hide);
  svg.addEventListener('focus', () => show(at));
  svg.addEventListener('blur', hide);
  svg.addEventListener('keydown', (ev) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[ev.key];
    if (d) { ev.preventDefault(); show(at + d); }
  });
}

// ---- sheets ----

function reject(input, msg) {
  input.classList.remove('shake');
  void input.offsetWidth;
  input.classList.add('shake');
  input.focus();
  toast(msg);
}

const moneyValue = (cents) => (cents ? (cents / 100).toFixed(cents % 100 ? 2 : 0) : '');

function editDebt() {
  const { debt } = S.getState();
  openSheet(debt ? 'Edit card' : 'Add my card', (body, close) => {
    body.innerHTML = `
      <label class="field"><span>Card name</span><input id="dname" maxlength="30" placeholder="My credit card" value="${esc(debt?.name || '')}"></label>
      <label class="field"><span>Balance you’re starting from</span><input id="dstart" inputmode="decimal" autocomplete="off" placeholder="$8,400" value="${moneyValue(debt?.start)}"></label>
      <p class="muted small field-hint">Include the transfer fee if your card added one.</p>
      <label class="field"><span>Starting date</span><input id="ddate" type="date" max="${today()}" value="${esc(debt?.startDate || today())}"></label>
      <label class="field" ${debt?.plan ? 'hidden' : ''}><span>Monthly payment goal (optional)</span><input id="dmonthly" inputmode="decimal" autocomplete="off" placeholder="$350" value="${moneyValue(debt?.monthly)}"></label>
      <label class="field"><span>Low intro rate ends (optional)</span><input id="dpromo" type="date" value="${esc(debt?.promoEnd || '')}"></label>
      <div class="sheet-actions">
        ${debt ? '<button class="btn btn-danger" data-act="del">Delete</button>' : ''}
        <button class="btn btn-primary" data-act="save">${debt ? 'Save' : 'Start tracking'}</button>
      </div>
      ${debt ? importButton : ''}`;
    const $ = (id) => body.querySelector(id);
    if (debt) wireImport(body, close);

    $('[data-act="save"]').addEventListener('click', (ev) => {
      const start = parseMoney($('#dstart').value);
      if (!start) return reject($('#dstart'), 'Enter your balance, like 8400');
      const startDate = $('#ddate').value;
      if (!startDate || startDate > today()) return reject($('#ddate'), 'Pick today or an earlier date');
      if (debt?.entries.some((e) => e.date < startDate)) return reject($('#ddate'), 'You have entries before that date');
      const monthlyText = $('#dmonthly').value.trim();
      const monthly = monthlyText ? parseMoney(monthlyText) : null;
      if (monthlyText && !monthly) return reject($('#dmonthly'), 'Enter an amount, like 350');
      ev.currentTarget.disabled = true;
      S.saveDebt({ name: $('#dname').value.trim() || 'My credit card', start, startDate, monthly, promoEnd: $('#dpromo').value || null });
      close();
    });
    $('[data-act="del"]')?.addEventListener('click', () => {
      if (!confirm('Delete this card and all its payments? This cannot be undone.')) return;
      S.deleteDebt();
      close();
    });
  });
}

function confirmTransfer() {
  const { debt } = S.getState();
  openSheet('Transfer posted?', (body, close) => {
    body.innerHTML = `
      <p class="muted">Enter the total you owed on ${prettyDate(debt.startDate, SHORT)}, now that the real numbers are in. Leave it as is if it’s right.</p>
      <label class="field"><span>Total starting balance</span><input id="tstart" class="amount-input" inputmode="decimal" autocomplete="off" value="${moneyValue(debt.start)}"></label>
      <div class="sheet-actions"><button class="btn btn-primary" data-act="save">It posted</button></div>`;
    body.querySelector('[data-act="save"]').addEventListener('click', () => {
      const input = body.querySelector('#tstart');
      const start = parseMoney(input.value);
      if (!start) return reject(input, 'Enter your balance, like 8400');
      S.saveDebt({ start, plan: { ...debt.plan, estimate: false } });
      close();
    });
  });
}

// Logs the next scheduled payment, with its interest. Falls back to the plain form.
function logPayment() {
  const { debt } = S.getState();
  const { left } = summarize(debt);
  const item = debt.plan && planStatus(debt, left).next;
  if (!item) return editEntry();

  openSheet(`Payment ${item.n} of ${debt.plan.schedule.length}`, (body, close) => {
    body.innerHTML = `
      <label class="field"><span>Amount you paid</span><input id="pamount" class="amount-input" inputmode="decimal" autocomplete="off" value="${moneyValue(dueAmount(item, left))}"></label>
      <label class="field"><span>Interest since last time</span><input id="pinterest" inputmode="decimal" autocomplete="off" placeholder="$0" value="${moneyValue(item.interest)}"></label>
      <p class="muted small field-hint">This is the plan’s estimate. Change it if your card shows a different amount.</p>
      <label class="field"><span>Date</span><input id="pdate" type="date" min="${esc(debt.startDate)}" max="${today()}" value="${today()}"></label>
      <div class="sheet-actions"><button class="btn btn-primary" data-act="save">Save</button></div>`;
    const $ = (sel) => body.querySelector(sel);
    $('[data-act="save"]').addEventListener('click', (ev) => {
      const amount = parseMoney($('#pamount').value);
      if (!amount) return reject($('#pamount'), 'Enter an amount, like 200');
      const text = $('#pinterest').value.trim();
      const interest = text ? parseMoney(text) : 0;
      if (interest === null) return reject($('#pinterest'), 'Enter an amount, like 22.86');
      if (amount > left + interest) return reject($('#pamount'), `You only have ${money(left + interest)} left`);
      const date = $('#pdate').value;
      if (!date || date < debt.startDate || date > today()) return reject($('#pdate'), `Pick a date from ${prettyDate(debt.startDate, SHORT)} to today`);
      ev.currentTarget.disabled = true; // a double tap must not log it twice
      const before = summarize(debt).paid;
      filledBefore = (before * 100) / debt.start;
      S.addEntries(plannedEntries(item, { amount, interest, date }));
      close();
      cheer(debt, before, amount, true);
    });
  });
}

function editEntry(id) {
  const { debt } = S.getState();
  const entry = id ? debt.entries.find((e) => e.id === id) : null;
  let type = entry?.type || 'payment';

  openSheet(entry ? 'Edit entry' : 'Log a payment', (body, close) => {
    body.innerHTML = `
      <div class="pills" role="group" aria-label="Type">
        <button class="pill" data-type="payment">💸 Payment</button>
        <button class="pill" data-type="charge">📈 Balance went up</button>
      </div>
      <p class="muted small field-hint" data-hint hidden>For interest, fees or new purchases, so this matches your statement.</p>
      <label class="field"><span>Amount</span><input id="eamount" class="amount-input" inputmode="decimal" autocomplete="off" placeholder="$0" value="${moneyValue(entry?.amount)}"></label>
      <label class="field"><span>Date</span><input id="edate" type="date" min="${esc(debt.startDate)}" max="${today()}" value="${esc(entry?.date || today())}"></label>
      <label class="field"><span>Note (optional)</span><input id="enote" maxlength="40" value="${esc(entry?.note || '')}"></label>
      <div class="sheet-actions">
        ${entry ? '<button class="btn btn-danger" data-act="del">Delete</button>' : ''}
        <button class="btn btn-primary" data-act="save">Save</button>
      </div>`;
    const $ = (sel) => body.querySelector(sel);
    const setType = (t) => {
      type = t;
      body.querySelectorAll('[data-type]').forEach((b) => {
        b.classList.toggle('sel', b.dataset.type === t);
        b.setAttribute('aria-pressed', b.dataset.type === t);
      });
      $('[data-hint]').hidden = t !== 'charge';
    };
    setType(type);
    body.querySelectorAll('[data-type]').forEach((b) => b.addEventListener('click', () => setType(b.dataset.type)));
    setTimeout(() => $('#eamount')?.focus(), 250);

    $('[data-act="save"]').addEventListener('click', (ev) => {
      const amount = parseMoney($('#eamount').value);
      if (!amount) return reject($('#eamount'), 'Enter an amount, like 200');
      const date = $('#edate').value;
      if (!date || date < debt.startDate || date > today()) return reject($('#edate'), `Pick a date from ${prettyDate(debt.startDate, SHORT)} to today`);
      const others = summarize({ ...debt, entries: debt.entries.filter((e) => e !== entry) });
      if (type === 'payment' && amount > others.left) return reject($('#eamount'), `You only have ${money(others.left)} left`);

      ev.currentTarget.disabled = true; // a double tap must not log it twice
      const before = summarize(debt).paid;
      if (type === 'payment') filledBefore = (before * 100) / debt.start;
      S.saveEntry({ id: entry?.id, type, amount, date, note: $('#enote').value.trim() });
      close();
      if (type === 'payment') cheer(debt, before, amount, !entry);
    });
    $('[data-act="del"]')?.addEventListener('click', () => {
      S.deleteEntry(entry.id);
      close();
      toast('Entry removed');
    });
  });
}

function cheer(debt, before, amount, isNew) {
  const { paid } = summarize(S.getState().debt);
  const hit = crossedMilestone(debt.start, before, paid);
  if (hit) {
    celebrate({ emoji: hit === 100 ? '🏆' : '🎉', title: hit === 100 ? 'Debt-free!' : `${hit}% paid off!`, subtitle: CHEERS[hit] });
  } else if (isNew) {
    confetti(40);
    buzz(20);
    toast(`${money(amount)} closer to zero! 💪`);
  }
}
