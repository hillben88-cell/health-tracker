// Allergies and foods to avoid. Chosen once in Settings, then left out of everything Dollop suggests: see suits() in data.js.
// Each person's own are in state.avoid, { gluten: 1 }. Someone they plan with has theirs on the table, and only shared meals have to suit both.
import { state } from './core.js';
import { ALLERGENS, avoided, freeOf } from './data.js';
import { others } from './table.js';

const and = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] ?? '');
/** 'nuts, sesame and raw tomato' */
export const sayFoods = (keys) => and(keys.map((k) => ALLERGENS[k][1]));
/** Everyone who's sharing and has something they avoid: [{ name, keys }] */
export const theirs = () => others().map((w) => ({ name: w.name, keys: (state.who[w.id].avoid ?? []).filter((k) => ALLERGENS[k]) })).filter((w) => w.keys.length);
/** Would everyone who's sharing be able to eat it? */
export const suitsThem = (r) => theirs().every((w) => freeOf(r, w.keys));
/** For Dollop to choose something itself, it has to be sure. It can't check one of their own recipes. */
export const sure = (r, both) => !(r.mine && (avoided().length || (both && theirs().length))) && freeOf(r, avoided()) && (!both || suitsThem(r));

const SWAP = { gluten: 0, onion: 1, peanuts: 2, lactose: 3 }; // which note in r.swaps says how to do without it
/** What's in it that one of them avoids: [{ key, food: 'raw tomato', from: 'cherry tomatoes', who: 'you', swap: 'Use gluten-free flour.', easy }]. easy: it's fine once that's left out. */
export function clashes(r, { me = true, them = true } = {}) {
  if (!r.contains) return [];
  const people = [...(me ? [{ name: 'you', keys: avoided() }] : []), ...(them ? theirs() : [])];
  return Object.keys(ALLERGENS).flatMap((key) => {
    const who = people.filter((p) => p.keys.includes(key) && r.contains[key]).map((p) => p.name);
    if (!who.length || (key === 'lactose' && people.every((p) => !p.keys.includes('lactose') || p.keys.includes('milk')))) return [];
    const swap = r.swaps?.[SWAP[key]];
    return [{ key, food: ALLERGENS[key][1], from: r.contains[key], who: and(who), swap: swap && swap !== 'free' ? swap : '', easy: key === 'onion' && Boolean(swap) }];
  });
}
/** In a few words, for a card or a planned meal: 'Has nuts and sesame', or 'Has raw tomato, not for Sam'. */
export function short(r, people) {
  const l = clashes(r, people).filter((c) => !c.easy);
  if (!l.length) return '';
  return [...new Set(l.map((c) => c.who))].map((who) => `Has ${and(l.filter((c) => c.who === who).map((c) => c.food))}${who === 'you' ? '' : `, not for ${who.replace(/^you and /, 'you or ')}`}`).join('. ');
}
