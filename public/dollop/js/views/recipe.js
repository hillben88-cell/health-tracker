import { html, raw, state, save, iso, addDays, dayName, shortDate, plural } from '../core.js';
import { asText } from '../mine.js';
import { recipe, RECIPES, SKILLS, ALLERGENS, suits, avoided, amount, agree, stepPieces, SKILL, addToShop, family, origin } from '../data.js';
import { collection } from '../collections.js';
import { nutritionHtml } from '../nutrition.js';
import { cubes, total, left, spoken, portions } from '../freezer.js';
import { WHEN, tag, usually } from '../week.js';
import { putSheet } from './freezer.js';
import { shareMeal, names } from '../table.js';
import { clashes, short, sayFoods, theirs } from '../avoid.js';
import { both, bothFlip } from './with.js';
import { rail, icon, heart, thumb, full, stepper, sheet, toast, duration, blob } from '../ui.js';
import { awake } from '../awake.js';

const ticked = new Map(); // ingredients ticked off, for as long as the app is open
export const servesFor = (r) => state.serves[family(r)] ?? r.serves;
let reading = null; // which tab was open when they swapped what's in it, so they stay on it

export const ingredientRows = (r, serves, ticks) => {
  const f = serves / r.serves;
  return html`${r.ingredients.map(([n, unit, name], i) => {
    const text = agree(name, n * f, unit);
    const cut = text.search(/,| \(/);
    return html`<li><button class="ing" data-ing="${i}" aria-pressed="${ticks.has(i) ? 'true' : 'false'}"><span class="box">${icon('check')}</span><span class="name"><b>${cut < 0 ? text : text.slice(0, cut)}</b>${cut < 0 ? '' : html`<small>${text.slice(cut).replace(/^, /, '').replace(/^ \((.*)\)$/, '$1')}</small>`}</span><span class="amt">${amount(n, unit, f)}</span></button></li>`;
  })}`;
};
export const stepHtml = (step, f) => html`${stepPieces(step, f).map(([t, hot]) => (hot ? html`<b>${t}</b>` : t))}`;

/** The short "why" under a step: just the question until it's tapped, so the method stays quick to read. */
const whyHtml = (w, open) => (w ? html`<details class="why"${open ? ' open' : ''}><summary>${w[0]}</summary><p>${w[1]}${w[2] ? html` <a href="#/skills/${w[2]}">More on ${SKILLS[w[2]].short.toLowerCase().replace(", ", " and ").replace("choc", "chocolate")}</a>` : ''}</p></details>` : '');

/** Where to stop, how much of the tray it fills, and what to add on the night. */
const freezeHtml = (r, serves) => { const { after, add, what } = r.freeze; return html`<h2>${icon('snow')} Freeze it</h2><dl>
  <div><dt>${after < r.method.length ? `Stop after step ${after}` : 'Once it’s cooked'}</dt><dd>${what}</dd></div>
  <div><dt>${r.freeze.as === 'loose' ? 'Keep them apart' : 'Fill the tray'}</dt><dd>${cubes(r.freeze, serves)}</dd></div>
  <div><dt>On the ${r.everyday?.includes('lunch') ? 'day' : 'night'}, just add</dt><dd>${add[0].toUpperCase()}${add.slice(1)}.</dd></div></dl>
  <p>It keeps for 3 months. Defrost it in the fridge overnight, eat it within 24 hours, and heat it until it’s steaming hot all the way through. <a href="#/freezer">More for the freezer</a></p>
  <div class="in-stock">${total(r.id) ? html`<p><b>${portions(total(r.id))} in your freezer</b>${spoken(r.id) ? `, ${spoken(r.id)} planned` : ''}</p>` : ''}<button class="btn small" data-store>${icon('plus')} ${total(r.id) ? 'Add more' : 'I’ve frozen some'}</button></div>`; };

