// A week of meals: what's planned, filling the gaps, and the week they usually have.
import { state, iso, fromIso, addDays } from './core.js';
import { recipe, matching, RECIPES } from './data.js';
import { stocked, left, taking } from './freezer.js';
import { level, misfit, big } from './training.js';
import { shareMeal, isShared, names } from './table.js';
import { sure } from './avoid.js';

export const WHEN = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' };
const ORDER = Object.keys(WHEN);
/** Which meal it is. Only breakfast and lunch are written down; anything else is dinner. */
export const slot = (p) => p.meal ?? 'dinner';
export const tag = (when) => (when === 'dinner' ? {} : { meal: when });
/** A day's meals, in the order they're eaten. */
export const meals = (d) => (state.plan[d] ?? []).filter((p) => recipe(p.id)).sort((a, b) => ORDER.indexOf(slot(a)) - ORDER.indexOf(slot(b)));
/** Which meal a recipe is most likely for. */
export const usually = (r) => (r.course === 'breakfast' || (r.everyday?.includes('breakfast') && !r.everyday.includes('dinner')) ? 'breakfast' : r.everyday?.includes('lunch') ? 'lunch' : 'dinner');
/** The next thing to eat today. */
export function upNext(now = new Date()) {
  const from = now.getHours() < 11 ? 0 : now.getHours() < 15 ? 1 : 2;
  return meals(iso(now)).find((p) => ORDER.indexOf(slot(p)) >= from) ?? null;
}

const IDEAS = {
  breakfast: (r) => r.course === 'breakfast' || r.everyday?.includes('breakfast'),
  lunch: (r) => r.everyday?.includes('lunch') || (r.freeze?.as === 'soup' && r.time <= 45 && !r.long),
  dinner: (r) => r.course === 'main',
};
export const ideas = (when, ok = () => true) => matching((r) => IDEAS[when](r) && ok(r));

