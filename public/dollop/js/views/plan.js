import { html, state, save, iso, fromIso, addDays, monday, dayName, shortDate, DAYS, plural, eats, halves } from '../core.js';
import { recipe, find, isPlant, shopFor, avoided, suits } from '../data.js';
import { short, clashes, suitsThem, sayFoods, theirs } from '../avoid.js';
import { inFreezer, stocked, sayStock, batches, left, total, taking, portions } from '../freezer.js';
import { WHEN, slot, tag, meals, usually, ideas, fillWeek, usual, countUsual, keepUsual, dropUsual, useUsual } from '../week.js';
import { on as training, level, dayIs, doing, hint, mark, LEVELS, said } from '../training.js';
import { names, others, isShared, ours, nameOf, me, shareMeal, keepToMyself, leaveItToThem, backTo } from '../table.js';
import { icon, sheet, plantPill, frozenPill, stepper, thumb, toast, duration, about, pinkHead, PINK_PAGE } from '../ui.js';
import { servesFor } from './recipe.js';
import { setTogether } from './together.js';
import { sendSheet } from './send.js';
import { both, bothFlip } from './with.js';

const wide = new Set(); // which meals have their portions open
const had = new WeakMap(); // how many a meal was for, in case they change their mind about the freezer
/** How a meal from the freezer is written down. The number taken out is only kept for what's been counted in. */
export const fromFreezer = (id) => ({ id, serves: 0, frozen: true, ...(batches(id).length ? { out: Math.max(1, Math.min(left(id), state.settings.many.dinner)) } : {}) });
const whenTabs = (when) => html`<div class="seg links" role="tablist" aria-label="Which meal?">${Object.entries(WHEN).map(([k, name]) => html`<button role="tab" data-when="${k}" aria-selected="${k === when ? 'true' : 'false'}">${name}</button>`)}</div>`;

function pickSheet(day, done) {
  const saved = Object.keys(state.saved).sort((a, b) => state.saved[b] - state.saved[a]).map(recipe).filter(Boolean);
  let plant = false;
  let frozen = false;
  let when = ['dinner', 'lunch', 'breakfast'].find((w) => !meals(day).some((p) => slot(p) === w)) ?? 'dinner';
  let sharing = both(when);
  const start = () => {
    const ok = (r) => suits(r) && (!sharing || suitsThem(r)) && (!plant || isPlant(r));
    if (frozen) { const [made, rest] = inFreezer(ok); return [[...made, ...rest], stocked().length ? 'What’s in there comes first, oldest at the top' : made.length ? 'What you’ve cooked before comes first' : 'Everything that freezes well']; }
    const own = saved.filter(ok).filter((r) => when === 'dinner' || usually(r) === when);
    const more = ideas(when, ok).filter((r) => !own.includes(r));
    return when === 'dinner' ? (own.length ? [own, 'Your saved recipes'] : [more.slice(0, 30), 'A few ideas']) : [[...own, ...more].slice(0, 30), `Good for ${when}`];
  };
  const kept = (r) => { const s = stocked().find((x) => x.r === r); return s ? `${sayStock(s)}` : ''; };
  const rows = (l) => l.slice(0, 60).map((r) => html`<li><button data-pick="${r.id}"><img src="${thumb(r.id)}" alt="" width="400" height="500" loading="lazy" /><span><b>${r.title}</b><small>${frozen ? kept(r) || `Just add ${r.freeze.add}` : `${duration(r.time)} · ${about(r)}`}</small>${short(r, { them: sharing }) ? html`<small class="short">${short(r, { them: sharing })}</small>` : ''}</span></button></li>`);
  sheet(html`<h2>${dayName(day)}</h2>${whenTabs(when)}${bothFlip(when)}<label class="field">${icon('search')}<input type="search" placeholder="Find a recipe" aria-label="Find a recipe" autocomplete="off" /></label><div class="pills only">${frozenPill(false)}${plantPill(false)}</div><p class="note" data-what>${start()[1]}</p><ul class="pick" data-rows>${rows(start()[0])}</ul>`, (el, close) => {
    const input = el.querySelector('input');
    const show = () => {
      const typed = input.value.trim();
      const [l, what] = typed ? [find({ q: typed, picks: { ...(plant ? { diet: ['plant'] } : {}), ...(frozen ? { ahead: ['freeze'] } : {}) }, every: true })] : start();
      el.querySelector('[data-rows]').innerHTML = rows(l).join('');
      el.querySelector('[data-what]').textContent = what ?? (l.length ? plural(l.length, 'recipe') : 'Nothing for that. Try one ingredient.');
    };
    input.addEventListener('input', show);
    el.addEventListener('change', (e) => { if (!('both' in e.target.dataset)) return; state.settings.both[when] = sharing = e.target.checked; show(); });
    el.addEventListener('click', (e) => {
      const w = e.target.closest('[data-when]');
      if (w) { when = w.dataset.when; el.querySelectorAll('[data-when]').forEach((x) => x.setAttribute('aria-selected', String(x === w))); sharing = both(when); const f = el.querySelector('[data-both]'); if (f) f.checked = sharing; show(); return; }
      const p = e.target.closest('[data-plant], [data-frozen]');
      if (p) { const on = 'plant' in p.dataset ? (plant = !plant) : (frozen = !frozen); p.setAttribute('aria-pressed', String(on)); show(); return; }
      const id = e.target.closest('[data-pick]')?.dataset.pick;
      if (!id) return;
      const meal = { ...(frozen ? fromFreezer(id) : { id, serves: servesFor(recipe(id)) }), ...tag(when) };
      (state.plan[day] ??= []).push(sharing ? shareMeal(meal) : meal);
      save();
      close();
      if (sharing) toast(`On ${names()}’s plan too`);
      done();
    });
  }, { label: `Add to ${dayName(day)}`, tall: true });
}

