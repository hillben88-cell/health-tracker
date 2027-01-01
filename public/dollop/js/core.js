// Shared basics: safe HTML, saved state, dates.

const ENT = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ENT[c]);

/** Markup that has already been made safe. Everything else put into html`` is escaped. */
class Markup {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}
export const raw = (s) => new Markup(s);
const piece = (v) => (v == null || v === false || v === true ? '' : Array.isArray(v) ? v.map(piece).join('') : v instanceof Markup ? v.s : esc(v));
export const html = (strings, ...values) => new Markup(strings.reduce((out, s, i) => out + piece(values[i - 1]) + s));

// ------------------------------------------------------------------ what this phone remembers
const KEY = 'dollop:v1';
const blank = () => ({ saved: {}, cooked: {}, notes: {}, mine: {}, photoAt: {}, draft: null, serves: {}, plan: {}, shop: { recipes: [], extra: [], done: {} }, recent: [], cooking: null, timers: [], hints: {}, tonight: {}, fridge: [], stock: {}, training: {}, days: {}, usual: {}, avoid: {}, pizza: null, table: null, shared: {}, who: {}, together: { dishes: [], day: '', at: '19:00', done: {}, late: 0 }, settings: { hideCalories: false, both: { dinner: true }, many: { breakfast: 1, lunch: 1, dinner: 2 } } }); // settings aren't synced: each device has its own
const load = () => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}');
    const b = blank();
    return { ...b, ...s, shop: { ...b.shop, ...s.shop }, together: { ...b.together, ...s.together }, settings: { ...b.settings, ...s.settings } };
  } catch {
    return blank();
  }
};
export const state = load();
/** Back to an empty kitchen, apart from this device's settings. Changed in place, as screens hold on to parts of it. */
export function forget() {
  const { settings, hints } = state;
  for (const k of Object.keys(state)) delete state[k];
  Object.assign(state, blank(), { settings, hints });
  save();
}
const listeners = new Set();
export const onSave = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
let first = () => {};
/** Something to put right each time, just before it's saved. */
export const beforeSave = (fn) => { first = fn; };
let warned = false;
export function save() {
  first();
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    if (!warned) document.dispatchEvent(new CustomEvent('dollop:toast', { detail: 'Your phone won’t let Dollop save right now. Check you’re not in a private tab.' }));
    warned = true;
  }
  for (const fn of listeners) fn();
}
// Another tab changed something: pick it up rather than overwriting it later.
addEventListener('storage', (e) => {
  if (e.key !== KEY) return;
  Object.assign(state, load());
  for (const fn of listeners) fn();
});

// ------------------------------------------------------------------ dates (always the phone's own calendar)
const two = (n) => String(n).padStart(2, '0');
export const iso = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const fromIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const monday = (d) => addDays(d, -((d.getDay() + 6) % 7));
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const dayName = (s) => {
  const gap = Math.round((fromIso(s) - fromIso(iso())) / 864e5);
  return gap === 0 ? 'Today' : gap === 1 ? 'Tomorrow' : gap === -1 ? 'Yesterday' : DAYS[fromIso(s).getDay()];
};
export const shortDate = (s) => { const d = fromIso(s); return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`; };

/** Portions of a planned meal that they'll eat themselves. `serves` is how many get cooked, which can be 0 for leftovers. `frozen` means it was cooked before and comes out of the freezer. */
export const eats = (p) => p.eat ?? 1;
/** 1.5 → '1½' */
export const halves = (n) => (n % 1 ? `${Math.floor(n) || ''}½` : String(n));
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const duration = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} hr${min >= 120 ? 's' : ''}${min % 60 ? ` ${min % 60}` : ''}`);