/** Meals for the gaps. many: how many people for each meal, 0 to leave it. freezer: use what's in there first. both: which meals to share, { dinner: true }. Nothing anyone avoids goes in, and a shared meal has to suit everyone. */
export function fillWeek(days, many, { freezer = false, both = {} } = {}) {
  const today = iso();
  const hour = new Date().getHours();
  const gone = (d, when) => d < today || (d === today && hour >= { breakfast: 11, lunch: 15, dinner: 22 }[when]);
  const open = (d, when) => many[when] > 0 && !gone(d, when) && !meals(d).some((p) => slot(p) === when);
  const used = new Map();
  for (const [d, l] of Object.entries(state.plan)) if (Math.abs(fromIso(d) - fromIso(days[0])) < 12 * 864e5) for (const p of l) used.set(p.id, (used.get(p.id) ?? 0) + 1);
  let n = 0;
  const put = (d, when, p) => { const meal = { ...p, ...tag(when) }; (state.plan[d] ??= []).push(both[when] ? shareMeal(meal) : meal); used.set(p.id, (used.get(p.id) ?? 0) + 1); n += 1; };
  const best = (list, score) => list.map((r) => [r, score(r) + Math.random() * 3 - (state.saved[r.id] ? 1 : 0)]).sort((a, b) => a[1] - b[1])[0]?.[0];
  const fine = (when) => (r) => sure(r, both[when]);
  const thaw = (when, ok) => freezer && stocked().find((s) => s.left >= many[when] && fine(when)(s.r) && ok(s.r));
  const out = (d, when, r) => put(d, when, { id: r.id, serves: 0, frozen: true, out: many[when], ...(many[when] < 1 ? { eat: many[when] } : {}) });
  const light = (r) => r.freeze.as === 'soup' || r.everyday?.includes('lunch');

  // Dinners: quick ones midweek and after a big session, longer at the weekend, no repeats and a mix of what's in them.
  const kinds = days.flatMap(meals).map((p) => recipe(p.id).diet[0]);
  let thawed = 0;
  for (const d of days) {
    if (!open(d, 'dinner')) continue;
    const weekend = [0, 6].includes(fromIso(d).getDay()) && !big(level(d));
    const cube = !weekend && thawed < 2 && thaw('dinner', (r) => !light(r) && !used.has(r.id) && misfit(r, d) < 6);
    if (cube) { thawed += 1; kinds.push(cube.r.diet[0]); out(d, 'dinner', cube.r); continue; }
    const fits = RECIPES.filter((r) => !(r.kinds ?? [r]).some((k) => used.has(k.id))).map((r) => (r.kinds ?? [r]).find(fine('dinner'))).filter((r) => r && IDEAS.dinner(r) && (weekend ? r.time >= 45 && r.time <= 240 && !/24|48|day/.test(r.ahead) : r.time <= 45 && !r.long));
    const r = best(fits, (x) => kinds.filter((k) => k === x.diet[0]).length * 2 + (kinds.at(-1) === x.diet[0] ? 3 : 0) + (x.protein < 25 ? 1 : 0) + misfit(x, d) * 1.5);
    if (!r) continue;
    kinds.push(r.diet[0]);
    put(d, 'dinner', { id: r.id, serves: many.dinner });
  }

  // Breakfasts: something quick on a weekday, and more of a treat at the weekend. They can come round again.
  let last = '';
  for (const d of days) {
    if (!open(d, 'breakfast')) continue;
    const weekend = [0, 6].includes(fromIso(d).getDay());
    const fits = ideas('breakfast', fine('breakfast')).filter((r) => (weekend || r.time <= 15) && !(r.long && d === today));
    const r = best(fits, (x) => (used.get(x.id) ?? 0) * 3 + (last === x.id ? 2 : 0) + (weekend && x.time < 15 ? 3 : 0) + misfit(x, d, 'breakfast'));
    if (r) { last = r.id; put(d, 'breakfast', { id: r.id, serves: many.breakfast }); }
  }

  // Lunches: what's in the freezer, or a pot of something to last up to three days.
  for (let i = 0; i < days.length; i += 1) {
    if (!open(days[i], 'lunch')) continue;
    const eve = meals(iso(addDays(fromIso(days[i]), -1))).filter((p) => slot(p) === 'lunch').map((p) => p.id);
    const cube = thaw('lunch', (r) => light(r) && !eve.includes(r.id)) || thaw('lunch', light); // not the same two days running, if there's a choice
    if (cube) { out(days[i], 'lunch', cube.r); continue; }
    let run = 1;
    while (run < 3 && days[i + run] && open(days[i + run], 'lunch')) run += 1;
    const r = best(ideas('lunch', fine('lunch')), (x) => (used.get(x.id) ?? 0) * 5 + (run > 1 && !x.freeze ? 4 : 0) + (run === 1 && x.time > 30 ? 3 : 0) + misfit(x, days[i], 'lunch') / 2);
    if (!r) break;
    const of = r.freeze ? run : 1;
    for (let j = 0; j < of; j += 1) put(days[i + j], 'lunch', { id: r.id, serves: j ? 0 : many.lunch * of });
  }
  return n;
}

// ------------------------------------------------------------------ the week they usually have
export const usual = () => state.usual.week?.days ?? null;
export const countUsual = () => (usual() ?? []).flat().filter((p) => recipe(p.id)).length;
export function keepUsual(days) { state.usual.week = { days: days.map((d) => meals(d).map(({ id, serves, eat, meal, frozen, out, sh }) => ({ id, serves: frozen ? 0 : serves, ...(frozen ? { frozen: true, out: taking({ eat, out }) } : {}), ...(eat == null ? {} : { eat }), ...(meal ? { meal } : {}), ...(isShared({ sh }) ? { both: true } : {}) }))) }; }
export const dropUsual = () => { delete state.usual.week; };
/** Put it into this week, from today on. Unless they're replacing what's there, a meal that's already planned stays. One that's shared always does, as it's someone else's too. Anything from the freezer that's no longer in there is cooked instead. */
export function useUsual(days, { replace = false } = {}) {
  let n = 0;
  days.forEach((d, i) => {
    if (d < iso()) return;
    if (replace && state.plan[d]) { state.plan[d] = state.plan[d].filter(isShared); if (!state.plan[d].length) delete state.plan[d]; }
    const full = new Set(meals(d).map(slot));
    for (const p of usual()?.[i] ?? []) {
      if (!recipe(p.id) || full.has(slot(p))) continue;
      const { out, frozen, both, ...rest } = p;
      const meal = !frozen ? rest : left(p.id) >= out ? { ...rest, frozen, out } : { ...rest, serves: out };
      (state.plan[d] ??= []).push(both && names() ? shareMeal(meal) : meal);
      n += 1;
    }
  });
  return n;
}
