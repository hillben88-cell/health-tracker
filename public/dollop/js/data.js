// The recipes, and everything worked out from them: scaling, timers, search, the shopping list.
import { state } from './core.js';

export let RECIPES = [];
const byId = new Map();
/** What a collection or skill shows at the top: its cover dish, or its own colour when the photo isn't one of our recipes. */
export const heading = (c) => recipe(c.cover) ?? { id: c.cover, colour: c.colour, dark: true };
export const recipe = (id) => byId.get(id);
/** The techniques on the Skills pages: { sear: { name, short, line, how, cover, notes } } */
export let SKILLS = {};
export let WHYS = {};

export async function loadRecipes() {
  const res = await fetch('data/recipes.json');
  if (!res.ok) throw new Error(`recipes: ${res.status}`);
  const data = await res.json();
  CORE = data.recipes;
  VERSIONS = data.versions ?? [];
  SKILLS = data.skills;
  WHYS = data.whys;
  const home = {};
  for (const [key, s] of Object.entries(SKILLS)) for (const w of s.notes) home[w] = key;
  for (const r of [...CORE, ...VERSIONS]) prepare(r, home);
  for (const v of VERSIONS) { const r = CORE.find((x) => x.id === v.of); v.kinds = (r.kinds ??= [r]); r.kinds.push(v); }
  setMine([]);
  return RECIPES;
}
let CORE = [];
let VERSIONS = []; // the same dish with something else in it: Chicken Ruby, from Paneer Ruby
/** A dish and its versions share one set of notes and one number of servings. */
export const family = (r) => r.of ?? r.id;
/** Is it free of all of these? Their own recipes can't be checked, so they're never ruled out here. Onion only counts when there's no doing without it. */
export const freeOf = (r, keys) => r.mine || keys.every((k) => (k === 'onion' ? r.swaps[1] : !r.contains[k]));
/** What they've said in Settings that they avoid. */
export const avoided = () => Object.keys(state.avoid).filter((k) => ALLERGENS[k]);
/** Can they eat it? Anything that suggests recipes has to ask this, or use matching(), which does. */
export const suits = (r) => freeOf(r, avoided());
/** The dish as it's written if that suits them, or else a version of it that does. */
export const orElse = (r) => (suits(r) ? r : r.kinds?.find(suits));
/** One card for each dish: as it's written if that passes, or else the first version of it that does. `ok` is for lists that show everything. */
export const matching = (test, list = RECIPES, ok = suits) => list.map((r) => (r.kinds ? r.kinds.find((k) => test(k) && ok(k)) : test(r) && ok(r) && r)).filter(Boolean);
function prepare(r, home = {}) {
  r.time = r.prep + r.cook;
  [r.kcal, r.protein, r.carbs, r.fat, r.fibre] = r.n ?? [NaN, NaN, NaN, NaN, NaN]; // one of your own may not say
  r.long = /overnight|days?|hrs?|1 hr/.test(r.ahead); // needs starting well before you cook
  r.dark = luminance(r.colour[1]) < 0.36;
  r.hay = { title: fold(r.title), about: fold([r.cuisine, r.course === 'sweet' ? 'pudding dessert' : '', r.freeze ? 'freezer freeze batch cooking' : '', ...(r.everyday ? ['everyday', ...r.everyday.map((m) => MEALS[m])] : []), ...r.diet, r.blurb].join(' ')), items: fold(r.ingredients.map((i) => i[2]).join(' ')) };
  r.skills = new Set(Object.values(r.why).map((w) => home[w]).filter(Boolean));
  for (const [step, w] of Object.entries(r.why)) r.why[step] = Array.isArray(w) ? w : [...WHYS[w], home[w]]; // [question, answer, skill]
}
/** Your own recipes, newest first, in front of the rest. */
export function setMine(list) {
  for (const r of list) prepare(r);
  RECIPES = [...list, ...CORE];
  byId.clear();
  for (const r of [...RECIPES, ...VERSIONS]) byId.set(r.id, r);
}

