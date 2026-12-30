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
  debt: null, // { name, start, startDate, monthly, promoEnd, entries: [{ id, type, amount, date, note, plan }], plan }, amounts in cents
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

// Apply check-ins made from the Android widget: [{ id, date, done }].
export function applyChanges(changes) {
  for (const { id, date, done } of changes) {
    if (!state.habits.some((h) => h.id === id)) continue;
    const map = (state.done[id] ||= {});
    if (done) map[date] = true;
    else delete map[date];
  }
  if (changes.length) save();
}

// Streak rules: one missed day between check-ins is a "grace day". It keeps the
// streak alive but isn't counted. Two misses in a row end the streak. Today
// doesn't count as missed until it's over (Duolingo-style "don't lose it!").
function streakFrom(isOn) {
  let day = today();
  if (!isOn(day)) day = addDays(day, -1);
  let n = 0, misses = 0;
  for (; misses < 2; day = addDays(day, -1)) {
    if (isOn(day)) { n++; misses = 0; } else misses++;
  }
  return n;
}

// True when yesterday was missed but the streak is still alive: today must be done.
function onGraceFrom(isOn) {
  const y = addDays(today(), -1);
  return !isOn(today()) && !isOn(y) && isOn(addDays(y, -1));
}

// A missed past day that bridges two check-ins (or bridges to today, still pending).
function isGraceDayFrom(isOn, key) {
  if (isOn(key) || key >= today()) return false;
  const next = addDays(key, 1);
  return isOn(addDays(key, -1)) && (isOn(next) || next === today());
}

const doneFn = (id) => (k) => !!state.done[id]?.[k];
const anyFn = () => (k) => state.habits.some((h) => isDone(h.id, k));

export const streakOf = (id) => streakFrom(doneFn(id));
export const onGrace = (id) => onGraceFrom(doneFn(id));
export const isGraceDay = (id, key) => isGraceDayFrom(doneFn(id), key);

export function bestStreakOf(id) {
  const keys = Object.keys(state.done[id] || {}).sort();
  let best = 0, run = 0, prev = null;
  for (const k of keys) {
    run = prev && k <= addDays(prev, 2) ? run + 1 : 1;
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

// Overall streak: days where at least one habit was checked, same grace rule.
export const overallStreak = () => streakFrom(anyFn());
export const overallOnGrace = () => onGraceFrom(anyFn());
export const isOverallGraceDay = (key) => isGraceDayFrom(anyFn(), key);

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

// ---- debt ----

export function saveDebt(patch) {
  state.debt = { entries: [], ...state.debt, ...patch };
  save();
}

export function deleteDebt() {
  state.debt = null;
  save();
}

// Adds the entry, or updates it when `id` matches an existing one.
export function saveEntry({ id, ...entry }) {
  const old = id && state.debt.entries.find((e) => e.id === id);
  if (old) Object.assign(old, entry);
  else state.debt.entries.push({ id: uid(), ...entry });
  save();
}

export function addEntries(list) {
  state.debt.entries.push(...list.map((e) => ({ id: uid(), ...e })));
  save();
}

// Replaces the whole debt with one loaded from a plan file.
export function loadDebt(debt) {
  state.debt = { ...debt, entries: debt.entries.map((e) => ({ id: uid(), ...e })) };
  save();
}

// Deleting a scheduled payment also removes the interest logged with it.
export function deleteEntry(id) {
  const gone = state.debt.entries.find((e) => e.id === id);
  const both = gone?.type === 'payment' && gone.plan;
  state.debt.entries = state.debt.entries.filter((e) => e.id !== id && !(both && e.plan === gone.plan));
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
