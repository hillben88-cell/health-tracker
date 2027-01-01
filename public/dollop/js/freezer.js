// What freezes well, how much of the tray it fills, and what's left to add on the night.
import { state, iso, fromIso, addDays, eats, shortDate, plural } from './core.js';
import { matching, recipe, family } from './data.js';
import { ours } from './table.js';

export const GROUPS = { soup: 'Soups', curry: 'Curries', stew: 'Stews and chillies', sauce: 'Sauces', bake: 'Bakes', loose: 'Everything else' };

const CARB = /\b(rice|peas|naan|chapatis|flatbreads?|bread|rye|stale|pasta|vermicelli|noodles|tortillas|mash|potatoes|couscous|polenta|spaghetti|rigatoni|tagliatelle|penne|pizza|dough|and|or)\b|,/g;
/** Nothing to add but the rice, pasta or bread. */
export const justCarb = (r) => Boolean(r.freeze) && !r.freeze.add.replace(CARB, '').trim();

/** Everything that freezes well (and passes ok, if there is one), the least work on the night first. */
export const freezable = (ok = () => true) => matching((r) => r.freeze && ok(r)).sort((a, b) => justCarb(b) - justCarb(a) || a.time - b.time);

// ------------------------------------------------------------------ what's in there
// state.stock: { key: { id, n: portions, at: the day it was frozen } }, one for each time something's put in.
const KEEPS = 90; // days, as the recipes say
const SOON = 70; // when to start suggesting it
const age = (at) => Math.round((fromIso(iso()) - fromIso(at)) / 864e5);
/** Every batch, or every batch of one recipe, oldest first. */
export const batches = (id) => Object.entries(state.stock).map(([key, b]) => ({ key, ...b })).filter((b) => b.n > 0 && (!id || b.id === id)).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
/** Portions of a planned meal that come out of the freezer. */
export const taking = (p) => p.out ?? Math.max(1, Math.ceil(eats(p)));
/** Portions in there, and how many of them are spoken for by the plan. */
export const total = (id) => batches(id).reduce((n, b) => n + b.n, 0);
export const spoken = (id) => Object.values(state.plan).flat().filter((p) => p.id === id && p.frozen && !p.used && ours(p)).reduce((n, p) => n + taking(p), 0);
/** How many are left to plan. Below 0 means more are planned than are in there. */
export const left = (id) => total(id) - spoken(id);
export function store(id, n, at = iso()) { state.stock[`${id.slice(0, 44)}-${Date.now().toString(36)}`] = { id, n, at }; }
/** Take some out, oldest first. */
export function take(id, n) {
  for (const b of batches(id)) {
    const now = Math.min(n, b.n);
    if (b.n === now) delete state.stock[b.key]; else state.stock[b.key] = { id, n: b.n - now, at: b.at };
    n -= now;
    if (n <= 0) return;
  }
}
/** Put one back with the newest of them. */
export function putBack(id, n = 1) { const b = batches(id).at(-1); if (b) state.stock[b.key] = { id, n: b.n + n, at: b.at }; else store(id, n); }
/** What was planned from the freezer before today has been eaten, so count it out. Each meal is only counted once. */
export function settle() {
  let any = false;
  for (const d of Object.keys(state.plan).sort()) {
    if (d >= iso()) continue;
    for (const p of state.plan[d]) if (p.frozen && !p.used) { if (ours(p)) take(p.id, taking(p)); p.used = true; any = true; }
  }
  return any;
}
/** What's in there, oldest first: [{ r, n, left, at, soon }]. Only recipes with some left to plan, unless all. */
export function stocked({ ok = () => true, all = false } = {}) {
  const ids = [...new Set(batches().map((b) => b.id))];
  return ids.map((id) => { const [first] = batches(id); return { r: recipe(id), n: total(id), left: left(id), at: first.at, soon: age(first.at) >= SOON }; }).filter((s) => s.r?.freeze && ok(s.r) && (all || s.left > 0));
}
export const bestBy = (at) => shortDate(iso(addDays(fromIso(at), KEEPS)));
/** '3 left, frozen 12 Jan' */
export const sayStock = (s) => `${s.left} left, ${s.soon ? `best by ${bestBy(s.at)}` : `frozen ${shortDate(s.at)}`}`;
export const portions = (n) => plural(n, 'portion');

/** Everything that freezes, but with what's likely to be in there at the top: what they've put in, then what they've cooked, or planned to, latest first. */
export function inFreezer(ok) {
  const kept = stocked({ ok }).map((s) => s.r);
  const when = Object.fromEntries(Object.entries(state.cooked).map(([id, l]) => [id, l.at(-1) ?? '']));
  for (const [d, l] of Object.entries(state.plan)) if (d <= iso()) for (const p of l) if (p.serves && !(when[p.id] >= d)) when[p.id] = d;
  const made = [...kept, ...Object.keys(when).filter((id) => when[id] && !batches(id).length).sort((a, b) => (when[b] > when[a] ? 1 : -1)).map(recipe).filter((r) => r?.freeze && (!ok || ok(r)))];
  return [made, freezable(ok).filter((r) => !made.some((m) => family(m) === family(r)))];
}

/** How to fill a silicone tray with it. A portion of 200 ml goes in a 250 ml cube, one each. */
export function cubes({ as, ml }, serves) {
  if (as === 'loose') return 'No need for the tray. Spread them out on a baking sheet so they don’t stick together, then bag them once they’re solid.';
  if (as === 'bake') return 'A 2-cup cube (500 ml) holds one portion.';
  const [cup, size, each, say] = ml <= 150 ? ['½-cup', 125, 1, 'one each'] : ml <= 275 ? ['1-cup', 250, 1, 'one each'] : ml < 440 ? ['1-cup', 250, 1.5, 'three between two'] : ['2-cup', 500, 1, 'one each'];
  const n = Math.ceil(serves * each);
  return `About ${n} × ${cup} cube${n > 1 ? 's' : ''} (${size} ml)${serves > 1 ? `, ${say}` : ''}.`;
}
