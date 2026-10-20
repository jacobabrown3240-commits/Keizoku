// History: per-habit calendar and stats. Tap a past day to fix a missed check-in.
import * as S from '../store.js';
import { today, keyOf, lastNDays, WEEKDAYS } from '../dates.js';
import { esc, buzz } from '../ui.js';

let selected = 'all';
let monthOffset = 0;

export function render(view) {
  const { habits } = S.getState();
  if (selected !== 'all' && !habits.some((h) => h.id === selected)) selected = 'all';
  const habit = habits.find((h) => h.id === selected);

  view.innerHTML = `
    <header class="page-head"><h1>History</h1></header>

    <div class="pills" role="tablist">
      <button class="pill ${selected === 'all' ? 'sel' : ''}" data-sel="all">All</button>
      ${habits.map((h) => `<button class="pill ${selected === h.id ? 'sel' : ''}" data-sel="${h.id}" style="--c:${h.color}">${esc(h.emoji)} ${esc(h.name)}</button>`).join('')}
    </div>

    <div class="stats">${stats(habit, habits)}</div>

    <section class="card calendar" style="--c:${habit?.color || 'var(--green)'}">
      ${calendar(habit, habits)}
    </section>

    <p class="muted small center">🧊 = grace day. Missing one day doesn’t break a streak, but it doesn’t count toward it.</p>
    ${habit ? '<p class="muted small center">Tap a past day to add or remove a check-in.</p>' : ''}
  `;

  view.querySelectorAll('[data-sel]').forEach((b) => b.addEventListener('click', () => {
    selected = b.dataset.sel;
    render(view);
  }));
  view.querySelector('[data-month="-1"]').addEventListener('click', () => { monthOffset--; render(view); });
  view.querySelector('[data-month="1"]').addEventListener('click', () => { monthOffset = Math.min(0, monthOffset + 1); render(view); });
  if (habit) {
    view.querySelectorAll('[data-day]').forEach((b) => b.addEventListener('click', () => {
      S.toggleDone(habit.id, b.dataset.day);
      buzz(10);
    }));
  }
  view.querySelector('.pill.sel')?.scrollIntoView({ inline: 'center', block: 'nearest' });
}

export const refresh = render;

function stats(habit, habits) {
  const last30 = lastNDays(30);
  let tiles;
  if (habit) {
    const rate = Math.round((last30.filter((k) => S.isDone(habit.id, k)).length / 30) * 100);
    tiles = [
      ['🔥', S.streakOf(habit.id), 'Current streak'],
      ['🏅', S.bestStreakOf(habit.id), 'Best streak'],
      ['✅', S.totalDone(habit.id), 'Check-ins'],
      ['📈', `${rate}%`, 'Last 30 days'],
    ];
  } else {
    const perfect = last30.filter((k) => habits.length && S.dayProgress(k).done === habits.length).length;
    const total = habits.reduce((s, h) => s + S.totalDone(h.id), 0);
    tiles = [
      ['🔥', S.overallStreak(), 'Day streak'],
      ['🏆', perfect, 'Perfect days (30d)'],
      ['✅', total, 'Check-ins'],
      ['💎', S.totalXP(), 'Total XP'],
    ];
  }
  return tiles.map(([ico, val, label]) => `
    <div class="stat"><span class="stat-ico">${ico}</span><b>${val}</b><span>${label}</span></div>`).join('');
}

function calendar(habit, habits) {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const daysIn = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const t = today();

  const cells = [];
  for (let i = 0; i < first.getDay(); i++) cells.push('<span class="cal-cell blank"></span>');
  for (let d = 1; d <= daysIn; d++) {
    const k = keyOf(new Date(first.getFullYear(), first.getMonth(), d));
    const future = k > t;
    let cls = '', style = '';
    if (habit) {
      if (S.isDone(habit.id, k)) cls = 'on';
      else if (S.isGraceDay(habit.id, k)) cls = 'grace';
    } else if (habits.length) {
      const r = S.dayProgress(k).ratio;
      if (r > 0) { cls = r === 1 ? 'on' : 'part'; style = `--a:${0.25 + r * 0.6}`; }
      else if (S.isOverallGraceDay(k)) cls = 'grace';
    }
    const tag = habit && !future ? 'button' : 'span';
    cells.push(`<${tag} class="cal-cell ${cls} ${k === t ? 'is-today' : ''} ${future ? 'future' : ''}" ${tag === 'button' ? `data-day="${k}"` : ''} style="${style}">${d}</${tag}>`);
  }

  return `
    <div class="cal-head">
      <button class="icon-btn" data-month="-1" aria-label="Previous month">‹</button>
      <h3>${first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h3>
      <button class="icon-btn" data-month="1" aria-label="Next month" ${monthOffset === 0 ? 'disabled' : ''}>›</button>
    </div>
    <div class="cal-grid">
      ${WEEKDAYS.map((w) => `<span class="cal-wd">${w}</span>`).join('')}
      ${cells.join('')}
    </div>`;
}
