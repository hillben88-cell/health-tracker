import { html, state, save, iso, fromIso, addDays, monday, dayName, shortDate, DAYS, plural, eats } from '../core.js';
import { recipe, RECIPES, find, matching, isPlant, addToShop } from '../data.js';
import { inFreezer } from '../freezer.js';
import { icon, sheet, plantPill, frozenPill, stepper, thumb, toast, duration, about, pinkHead, PINK_PAGE } from '../ui.js';
import { servesFor } from './recipe.js';
import { setTogether } from './together.js';
import { sendSheet } from './send.js';

const had = new WeakMap(); // how many a meal was for, in case they change their mind about the freezer
const meals = (d) => (state.plan[d] ?? []).filter((p) => recipe(p.id));

/** Dinners for the empty days: quick ones midweek, longer at the weekend, no repeats and a mix of what's in them. */
function fill(days) {
  const used = new Set(Object.entries(state.plan).filter(([d]) => Math.abs(fromIso(d) - fromIso(days[0])) < 12 * 864e5).flatMap(([, l]) => l.map((p) => p.id)));
  const kinds = days.flatMap(meals).map((p) => recipe(p.id).diet[0]);
  const added = [];
  for (const d of days) {
    if (meals(d).length || d < iso()) continue;
    const weekend = [0, 6].includes(fromIso(d).getDay());
    const fits = RECIPES.filter((r) => r.course === 'main' && !used.has(r.id) && (weekend ? r.time >= 45 && r.time <= 240 && !/24|48|day/.test(r.ahead) : r.time <= 45 && !r.long));
    const best = fits.map((r) => [r, kinds.filter((k) => k === r.diet[0]).length * 2 + (kinds.at(-1) === r.diet[0] ? 3 : 0) + (r.protein < 25 ? 1 : 0) + Math.random() * 3]).sort((a, b) => a[1] - b[1])[0]?.[0];
    if (!best) continue;
    used.add(best.id);
    kinds.push(best.diet[0]);
    (state.plan[d] ??= []).push({ id: best.id, serves: servesFor(best) });
    added.push(d);
  }
  return added;
}

function pickSheet(day, done) {
  const saved = Object.keys(state.saved).sort((a, b) => state.saved[b] - state.saved[a]).map(recipe).filter(Boolean);
  let plant = false;
  let frozen = false;
  const start = () => {
    if (frozen) { const [made, rest] = inFreezer(plant ? isPlant : undefined); return [[...made, ...rest], made.length ? 'What you’ve cooked before comes first' : 'Everything that freezes well']; }
    const own = plant ? saved.filter(isPlant) : saved;
    return own.length ? [own, 'Your saved recipes'] : [matching((r) => r.course === 'main' && (!plant || isPlant(r))).slice(0, 30), 'A few ideas'];
  };
  const rows = (l) => l.slice(0, 60).map((r) => html`<li><button data-pick="${r.id}"><img src="${thumb(r.id)}" alt="" width="400" height="500" loading="lazy" /><span><b>${r.title}</b><small>${frozen ? `Just add ${r.freeze.add}` : `${duration(r.time)} · ${about(r)}`}</small></span></button></li>`);
  sheet(html`<h2>${dayName(day)}</h2><label class="field">${icon('search')}<input type="search" placeholder="Find a recipe" aria-label="Find a recipe" autocomplete="off" /></label><div class="pills only">${frozenPill(false)}${plantPill(false)}</div><p class="note" data-what>${start()[1]}</p><ul class="pick" data-rows>${rows(start()[0])}</ul>`, (el, close) => {
    const input = el.querySelector('input');
    const show = () => {
      const typed = input.value.trim();
      const [l, what] = typed ? [find({ q: typed, picks: { ...(plant ? { diet: ['plant'] } : {}), ...(frozen ? { ahead: ['freeze'] } : {}) } })] : start();
      el.querySelector('[data-rows]').innerHTML = rows(l).join('');
      el.querySelector('[data-what]').textContent = what ?? (l.length ? plural(l.length, 'recipe') : 'Nothing for that. Try one ingredient.');
    };
    input.addEventListener('input', show);
    el.addEventListener('click', (e) => {
      const p = e.target.closest('[data-plant], [data-frozen]');
      if (p) { const on = 'plant' in p.dataset ? (plant = !plant) : (frozen = !frozen); p.setAttribute('aria-pressed', String(on)); show(); return; }
      const id = e.target.closest('[data-pick]')?.dataset.pick;
      if (!id) return;
      (state.plan[day] ??= []).push(frozen ? { id, serves: 0, frozen: true } : { id, serves: servesFor(recipe(id)) });
      save();
      close();
      done();
    });
  }, { label: `Add to ${dayName(day)}`, tall: true });
}

