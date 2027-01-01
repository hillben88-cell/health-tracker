// Build Dollop's data: checks every recipe in dollop-src/recipes, then writes public/dollop/data/recipes.json.
//   node dollop-src/scripts/build.mjs          (check, write, then stamp the service worker)
//   node dollop-src/scripts/build.mjs --check  (check only)
// A mistake that would show in the app stops the build. Things worth a second look are printed as notes.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stamp } from './stamp-sw.mjs';
import { allergensIn, withoutLactose, withoutOnion, staysPlantBased } from './allergens.mjs';
import { portion } from './nutrition.mjs';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.resolve(SRC, '..', 'public', 'dollop');
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

const AISLES = ['Fruit & veg', 'Meat & fish', 'Chilled', 'Dairy & eggs', 'Bakery & baking', 'Cupboard', 'World foods', 'Herbs & spices', 'Frozen'];
const UNITS = ['', 'g', 'kg', 'ml', 'l', 'tsp', 'tbsp', 'pinch', 'large pinch', 'sheet'];
const COURSES = ['main', 'snack', 'sweet', 'breakfast'];
const SKILLS = ['Practised', 'Advanced', 'Expert'];
const FREEZE = ['soup', 'curry', 'stew', 'sauce', 'bake', 'loose']; // the groups on the freezer page
const MEALS = ['breakfast', 'lunch', 'dinner']; // the Everyday meals section
const DIETS = ['chicken', 'beef', 'lamb', 'pork', 'duck', 'game', 'fish', 'seafood', 'vegetarian', 'plant-based'];

const errors = [];
const notes = [];
const files = fs.readdirSync(path.join(SRC, 'recipes')).filter((f) => f.endsWith('.json')).sort();
const images = fs.existsSync(path.join(SRC, 'images.json')) ? read(path.join(SRC, 'images.json')) : {};
const photos = read(path.join(SRC, 'photos/pexels.json')); // dishes with a real photo, and which one

const whys = read(path.join(SRC, 'whys.json'));
const skills = read(path.join(SRC, 'skills.json')); // the Skills pages: every note in whys.json belongs to one of these
const usedWhys = new Set();

const parseAmount = (s) => {
  const m = /^(\d*\.?\d+)\s*(.*)$/.exec(s.trim());
  return m ? [Number(m[1]), m[2]] : s.trim() ? null : [0, ''];
};
const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '').toLowerCase();
const stem = (w) => w.replace(/(ies)$/, 'y').replace(/(oes)$/, 'o').replace(/(ves)$/, 'f').replace(/([^s])s$/, '$1');
const words = (s) => fold(s).split(/[^a-z]+/).filter((w) => w.length > 2).map(stem);

const written = files.map((file) => {
  const id = file.slice(0, -5);
  try {
    return [id, read(path.join(SRC, 'recipes', file))];
  } catch (e) {
    errors.push(`${id}: not valid JSON (${e.message})`);
    return null;
  }
}).filter(Boolean);

