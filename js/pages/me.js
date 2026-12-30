// Me: level, achievements, backup and install.
import * as S from '../store.js';
import { esc, toast } from '../ui.js';
import { isNative } from '../native.js';

const BADGES = [
  { id: 'first', emoji: '🌱', name: 'First step', test: (s) => s.checks >= 1 },
  { id: 'week', emoji: '🔥', name: '7-day streak', test: (s) => s.best >= 7 },
  { id: 'month', emoji: '🌕', name: '30-day streak', test: (s) => s.best >= 30 },
  { id: 'hundred', emoji: '💯', name: '100 check-ins', test: (s) => s.checks >= 100 },
  { id: 'writer', emoji: '✍️', name: '10 notes', test: (s) => s.notes >= 10 },
  { id: 'lv5', emoji: '⭐', name: 'Reach level 5', test: (s) => s.level >= 5 },
];

let installPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; });

export function render(view) {
  const st = S.getState();
  const xp = S.totalXP();
  const lv = S.levelOf(xp);
  const summary = {
    checks: xp / S.XP_PER_CHECK,
    best: Math.max(0, ...st.habits.map((h) => S.bestStreakOf(h.id))),
    notes: st.notes.length,
    level: lv.level,
  };

  view.innerHTML = `
    <header class="page-head"><h1>Me</h1></header>

    <section class="card level-card">
      <div class="level-badge">${lv.level}</div>
      <div class="level-info">
        <b>Level ${lv.level}</b>
        <div class="bar"><i style="width:${(lv.into / lv.need) * 100}%"></i></div>
        <span class="muted small">${lv.into} / ${lv.need} XP to level ${lv.level + 1}</span>
      </div>
    </section>

    <h2 class="section-title">Achievements</h2>
    <div class="badges">
      ${BADGES.map((b) => {
        const got = b.test(summary);
        return `<div class="badge ${got ? 'got' : ''}"><span>${got ? b.emoji : '🔒'}</span><small>${esc(b.name)}</small></div>`;
      }).join('')}
    </div>

    <h2 class="section-title">App</h2>
    <div class="card list">
      ${isNative ? '' : '<button class="row" data-act="install">📲 <span>Install on home screen</span></button>'}
      <button class="row" data-act="export">💾 <span>Export backup</span></button>
      <label class="row">📂 <span>Import backup</span><input type="file" accept="application/json" hidden data-act="import"></label>
      <button class="row danger" data-act="reset">🗑️ <span>Erase all data</span></button>
    </div>
    <p class="muted small center">Everything is stored on this device only.</p>
  `;

  view.querySelector('[data-act="install"]')?.addEventListener('click', async () => {
    if (installPrompt) { installPrompt.prompt(); installPrompt = null; }
    else toast('Use your browser menu → “Add to Home screen”');
  });
  view.querySelector('[data-act="export"]').addEventListener('click', () => {
    const blob = new Blob([S.exportJSON()], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `keizoku-backup-${Date.now()}.json` });
    a.click();
    URL.revokeObjectURL(a.href);
  });
  view.querySelector('[data-act="import"]').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try { S.importJSON(await file.text()); toast('Backup restored ✅'); }
    catch (err) { toast(`Import failed: ${err.message}`); }
  });
  view.querySelector('[data-act="reset"]').addEventListener('click', () => {
    if (confirm('Erase all habits, history, notes and debt payments? This cannot be undone.')) { S.resetAll(); toast('All data erased'); }
  });
}

export const refresh = render;