const luminance = (hex) => {
  const [r, g, b] = hex.slice(1).match(/../g).map((x) => { const v = parseInt(x, 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '').toLowerCase();

export const SKILL = ['Simple', 'A step up', 'Showpiece'];
export const MEALS = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Midweek dinner' }; // the Everyday meals section
export const COURSE = { main: 'Mains', snack: 'Bites and sides', sweet: 'Something sweet' };
/** Where a recipe's from, or which meal it's for if it isn't from anywhere. */
export const origin = (r) => (r.mine ? 'Your recipe' : r.cuisine || MEALS[r.everyday?.[0]] || '');

// ------------------------------------------------------------------ amounts
const FRACTIONS = [[0, ''], [0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾'], [1, '']];
const fraction = (v) => {
  const whole = Math.floor(v + 1e-9);
  const [near, sign] = FRACTIONS.reduce((a, b) => (Math.abs(b[0] - (v - whole)) < Math.abs(a[0] - (v - whole)) ? b : a));
  const n = near === 1 ? whole + 1 : whole;
  return `${n || (sign ? '' : 0)}${sign}`;
};
const trim = (v, dp) => String(Number(v.toFixed(dp)));
/** 1.3, 'kg', 0.5 → '650g'. f scales; at f = 1 the amount is exactly as the recipe gives it. */
export function amount(n, unit = '', f = 1) {
  if (!n) return unit;
  let v = n * f;
  if (unit === 'kg' || unit === 'l' || unit === 'g' || unit === 'ml') {
    const big = unit === 'kg' || unit === 'l' ? unit : unit === 'g' ? 'kg' : 'l';
    const small = big === 'kg' ? 'g' : 'ml';
    if (unit === big) v *= 1000;
    if (f !== 1) v = v >= 1000 ? Math.round(v / 50) * 50 : v >= 100 ? Math.round(v / 10) * 10 : v >= 20 ? Math.round(v / 5) * 5 : Math.max(1, Math.round(v));
    return v >= 1000 ? `${trim(v / 1000, 2)}${big === 'l' ? ' ' + (v === 1000 ? 'litre' : 'litres') : big}` : `${trim(v, 1)}${small}`;
  }
  if (/pinch|sheet/.test(unit)) { const k = Math.max(1, Math.round(v)); return `${k} ${k > 1 ? (unit.endsWith('pinch') ? unit + 'es' : unit + 's') : unit}`; }
  if (unit === 'tbsp' && v < 0.5) { v *= 3; unit = 'tsp'; }
  if (unit === 'tsp' && v >= 6 && f !== 1) { v /= 3; unit = 'tbsp'; }
  if (unit === 'tsp' && v < 0.2) return 'a pinch of';
  const text = v >= 10 && f !== 1 ? String(Math.round(v)) : fraction(v < 0.25 ? 0.25 : v);
  return unit ? `${text} ${unit}${unit === 'cup' && v > 1 ? 's' : ''}` : text;
}

const PAIRS = 'onion/onions shallot/shallots carrot/carrots egg/eggs lemon/lemons lime/limes orange/oranges clove/cloves chilli/chillies tomato/tomatoes potato/potatoes pepper/peppers aubergine/aubergines courgette/courgettes leek/leeks leaf/leaves sprig/sprigs stick/sticks bulb/bulbs yolk/yolks white/whites fillet/fillets breast/breasts thigh/thighs stalk/stalks pod/pods head/heads steak/steaks apple/apples pear/pears flatbread/flatbreads cucumber/cucumbers avocado/avocados banana/bananas mango/mangoes slice/slices leg/legs chop/chops sausage/sausages radish/radishes'.split(' ').map((p) => p.split('/'));
const ONE = new Map(PAIRS.map(([a, b]) => [b, a]));
const MANY = new Map(PAIRS);
/** Make a counted thing agree with its number: 1 'onions, chopped' → 'onion, chopped'. */
export function agree(name, n, unit = '') {
  if (unit || !n) return name;
  const map = n <= 1 ? ONE : MANY;
  const [head] = name.split(/,| or |\(/);
  const words = head.split(' ');
  const i = words.findLastIndex((w) => ONE.has(w) || MANY.has(w));
  if (i < 0 || !map.has(words[i])) return name;
  words[i] = map.get(words[i]);
  return words.join(' ') + name.slice(head.length);
}

const TOKEN = /\{(\d*\.?\d+)\s*([^}]*)\}((?: [a-z-]+){0,3})/g;
/** A method step as [text, isAmount] pieces, scaled. */
export function stepPieces(step, f) {
  const out = [];
  let at = 0;
  for (const m of step.matchAll(TOKEN)) {
    const n = Number(m[1]);
    const unit = m[2].trim();
    out.push([step.slice(at, m.index), false], [amount(n, unit, f), true], [f === 1 ? m[3] : agree(m[3], n * f, unit), false]);
    at = m.index + m[0].length;
  }
  out.push([step.slice(at), false]);
  return out.filter(([t]) => t);
}
export const plainStep = (step, f = 1) => stepPieces(step, f).map(([t]) => t).join('');

// ------------------------------------------------------------------ timers hiding in a step
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };
const TIME = /\b(?:(half an hour)|(\d+|an?|one|two|three|four|five) hours?(?: and| to \d+ hours?)?(?: (\d+) minutes?| (and a half))?|(\d+)(?: to (\d+)| or (\d+))? (minutes?|seconds?)(?: (\d+) seconds)?)\b/gi;
export function timers(step) {
  const out = [];
  for (const m of step.matchAll(TIME)) {
    const before = step.slice(Math.max(0, m.index - 22), m.index).toLowerCase();
    const after = step.slice(m.index + m[0].length, m.index + m[0].length + 14).toLowerCase();
    if (/(every|per|within|up to|lasts?|keeps?|last|another day|ahead|before|only) $/.test(before) || /^ (ahead|before|per|of the|earlier|or overnight|later)/.test(after)) continue;
    let s;
    let label;
    if (m[1]) { s = 1800; label = '30 min'; }
    else if (m[2]) {
      const h = Number(m[2]) || NUM[m[2].toLowerCase()];
      const min = m[3] ? Number(m[3]) : m[4] ? 30 : 0;
      s = h * 3600 + min * 60; label = `${h} hr${h > 1 ? 's' : ''}${min ? ` ${min} min` : ''}`;
    } else {
      const a = Number(m[5]);
      const b = Number(m[6] || m[7]) || 0;
      const sec = /^sec/i.test(m[8]);
      s = a * (sec ? 1 : 60) + (m[9] ? Number(m[9]) : 0);
      label = `${a}${b ? `–${b}` : ''} ${sec ? 'sec' : 'min'}${m[9] ? ` ${m[9]} sec` : ''}`;
    }
    if (s < 20 || s > 6 * 3600 || out.some((t) => t.s === s)) continue;
    out.push({ s, label, range: Boolean(m[6]) });
  }
  return out.slice(0, 3);
}
export const clock = (s) => { const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const x = String(Math.floor(s % 60)).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };

// ------------------------------------------------------------------ what's in a portion
/** In the order of r.m: [name, unit, a day's worth for an adult (UK labels)]. The first three have no target here: they're only there to look up. */
export const MICROS = [['Saturates', 'g'], ['Sugars', 'g'], ['Salt', 'g'], ['Calcium', 'mg', 800], ['Iron', 'mg', 14], ['Magnesium', 'mg', 375], ['Potassium', 'mg', 2000], ['Zinc', 'mg', 10], ['Vitamin A', 'µg', 800], ['Vitamin C', 'mg', 80], ['Vitamin D', 'µg', 5], ['Vitamin B12', 'µg', 2.5], ['Folate', 'µg', 200]];
/** Up to three vitamins or minerals a portion has at least 40% of the day's worth of, best first: 'iron, folate and vitamin C'. */
export function plentyOf(r) {
  const l = MICROS.map(([name, , day], i) => [name, day ? (r.m?.[i] ?? 0) / day : 0]).filter(([, v]) => v >= 0.4).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n]) => n.replace(/^[A-Z](?!12)/, (c) => c.toLowerCase()));
  return l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] ?? '';
}