/** The same dish made with something else, from a recipe's "proteins": what changes, on top of everything that doesn't. */
const versions = written.flatMap(([id, r]) => Object.entries(r.proteins ?? {}).map(([key, v]) => {
  const own = `${id}--${key}`;
  const bad = (m) => errors.push(`${own}: ${m}`);
  if (!r.protein) bad('the recipe needs "protein", the name of what it uses as written');
  for (const k of ['name', 'title', 'diet', 'use', 'steps']) if (!v[k]) bad(`"${k}" is missing`);
  for (const name of Object.keys(v.use)) if (!r.ingredients.some((i) => i[1] === name)) bad(`"use" replaces "${name}", which isn't an ingredient`);
  for (const n of Object.keys(v.steps)) if (!r.method[n - 1]) bad(`"steps" has a step ${n}, which doesn't exist`);
  const method = r.method.map((s, i) => v.steps[i + 1] ?? s);
  // What was swapped out shouldn't still be in the words.
  const ingredients = r.ingredients.map((i) => v.use[i[1]] ?? i);
  const now = new Set(words(ingredients.map((i) => i[1]).join(' ')));
  const said = words([...method, v.tip ?? r.tip ?? '', v.blurb ?? r.blurb, v.title].join(' '));
  for (const [old, [, to]] of Object.entries(v.use)) {
    const gone = words(old.split(',')[0]).filter((w) => !now.has(w) && !/^(large|neutral|stock|runny|double|percent|fillet|light|bone|paste|short|tbsp)$/.test(w));
    for (const w of gone) if (said.includes(w)) bad(`still says "${w}", but uses ${to}`);
  }
  return [own, { ...r, title: v.title, blurb: v.blurb ?? r.blurb, diet: v.diet, prep: v.prep ?? r.prep, cook: v.cook ?? r.cook, ingredients, method, why: v.why ?? r.why, tip: v.tip ?? r.tip, swaps: { ...r.swaps, ...v.swaps }, protein: v.name, of: id, ...(r.freeze ? { freeze: { ...r.freeze, ...v.freeze } } : {}) }];
}));

