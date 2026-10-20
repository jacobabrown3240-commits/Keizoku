// Today: check off habits, watch streaks grow.
import * as S from '../store.js';
import { today, lastNDays, fromKey, WEEKDAYS, prettyDate } from '../dates.js';
import { esc, buzz, floatXP, celebrate, ring, openSheet, toast } from '../ui.js';

const EMOJIS = ['💧', '📚', '🏃', '🧘', '🥗', '😴', '✍️', '🎸', '💊', '🧹', '🚭', '🌱', '🦷', '💻', '🙏', '🚶', '🍎', '☀️', '🧠', '💪'];
const COLORS = ['#58cc02', '#1cb0f6', '#ff9600', '#ff4b4b', '#ce82ff', '#ffc800', '#2b70c9', '#ff86d0'];
const MILESTONES = [3, 7, 14, 30, 50, 100, 200, 365];

let justChecked = null;

export function render(view) {
  const st = S.getState();
  const prog = S.dayProgress();
  const streak = S.overallStreak();
  const xp = S.totalXP();
  const atRisk = streak > 0 && prog.done === 0;
  const grace = S.overallOnGrace();
  const week = lastNDays(7);

  view.innerHTML = `
    <header class="topbar">
      <div class="chip chip-fire ${streak ? '' : 'dim'}" title="Day streak">🔥 <b>${streak}</b></div>
      <div class="chip chip-xp" title="Total XP">💎 <b>${xp}</b></div>
      <div class="chip chip-level" title="Level">⭐ <b>Lv ${S.levelOf(xp).level}</b></div>
    </header>

    <section class="hero">
      <div class="hero-ring">
        ${ring(prog.ratio, 92, 11)}
        <div class="hero-ring-label">${prog.done}/${prog.total}</div>
      </div>
      <div>
        <p class="eyebrow">${esc(prettyDate(today()))}</p>
        <h1 class="hero-title">${heroLine(prog, atRisk, grace)}</h1>
      </div>
    </section>

    <ul class="habit-list">
      ${st.habits.map((h) => habitCard(h, week)).join('')}
    </ul>

    ${st.habits.length ? '' : `<div class="empty"><div class="empty-emoji">🌱</div><p>No habits yet. Start with one small thing.</p></div>`}

    <button class="btn btn-primary btn-block" data-act="add">+ New habit</button>
  `;

  view.querySelectorAll('[data-check]').forEach((btn) => btn.addEventListener('click', () => onCheck(btn)));
  view.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => editSheet(b.dataset.edit)));
  view.querySelector('[data-act="add"]').addEventListener('click', () => editSheet(null));
  justChecked = null;
}

export const refresh = render;

function heroLine(prog, atRisk, grace) {
  if (!prog.total) return 'Let’s build a habit!';
  if (prog.done === prog.total) return 'All done today! 🎉';
  if (grace) return 'You missed yesterday. Check in today to save your streak!';
  if (atRisk) return 'Keep your streak alive!';
  if (prog.done === 0) return 'Ready for today?';
  return `${prog.total - prog.done} to go — you’ve got this`;
}

function habitCard(h, week) {
  const done = S.isDone(h.id);
  const streak = S.streakOf(h.id);
  const grace = S.onGrace(h.id);
  return `
    <li class="habit ${done ? 'done' : ''} ${done && justChecked === h.id ? 'pop' : ''}" style="--c:${h.color}">
      <button class="habit-main" data-edit="${h.id}" aria-label="Edit ${esc(h.name)}">
        <span class="habit-emoji">${esc(h.emoji)}</span>
        <span class="habit-text">
          <span class="habit-name">${esc(h.name)}</span>
          <span class="habit-streak ${streak ? '' : 'dim'}">🔥 ${streak} day${streak === 1 ? '' : 's'}${grace ? ' <em class="grace-tag">🧊 check in today!</em>' : ''}</span>
          <span class="week">
            ${week.map((k) => `<i class="${S.isDone(h.id, k) ? 'on' : S.isGraceDay(h.id, k) ? 'grace' : ''} ${k === today() ? 'is-today' : ''}" title="${k}">${WEEKDAYS[fromKey(k).getDay()]}</i>`).join('')}
          </span>
        </span>
      </button>
      <button class="check" data-check="${h.id}" aria-pressed="${done}" aria-label="${done ? 'Undo' : 'Complete'} ${esc(h.name)}">
        <svg viewBox="0 0 24 24" width="30" height="30"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
    </li>`;
}