/** Mark how hard a day is. */
function daySheet(d, done) {
  const sent = state.training[d]?.l;
  const now = state.days[d]?.l;
  const is = level(d);
  sheet(html`<h2>How’s ${dayName(d).toLowerCase().replace(/^(?!to|ye)\w/, (c) => c.toUpperCase())} looking?</h2><p class="note">“Fill the gaps” goes for more carbs around a big day, and plenty of fibre on a quiet one.</p>
    <div class="levels">${LEVELS.map((name, l) => html`<button class="level l${l}" data-l="${l}" aria-pressed="${is != null && Math.min(is, 2) === l ? 'true' : 'false'}"><b>${name}</b><small>${['Day off, or a gentle stretch', 'An hour or so', 'Long, hard, or two in a day'][l]}</small></button>`)}</div>
    ${now != null ? html`<button class="text-btn" data-l="">${sent != null ? `Go back to what Triline says: ${said(sent, state.training[d].s?.length).toLowerCase()}` : 'Take it off'}</button>` : ''}`, (el, close) => el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-l]');
    if (!b) return;
    mark(d, b.dataset.l === '' ? null : Number(b.dataset.l));
    save();
    close();
    done();
  }), { label: 'How hard is this day?' });
}

const SOME = { breakfast: 'Breakfasts', lunch: 'Lunches', dinner: 'Dinners' };
/** Choose what to fill the week with. */
function fillSheet(days, title, done) {
  const many = { ...state.settings.many };
  const share = { ...state.settings.both };
  const all = others().length + 1;
  const atLeast = () => { if (names()) for (const k of Object.keys(WHEN)) if (share[k] && many[k]) many[k] = Math.max(many[k], all); };
  atLeast();
  const kept = stocked().reduce((n, s) => n + s.left, 0);
  let freezer = kept > 0;
  const row = (k) => html`<div class="count" data-row="${k}"><span>${SOME[k]}<small>${many[k] ? `For ${plural(many[k], 'person', 'people')}` : 'Leave these out'}</small></span>${stepper(many[k], SOME[k].toLowerCase(), k, 0)}</div>`;
  sheet(html`<h2>Fill the gaps</h2><p class="note">How many are you feeding? Anything you’ve already planned stays put.</p><div class="counts">${Object.keys(WHEN).map(row)}</div>
    ${names() ? html`<div class="which"><p>${icon('people')} Which ones are you sharing with ${names()}?</p><div class="pills only">${Object.keys(WHEN).map((k) => html`<button class="pill" data-share="${k}" aria-pressed="${share[k] ? 'true' : 'false'}">${SOME[k]}</button>`)}</div></div>` : ''}
    ${kept ? html`<label class="flip"><span>Use the freezer first<small>${portions(kept)} in there</small></span><input type="checkbox" role="switch" data-freezer checked /></label>` : ''}
    ${avoided().length || theirs().length ? html`<p class="note tip-line safe">${icon('check')}<span>${avoided().length ? `Nothing with ${sayFoods(avoided()).replace(/ and ([^,]*)$/, ' or $1')}. ` : ''}${theirs().map((w) => `What you share with ${w.name} won’t have ${sayFoods(w.keys).replace(/ and ([^,]*)$/, ' or $1')}. `)}</span></p>` : html`<a class="text-btn left" href="#/settings">Any allergies? Set them first</a>`}
    ${training() ? html`<p class="note tip-line">${icon('pulse')}<span>It’ll suit your training: carbs before a big day, and quick dinners after one.</span></p>` : html`<button class="text-btn left" data-training>Training this week? Plan around it</button>`}
    <div class="sheet-foot"><button class="btn butter big grow" data-go>Fill ${title}</button></div>`, (el, close) => {
    el.addEventListener('change', (e) => { if ('freezer' in e.target.dataset) freezer = e.target.checked; });
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.share) {
        const k = b.dataset.share;
        share[k] = !share[k];
        b.setAttribute('aria-pressed', String(share[k]));
        if (share[k] && !many[k]) many[k] = all;
        atLeast();
        el.querySelector(`[data-row="${k}"]`).outerHTML = String(row(k));
      } else if (b.dataset.step) {
        const k = b.closest('[data-row]').dataset.row;
        const way = Number(b.dataset.step);
        many[k] = Math.min(12, Math.max(0, many[k] + way));
        if (names() && share[k] && many[k] < all) many[k] = way < 0 ? 0 : all; // everyone who's sharing it, or nobody
        b.closest('[data-row]').outerHTML = String(row(k));
        el.querySelector(`[data-row="${k}"] [data-step="${b.dataset.step}"]:not(:disabled)`)?.focus({ preventScroll: true });
      } else if ('training' in b.dataset) { state.settings.training = true; save(); close(); done(null); } else if ('go' in b.dataset) { state.settings.many = many; if (names()) state.settings.both = share; close(); done({ many, freezer, both: names() ? share : {} }); }
    });
  }, { label: 'Fill the gaps' });
}