const recipes = [...written, ...versions].map(([id, r]) => {
  const bad = (m) => errors.push(`${id}: ${m}`);
  for (const k of ['title', 'blurb', 'cuisine', 'course', 'skill', 'serves', 'prep', 'cook', 'ingredients', 'method']) if (r[k] == null || (r[k] === '' && k !== 'cuisine')) bad(`"${k}" is missing`);
  if (errors.some((e) => e.startsWith(id + ':'))) return null;
  if (!r.cuisine && !r.everyday) bad('"cuisine" can only be empty for an everyday meal');
  if (!COURSES.includes(r.course)) bad(`course "${r.course}" should be one of ${COURSES.join(', ')}`);
  if (!SKILLS.includes(r.skill)) bad(`skill "${r.skill}" should be one of ${SKILLS.join(', ')}`);
  for (const d of r.diet) if (!DIETS.includes(d)) bad(`diet "${d}" should be one of ${DIETS.join(', ')}`);

  const text = r.method.join(' ');
  const textWords = new Set(words(text));
  const ingredients = r.ingredients.map(([amt, name, aisle]) => {
    const a = parseAmount(amt);
    if (!a) bad(`can't read the amount "${amt}" for ${name}`);
    else if (!UNITS.includes(a[1])) bad(`unit "${a[1]}" for ${name} should be one of ${UNITS.join(', ')}`);
    if (!AISLES.includes(aisle)) bad(`aisle "${aisle}" for ${name} should be one of ${AISLES.join(', ')}`);
    if (!words(name.split(',')[0]).some((w) => textWords.has(w))) notes.push(`${id}: "${name}" isn't mentioned in the method`);
    return [...(a ?? [0, '']), name, aisle];
  });
  for (const [, token] of text.matchAll(/\{([^}]*)\}/g)) {
    const a = parseAmount(token);
    if (!a || !UNITS.includes(a[1])) bad(`can't read the amount {${token}} in the method`);
  }
  if (/[{}]/.test(text.replace(/\{[^{}]*\}/g, ''))) bad('a { or } in the method has no partner');

  // "Why it works" notes: a step number, then a name from whys.json or the recipe's own [question, answer].
  const why = {};
  for (const [step, w] of Object.entries(r.why ?? {})) {
    const note = Array.isArray(w) ? w : whys[w];
    if (!r.method[step - 1]) bad(`has a why note for step ${step}, which doesn't exist`);
    if (!note?.[0] || !note[1]) bad(`why note "${w}" isn't in whys.json`);
    else if (note[1].length > 220) bad(`the why note on step ${step} is too long (${note[1].length} characters, 220 at most)`);
    why[step] = w;
    if (!Array.isArray(w)) usedWhys.add(w);
  }
  if (Object.keys(why).length > 3) bad('has more than three why notes; keep the ones that teach the most');

  // How to freeze it: which step to stop at, how much a portion comes to, and what's left to add on the night.
  const fz = r.freeze;
  if (fz) {
    if (!FREEZE.includes(fz.as)) bad(`freeze "as" should be one of ${FREEZE.join(', ')}`);
    if (!r.method[fz.after - 1]) bad(`freeze says to stop after step ${fz.after}, which doesn't exist`);
    if (!(fz.ml >= 100 && fz.ml <= 650)) bad(`freeze "ml" is what one person's portion takes up, so ${fz.ml} looks wrong`);
    if (!fz.add || /[.]$/.test(fz.add) || fz.add.length > 45) bad('freeze "add" should be a few words that follow "Just add"');
    if (!/[.]$/.test(fz.what ?? '') || fz.what.length > 170) bad('freeze "what" should be a sentence or two, 170 characters at most');
    const on = /carry on from step (\d+)/.exec(fz.what)?.[1];
    if (on && Number(on) !== fz.after + 1) bad(`freeze says to stop after step ${fz.after} but carry on from step ${on}`);
    if (/freez/i.test(r.tip ?? '')) bad('the tip talks about freezing, which "freeze" already covers');
  }

  for (const m of r.everyday ?? []) if (!MEALS.includes(m)) bad(`everyday "${m}" should be one of ${MEALS.join(', ')}`);

  // Dishes a basic like pasta dough goes into, shown under it.
  for (const x of r.usedIn ?? []) if (!fs.existsSync(path.join(SRC, 'recipes', `${x}.json`))) bad(`usedIn names ${x}, which isn't a recipe`);

  // What's in it for anyone avoiding something, worked out from allergens.json.
  const contains = allergensIn(r, bad);

  // What a portion comes to, worked out from the ingredients.
  const n = portion(r, ingredients, bad);
  if (n.kcal < 40 || n.kcal > 1500) notes.push(`${id}: ${Math.round(n.kcal)} kcal a portion looks wrong`);
  if (n.sodium > 2600) notes.push(`${id}: ${(n.sodium / 400).toFixed(1)}g of salt a portion looks wrong`);
  const whole = (k) => Math.round(n[k]);
  const fine = (k, dp = 1) => Number(n[k].toFixed(dp));
  if (!images[id]) notes.push(`${id}: no picture yet`);
  if (r.diet.includes('plant-based') && !r.diet.includes('vegetarian')) r.diet.unshift('vegetarian');

  return {
    id,
    title: r.title,
    blurb: r.blurb,
    cuisine: r.cuisine,
    course: r.course,
    diet: r.diet,
    skill: SKILLS.indexOf(r.skill),
    serves: r.serves,
    prep: r.prep,
    cook: r.cook,
    ahead: r.ahead ?? '',
    n: [Math.round(n.kcal / 5) * 5, whole('protein'), whole('carbs'), whole('fat'), whole('fibre')],
    // saturates, sugars, salt (g), calcium, iron, magnesium, potassium, zinc (mg), vitamin A (µg), C (mg), D, B12, folate (µg)
    m: [fine('saturates'), fine('sugars'), Number((n.sodium / 400).toFixed(1)), whole('calcium'), fine('iron'), whole('magnesium'), whole('potassium'), fine('zinc'), whole('vitaminA'), whole('vitaminC'), fine('vitaminD'), fine('vitaminB12'), whole('folate')],
    ingredients,
    method: r.method,
    why,
    tip: r.tip ?? '',
    swaps: [r.swaps?.gluten ?? '', withoutOnion(r, bad), r.swaps?.peanut ?? '', contains.lactose ? r.swaps?.lactose ?? withoutLactose(r) : 'free', staysPlantBased(r)],
    contains,
    ...(fz ? { freeze: { as: fz.as, after: fz.after, ml: fz.ml, add: fz.add, what: fz.what } } : {}),
    ...(r.everyday?.length ? { everyday: r.everyday } : {}),
    ...(r.usedIn ? { usedIn: r.usedIn } : {}),
    added: r.added ?? '',
    ...(r.from ? { from: r.from } : {}),
    ...(r.label ? { label: r.label } : {}),
    ...(r.protein ? { uses: r.protein } : {}),
    ...(r.of ? { of: r.of } : {}),
    ...(photos[id] ? { photo: 1 } : {}),
    colour: images[id] ?? ['#f4f4f5', '#f4f4f5'],
  };
}).filter(Boolean);