// ------------------------------------------------------------------ search and filters
export const SAME = { eggplant: 'aubergine', cilantro: 'coriander', zucchini: 'courgette', shrimp: 'prawn', arugula: 'rocket', scallion: 'spring onion', garbanzo: 'chickpea', dessert: 'pudding', veggie: 'vegetarian', veg: 'vegetarian', vegan: 'plant-based', bbq: 'brisket', pasta: 'spaghetti|linguine|tagliatelle|pasta|macaroni|orecchiette|lasagne|trofie|bucatini', noodle: 'noodle|ramen|udon', noodles: 'noodle|ramen|udon', dal: 'dal|daal|lentil', dhal: 'dal|daal|lentil', daal: 'daal|dal|lentil', curry: 'curry|masala|korma|ruby|daal|madras|dal|josh|makhani|rendang|saag|dhansak|chettinad|moilee', soup: 'soup|ramen|broth|skink|chowder|tom yum|tom kha|gazpacho|borscht|harira|pho|congee|caldo', cake: 'cake|torte|brownie|madeleine|clafoutis', pizza: 'flatbread|focaccia|khachapuri', stew: 'stew|bourguignon|cassoulet|tagine|chilli|goulash|bigos|vin' };
export function score(r, q) {
  let total = 0;
  for (const word of fold(q).split(/\s+/).filter(Boolean)) {
    const key = word.length > 4 ? word.replace(/s$/, '') : word;
    const options = (SAME[word] ?? SAME[key] ?? key).split('|');
    let best = 0;
    for (const o of options) {
      const own = o === key ? 1 : 0.7;
      const at = r.hay.title.indexOf(o);
      if (at === 0 || (at > 0 && /\W/.test(r.hay.title[at - 1]))) best = Math.max(best, 10 * own);
      else if (at > 0 && o.length > 3) best = Math.max(best, 6 * own);
      if (new RegExp(`\\b${o.replace(/[^\w -]/g, '')}`).test(r.hay.about)) best = Math.max(best, 5 * own);
      if (new RegExp(`\\b${o.replace(/[^\w -]/g, '')}`).test(r.hay.items)) best = Math.max(best, 3 * own);
    }
    if (!best) return 0;
    total += best;
  }
  return total;
}