/** The week they usually have: keep this one, or use it again. */
function usualSheet(days, title, some, done) {
  const n = countUsual();
  const empty = days.at(-1) < iso();
  const week = () => html`<ul class="usual">${usual().map((l, i) => { const names = l.map((p) => recipe(p.id)?.title).filter(Boolean); return names.length ? html`<li><b>${DAYS[(i + 1) % 7].slice(0, 3)}</b><span>${names.join(', ')}</span></li>` : ''; })}</ul>`;
  sheet(n ? html`<h2>Your usual week</h2><p class="note">${plural(n, 'meal')}.</p>${week()}
      ${empty ? '' : html`<button class="btn butter big wide-btn" data-use>${some ? 'Fill the gaps with it' : `Use it for ${title}`}</button>${some ? html`<button class="btn line wide-btn" data-swap-all>Replace ${title} with it</button>${days.some((d) => meals(d).some(isShared)) ? html`<p class="note under">Meals you’re sharing with ${names()} stay put.</p>` : ''}` : ''}`}
      ${some ? html`<button class="btn line wide-btn" data-keep>Save ${title} as my usual instead</button>` : ''}<button class="text-btn" data-forget>Forget my usual week</button>`
    : html`<h2>Save a usual week</h2><p class="note">If you tend to eat the same things, plan a week you like and save it. Then you can drop it into any other week in one tap.</p>${some ? html`<button class="btn butter big wide-btn" data-keep>Save ${title} as my usual</button>` : html`<p class="note"><b>Plan a few meals first</b>, then come back here.</p>`}`,
  (el, close) => el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    close();
    done('use' in d ? 'use' : 'swapAll' in d ? 'replace' : 'keep' in d ? 'keep' : 'forget');
  }), { label: 'Your usual week' });
}

