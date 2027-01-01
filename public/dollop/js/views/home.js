import { html, raw, state, save, iso } from '../core.js';
import { RECIPES, SKILLS, recipe, heading, toBuy, matching } from '../data.js';
import { COLLECTIONS, tonight } from '../collections.js';
import { freezable, stocked, portions } from '../freezer.js';
import { upNext, slot } from '../week.js';
import { night, clock, sayDay } from '../dough.js';
import { skillTiles } from './skills.js';
import { rail, icon, heart, thumb, dish, full, duration, about, PINK_PAGE } from '../ui.js';
import { WORDMARK, PINK } from '../logo.js';

const greeting = (h) => (h < 5 ? 'Up late?' : h < 11 ? 'Morning, chef.' : h < 16 ? 'What’s for dinner?' : h < 21 ? 'Right, dinner.' : 'Still hungry?');

const feature = (r, kicker, shuffle) => html`<article class="feature" data-id="${r.id}" style="--bg:${r.colour[1]};--top:${r.colour[0]}" data-tone="${r.dark ? 'dark' : 'light'}">
  <a href="#/r/${r.id}" class="card-link"><span class="pic"><img src="${thumb(r.id)}" data-full="${full(r.id)}" alt="" width="800" height="1000" fetchpriority="high" /></span>
  <div class="feature-text"><p class="kicker">${kicker}</p><h2>${r.title}</h2><p class="meta">${duration(r.time)} · ${about(r)}</p></div></a>
  ${heart(r)}${shuffle ? html`<button class="round shuffle" data-shuffle aria-label="Show me a different dish">${icon('shuffle')}</button>` : ''}</article>`;

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const alike = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i])) < 60;
const BANDS = { mint: '#c5f1db', lilac: '#e2d8fb' }; // as in app.css
/** Tonight's dish sits on top of a stack: these are the two showing behind it. */
const behind = (r) => html`<span class="behind" style="--bg:${r.colour[1]}"><img src="${thumb(r.id)}" alt="" width="400" height="500" /></span>`;