for (const id of Object.keys(photos)) if (!written.some(([x]) => x === id)) errors.push(`photos/pexels.json: "${id}" isn't a recipe`);
const home = {};
for (const [key, s] of Object.entries(skills)) {
  const bad = (m) => errors.push(`skills.json: ${key}: ${m}`);
  if (!s.name || !s.short || !s.line || s.how?.length !== 3) bad('needs a name, a short name, a line and three "how" tips');
  if (!written.some(([id]) => id === s.cover) && !s.colour) bad(`cover "${s.cover}" isn't a recipe, so it needs a colour`);
  for (const w of s.notes) {
    if (!whys[w]) bad(`"${w}" isn't in whys.json`);
    if (home[w]) bad(`"${w}" is already in ${home[w]}`);
    home[w] = key;
  }
}
for (const w of Object.keys(whys)) if (!home[w]) errors.push(`whys.json: "${w}" isn't in any skill in skills.json`);

if (errors.length) {
  console.error(`${errors.length} problem${errors.length > 1 ? 's' : ''} to fix:\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
const idle = Object.keys(whys).filter((k) => !usedWhys.has(k));
if (idle.length) console.log(`  note: not used by any recipe in whys.json: ${idle.join(', ')}`);
console.log(`${written.length} recipes checked, and ${versions.length} versions of them with something else in`);
for (const k of ["isn't mentioned", 'looks wrong', 'no picture']) {
  const m = notes.filter((x) => x.includes(k));
  if (m.length) console.log(`  note: ${m.length} × ${k}\n    ${m.slice(0, 8).join('\n    ')}${m.length > 8 ? '\n    …' : ''}`);
}
if (process.argv.includes('--check')) process.exit(0);

// The order recipes appear in when nothing is searched: mostly dinners, never two of the same colour or cuisine
// side by side. It only depends on the recipes, so it stays put between builds.
const seed = (s) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const pool = recipes.filter((r) => !r.of).sort((a, b) => seed(a.id) - seed(b.id));
const hue = (r) => r.colour[1].slice(1).match(/../g).map((x) => parseInt(x, 16));
const apart = (a, b) => hue(a).reduce((s, v, i) => s + Math.abs(v - hue(b)[i]), 0);
const order = [];
while (pool.length) {
  const last = order.slice(-3);
  const cost = (r, i) =>
    i * 0.02 + (last.some((l) => l.cuisine === r.cuisine) ? 2 : 0) + last.filter((l) => apart(l, r) < 110).length * 3 + (r.course !== 'main' && last.some((l) => l.course !== 'main') ? 4 : 0) + (r.course === 'main' ? 0 : 0.4);
  let best = 0;
  pool.forEach((r, i) => { if (cost(r, i) < cost(pool[best], best)) best = i; });
  order.push(pool.splice(best, 1)[0]);
}
fs.mkdirSync(path.join(APP, 'data'), { recursive: true });
fs.writeFileSync(path.join(APP, 'data', 'recipes.json'), `{"whys":${JSON.stringify(whys)},\n"skills":${JSON.stringify(skills)},\n"recipes":[\n` + order.map((r) => JSON.stringify(r)).join(',\n') + `\n],\n"versions":[\n${recipes.filter((r) => r.of).map((r) => JSON.stringify(r)).join(',\n')}\n]}\n`);
console.log(`  wrote data/recipes.json (${Math.round(fs.statSync(path.join(APP, 'data', 'recipes.json')).size / 1024)} KB)`);
if (fs.existsSync(path.join(APP, 'sw.js'))) stamp();
