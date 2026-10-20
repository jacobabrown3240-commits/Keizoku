// Journal: a wall of sticky notes.
import * as S from '../store.js';
import { esc, openSheet, toast, buzz } from '../ui.js';

const NOTE_COLORS = ['#fff475', '#ffd1a8', '#ffb3c7', '#c8f7a8', '#b8e4ff', '#e2ccff'];
const PROMPTS = [
  'What went well today?',
  'One thing I’m grateful for…',
  'What made me smile?',
  'What would make tomorrow great?',
  'Something I learned today',
  'How am I feeling right now?',
  'A small win worth remembering',
];

export function render(view, params) {
  const { notes } = S.getState();
  const prompt = PROMPTS[new Date().getDate() % PROMPTS.length];

  view.innerHTML = `
    <header class="page-head">
      <h1>Journal</h1>
      <p class="muted">${notes.length} note${notes.length === 1 ? '' : 's'}</p>
    </header>

    <button class="prompt-card" data-act="new">
      <span class="prompt-label">Today’s prompt</span>
      <span class="prompt-text">${esc(prompt)}</span>
      <span class="prompt-plus">+</span>
    </button>

    ${notes.length
      ? `<div class="board">${notes.map(noteCard).join('')}</div>`
      : `<div class="empty"><div class="empty-emoji">🗒️</div><p>Stick your first note on the wall.</p></div>`}
  `;

  view.querySelector('[data-act="new"]').addEventListener('click', () => editNote(null, prompt));
  view.querySelectorAll('[data-note]').forEach((el) => el.addEventListener('click', () => editNote(el.dataset.note)));

  if (params?.get('new')) {
    history.replaceState(null, '', '#/journal');
    editNote(null, prompt);
  }
}

export const refresh = (view) => render(view);

function noteCard(n) {
  const d = new Date(n.createdAt);
  return `
    <button class="sticky" data-note="${n.id}" style="--note:${n.color}; --tilt:${n.tilt}deg">
      <span class="sticky-tape"></span>
      <span class="sticky-text">${esc(n.text)}</span>
      <span class="sticky-date">${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
    </button>`;
}

function editNote(id, prompt) {
  const n = id ? S.getState().notes.find((x) => x.id === id) : null;
  let color = n?.color || NOTE_COLORS[Math.floor(Math.random() * NOTE_COLORS.length)];

  openSheet(n ? 'Edit note' : 'New note', (body, close) => {
    body.innerHTML = `
      <div class="sticky-editor" style="--note:${color}">
        <textarea id="ntext" maxlength="600" placeholder="${esc(prompt || 'Write something…')}">${esc(n?.text || '')}</textarea>
      </div>
      <div class="color-row">${NOTE_COLORS.map((c) => `<button class="${c === color ? 'sel' : ''}" data-color="${c}" style="--c:${c}" aria-label="Note color"></button>`).join('')}</div>
      <div class="sheet-actions">
        ${n ? '<button class="btn btn-danger" data-act="del">Delete</button>' : ''}
        <button class="btn btn-primary" data-act="save">${n ? 'Save' : 'Stick it!'}</button>
      </div>`;

    const ta = body.querySelector('#ntext');
    const editor = body.querySelector('.sticky-editor');
    setTimeout(() => ta.focus(), 250);

    body.querySelectorAll('[data-color]').forEach((b) => b.addEventListener('click', () => {
      color = b.dataset.color;
      editor.style.setProperty('--note', color);
      body.querySelectorAll('[data-color]').forEach((x) => x.classList.toggle('sel', x === b));
    }));
    body.querySelector('[data-act="save"]').addEventListener('click', () => {
      const text = ta.value.trim();
      if (!text) { close(); return; }
      if (n) S.updateNote(n.id, { text, color });
      else { S.addNote({ text, color }); buzz(20); toast('Note stuck! 📌'); }
      close();
    });
    body.querySelector('[data-act="del"]')?.addEventListener('click', () => {
      S.deleteNote(n.id);
      close();
      toast('Note removed');
    });
  });
}