/** What Dollop checks its own recipes for: [name on the filter, name in a sentence]. Most are the UK's allergens (lupin, the 14th, isn't in any recipe).
    Onion covers its whole family but garlic, and is the only one that also shows recipes with a note on leaving it out. */
export const ALLERGENS = {
  gluten: ['Gluten', 'gluten'], milk: ['Milk', 'milk'], lactose: ['Lactose', 'lactose'], eggs: ['Eggs', 'eggs'], nuts: ['Nuts', 'nuts'], peanuts: ['Peanuts', 'peanuts'], sesame: ['Sesame', 'sesame'], soya: ['Soya', 'soya'],
  fish: ['Fish', 'fish'], crustaceans: ['Prawns and crab', 'prawns or crab'], molluscs: ['Mussels and squid', 'mussels or squid'], celery: ['Celery', 'celery'], mustard: ['Mustard', 'mustard'], sulphites: ['Sulphites', 'sulphites'], onion: ['Onion', 'onion'],
  tomato: ['Raw tomato', 'raw tomato'], strawberry: ['Strawberries', 'strawberries'], pineapple: ['Pineapple', 'pineapple'],
};
const has = (...ds) => (r) => ds.some((d) => r.diet.includes(d));
export const isPlant = has('plant-based');
/** Filter groups. any: a recipe needs one of the picks; all: every pick; one: only one can be picked. */
export const FILTERS = [
  { key: 'time', name: 'Ready in', pick: 'one', options: [['20', '20 min', (r) => r.time <= 20 && !r.long], ['30', '30 min', (r) => r.time <= 30 && !r.long], ['45', '45 min', (r) => r.time <= 45 && !r.long], ['60', '1 hour', (r) => r.time <= 60 && !r.long]] },
  { key: 'course', name: 'Course', pick: 'one', options: Object.entries(COURSE).map(([k, v]) => [k, v, (r) => r.course === k]) },
  { key: 'meal', name: 'Everyday meals', pick: 'one', options: [] },
  { key: 'diet', name: 'What’s in it', pick: 'any', options: [['vegetarian', 'Vegetarian', has('vegetarian')], ['plant', 'Plant-based', isPlant], ['fish', 'Fish and seafood', has('fish', 'seafood')], ['chicken', 'Chicken', has('chicken')], ['beef', 'Beef', has('beef')], ['lamb', 'Lamb', has('lamb')], ['pork', 'Pork', has('pork')], ['duck', 'Duck and game', has('duck', 'game')]] },
  { key: 'free', name: 'Free from', pick: 'all', note: 'Hides any recipe that lists it, even as an optional extra. Raw tomato also covers tomato that’s only lightly cooked. Lactose still shows mature hard cheeses like Parmesan and Cheddar, as they have next to none. For a milk allergy, pick Milk instead. Onion includes shallots, leeks, chives and spring onions, and still shows recipes that work without them. Open the recipe to see how. Your own recipes are hidden, as Dollop can’t check them.', options: Object.entries(ALLERGENS).map(([k, [name]]) => [k, name, (r) => r.contains && (k === 'onion' ? r.swaps[1] : !r.contains[k])]) },
  { key: 'macros', name: 'Per serving', pick: 'all', options: [['p30', '30g+ protein', (r) => r.protein >= 30], ['p40', '40g+ protein', (r) => r.protein >= 40], ['c60', '60g+ carbs', (r) => r.carbs >= 60], ['f10', '10g+ fibre', (r) => r.fibre >= 10], ['iron', 'Plenty of iron', (r) => r.m && r.m[4] >= 7]] },
  { key: 'needs', name: 'Fine with a small swap', pick: 'all', note: 'Shows more recipes than Free from, as you may need to change something. The recipe tells you what.', options: [['gluten', 'Gluten free', (r) => r.swaps?.[0]], ['lactose', 'Lactose free', (r) => r.swaps?.[3]], ['peanut', 'Peanut free', (r) => r.swaps?.[2]]] },
  { key: 'ahead', name: 'Make ahead', pick: 'any', options: [['freeze', 'Freezes well', (r) => r.freeze]] },
  { key: 'skill', name: 'Effort', pick: 'any', options: SKILL.map((s, i) => [String(i), s, (r) => r.skill === i]) },
  { key: 'cuisine', name: 'From', pick: 'any', options: [] },
];
export function setCuisines() {
  const n = new Map();
  for (const r of RECIPES) if (r.cuisine) n.set(r.cuisine, (n.get(r.cuisine) ?? 0) + 1);
  // Only the meals that have something in them.
  FILTERS.find((f) => f.key === 'meal').options = Object.entries(MEALS).map(([k, name]) => [k, name, (r) => r.everyday?.includes(k)]).filter(([, , test]) => RECIPES.some(test));
  FILTERS.find((f) => f.key === 'cuisine').options = [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([c]) => [c, c, (r) => r.cuisine === c]);
}
const by = (k, way = -1) => (a, b) => isNaN(a[k]) - isNaN(b[k]) || (a[k] - b[k]) * way || 0; // recipes that don't say go last
export const SORTS = { best: ['Our order', null], quick: ['Quickest', by('time', 1)], protein: ['Most protein', by('protein')], carbs: ['Most carbs', by('carbs')], fibre: ['Most fibre', by('fibre')], az: ['A to Z', (a, b) => a.title.localeCompare(b.title)] };

