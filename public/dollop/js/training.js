// How hard each day's training is, so the plan can suit it. Triline can send it, or it can be marked by hand.
import { state, iso, fromIso, addDays, duration } from './core.js';
import { recipe } from './data.js';

export const LEVELS = ['Rest day', 'Easy day', 'Big day'];
const next = (d) => iso(addDays(fromIso(d), 1));
/** Shown once Triline has sent something, or they've switched it on in Settings. */
export const on = () => state.settings.training ?? Object.keys(state.training).length > 0;
/** 0 rest, 1 easy, 2 big, 3 huge, or null if nobody's said. What's marked by hand comes before what Triline says. */
export const level = (d) => (on() ? state.days[d]?.l ?? state.training[d]?.l ?? null : null);
/** What Triline has down for the day: [[title, minutes]] */
export const sessions = (d) => (on() ? state.training[d]?.s ?? [] : []);
export const said = (l, some) => (l == null ? '' : l >= 3 ? 'Huge day' : l === 0 && some ? LEVELS[1] : LEVELS[l]);
export const dayIs = (d) => said(level(d), state.days[d]?.l == null && sessions(d).length);
export const doing = (d) => sessions(d).map(([title, mins]) => `${title}${mins ? `, ${duration(mins)}` : ''}`).join(' · ');
export const big = (l) => l >= 2;
/** Mark a day by hand. null goes back to what Triline says. */
export function mark(d, l) { if (l == null) delete state.days[d]; else state.days[d] = { l }; }

/** How badly a recipe suits the day, 0 being spot on: carbs the night before something big, carbs and protein after it, and plenty of fibre on a quiet day. */
export function misfit(r, d, when = 'dinner') {
  const today = level(d);
  const after = level(next(d));
  let n = 0;
  if (when === 'dinner' && big(after)) n += r.carbs < 45 ? 6 : r.carbs < 60 ? 3 : 0;
  if (big(today)) n += (r.carbs < 50 ? 3 : 0) + (when !== 'breakfast' && r.protein < 30 ? 2 : 0);
  else if (today != null && !big(after)) n += (r.protein < 25 ? 1 : 0) + (r.fibre < 8 ? 1.5 : 0);
  return n;
}

/** A word about dinner the night before something big. */
export function hint(d, dinners) {
  if (!big(level(next(d)))) return '';
  const carbs = dinners.map((p) => recipe(p.id).carbs).filter((c) => c >= 0);
  const what = said(level(next(d))).toLowerCase();
  if (!dinners.length) return `A ${what} tomorrow, so plan plenty of carbs tonight.`;
  if (!carbs.length) return '';
  return carbs.reduce((a, b) => a + b, 0) >= 60 ? `Good carbs tonight, ready for a ${what} tomorrow.` : `A ${what} tomorrow. Have some extra rice, bread or potatoes tonight.`;
}