const tile = (key) => { const c = COLLECTIONS[key]; const r = heading(c); return html`<a class="tile" href="${c.to ?? `#/c/${key}`}" style="--bg:${r.colour[1]}" data-tone="${r.dark ? 'dark' : 'light'}"><h3>${c.short ?? c.name}</h3><img src="${dish(r.id)}" alt="" loading="lazy" width="640" height="640" /></a>`; };
/** One wide tile, for the sections that get a way in of their own. */
export const wide = (key) => { const c = COLLECTIONS[key]; const r = heading(c); return html`<a class="tile wide" href="${c.to ?? `#/c/${key}`}" style="--bg:${r.colour[1]}" data-tone="${r.dark ? 'dark' : 'light'}"><h3>${c.name}</h3><p>${c.line}</p><img src="${dish(r.id)}" alt="" width="640" height="640" /></a>`; };
export const everyday = () => wide('everyday');
/** Leaves out any with nothing in it for someone with a lot to avoid. */
const open = (key) => COLLECTIONS[key].list().length > 0;
export const tiles = (keys) => html`<div class="tiles">${keys.filter(open).map(tile)}</div>`;

export const cuisines = (min = 3) => {
  const n = new Map();
  for (const r of matching((x) => x.course === 'main' && !x.mine)) n.set(r.cuisine, [...(n.get(r.cuisine) ?? []), r]);
  // A place shows here once it has a real photo in img/cut; the rest are still in the filter. British, Indian, Persian and Portuguese show a typical plate, not one of our recipes.
  const FACE = { British: 'fish-and-chips', Italian: 'pizza-margherita', French: 'ratatouille', Indian: 'thali', Spanish: 'gambas-al-ajillo', 'Middle Eastern': 'shakshuka', Thai: 'mango-sticky-rice', Chinese: 'mapo-tofu', Japanese: 'shoyu-ramen', Greek: 'moussaka', Korean: 'bibimbap', Mexican: 'veggie-chilli', American: 'banana-oat-pancakes', Turkish: 'adana', Vietnamese: 'pho-bo', 'North African': 'tagine', Caribbean: 'jerk-chicken', Persian: 'persian', 'West African': 'jollof-rice', Polish: 'borscht', Portuguese: 'pastel-de-nata' };
  return html`<div class="rail plates">${[...n].filter(([c, l]) => l.length >= min && FACE[c]).sort((a, b) => b[1].length - a[1].length).map(([c]) => html`<a class="plate" href="#/search?cuisine=${encodeURIComponent(c)}"><span><img src="${dish(FACE[c])}" alt="" loading="lazy" width="640" height="640" /></span>${c}</a>`)}</div>`;
};

function install() {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (standalone || state.hints.install) return '';
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!ios && !window.dollopInstall) return '';
  return html`<aside class="install"><img src="icons/d-192.png" alt="" width="56" height="56" /><div><h2>Put Dollop on your Home Screen</h2>${ios ? html`<p>Tap ${icon('share', 'inline')} <b>Share</b>, then <b>Add to Home Screen</b>.</p>` : html`<p>Opens like an app and works offline.</p>`}</div>${ios ? '' : html`<button class="btn small" data-install>Add it</button>`}<button class="x" data-hide-install aria-label="Hide this">${icon('close')}</button></aside>`;
}

const onPlan = (p) => { const when = { breakfast: 'This morning', lunch: 'For lunch', dinner: 'Tonight' }[slot(p)]; return p.frozen ? `${when}, from the freezer` : !p.serves ? `${when}, leftovers` : slot(p) === 'dinner' ? 'On tonight’s plan' : `${when}, on the plan`; };
/** The freezer's tile says what's in it, once they've started keeping count. */
const inside = () => { const l = stocked({ all: true }); return !l.length ? 'Cook now, freeze for later' : l.some((s) => s.soon) ? 'Some of your freezer needs eating' : `${portions(l.reduce((n, s) => n + s.n, 0))} in your freezer`; };
const ways = () => html`<nav class="ways" aria-label="More to do">${everyday()}${[['snow', inside(), '#/freezer'], ['fridge', 'Use up what’s in the fridge', '#/fridge'], ['dishes', 'Cook a few things at once', '#/together'], ['pen', 'Add your own recipe', '#/add']].map(([i, t, to]) => html`<a class="way" href="${to}">${icon(i)}<span>${t}</span></a>`)}</nav>`;

/** Once a pizza night's set, what to do next and when. */
const pizzaNext = () => { const p = night(); return p && html`<a class="use-up pizza-next" href="#/pizza">${icon('flame')}<span><b>${p.next ? p.next[1] : 'Time for pizza'}</b>${p.next ? `${sayDay(p.next[0])} at ${clock(p.next[0])}, for ${p.n === 1 ? 'your pizza' : 'pizza night'}` : 'The oven should be hot'}</span>${icon('next')}</a>`; };

/** Four skills, moving on each week. */
const learn = (day) => { const k = Object.keys(SKILLS); const at = Math.floor(Date.parse(day) / 6048e5) * 4; return [0, 1, 2, 3].map((i) => k[(at + i) % k.length]); };

export default function home() {
  const today = iso();
  const meal = upNext();
  const skip = state.tonight.day === today ? state.tonight.skip : 0;
  const pick = meal ? recipe(meal.id) : tonight(today, skip) ?? RECIPES[0];
  // Rails are dealt out so a dish doesn't turn up twice on the page, with up to three real photos at the front of each.
  // Two more for under tonight's dish, in colours that stand out from it, from each other and from the page.
  const under = [];
  const next = Array.from({ length: 59 }, (_, n) => tonight(today, skip + n + 1)).filter((r) => r && r.id !== pick.id).sort((a, b) => !!b.photo - !!a.photo);
  for (const r of next) { if (under.length < 2 && ![PINK, pick.colour[1], ...under.map((x) => x.colour[1])].some((c) => alike(c, r.colour[1]))) under.push(r); }
  const seen = new Set([pick.id, ...under.map((r) => r.id)]);
  const deal = (from, n = 9) => { const l = (Array.isArray(from) ? from : COLLECTIONS[from].list()).filter((r) => !seen.has(r.id)); const start = (new Date().getDate() * 3) % Math.max(1, l.length - n); const turn = [...l.slice(start), ...l.slice(0, start)]; const shots = turn.filter((r) => r.photo).slice(0, 3); const out = [...shots, ...turn.filter((r) => !shots.includes(r))].slice(0, n); out.forEach((r) => seen.add(r.id)); return out; };
  const recent = state.recent.map(recipe).filter((r) => r && r !== pick).slice(0, 10);
  const left = toBuy();
  const project = COLLECTIONS.weekend.list().filter((r) => !seen.has(r.id) && r.photo);
  const big = project[new Date().getDate() % project.length];
  if (big) seen.add(big.id);

  return {
    tab: 'home',
    title: 'Dollop',
    ...PINK_PAGE,
    body: html`<div class="home">
      <header class="top"><h1 class="wordmark" aria-label="Dollop">${raw(WORDMARK)}</h1>${left ? html`<a class="chip" href="#/shop">${icon('shop')} ${left} to buy</a>` : ''}</header>
      <div class="welcome"><h2 class="hello">${greeting(new Date().getHours())}</h2>
      <div class="deck">${under.map(behind)}${feature(pick, meal ? onPlan(meal) : 'Tonight’s pick', !meal)}</div>
      ${ways()}</div>
      ${pizzaNext() ?? ''}
      ${install()}
      ${recent.length > 2 ? rail('Back to these', recent, null, null, 'band soft lilac') : ''}
      ${/* White and colour take turns all the way down. A dish the same colour as its band would get lost on it. */''}
      ${rail('Ready in 30', deal('quick'), '#/c/quick')}
      ${rail('Cook once, freeze the rest', deal(freezable().slice(0, 40).filter((r) => !alike(r.colour[1], BANDS.mint))), '#/freezer', (r) => html`<b class="did">Just add</b> ${r.freeze.add}`, 'band soft mint')}
      <section><header class="row-head"><h2>What are you after?</h2></header>${tiles(['carbs', 'veg', 'plants', 'onepan', 'curry', 'noodles'])}${open('pizza') ? wide('pizza') : ''}</section>
      <section class="band soft ice"><header class="row-head"><h2>Pick a place</h2></header>${cuisines()}</section>
      ${rail('Big protein', deal('protein'), '#/c/protein')}
      <section class="band"><header class="row-head"><h2>Get better at it</h2><a class="more" href="#/skills">All ${Object.keys(SKILLS).length} skills</a></header>${skillTiles(learn(today))}</section>
      ${rail('Meat-free mains', deal('veg'), '#/c/veg')}
      ${big ? feature(big, 'Got the whole afternoon?') : ''}
      ${rail('Something sweet', deal(COLLECTIONS.sweet.list().filter((r) => !alike(r.colour[1], BANDS.lilac))), '#/c/sweet', null, 'band soft lilac')}
      <section><header class="row-head"><h2>And then there’s</h2></header>${tiles(['light', 'fish', 'guests', 'weekend', 'bake', 'bites'])}</section>
      <section class="finale"><h2>Still looking?</h2><a class="btn big" href="#/search?all=1">See all ${matching(() => true).length} recipes</a><div class="dishes" aria-hidden="true">${[1, 2, 3].map((n) => html`<img src="img/start/${n}.webp" alt="" loading="lazy" />`)}</div></section>
    </div>`,
    mount(el, go) {
      el.addEventListener('click', async (e) => {
        if (e.target.closest('[data-shuffle]')) {
          state.tonight = { day: today, skip: skip + 1 };
          save();
          go.refresh('shuffle');
        }
        if (e.target.closest('[data-hide-install]')) { state.hints.install = 1; save(); el.querySelector('.install').remove(); }
        if (e.target.closest('[data-install]')) { await window.dollopInstall?.prompt(); el.querySelector('.install').remove(); }
      });
    },
  };
}