/** Take a shared meal off: for everyone, or just for them. */
function dropSheet(p, done) {
  const they = names();
  sheet(html`<h2>Take ${recipe(p.id).title} off?</h2><p class="note">You’re sharing it with ${they}.</p><button class="btn butter big wide-btn" data-who="all">Take it off ${others().length > 1 ? 'everyone’s plan' : 'both plans'}</button><button class="btn line wide-btn" data-who="me">Just mine. ${they} can keep it</button>`, (el, close) => el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-who]');
    if (!b) return;
    close();
    done(b.dataset.who === 'me');
  }), { label: 'Take it off the plan?' });
}

export default function plan(params) {
  const start = monday(params.get('week') ? fromIso(params.get('week')) : new Date());
  const days = Array.from({ length: 7 }, (_, i) => iso(addDays(start, i)));
  const today = iso();
  const here = days.includes(today);
  const gap = Math.round((start - monday(new Date())) / 6048e5);
  const title = gap === 0 ? 'This week' : gap === 1 ? 'Next week' : gap === -1 ? 'Last week' : `${shortDate(days[0])} to ${shortDate(days[6])}`;
  const link = (n) => { const d = iso(addDays(start, n * 7)); return `#/plan${d === iso(monday(new Date())) ? '' : `?week=${d}`}`; };

  // With three meals a day, each one's portions are a line to tap, so the week stays short enough to take in.
  const fromWhere = (p) => (ours(p) ? 'From the freezer' : `From ${nameOf(p.from)}’s freezer`);
  /** If someone who's having it can't. */
  const flag = (p, r) => {
    const who = { me: eats(p) > 0, them: isShared(p) };
    const bad = short(r, who);
    const easy = clashes(r, who).find((c) => c.easy);
    return bad ? html`<small class="short">${bad}</small>` : easy ? html`<small class="leave">Leave the ${easy.food} out${easy.who === 'you' ? '' : ` for ${easy.who}`}</small>` : '';
  };
  const summary = (p) => [p.frozen ? fromWhere(p) : p.serves ? `Cooking ${p.serves}` : 'Leftovers', `eating ${halves(eats(p))}`].join(', ');
  const day = (d) => {
    const list = meals(d);
    const mine = list.filter((p) => eats(p) > 0);
    const known = mine.filter((p) => recipe(p.id).n);
    const sum = (k) => Math.round(known.reduce((n, p) => n + recipe(p.id)[k] * eats(p), 0));
    const past = d < today;
    const effort = dayIs(d);
    const some = list.some((p) => slot(p) !== 'dinner');
    const word = past || !training() ? '' : hint(d, mine.filter((p) => slot(p) === 'dinner'));
    const thaw = past ? [] : meals(iso(addDays(fromIso(d), 1))).filter((p) => p.frozen).map((p) => recipe(p.id).title);
    return html`<section class="day ${some ? 'busy' : ''} ${d === today ? 'today' : ''} ${past ? 'past' : ''}" data-day="${d}"><header><h2><span>${DAYS[fromIso(d).getDay()].slice(0, 3)}</span>${fromIso(d).getDate()}</h2></header><div class="day-body">
      ${training() && !(past && !effort) ? html`<button class="effort l${effort ? Math.min(level(d), 2) : 'x'}" data-effort><i></i><span><b>${effort || 'Rest, easy or big?'}</b>${doing(d) ? html`<small>${doing(d)}</small>` : ''}</span></button>` : ''}
      ${list.map((p, i) => { const r = recipe(p.id); return html`<article class="meal"><a href="#/r/${r.id}"><img src="${thumb(r.id)}" alt="" width="400" height="500" /><span>${some ? html`<em class="when">${WHEN[slot(p)]}</em>` : ''}<b>${r.title}</b>${isShared(p) ? html`<em class="shared">${icon('people')} With ${names()}</em>` : ''}<small>${p.frozen && r.freeze ? `Just add ${r.freeze.add}` : html`${duration(r.time)}${r.ahead ? ` + ${r.ahead}` : ''}`}</small>${flag(p, r)}${p.frozen && !p.used && ours(p) && batches(r.id).length && left(r.id) < 0 ? html`<small class="short">Only ${total(r.id)} in there</small>` : ''}</span></a>${some ? html`<button class="many" data-many="${d} ${i}" aria-expanded="${wide.has(`${d} ${i}`) ? 'true' : 'false'}">${summary(p)}${icon('next')}</button>` : ''}<div class="portions ${some && !wide.has(`${d} ${i}`) ? 'shut' : ''}" data-i="${i}">${p.frozen ? (p.out && !p.used ? html`<div><span>Taking out</span>${stepper(p.out, 'portions to take out', 'out')}</div>` : '') : html`<div><span>${p.serves ? 'Cooking' : 'Leftovers'}</span>${stepper(p.serves, 'portions to cook', 'serves', 0)}</div>`}<div><span>I’ll eat</span>${stepper(eats(p), 'portions to eat', 'eat', 0)}</div>${r.freeze || p.frozen ? html`<button class="pill ${p.frozen ? 'on' : ''}" data-frozen aria-label="${p.frozen ? `From the freezer. Cook ${r.title} instead` : `Have ${r.title} from the freezer`}">${icon('snow')} ${p.frozen ? fromWhere(p) : 'Got it in the freezer?'}</button>` : ''}${names() && !past ? html`<button class="pill ${isShared(p) ? 'on' : ''}" data-sharing aria-pressed="${isShared(p) ? 'true' : 'false'}" aria-label="Share ${r.title} with ${names()}">${icon('people')} ${isShared(p) ? `Sharing with ${names()}` : `Share with ${names()}`}</button>` : ''}<button class="round quiet bin" data-remove="${i}" aria-label="Remove ${r.title}">${icon('bin')}</button></div></article>`; })}
      ${known.length ? html`<p class="sum">What you’ll eat: <b>${sum('protein')}g protein</b> · ${sum('carbs')}g carbs · ${sum('fat')}g fat${known.length < mine.length ? ', not counting your own' : ''}</p>` : ''}
      ${word ? html`<p class="thaw carbs">${icon('pulse')}<span>${word}</span></p>` : ''}
      ${thaw.length ? html`<p class="thaw">${icon('snow')}<span>Before bed, move ${thaw.length > 1 ? `${thaw.slice(0, -1).join(', ')} and ${thaw.at(-1)}` : thaw[0]} from the freezer to the fridge.</span></p>` : ''}
      ${past && !list.length ? html`<p class="none">Nothing planned</p>` : html`<button class="add ${list.length ? 'again' : ''}" data-add>${icon('plus')} ${list.length ? 'Add another' : 'Add a meal'}</button>${list.filter((p) => p.serves && slot(p) === 'dinner').length > 1 && !past ? html`<button class="add" data-together>${icon('dishes')} Cook them all at once</button>` : ''}`}</div></section>`;
  };
  const planned = () => days.flatMap(meals);

  return {
    tab: 'plan',
    title: 'Plan',
    ...PINK_PAGE,
    live: true,
    body: html`${pinkHead(html`<div class="week"><h1 class="page-title">${title}</h1><nav><a class="round quiet" href="${link(-1)}" data-swap aria-label="Week before">${icon('back')}</a><a class="round quiet" href="${link(1)}" data-swap aria-label="Week after">${icon('next')}</a></nav></div>
      <div class="two"><button class="btn line" data-fill ${days[6] < today ? 'hidden' : ''}>${icon('shuffle')} Fill the gaps</button><button class="btn line" data-usual>${icon('sync')} Usual week</button><button class="btn line" data-shop>${icon('shop')} Shop for it</button><button class="btn line" data-send>${icon('share')} Share it</button></div>`, 'narrow')}<div class="plan">
      <div data-days>${days.map(day)}</div>${names() ? html`<a class="with-line" href="#/with">${icon('people')} Planning with ${names()}</a>` : html`<a class="use-up mint ask-with" href="#/with">${icon('people')}<span><b>${state.table ? 'Invitation sent?' : 'Plan together'}</b>${state.table ? 'See the code, and who’s joined' : 'Share some meals with someone you eat with'}</span>${icon('next')}</a>`}</div>`,
    mount(el, go) {
      const draw = () => { el.querySelector('[data-days]').innerHTML = days.map(day).join(''); };
      if (here && days.indexOf(today) > 2) requestAnimationFrame(() => { const t = el.querySelector('.today'); if (t && !go.restored) scrollTo({ top: t.offsetTop - 90 }); });
      /** Remember the plan as it is, to go back to. */
      const before = () => { const was = JSON.stringify([state.plan, state.usual]); return () => { const [old, week] = JSON.parse(was); backTo(old); state.usual = week; save(); draw(); }; };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        const d = b.closest('[data-day]')?.dataset.day;
        if (b.dataset.many) { const k = b.dataset.many; if (!wide.delete(k)) wide.add(k); draw(); el.querySelector(`[data-many="${k}"]`).focus({ preventScroll: true }); } else if ('add' in b.dataset) pickSheet(d, draw);
        else if ('send' in b.dataset) {
          if (!planned().length) toast('Plan something first');
          else sendSheet(days, title.toLowerCase());
        } else if ('together' in b.dataset) { setTogether(meals(d).filter((p) => p.serves && slot(p) === 'dinner'), d); go.to('#/together'); }
        else if (b.dataset.remove) {
          const gone = meals(d)[Number(b.dataset.remove)];
          const off = (mine) => {
            const at = state.plan[d]?.indexOf(gone) ?? -1;
            if (at < 0) return; // someone else got there first
            if (mine) leaveItToThem(gone);
            state.plan[d].splice(at, 1);
            if (!state.plan[d].length) delete state.plan[d];
            save();
            draw();
            toast(mine ? `Off your plan. It’s still on ${names()}’s` : 'Taken off the plan', 'Undo', () => { (state.plan[d] ??= []).splice(at, 0, gone); save(); draw(); });
          };
          if (isShared(gone)) dropSheet(gone, off); else off();
        } else if ('sharing' in b.dataset) {
          const i = b.closest('[data-i]').dataset.i;
          const p = meals(d)[Number(i)];
          if (isShared(p)) {
            const theirs = p.by !== me();
            keepToMyself(p);
            toast(theirs ? `Changes to it are only yours now. It’s still on ${names()}’s plan` : `Off ${names()}’s plan. It’s just on yours`);
          } else { shareMeal(p); const bad = short(recipe(p.id), { me: false }); toast(bad ? `On ${names()}’s plan too. It ${bad[0].toLowerCase()}${bad.slice(1)}` : `On ${names()}’s plan too`); }
          save();
          draw();
          el.querySelector(`[data-day="${d}"] [data-i="${i}"] [data-sharing]`)?.focus({ preventScroll: true });
        } else if ('frozen' in b.dataset) {
          const i = b.closest('[data-i]').dataset.i;
          const p = meals(d)[Number(i)];
          if (p.frozen) { for (const k of ['frozen', 'out', 'used', 'from']) delete p[k]; p.serves = had.get(p) || Math.max(servesFor(recipe(p.id)), isShared(p) ? others().length + 1 : 1); } else { had.set(p, p.serves); Object.assign(p, fromFreezer(p.id), isShared(p) ? { from: me() } : {}); }
          save();
          draw();
          el.querySelector(`[data-day="${d}"] [data-i="${i}"] [data-frozen]`)?.focus({ preventScroll: true });
        } else if (b.dataset.step) {
          const p = meals(d)[Number(b.closest('[data-i]').dataset.i)];
          const kind = b.closest('[data-stepper]').dataset.stepper;
          const way = Number(b.dataset.step);
          if (kind === 'out') p.out = Math.min(24, Math.max(1, p.out + way));
          else if (kind === 'eat') p.eat = Math.min(6, Math.max(0, eats(p) + way / 2));
          else p.serves = Math.min(24, Math.max(0, p.serves + way));
          save();
          const i = b.closest('[data-i]').dataset.i;
          draw();
          el.querySelector(`[data-day="${d}"] [data-i="${i}"] [data-stepper="${kind}"] [data-step="${way}"]:not(:disabled)`)?.focus({ preventScroll: true });
        } else if ('fill' in b.dataset) {
          fillSheet(days, title.toLowerCase(), (how) => {
            if (!how) { draw(); toast('Tap each day to say how hard it is'); return; }
            const undo = before();
            const n = fillWeek(days, how.many, how);
            save();
            draw();
            if (n) toast(`${plural(n, 'meal')} added`, 'Undo', undo);
            else toast(Object.values(how.many).some(Boolean) ? 'No gaps left to fill' : 'Choose at least one meal to fill');
          });
        } else if ('usual' in b.dataset) {
          usualSheet(days, title.toLowerCase(), planned().length > 0, (what) => {
            const undo = before();
            if (what === 'keep') { keepUsual(days); save(); toast('Saved as your usual week', 'Undo', undo); return; }
            if (what === 'forget') { dropUsual(); save(); toast('Forgotten', 'Undo', undo); return; }
            const n = useUsual(days, { replace: what === 'replace' });
            save();
            draw();
            toast(n ? `${plural(n, 'meal')} added` : 'Nothing to add: those meals are already planned', n ? 'Undo' : '', undo);
          });
        } else if ('effort' in b.dataset) {
          daySheet(d, () => { draw(); el.querySelector(`[data-day="${d}"] [data-effort]`)?.focus({ preventScroll: true }); });
        } else if ('shop' in b.dataset) {
          const ahead = days.filter((x) => x >= today).flatMap(meals);
          const list = ahead.filter((p) => p.serves); // leftovers and what's in the freezer are already bought
          if (!list.length) return toast(ahead.length ? `It’s all ${ahead.every((p) => p.frozen) ? 'from the freezer' : ahead.some((p) => p.frozen) ? 'leftovers or from the freezer' : 'leftovers'}, so there’s nothing to buy` : planned().length ? 'Those days have been and gone' : 'Plan something first');
          const put = () => {
            const was = JSON.stringify(state.shop);
            const got = list.map((p) => p.got);
            const n = shopFor(list);
            save();
            const undo = () => { Object.assign(state.shop, JSON.parse(was)); list.forEach((p, i) => { if (got[i]) p.got = got[i]; else delete p.got; }); save(); };
            if (n) toast(`${plural(n, 'meal')} on your list${n < list.length ? '. The rest were already' : ''}`, 'Undo', undo);
            else toast('These are on your list already', 'Add again', () => { for (const p of list) delete p.got; put(); });
          };
          put();
        }
      });
    },
  };
}