/** picks: { time: ['30'], diet: ['fish', 'chicken'] … } */
export function find({ q = '', picks = {}, sort = 'best', only, every = false } = {}) { // every: even what they've said they avoid
  const groups = FILTERS.map((g) => [g.pick, g.options.filter(([k]) => picks[g.key]?.includes(k)).map(([, , t]) => t)]).filter(([, tests]) => tests.length);
  const fits = (r) => (!only || only(r)) && (every || suits(r)) && groups.every(([pick, tests]) => (pick === 'any' ? tests.some((t) => t(r)) : tests.every((t) => t(r))));
  let list;
  if (q.trim()) {
    const s = new Map();
    const points = (r) => (s.has(r) ? s : s.set(r, fits(r) ? score(r, q) : 0)).get(r);
    // Of a dish's versions, the one that's most like what they typed: 'chicken korma' finds the chicken one.
    list = RECIPES.map((r) => (r.kinds ?? [r]).reduce((a, b) => (points(b) > points(a) ? b : a))).filter(points).sort((a, b) => points(b) - points(a));
  } else list = matching(fits, RECIPES, () => true);
  return SORTS[sort]?.[1] ? [...list].sort(SORTS[sort][1]) : list;
}

// ------------------------------------------------------------------ the shopping list
const AISLES = ['Fruit & veg', 'Meat & fish', 'Chilled', 'Dairy & eggs', 'Bakery & baking', 'Cupboard', 'World foods', 'Herbs & spices', 'Frozen'];
const itemKey = (name) => {
  let k = fold(name.replace(/\(.*?\)/g, ' ').split(',')[0]).replace(/\b(fresh|large|medium|small|ripe|very|good|cold|ripe)\b/g, ' ').replace(/\s+/g, ' ').trim();
  k = k.split(' ').map((w) => ONE.get(w) ?? w).join(' ');
  return k;
};
let aisles;
/** Where the shop keeps it, going by the recipes that already use it. */
export function aisleOf(name) {
  if (!aisles) {
    aisles = { whole: new Map(), word: new Map() };
    const note = (m, k, a) => { const c = m.get(k) ?? m.set(k, {}).get(k); c[a] = (c[a] ?? 0) + 1; };
    for (const r of [...CORE, ...VERSIONS]) for (const [, , n, a] of r.ingredients) { const k = itemKey(n); note(aisles.whole, k, a); note(aisles.word, k.split(' ').at(-1), a); }
  }
  const top = (c) => c && Object.entries(c).sort((a, b) => b[1] - a[1])[0][0];
  const key = itemKey(name.replace(/^(?:handful|bunch|knob|splash|drizzle|sprig|few sprigs|slices?|pieces?|\d+cm piece) (?:of )?/, ''));
  const words = key.split(' ');
  return top(aisles.whole.get(key)) ?? top(aisles.whole.get(words.slice(-2).join(' '))) ?? top(aisles.word.get(words.at(-1))) ?? words.map((w) => top(aisles.whole.get(w))).find(Boolean) ?? 'Cupboard';
}
const EGG = /^(?:whole )?(?:egg )?(egg|yolk|white)$/;
const kind = (unit) => (unit === 'g' || unit === 'kg' ? 'g' : unit === 'ml' || unit === 'l' ? 'ml' : unit === 'tsp' || unit === 'tbsp' ? 'tsp' : unit);
const inBase = (n, unit) => (unit === 'kg' || unit === 'l' ? n * 1000 : unit === 'tbsp' ? n * 3 : n);
/** Everything to buy for the recipes on the list, added together and grouped by aisle. */
export function shopping(shop = state.shop) {
  const items = new Map();
  for (const { id, serves } of shop.recipes) {
    const r = recipe(id);
    if (!r) continue;
    const eggs = { egg: 0, yolk: 0, white: 0 }; // a recipe using yolks and whites needs the same eggs for both
    for (const [n, unit, name, aisle] of r.ingredients) {
      const key = itemKey(name);
      const egg = EGG.exec(key);
      if (egg && !unit) { eggs[egg[1]] += n; continue; }
      if (/(^| )water$/.test(key)) continue;
      const it = items.get(key) ?? items.set(key, { key, name: name.replace(/\s*\(.*?\)/g, '').split(',')[0].replace(/ or a vegetarian hard cheese/, ''), aisle, total: {}, from: new Set() }).get(key);
      it.total[kind(unit)] = (it.total[kind(unit)] ?? 0) + inBase(n, unit) * (serves / r.serves);
      it.from.add(r.title);
    }
    const n = (eggs.egg + Math.max(eggs.yolk, eggs.white)) * (serves / r.serves);
    if (n) {
      const it = items.get('egg') ?? items.set('egg', { key: 'egg', name: 'eggs', aisle: 'Dairy & eggs', total: { '': 0 }, from: new Set() }).get('egg');
      it.total[''] += n;
      it.from.add(r.title);
    }
  }
  const groups = new Map(AISLES.map((a) => [a, []]));
  for (const it of items.values()) {
    it.amount = Object.entries(it.total).map(([k, n]) => (k === 'tsp' ? amount(n >= 3 ? n / 3 : n, n >= 3 ? 'tbsp' : 'tsp', 1.0001) : k === '' ? (n ? String(Math.ceil(n - 0.01)) : '') : amount(n, k, 1.0001))).filter(Boolean).join(' + ');
    const count = it.total[''] && Object.keys(it.total).length === 1 ? Math.ceil(it.total[''] - 0.01) : 0;
    if (count) it.name = agree(it.name, count);
    groups.get(it.aisle).push(it);
  }
  for (const [a, list] of groups) list.length ? list.sort((x, y) => x.name.localeCompare(y.name)) : groups.delete(a);
  return groups;
}
/** Put a recipe on the list. Anything it needs that was already ticked off goes back to being needed. */
export function addToShop(id, serves) {
  const { recipes, done } = state.shop;
  const old = recipes.find((x) => x.id === id);
  if (old) old.serves += serves;
  else recipes.push({ id, serves });
  for (const [, , name] of recipe(id).ingredients) { const k = itemKey(name); delete done[EGG.test(k) ? 'egg' : k]; }
}
/** Put planned meals on the list, leaving out any portions that are already on it. Returns how many meals were added. */
export function shopFor(meals) {
  let n = 0;
  for (const p of meals) {
    const more = p.serves - (p.got ?? 0);
    if (more <= 0) continue;
    addToShop(p.id, more);
    p.got = p.serves;
    n += 1;
  }
  return n;
}
/** How many things are still to buy. */
export const toBuy = () => [...shopping().values()].flat().filter((i) => !state.shop.done[i.key]).length + state.shop.extra.filter((x) => !x.done).length;
export const shopText = () => {
  const lines = [];
  for (const [aisle, items] of shopping()) {
    const left = items.filter((i) => !state.shop.done[i.key]);
    if (left.length) lines.push(aisle.toUpperCase(), ...left.map((i) => `- ${i.name}${i.amount ? `, ${i.amount}` : ''}`), '');
  }
  const extra = state.shop.extra.filter((x) => !x.done);
  if (extra.length) lines.push('ALSO', ...extra.map((x) => `- ${x.name}`), '');
  return lines.join('\n').trim();
};
