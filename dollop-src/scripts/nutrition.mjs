// Works out what's in a portion from the ingredients, using nutrition/foods.json: values per 100 g, mostly from the US
// Department of Agriculture's public food database, with what each thing weighs. Like the allergens, the build stops at a
// food it doesn't know.
import { readFileSync } from 'node:fs';
import { plain } from './allergens.mjs';

const data = JSON.parse(readFileSync(new URL('../nutrition/foods.json', import.meta.url)));
const stem = (w) => w.replace(/illies$/, 'illi').replace(/ies$/, 'y').replace(/oes$/, 'o').replace(/(ea|al|ar)ves$/, '$1f').replace(/(sh|ch)es$/, '$1').replace(/([^s])s$/, '$1');
const stems = (s) => plain(s).split(' ').map(stem).join(' ');
const FOODS = Object.entries(data.foods).flatMap(([names, f]) => names.split(',').map((n) => [stems(n), f])).sort((a, b) => b[0].length - a[0].length);

/** In the order they're stored. Carbohydrate leaves out fibre, as it does on UK labels. */
export const NUTRIENTS = ['protein', 'carbs', 'fat', 'fibre', 'saturates', 'sugars', 'sodium', 'calcium', 'iron', 'magnesium', 'potassium', 'zinc', 'vitaminA', 'vitaminC', 'vitaminD', 'vitaminB12', 'folate'];

const look = (s) => { const t = ` ${stems(s)} `; return FOODS.find(([n]) => t.includes(` ${n} `))?.[1]; };
/** 'garlic cloves, crushed' → the entry for garlic. The part before the comma decides; of 'this or that', the first. */
export function foodFor(name) {
  const head = name.replace(/\(.*?\)/g, ' ').split(',')[0];
  const t = stems(head);
  return FOODS.find(([n]) => n === t)?.[1] ?? look(head.split(' or ')[0]) ?? look(head) ?? look(name);
}
/** Bones, shells and heads weigh something at the shop but don't get eaten. */
const EATEN = [[/live (mussels|clams)|^mussels/, 0.28], [/shell on|whole raw king prawns/, 0.55], [/whole (sea bass|lemon sole)/, 0.5], [/whole chicken/, 0.62], [/ham hock/, 0.35], [/bone[- ]in|on the bone|short rib|drumstick|racks? of lamb|lamb cutlets|duck legs/, 0.66], [/for (deep[- ])?frying/, 0.05]];

/** Grams of an ingredient: 2 'tbsp' of oil → 27. */
function grams(n, unit, food) {
  const each = food.each ?? 100;
  return unit === 'g' ? n : unit === 'kg' ? n * 1000 : unit === 'ml' ? n * food.d : unit === 'l' ? n * 1000 * food.d : unit === 'tbsp' ? n * 15 * food.d : unit === 'tsp' ? n * 5 * food.d : /pinch/.test(unit) ? n * 0.3 : n * each;
}
/** What one portion comes to. `ingredients` is [n, unit, name] as built; r.eaten says how much of something is really eaten, where most is left behind. */
export function portion(r, ingredients, bad) {
  const sum = NUTRIENTS.map(() => 0);
  let kcal = 0;
  const parts = [];
  for (const [n, unit, name] of ingredients) {
    if (!n) continue;
    const food = foodFor(name);
    if (!food) { bad(`nutrition/foods.json doesn't have "${name}". Add it with its values per 100 g and what one weighs`); continue; }
    const left = Object.entries(r.eaten ?? {}).find(([k]) => name.startsWith(k))?.[1];
    const g = grams(n, unit, food) * (left ?? EATEN.find(([re]) => re.test(name))?.[1] ?? 1) / r.serves;
    parts.push([name, g, food]);
    food.v.forEach((v, i) => { sum[i] += (v * g) / 100; });
    const [p, c, f, fib] = food.v;
    kcal += ((food.kcal ?? p * 4 + c * 4 + f * 9 + fib * 2) * g) / 100; // what the label says, if it's known
  }
  for (const k of Object.keys(r.eaten ?? {})) if (!r.ingredients.some((i) => i[1].startsWith(k))) bad(`"eaten" mentions "${k}", which isn't an ingredient`);
  return { kcal, ...Object.fromEntries(NUTRIENTS.map((k, i) => [k, sum[i]])), parts };
}