/** Choose a day (and how many are eating, or that it's in the freezer) to add a recipe to the plan. */
export function planSheet(r, done, { freezer = false } = {}) {
  let serves = servesFor(r);
  let frozen = false;
  let when = usually(r);
  let out = Math.max(1, Math.min(left(r.id), state.settings.many.dinner));
  const kept = total(r.id);
  let sharing = both(when);
  const days = Array.from({ length: 14 }, (_, i) => iso(addDays(new Date(), i)));
  sheet(html`<h2 data-when>When are you making it?</h2>${r.freeze ? html`<div class="seg links" role="tablist" aria-label="Cooking it, or from the freezer?"><button role="tab" data-from="" aria-selected="true">Cook it</button><button role="tab" data-from="freezer" aria-selected="false">${icon('snow')} From the freezer</button></div>` : ''}<div class="seg links" role="tablist" aria-label="Which meal?">${Object.entries(WHEN).map(([k, name]) => html`<button role="tab" data-meal="${k}" aria-selected="${k === when ? 'true' : 'false'}">${name}</button>`)}</div>${bothFlip(when)}<p class="avoided" data-avoid>${short(r, { them: sharing })}</p><div class="day-pick">${days.map((d) => { const has = (state.plan[d] ?? []).map((p) => recipe(p.id)).filter(Boolean); return html`<button data-day="${d}"><span><b>${dayName(d)}</b> ${shortDate(d)}</span>${has.length ? html`<span class="has">${has.map((x) => html`<img src="${thumb(x.id)}" alt="${x.title}" />`)}</span>` : ''}</button>`; })}</div><div class="sheet-foot" data-many><span>For how many?</span><span data-n>${stepper(serves, 'people')}</span></div>${kept ? html`<div class="sheet-foot" data-out hidden><span>How many portions?<small>${Math.max(0, left(r.id))} left</small></span><span data-n>${stepper(out, 'portions')}</span></div>` : ''}`,
    (el, close) => { el.addEventListener('change', (e) => { if (!('both' in e.target.dataset)) return; state.settings.both[when] = sharing = e.target.checked; warn(); }); const warn = () => { el.querySelector('[data-avoid]').textContent = short(r, { them: sharing }); }; el.addEventListener('click', (e) => {
      const s = e.target.closest('[data-step]');
      if (s) {
        const n = s.closest('[data-n]');
        if (frozen) out = Math.min(24, Math.max(1, out + Number(s.dataset.step))); else serves = Math.min(24, Math.max(1, serves + Number(s.dataset.step)));
        n.innerHTML = String(stepper(frozen ? out : serves, frozen ? 'portions' : 'people'));
      }
      const m = e.target.closest('[data-meal]');
      if (m) { when = m.dataset.meal; el.querySelectorAll('[data-meal]').forEach((x) => x.setAttribute('aria-selected', String(x === m))); sharing = both(when); const f = el.querySelector('[data-both]'); if (f) f.checked = sharing; warn(); }
      const from = e.target.closest('[data-from]');
      if (from) {
        frozen = Boolean(from.dataset.from);
        el.querySelectorAll('[data-from]').forEach((x) => x.setAttribute('aria-selected', String(x === from)));
        el.querySelector('[data-when]').textContent = frozen ? 'When are you having it?' : 'When are you making it?';
        el.querySelector('[data-many]').hidden = frozen;
        if (kept) el.querySelector('[data-out]').hidden = !frozen;
      }
      const d = e.target.closest('[data-day]')?.dataset.day;
      if (!d) return;
      const meal = { ...(frozen ? { id: r.id, serves: 0, frozen: true, ...(kept ? { out } : {}) } : { id: r.id, serves }), ...tag(when) };
      (state.plan[d] ??= []).push(sharing ? shareMeal(meal) : meal);
      save();
      close();
      toast(`Planned for ${dayName(d).toLowerCase().replace(/^\w/, (c) => (['today', 'tomorrow'].includes(dayName(d).toLowerCase()) ? c : c.toUpperCase()))}${frozen ? ', from the freezer' : ''}${sharing ? `, with ${names()}` : ''}`);
      done?.(d);
    }); if (freezer) el.querySelector('[data-from=freezer]').click(); }, { label: `Plan ${r.title}`, tall: true });
}

/** At the top of a recipe: what's in it that they, or someone they plan with, avoids. */
const warning = (r) => {
  if (r.mine) { const all = [...new Set([...avoided(), ...theirs().flatMap((w) => w.keys)])]; return all.length ? html`<aside class="avoid easy">${icon('alert')}<div><b>Check this one yourself</b><p>Dollop can’t check your own recipes for ${sayFoods(all)}.</p></div></aside>` : ''; }
  const l = clashes(r);
  if (!l.length) return '';
  const easy = l.every((c) => c.easy);
  return html`<aside class="avoid ${easy ? 'easy' : ''}" aria-label="Foods to avoid">${icon('alert')}<div>${l.map((c) => html`<div><b>Contains ${c.food}${c.who === 'you' ? '' : `, which ${c.who} ${/ and /.test(c.who) ? 'avoid' : 'avoids'}`}</b><p>${c.swap || `${c.from[0].toUpperCase()}${c.from.slice(1)}.`}</p></div>`)}</div></aside>`;
};

