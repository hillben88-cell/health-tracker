// Works out which allergens a recipe carries, from allergens.json. It has to recognise every word of every ingredient, so
// a new food can't slip through: the build stops until someone has said what's in it.
import { readFileSync } from 'node:fs';

const data = JSON.parse(readFileSync(new URL('../allergens.json', import.meta.url)));
export const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
const stem = (w) => w.replace(/ies$/, 'y').replace(/oes$/, 'o').replace(/ves$/, 'f').replace(/([^s])s$/, '$1');
const stems = (s) => plain(s).split(' ').map(stem).join(' ');
const phrases = [...Object.entries(data.contains).flatMap(([codes, l]) => l.map((p) => [stems(p), codes.split(' '), p])), ...data.safePhrases.map((p) => [stems(p), [], p])].sort((a, b) => b[0].length - a[0].length);
// Mature hard cheeses have next to no lactose left (about 0.1 g in 100 g). Everything else with milk in it counts.
const HARD = new Set(['parmesan', 'pecorino', 'pecorino romano', 'cheddar', 'gruyere', 'manchego', 'kefalotyri', 'vegetarian hard cheese', 'vegetarian italian style hard cheese'].map(stems));
const safe = new Set(data.safeWords.split(' ').map(stem));

/** 'dark soy sauce' → { codes: ['gluten', 'soya'], unknown: [] } */
export function contents(name) {
  let rest = ` ${stems(name.replace(/,? for .*/, ''))} `; // 'egg yolks, for the custard'
  const gf = rest.includes(' gluten free '); rest = rest.replace(' gluten free ', ' '); // 'gluten-free pork sausages'
  const codes = new Set();
  for (const [p, c] of phrases) while (rest.includes(` ${p} `)) { rest = rest.replace(` ${p} `, ' | '); for (const x of c) codes.add(x); if (c.includes('milk') && !HARD.has(p)) codes.add('lactose'); }
  if (gf) codes.delete('gluten');
  return { codes: [...codes], unknown: rest.split(' ').filter((w) => w && w !== '|' && !safe.has(w)) };
}