function onCheck(btn) {
  const id = btn.dataset.check;
  justChecked = id; // read by the re-render that toggleDone triggers synchronously
  const nowDone = S.toggleDone(id);
  if (!nowDone) { buzz(8); return; }

  const check = document.querySelector(`[data-check="${id}"]`);
  floatXP(check || btn, `+${S.XP_PER_CHECK} XP`);
  buzz(25);

  const h = S.getState().habits.find((x) => x.id === id);
  const streak = S.streakOf(id);
  const prog = S.dayProgress();
  if (prog.done === prog.total && prog.total > 1) {
    celebrate({ emoji: '🏆', title: 'Perfect day!', subtitle: `All ${prog.total} habits done. Your streak is ${S.overallStreak()} days!` });
  } else if (MILESTONES.includes(streak)) {
    celebrate({ emoji: '🔥', title: `${streak}-day streak!`, subtitle: `${h.emoji} ${h.name} — keep it burning.` });
  }
}

function editSheet(id) {
  const h = id ? S.getState().habits.find((x) => x.id === id) : null;
  let emoji = h?.emoji || EMOJIS[0];
  let color = h?.color || COLORS[0];

  openSheet(h ? 'Edit habit' : 'New habit', (body, close) => {
    body.innerHTML = `
      <label class="field">
        <span>Name</span>
        <input id="hname" maxlength="40" placeholder="e.g. Stretch for 5 minutes" value="${esc(h?.name || '')}">
      </label>
      <p class="field-label">Icon</p>
      <div class="emoji-grid">${EMOJIS.map((e) => `<button class="${e === emoji ? 'sel' : ''}" data-emoji="${e}">${e}</button>`).join('')}</div>
      <p class="field-label">Color</p>
      <div class="color-row">${COLORS.map((c) => `<button class="${c === color ? 'sel' : ''}" data-color="${c}" style="--c:${c}" aria-label="Color ${c}"></button>`).join('')}</div>
      ${h ? `<p class="muted small">Best streak: ${S.bestStreakOf(h.id)} days · ${S.totalDone(h.id)} check-ins</p>` : ''}
      <div class="sheet-actions">
        ${h ? '<button class="btn btn-danger" data-act="del">Delete</button>' : ''}
        <button class="btn btn-primary" data-act="save">${h ? 'Save' : 'Add habit'}</button>
      </div>`;

    const input = body.querySelector('#hname');
    if (!h) setTimeout(() => input.focus(), 250);

    body.querySelectorAll('[data-emoji]').forEach((b) => b.addEventListener('click', () => {
      emoji = b.dataset.emoji;
      body.querySelectorAll('[data-emoji]').forEach((x) => x.classList.toggle('sel', x === b));
    }));
    body.querySelectorAll('[data-color]').forEach((b) => b.addEventListener('click', () => {
      color = b.dataset.color;
      body.querySelectorAll('[data-color]').forEach((x) => x.classList.toggle('sel', x === b));
    }));
    body.querySelector('[data-act="save"]').addEventListener('click', () => {
      const name = input.value.trim();
      if (!name) { input.focus(); input.classList.add('shake'); setTimeout(() => input.classList.remove('shake'), 400); return; }
      if (h) S.updateHabit(h.id, { name, emoji, color });
      else S.addHabit({ name, emoji, color });
      close();
    });
    body.querySelector('[data-act="del"]')?.addEventListener('click', () => {
      if (confirm(`Delete "${h.name}" and its history?`)) { S.deleteHabit(h.id); close(); toast('Habit deleted'); }
    });
  });
}
