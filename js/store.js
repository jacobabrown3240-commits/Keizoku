// All app state lives in localStorage under one key. Everything stays on the device.
import { today, addDays } from './dates.js';

const KEY = 'keizoku:v1';
export const XP_PER_CHECK = 10;

const DEFAULT = () => ({
  habits: [
    { id: uid(), name: 'Drink water', emoji: '💧', color: '#1cb0f6', createdAt: today() },
    { id: uid(), name: 'Read 10 pages', emoji: '📚', color: '#ce82ff', createdAt: today() },
    { id: uid(), name: 'Move your body', emoji: '🏃', color: '#ff9600', createdAt: today() },
  ],
  done: {},   // { [habitId]: { [dateKey]: true } }
  notes: [],  // [{ id, text, color, tilt, createdAt, updatedAt }]
});

let state = load();
const listeners = new Set();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULT(), ...JSON.parse(raw) };
  } catch { /* storage unavailable or corrupt: start fresh */ }
  return DEFAULT();
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
  listeners.forEach((fn) => fn(state));
}

export function uid() {
  return Math.random().toString(36).slice(2, 10);
}

export const getState = () => state;
export const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));

// ---- habits ----

export function addHabit({ name, emoji, color }) {
  state.habits.push({ id: uid(), name, emoji, color, createdAt: today() });
  save();
}

export function updateHabit(id, patch) {
  const h = state.habits.find((x) => x.id === id);
  if (h) Object.assign(h, patch);
  save();
}

export function deleteHabit(id) {
  state.habits = state.habits.filter((h) => h.id !== id);
  delete state.done[id];
  save();
}

export function isDone(id, key = today()) {
  return !!state.done[id]?.[key];
}

export function toggleDone(id, key = today()) {
  const map = (state.done[id] ||= {});
  if (map[key]) delete map[key];
  else map[key] = true;
  save();
  return !!map[key];
}

// Current streak: consecutive done days ending today. If today isn't done yet the
// streak is still alive from yesterday (Duolingo-style "don't lose it!").
export function streakOf(id) {
  const map = state.done[id] || {};
  let day = map[today()] ? today() : addDays(today(), -1);
  let n = 0;
  while (map[day]) { n++; day = addDays(day, -1); }
  return n;
}

export function bestStreakOf(id) {
  const keys = Object.keys(state.done[id] || {}).sort();
  let best = 0, run = 0, prev = null;
  for (const k of keys) {
    run = prev && addDays(prev, 1) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return best;
}

export function totalDone(id) {
  return Object.keys(state.done[id] || {}).length;
}

export function dayProgress(key = today()) {
  const total = state.habits.length;
  const done = state.habits.filter((h) => isDone(h.id, key)).length;
  return { done, total, ratio: total ? done / total : 0 };
}

// Overall streak: consecutive days where at least one habit was checked.
export function overallStreak() {
  const any = (k) => state.habits.some((h) => isDone(h.id, k));
  let day = any(today()) ? today() : addDays(today(), -1);
  let n = 0;
  while (any(day)) { n++; day = addDays(day, -1); }
  return n;
}

export function totalXP() {
  return Object.values(state.done).reduce((s, m) => s + Object.keys(m).length, 0) * XP_PER_CHECK;
}

export function levelOf(xp) {
  // Each level needs 100 more XP than the last: 100, 200, 300...
  let level = 1, need = 100, rest = xp;
  while (rest >= need) { rest -= need; level++; need += 100; }
  return { level, into: rest, need };
}

// ---- notes ----

export function addNote({ text, color }) {
  const note = { id: uid(), text, color, tilt: +(Math.random() * 6 - 3).toFixed(1), createdAt: Date.now(), updatedAt: Date.now() };
  state.notes.unshift(note);
  save();
  return note;
}

export function updateNote(id, patch) {
  const n = state.notes.find((x) => x.id === id);
  if (n) Object.assign(n, patch, { updatedAt: Date.now() });
  save();
}

export function deleteNote(id) {
  state.notes = state.notes.filter((n) => n.id !== id);
  save();
}

// ---- backup ----

export function exportJSON() {
  return JSON.stringify(state, null, 2);
}

export function importJSON(text) {
  const data = JSON.parse(text);
  if (!Array.isArray(data.habits) || typeof data.done !== 'object') throw new Error('Not a Keizoku backup');
  state = { ...DEFAULT(), ...data };
  save();
}

export function resetAll() {
  state = { ...DEFAULT(), habits: [] };
  save();
}