export const ALLERGENS = ['gluten', 'milk', 'lactose', 'eggs', 'nuts', 'peanuts', 'sesame', 'soya', 'fish', 'crustaceans', 'molluscs', 'celery', 'mustard', 'sulphites', 'onion', 'tomato', 'strawberry', 'pineapple'];
const FRESH = /\btomato(?:es)?\b/;
const TINNED = /tinned (?:chopped|plum)|tomato (?:pur|sauce|ketchup|frito)/;
/** Everything a recipe carries and which ingredient brings it: { gluten: 'soy sauce, flour' }. `bad` is told about anything it can't settle. */
export function allergensIn(r, bad) {
  const found = {};
  const add = (code, name) => { const short = name.replace(/\s*\(.*?\)/g, '').replace(/^level scoops of /, '').split(',')[0].trim(); const l = (found[code] ??= []); if (!l.includes(short)) l.push(short); };
  const names = [...r.ingredients.map((i) => i[1]), ...(r.also ?? [])];
  for (const name of names) {
    const { codes, unknown } = contents(name);
    for (const c of codes) add(c, name);
    if (ONION.test(plain(name)) || PASTE.test(plain(name))) add('onion', name);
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

// What to buy instead, for anything with lactose in it. First match wins. Fresh cheeses that make the dish (paneer, halloumi,
// ricotta, blue…) aren't here, so those recipes say no. [what to look for, what to call it, 'version', 'check' the label or 'use' that]
const INSTEAD = [
  [/feta/, 'feta', 'version'], [/evaporated|clotted|goats? cheese|queso|reblochon|camembert|ricotta|halloumi|paneer|mascarpone|blue cheese|stilton/, null],
  [/puff pastry/, 'puff pastry', 'check'], [/brioche|burger bun/, 'buns', 'check'], [/amaretti/, 'amaretti', 'check'], [/meatball/, 'meatballs', 'check'], [/quorn/, 'vegan Quorn', 'use'],
  [/chorizo/, 'chorizo', 'check'], [/smoked sausage|kielbasa/, 'smoked sausage', 'check'], [/chocolate/, 'chocolate', 'check'], [/horseradish/, 'horseradish', 'check'],
  [/ice cream/, 'ice cream', 'version'], [/custard/, 'custard', 'version'], [/cream cheese/, 'cream cheese', 'version'], [/mozzarella/, 'mozzarella', 'version'],
  [/creme fraiche/, 'crème fraîche', 'version'], [/soured cream/, 'soured cream', 'version'], [/yoghurt|kefir/, 'yoghurt', 'version'], [/buttermilk/, 'yoghurt in place of the buttermilk', 'version'], [/cream/, 'cream', 'version'], [/milk/, 'milk', 'version'], [/butter/, 'butter', 'version'], [/ghee/, 'oil', 'use'],
];
const list = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
/** 'free', a sentence saying what to buy instead, or '' if the dairy is what makes the dish. */
export function withoutLactose(r) {
  const names = [...r.ingredients.map((i) => i[1]), ...(r.also ?? [])].filter((n) => contents(n).codes.includes('lactose'));
  if (!names.length) return 'free';
  const swap = { version: new Set(), check: new Set(), use: new Set() }; const leave = new Set(); const go = new Set();
  for (const name of names) {
    const short = name.replace(/\s*\(.*?\)/g, '').split(',')[0].trim();
    const choices = short.split(' or ');
    const other = !/meatball/.test(short) && choices.length > 1 && choices.find((c) => !contents(c).codes.includes('lactose'));
    if (other) { go.add(other.replace(/^\d.*? (?=[a-z])/, '')); continue; }
    if (/optional/.test(name)) { leave.add(short); continue; }
    const hit = INSTEAD.find(([re]) => re.test(plain(short)));
    if (!hit?.[1]) return '';
    swap[hit[2]].add(hit[1]);
  }
  const say = [];
  if (swap.version.size) say.push(`Use lactose-free or plant-based ${list([...swap.version])}.`);
  if (go.size) say.push(`Go for the ${list([...go])}.`);
  if (swap.use.size) say.push(`Use ${list([...swap.use])}${swap.use.has('oil') ? ' instead of ghee' : ''}.`);
  if (leave.size) say.push(`Leave out the ${list([...leave])}.`);
  if (swap.check.size) say.push(`${say.length ? 'Check' : 'Yes, but check'} the label on the ${list([...swap.check])} for milk.`);
  return say.join(' ');
}

// Onion, and the rest of its family except garlic. PASTE is shop-bought things nearly always made with it, LABEL is things that often are.
const KINDS = [['spring onion', /spring onion/], ['shallot', /shallot/], ['leek', /\bleek/], ['chive', /\bchive/], ['granules', /onion granules/], ['onion', /(?<!spring )\bonions?\b(?! granules)/]];
const ONION = /onion|shallot|\bleek|\bchive/;
const PASTE = /(?:red|green|massaman|panang) curry paste|kimchi/;
const LABEL = /stock|sausage|kielbasa|meatball|curry powder|curry masala|sambar powder|tandoori masala|spice mix|achiote|adobo|chutney|hummus|worcestershire|brown sauce|tonkatsu|ketchup|gochujang|crispy chilli oil|hot sauce|black pudding|morcilla|(?:plant based|vegetarian) (?:mince|bacon|chicken)/;
/** 'free', a sentence saying how to leave it out and what to check, or '' if the dish needs it. The recipe's own note is `swaps.onion`. */
export function withoutOnion(r, bad) {
  const say = r.swaps?.onion ?? '';
  const names = [...r.ingredients.map((i) => i[1]), ...(r.also ?? [])];
  const own = names.filter((n) => ONION.test(plain(n)));
  if (say === 'free' && own.length) bad(`says it has no onion, but has "${own.join('", "')}"`);
  if (!say) return '';
  if (say !== 'free') {
    if (/no version/i.test(say)) bad('"onion" should be null if the dish needs it, as a sentence puts it in the filter');
    for (const [kind, re] of KINDS) if (own.some((n) => re.test(plain(n)) && !/ or /.test(n)) && !plain(say).includes(kind) && !/bed of|both onions/.test(say)) bad(`the "onion" note doesn't say what to do about the ${kind}`);
  }
  const told = plain(say.split(/check/i).slice(1).join(' '));
  const buy = new Set(); const check = new Set();
  for (const n of names) {
    const short = n.replace(/\s*\(.*?\)/g, '').split(',')[0].split(' or ').find((c) => PASTE.test(plain(c)) || LABEL.test(plain(c)))?.trim();
    if (!short || ONION.test(plain(n))) continue;
    if (PASTE.test(plain(short))) { if (!/kimchi/.test(plain(say))) buy.add(/kimchi/.test(plain(short)) ? 'kimchi' : 'curry paste'); }
    else { const item = /stock/.test(short) ? 'stock' : short.replace(/^(?:good|light|cooked|medium|roasted) /, '').replace(/^tonkatsu$/, 'tonkatsu sauce'); if (!told.includes(plain(item).split(' ').at(-1).replace(/s$/, ''))) check.add(item); }
  }
  const out = say === 'free' ? [] : [say];
  if (buy.size) out.push(`Look for ${list([...buy])} made without onion or shallot, as most have it.`);
  if (check.size) out.push(`${out.length ? 'Check' : 'None is added, but check'} the label on the ${list([...check])}.`);
  return out.join(' ') || 'free';
}

const ANIMAL = ['fish', 'crustaceans', 'molluscs', 'milk', 'eggs'];
/** For a plant-based recipe: 'free', or a sentence saying which of its options keeps it that way. '' for every other recipe. */
export function staysPlantBased(r) {
  if (!r.diet.includes('plant-based')) return '';
  const animal = (t) => !/\b(?:vegan|plant based|meat free)\b/.test(plain(t)) && (/\b(?:honey|chicken|beef|lamb|pork|bacon)\b/.test(plain(t)) || contents(t).codes.some((c) => ANIMAL.includes(c)));
  const go = new Set(); const leave = new Set(); const check = new Set();
  for (const name of [...r.ingredients.map((i) => i[1]), ...(r.also ?? [])]) {
    const short = name.replace(/\s*\(.*?\)/g, '').split(',')[0].trim();
    const choices = short.split(' or ');
    if (!choices.some(animal)) continue;
    if (/chocolate/.test(plain(short))) check.add('chocolate');
    else if (/optional/.test(name)) leave.add(short);
    else if (choices.length > 1 && !animal(choices.at(-1))) go.add(choices.at(-1).replace(/^\d\S* (?:(?:tsp|tbsp|g|ml) )?/, ''));
    else throw new Error(`${r.title} is marked plant-based, but has "${name}" with nothing plant-based to use instead`);
  }
  const say = [];
  if (go.size) say.push(`Yes, with the ${list([...go])}.`);
  if (leave.size) say.push(`${say.length ? 'Leave' : 'Yes, if you leave'} out the ${list([...leave])}.`);
  if (check.size) say.push(`${say.length ? 'Check' : 'Yes, but check'} the label on the ${list([...check])} for milk.`);
  return say.join(' ') || 'free';
}