export default function plan(params) {
  const start = monday(params.get('week') ? fromIso(params.get('week')) : new Date());
  const days = Array.from({ length: 7 }, (_, i) => iso(addDays(start, i)));
  const today = iso();
  const here = days.includes(today);
  const gap = Math.round((start - monday(new Date())) / 6048e5);
  const title = gap === 0 ? 'This week' : gap === 1 ? 'Next week' : gap === -1 ? 'Last week' : `${shortDate(days[0])} to ${shortDate(days[6])}`;
  const link = (n) => { const d = iso(addDays(start, n * 7)); return `#/plan${d === iso(monday(new Date())) ? '' : `?week=${d}`}`; };

  const day = (d) => {
    const list = meals(d);
    const mine = list.filter((p) => eats(p) > 0);
    const known = mine.filter((p) => recipe(p.id).n);
    const sum = (k) => Math.round(known.reduce((n, p) => n + recipe(p.id)[k] * eats(p), 0));
    const past = d < today;
    const thaw = past ? [] : meals(iso(addDays(fromIso(d), 1))).filter((p) => p.frozen).map((p) => recipe(p.id).title);
    return html`<section class="day ${d === today ? 'today' : ''} ${past ? 'past' : ''}" data-day="${d}"><header><h2><span>${DAYS[fromIso(d).getDay()].slice(0, 3)}</span>${fromIso(d).getDate()}</h2></header><div class="day-body">
      ${list.map((p, i) => { const r = recipe(p.id); return html`<article class="meal"><a href="#/r/${r.id}"><img src="${thumb(r.id)}" alt="" width="400" height="500" /><span><b>${r.title}</b><small>${p.frozen && r.freeze ? `Just add ${r.freeze.add}` : html`${duration(r.time)}${r.ahead ? ` + ${r.ahead}` : ''}`}</small></span></a><div class="portions" data-i="${i}">${p.frozen ? '' : html`<div><span>${p.serves ? 'Cooking' : 'Leftovers'}</span>${stepper(p.serves, 'portions to cook', 'serves', 0)}</div>`}<div><span>I’ll eat</span>${stepper(eats(p), 'portions to eat', 'eat', 0)}</div>${r.freeze || p.frozen ? html`<button class="pill ${p.frozen ? 'on' : ''}" data-frozen aria-label="${p.frozen ? `From the freezer. Cook ${r.title} instead` : `Have ${r.title} from the freezer`}">${icon('snow')} ${p.frozen ? 'From the freezer' : 'Got it in the freezer?'}</button>` : ''}<button class="round quiet bin" data-remove="${i}" aria-label="Remove ${r.title}">${icon('bin')}</button></div></article>`; })}
      ${known.length ? html`<p class="sum">What you’ll eat: <b>${sum('protein')}g protein</b> · ${sum('carbs')}g carbs · ${sum('fat')}g fat${known.length < mine.length ? ', not counting your own' : ''}</p>` : ''}
      ${thaw.length ? html`<p class="thaw">${icon('snow')}<span>Before bed, move ${thaw.length > 1 ? `${thaw.slice(0, -1).join(', ')} and ${thaw.at(-1)}` : thaw[0]} from the freezer to the fridge.</span></p>` : ''}
      ${past && !list.length ? html`<p class="none">Nothing planned</p>` : html`<button class="add ${list.length ? 'again' : ''}" data-add>${icon('plus')} ${list.length ? 'Add another' : 'Add a meal'}</button>${list.filter((p) => p.serves).length > 1 && !past ? html`<button class="add" data-together>${icon('dishes')} Cook them all at once</button>` : ''}`}</div></section>`;
  };
  const planned = () => days.flatMap(meals);

  return {
    tab: 'plan',
    title: 'Plan',
    ...PINK_PAGE,
    live: true,
    body: html`${pinkHead(html`<div class="week"><h1 class="page-title">${title}</h1><nav><a class="round quiet" href="${link(-1)}" data-swap aria-label="Week before">${icon('back')}</a><a class="round quiet" href="${link(1)}" data-swap aria-label="Week after">${icon('next')}</a></nav></div>
      <div class="two"><button class="btn line" data-fill ${days[6] < today ? 'hidden' : ''}>${icon('shuffle')} Fill the gaps</button><button class="btn line" data-shop>${icon('shop')} Shop for it</button><button class="btn line all" data-send>${icon('share')} Share the week</button></div>`, 'narrow')}<div class="plan">
      <div data-days>${days.map(day)}</div></div>`,
    mount(el, go) {
      const draw = () => { el.querySelector('[data-days]').innerHTML = days.map(day).join(''); };
      if (here && days.indexOf(today) > 2) requestAnimationFrame(() => { const t = el.querySelector('.today'); if (t && !go.restored) scrollTo({ top: t.offsetTop - 90 }); });
      el.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        const d = b.closest('[data-day]')?.dataset.day;
        if ('add' in b.dataset) pickSheet(d, draw);
        else if ('send' in b.dataset) {
          if (!planned().length) toast('Plan something first');
          else sendSheet(days, title.toLowerCase());
        } else if ('together' in b.dataset) { setTogether(meals(d).filter((p) => p.serves), d); go.to('#/together'); }
        else if (b.dataset.remove) {
          const i = Number(b.dataset.remove);
          const [gone] = state.plan[d].splice(state.plan[d].indexOf(meals(d)[i]), 1);
          if (!state.plan[d].length) delete state.plan[d];
          save();
          draw();
          toast('Taken off the plan', 'Undo', () => { (state.plan[d] ??= []).splice(i, 0, gone); save(); draw(); });
        } else if ('frozen' in b.dataset) {
          const i = b.closest('[data-i]').dataset.i;
          const p = meals(d)[Number(i)];
          if (p.frozen) { delete p.frozen; p.serves = had.get(p) || servesFor(recipe(p.id)); } else { had.set(p, p.serves); p.frozen = true; p.serves = 0; }
          save();
          draw();
          el.querySelector(`[data-day="${d}"] [data-i="${i}"] [data-frozen]`)?.focus({ preventScroll: true });
        } else if (b.dataset.step) {
          const p = meals(d)[Number(b.closest('[data-i]').dataset.i)];
          const kind = b.closest('[data-stepper]').dataset.stepper;
          const way = Number(b.dataset.step);
          if (kind === 'eat') p.eat = Math.min(6, Math.max(0, eats(p) + way / 2));
          else p.serves = Math.min(24, Math.max(0, p.serves + way));
          save();
          const i = b.closest('[data-i]').dataset.i;
          draw();
          el.querySelector(`[data-day="${d}"] [data-i="${i}"] [data-stepper="${kind}"] [data-step="${way}"]:not(:disabled)`)?.focus({ preventScroll: true });
        } else if ('fill' in b.dataset) {
          const before = JSON.stringify(state.plan);
          const n = fill(days).length;
          save();
          draw();
          if (n) toast(`${plural(n, 'dinner')} added`, 'Undo', () => { state.plan = JSON.parse(before); save(); draw(); });
          else toast('No gaps left to fill');
        } else if ('shop' in b.dataset) {
          const ahead = days.filter((x) => x >= today).flatMap(meals);
          const list = ahead.filter((p) => p.serves); // leftovers and what's in the freezer are already bought
          if (!list.length) return toast(ahead.length ? `It’s all ${ahead.every((p) => p.frozen) ? 'from the freezer' : ahead.some((p) => p.frozen) ? 'leftovers or from the freezer' : 'leftovers'}, so there’s nothing to buy` : planned().length ? 'Those days have been and gone' : 'Plan something first');
          const before = JSON.stringify(state.shop);
          for (const p of list) addToShop(p.id, p.serves);
          save();
          toast(`${plural(list.length, 'meal')} on your list`, 'Undo', () => { Object.assign(state.shop, JSON.parse(before)); save(); });
        }
      });
    },
  };
}
