// Works out which allergens a recipe carries, from allergens.json. It has to recognise every word of every ingredient, so
// a new food can't slip through: the build stops until someone has said what's in it.
import { readFileSync } from 'node:fs';

const data = JSON.parse(readFileSync(new URL('../allergens.json', import.meta.url)));
export const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
const stem = (w) => w.replace(/ies$/, 'y').replace(/oes$/, 'o').replace(/ves$/, 'f').replace(/([^s])s$/, '$1');
const stems = (s) => plain(s).split(' ').map(stem).join(' ');
const phrases = [...Object.entries(data.contains).flatMap(([codes, l]) => l.map((p) => [stems(p), codes.split(' '), p])), ...data.safePhrases.map((p) => [stems(p), [], p])].sort((a, b) => b[0].length - a[0].length);
const safe = new Set(data.safeWords.split(' ').map(stem));

/** 'dark soy sauce' → { codes: ['gluten', 'soya'], unknown: [] } */
export function contents(name) {
  let rest = ` ${stems(name.replace(/,? for .*/, ''))} `; // 'egg yolks, for the custard'
  const codes = new Set();
  for (const [p, c] of phrases) while (rest.includes(` ${p} `)) { rest = rest.replace(` ${p} `, ' | '); for (const x of c) codes.add(x); }
  return { codes: [...codes], unknown: rest.split(' ').filter((w) => w && w !== '|' && !safe.has(w)) };
}

export const ALLERGENS = ['gluten', 'milk', 'eggs', 'nuts', 'peanuts', 'sesame', 'soya', 'fish', 'crustaceans', 'molluscs', 'celery', 'mustard', 'sulphites', 'tomato', 'strawberry', 'pineapple'];
const FRESH = /\btomato(?:es)?\b/;
const TINNED = /tinned (?:chopped|plum)|tomato (?:pur|sauce|ketchup|frito)/;
/** Everything a recipe carries and which ingredient brings it: { gluten: 'soy sauce, flour' }. `bad` is told about anything it can't settle. */
export function allergensIn(r, bad) {
  const found = {};
  const add = (code, name) => { const short = name.replace(/\s*\(.*?\)/g, '').split(',')[0].trim(); const l = (found[code] ??= []); if (!l.includes(short)) l.push(short); };
  const names = [...r.ingredients.map((i) => i[1]), ...(r.also ?? [])];
  for (const name of names) {
    const { codes, unknown } = contents(name);
    for (const c of codes) add(c, name);
    if (unknown.length) bad(`allergens.json doesn't know "${unknown.join('", "')}" (in "${name}"). Add it under "contains" with what it brings, or to "safeWords" if that's nothing`);
  }
  // Raw tomato upsets some people who are fine with it cooked, so a recipe with fresh ones has to say which it is.
  const fresh = names.filter((n) => FRESH.test(n.toLowerCase()) && !TINNED.test(n.toLowerCase()));
  if (fresh.length && !['raw', 'cooked'].includes(r.tomato)) bad('has fresh tomatoes, so it needs "tomato": "raw" or "cooked" (raw if any get less than 15 minutes of real cooking)');
  if (r.tomato === 'raw') for (const n of fresh) add('tomato', n);
  if (r.swaps?.gluten === 'free' && found.gluten) bad(`says it's gluten free as written, but has ${found.gluten.join(', ')}`);
  if (r.swaps?.peanut === 'free' && found.peanuts) bad(`says it's peanut free as written, but has ${found.peanuts.join(', ')}`);
  // A vegetarian or plant-based recipe can only list these if it's optional or offers another choice.
  const never = r.diet.includes('plant-based') ? ['fish', 'crustaceans', 'molluscs', 'milk', 'eggs'] : r.diet.includes('vegetarian') ? ['fish', 'crustaceans', 'molluscs'] : [];
  for (const n of names) if (!/optional| or |vegetarian|dark chocolate/.test(n) && contents(n).codes.some((c) => never.includes(c))) bad(`is marked ${r.diet.at(-1)} but has "${n}"`);
  return Object.fromEntries(ALLERGENS.filter((a) => found[a]).map((a) => [a, found[a].join(', ')]));
}