const similar = (r) => {
  const items = new Set(r.hay.items.split(/[^a-z]+/).filter((w) => w.length > 4));
  return RECIPES.filter((x) => suits(x) && (x.id !== family(r) && x.course === r.course || (r.course === 'breakfast' && x.everyday)))
    .map((x) => [x, (x.cuisine === r.cuisine ? 4 : 0) + x.diet.filter((d) => r.diet.includes(d)).length * 3 - Math.abs(x.time - r.time) / 60 + x.hay.items.split(/[^a-z]+/).filter((w) => items.has(w)).length * 0.15])
    .sort((a, b) => b[1] - a[1]).slice(0, 8).map(([x]) => x);
};

const SWAPS = [
  ['Gluten free', 'Yes, as it’s written.', 'Not this one. The flour is what makes it.'],
  ['Lactose free', 'Yes, as it’s written.', 'Not this one. The dairy is what makes it.'],
  ['Without onion', 'Yes, as it’s written.', 'Not this one. Onion is doing too much of the work.'],
  ['Peanut free', 'Yes, as it’s written.', 'No, it needs the peanuts.'],
  ['Plant-based', 'Yes, as it’s written.'],
];

export default function view(params, id) {
  const r = recipe(id);
  if (!r) return { tab: 'search', title: 'Not found', back: true, body: html`<div class="empty">${blob()}<h2>That recipe isn’t here</h2><p>It may have been renamed.</p><a class="btn butter" href="#/search">Search recipes</a></div>` };
  let serves = servesFor(r);
  const ticks = ticked.get(id) ?? ticked.set(id, new Set()).get(id);
  const cooked = state.cooked[id] ?? [];
  const [, protein, carbs, fat, fibre] = r.n ?? [];
  const own = family(r);
  const site = r.from && /^https:\/\/(?:www\.)?([^/]+)/.exec(r.from)?.[1];

  return {
    title: r.title,
    back: true,
    tint: r.colour[0],
    tone: r.dark ? 'dark' : 'light',
    bare: true,
    actions: html`${r.mine ? html`<a class="round" href="#/edit/${id}" aria-label="Edit this recipe">${icon('pen')}</a>` : ''}<button class="round" data-share aria-label="Share">${icon('share')}</button>${heart(r)}`,
    body: html`<article class="recipe ${r.mine ? 'own' : ''}" style="--bg:${r.colour[1]};--top:${r.colour[0]}" data-tone="${r.dark ? 'dark' : 'light'}" data-id="${id}">
      <div class="lead"><span class="pic hero"><img src="${thumb(id)}" data-full="${full(id)}" alt="${r.mine ? '' : `Illustration of ${r.title}`}" width="800" height="1000" /></span>
        <header class="title"><p class="kicker">${r.mine ? origin(r) : `${origin(r)} · ${SKILL[r.skill]}`}</p><h1>${r.title}</h1>${short(r) ? html`<p class="has-it">${icon('alert')} ${short(r)}</p>` : ''}${r.blurb ? html`<p class="blurb">${r.blurb}</p>` : ''}${site ? html`<p class="source">From <a href="${r.from}" target="_blank" rel="noopener">${site}</a></p>` : ''}
          <ul class="facts"><li>${icon('clock')}<span><b>${duration(r.time)}</b>${r.cook ? html`${duration(r.prep)} prep, ${duration(r.cook)} cook` : 'No cooking'}</span></li>${r.ahead ? html`<li class="ahead">${icon('plan')}<span><b>Start ahead</b>Plus ${r.ahead}</span></li>` : ''}${r.freeze ? html`<li><button data-freeze>${icon('snow')}<span><b>Freezes well</b>Then just add ${r.freeze.add}</span></button></li>` : ''}</ul></header></div>
      <div class="paper">${warning(r)}
        ${r.kinds ? html`<nav class="kinds" aria-label="Make it with"><h2>Make it with</h2><div>${r.kinds.map((k) => html`<a class="pill" href="#/r/${k.id}" data-swap data-kind ${k === r ? raw('aria-current="page"') : ''}>${k.uses}${k.diet.includes('plant-based') ? html` <small>vegan</small>` : ''}</a>`)}</div></nav>` : ''}
        ${r.n ? html`<dl class="macros" aria-label="In one portion"><div><dt>protein</dt><dd>${protein}g</dd></div><div><dt>carbs</dt><dd>${carbs}g</dd></div><div><dt>fat</dt><dd>${fat}g</dd></div><div><dt>fibre</dt><dd>${fibre}g</dd></div></dl>` : ''}
        <div class="two"><button class="btn line" data-plan>${icon('plan')} Plan it</button><button class="btn line" data-shop>${icon('shop')} Add to shop</button></div>
        <div class="seg" role="tablist" aria-label="Recipe"><button role="tab" id="tab-i" aria-controls="pane-i" aria-selected="true">Ingredients</button><button role="tab" id="tab-m" aria-controls="pane-m" aria-selected="false" tabindex="-1">Method</button></div>
        <div class="panes">
          <section class="pane on" id="pane-i" role="tabpanel" aria-labelledby="tab-i"><h2 class="wide-only">Ingredients</h2><div class="serves"><span>Serves</span><span data-n>${stepper(serves, 'servings')}</span></div><ul class="ings" data-ings>${ingredientRows(r, serves, ticks)}</ul>${collection('pizza').has(r) && id !== 'pizza-margherita' ? html`<a class="use-up ice" href="#/pizza">${icon('flame')}<span><b>Work out your dough</b>Any number, any size, timed for when you’re eating</span>${icon('next')}</a>` : ''}</section>
          <section class="pane" id="pane-m" role="tabpanel" aria-labelledby="tab-m"><h2 class="wide-only">Method</h2><ol class="method" data-method></ol>${r.tip ? html`<aside class="tip"><h3>Worth knowing</h3><p>${r.tip}</p></aside>` : ''}${r.course === 'breakfast' ? '' : html`<button class="with" data-with>${icon('dishes')}<span><b>Cooking something with it?</b>Get one running order for the lot</span>${icon('next')}</button>`}</section>
        </div>
        ${r.freeze ? html`<section class="freeze" data-freezing>${freezeHtml(r, serves)}</section>` : ''}
        ${nutritionHtml(r)}
        ${r.contains ? html`<section class="contains"><h2>Contains</h2>${Object.keys(r.contains).length ? html`<ul>${Object.entries(r.contains).filter(([k, from]) => !(k === 'lactose' && from === r.contains.milk)).map(([k, from]) => html`<li><b>${ALLERGENS[k][0]}${k === 'milk' && from === r.contains.lactose ? ' and lactose' : ''}</b> ${from}</li>`)}</ul>` : html`<p>None of the ${Object.keys(ALLERGENS).length} things Dollop looks for.</p>`}<p class="note">This goes by what’s usually in the supermarket version. Brands differ, above all for stock, sauces, spice mixes and chocolate, so check the label if it matters.</p></section>` : ''}
        ${r.mine ? '' : html`<section class="swaps"><h2>Can it be made…</h2><dl>${[4, 0, 3, 1, 2].map((k, i) => { const [name, yes, no] = SWAPS[(i + 4) % 5]; const say = r.swaps[k]; if (k === 4 && !say) return ''; return html`<div class="${say === 'free' ? 'yes' : say ? 'swap' : 'no'}"><dt>${name}?</dt><dd>${say === 'free' ? yes : say || no}</dd></div>`; })}</dl></section>`}
        <section class="notes"><h2>Your notes</h2>${cooked.length ? html`<p class="note">You’ve cooked this ${cooked.length === 1 ? 'once' : cooked.length === 2 ? 'twice' : plural(cooked.length, 'time')}, last on ${shortDate(cooked.at(-1))}.</p>` : ''}<textarea rows="3" placeholder="More chilli next time, 5 minutes less in our oven…" aria-label="Your notes on ${r.title}">${state.notes[own] ?? ''}</textarea></section>
        ${rail('Make something with it', (r.usedIn ?? []).map(recipe).filter(suits))}
        ${rail('More like this', similar(r).filter((x) => !r.usedIn?.includes(x.id)))}
      </div>
      <div class="cta"><a class="btn butter big" href="#/cook/${id}">${state.cooking?.id === id && state.cooking.step > 0 ? 'Carry on cooking' : r.course === 'breakfast' ? 'Make it' : 'Start cooking'}</a></div>
    </article>`,
    mount(el, go) {
      state.recent = [id, ...state.recent.filter((x) => x !== id)].slice(0, 20);
      save();
      const method = () => { const f = serves / r.serves; el.querySelector('[data-method]').innerHTML = r.method.map((s, i) => `<li><p>${stepHtml(s, f)}</p>${whyHtml(r.why?.[i + 1], opened.has(i))}${r.freeze?.after === i + 1 && i + 1 < r.method.length ? html`<p class="stop">${icon('snow')} Freezing it? Stop here.</p>` : ''}</li>`).join(''); };
      const opened = new Set(); // whys someone has open stay open when the portions change
      method();
      el.querySelector('[data-method]').addEventListener('toggle', (e) => { const i = [...e.currentTarget.children].indexOf(e.target.closest('li')); if (e.target.open) opened.add(i); else opened.delete(i); }, true);
      const show = (name) => { for (const t of ['i', 'm']) { const on = t === name; const b = el.querySelector(`#tab-${t}`); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; el.querySelector(`#pane-${t}`).classList.toggle('on', on); } };
      const onMethod = new IntersectionObserver((seen) => { if (seen.some((x) => x.isIntersecting)) awake(true); }); // from first sight of the method until they leave, so checking an amount doesn't undo it
      onMethod.observe(el.querySelector('#pane-m'));
      if (reading === own) show('m');
      reading = null;
      const seg = el.querySelector('.seg');
      seg.addEventListener('keydown', (e) => { if (!/^Arrow(Left|Right)$/.test(e.key)) return; const n = el.querySelector('#tab-i').getAttribute('aria-selected') === 'true' ? 'm' : 'i'; show(n); el.querySelector(`#tab-${n}`).focus(); });
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-kind]')) reading = el.querySelector('#tab-m').getAttribute('aria-selected') === 'true' ? own : null;
        const b = e.target.closest('button');
        if (!b) return;
        if (b.role === 'tab' || b.getAttribute('role') === 'tab') {
          show(b.id.slice(-1));
          const y = seg.getBoundingClientRect().top + scrollY - 64;
          if (scrollY > y) scrollTo({ top: y });
        } else if (b.dataset.step) {
          serves = Math.min(24, Math.max(1, serves + Number(b.dataset.step)));
          if (serves === r.serves) delete state.serves[own]; else state.serves[own] = serves;
          save();
          const dir = b.dataset.step;
          el.querySelector('[data-n]').innerHTML = String(stepper(serves, 'servings'));
          el.querySelector(`[data-n] [data-step="${dir}"]`).focus({ preventScroll: true });
          el.querySelector('[data-ings]').innerHTML = String(ingredientRows(r, serves, ticks));
          if (r.freeze) el.querySelector('[data-freezing]').innerHTML = String(freezeHtml(r, serves));
          method();
        } else if ('store' in b.dataset) { putSheet(r, Math.max(1, serves - state.settings.many.dinner), () => { el.querySelector('[data-freezing]').innerHTML = String(freezeHtml(r, serves)); });
        } else if (b.dataset.ing) {
          const i = Number(b.dataset.ing);
          if (ticks.has(i)) ticks.delete(i); else ticks.add(i);
          b.setAttribute('aria-pressed', String(ticks.has(i)));
        } else if ('with' in b.dataset) {
          const t = state.together;
          if (!t.dishes.some((d) => d.id === id)) {
            // Yesterday's finished menu isn't what they mean, but one they're putting together now is.
            const live = t.dishes.length && t.day >= iso() && !Object.keys(t.done).length;
            state.together = { ...t, dishes: [...(live ? t.dishes : []), { id, serves }], day: live ? t.day : '', done: {}, late: 0 };
            save();
          }
          go.to('#/together');
        } else if ('freeze' in b.dataset) el.querySelector('[data-freezing]').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        else if ('plan' in b.dataset) planSheet(r);
        else if ('shop' in b.dataset) {
          const before = JSON.stringify(state.shop);
          addToShop(id, serves);
          save();
          toast(`On your list, for ${serves}`, 'Undo', () => { Object.assign(state.shop, JSON.parse(before)); save(); });
        }
      });
      el.querySelector('textarea').addEventListener('input', (e) => { const v = e.target.value; if (v.trim()) state.notes[own] = v; else delete state.notes[own]; save(); });
      // Text fades out behind the button, into whichever colour is there: the dish's or the white page's.
      const cta = el.querySelector('.cta');
      const paper = el.querySelector('.paper');
      const behind = () => {
        const edge = paper.getBoundingClientRect().top;
        const box = cta.getBoundingClientRect();
        const colour = edge >= box.bottom;
        cta.style.setProperty('--fade', colour ? 'var(--bg)' : '#fff');
        cta.style.setProperty('--from', `${colour ? 0 : Math.max(0, edge - box.top + 20)}px`); // white only ever covers the white page
      };
      behind();
      addEventListener('scroll', behind, { passive: true });
      addEventListener('resize', behind);
      go.share = () => r.mine ? { title: r.title, text: asText(id) } : ({ title: r.title, text: `${r.title}. ${r.blurb}`, url: location.href });
      return () => { removeEventListener('scroll', behind); removeEventListener('resize', behind); onMethod.disconnect(); awake(false); };
    },
  };
}
