// Serve it all together: several dishes, one time to eat, one list of what to do when.
import { html, raw, state, save, iso, fromIso, addDays, dayName, shortDate, duration, plural } from '../core.js';
import { recipe, RECIPES, find, suits, orElse, plainStep, amount, agree, COURSE, origin } from '../data.js';
import { runningOrder, CHOP } from '../schedule.js';
import { icon, sheet, plantPill, stepper, thumb, toast, greenHead, GREEN_PAGE } from '../ui.js';
import { awake } from '../awake.js';
import { startTimer } from '../timers.js';
import { servesFor, stepHtml } from './recipe.js';

const MENUS = [
  ['Curry night', 'black-daal paneer-ruby garlic-naan mint-raita'],
  ['Sunday lunch', 'roast-beef-yorkshires apple-crumble'],
  ['Tapas', 'tortilla-espanola patatas-bravas gambas-al-ajillo padron'],
  ['Mezze', 'lamb-kofta hummus-proper fattoush-halloumi baba-ganoush'],
  ['Thai table', 'green-curry som-tam mango-sticky-rice'],
].map(([name, ids]) => [name, ids.split(' ')]);
/** The ones where there's a version of every dish that suits them. */
const menus = () => MENUS.map(([name, ids]) => [name, ids.map((id) => orElse(recipe(id))?.id)]).filter(([, ids]) => ids.every(Boolean));

const time = (d) => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
const five = (d) => new Date(Math.floor(d / 3e5) * 3e5); // nobody cooks to the minute
const key = (j) => `${j.r.id}:${j.step}`;

/** Start again with these dishes. */
export function setTogether(dishes, day) {
  state.together = { ...state.together, dishes: dishes.map((d) => ({ id: d.id, serves: d.serves })), day: day ?? '', done: {}, late: 0 };
  save();
}

export default function together() {
  const s = state.together;
  s.dishes = s.dishes.filter((d) => recipe(d.id));
  const today = iso();
  if (!s.day || s.day < today) { if (s.day) { s.done = {}; s.late = 0; } s.day = today; }
  const eating = () => { const [h, m] = s.at.split(':').map(Number); const d = fromIso(s.day); d.setHours(h, m + s.late, 0, 0); return d; };
  const order = () => runningOrder(s.dishes.map((d) => ({ r: recipe(d.id) })), eating());
  const scale = (r) => s.dishes.find((d) => d.id === r.id).serves / r.serves;

  const chopping = (r) => {
    const f = scale(r);
    const l = r.ingredients.filter((i) => CHOP.test(i[2])).map(([n, unit, name]) => `${amount(n, unit, f)} ${agree(name, n * f, unit)}`.trim());
    return html`<b>Get your chopping done:</b> ${l.join('; ')}.`;
  };
  const row = (j) => {
    const done = s.done[key(j)];
    const text = j.step === -2 ? html`<b>Turn the oven on</b> to ${j.temp}°C fan.` : j.step === -1 ? chopping(j.r) : stepHtml(j.r.method[j.step], scale(j.r));
    const long = j.wait >= 480 || j.ahead;
    const wait = j.wait >= 6 ? html`<p class="then">${icon('clock')}<span>${long ? html`Then leave it. You’ll come back to it later.` : html`Then leave it for ${duration(j.wait >= 20 ? Math.round(j.wait / 5) * 5 : j.wait)}, until about ${time(five(j.ready))}`}</span>${long || done ? '' : html`<button class="btn small line" data-timer="${key(j)}" data-min="${j.wait}">${icon('timer')} Timer</button>`}</p>` : '';
    return html`<li class="job" data-id="${j.r.id}"><button class="tick" data-tick="${key(j)}" aria-pressed="${done ? 'true' : 'false'}" aria-label="Done"><span class="box">${icon('check')}</span></button><div><p class="whose"><img src="${thumb(j.r.id)}" alt="" width="400" height="500" />${j.r.title}</p><p class="do">${text}</p>${wait}</div></li>`;
  };
  const plan = () => {
    const o = order();
    const now = new Date();
    const groups = [];
    for (const j of o.jobs) { const t = five(j.at); const g = groups.at(-1); if (g && +g.t === +t) g.jobs.push(j); else groups.push({ t, jobs: [j] }); }
    const next = o.jobs.find((j) => !s.done[key(j)]);
    const eat = eating();
    const begun = Object.keys(s.done).length > 0;
    const behind = !begun && o.start < now - 6e5;
    const soonest = new Date(Math.ceil((+now + (eat - o.start)) / 3e5) * 3e5);
    let day = '';
    return html`<div class="sums"><p><b>${time(five(o.start))}</b><span>${iso(o.start) === s.day ? 'start' : `start ${dayName(iso(o.start)).replace(/^(To|Yes)/, (x) => x.toLowerCase())}`}</span></p><p><b>${duration(Math.max(5, Math.round(o.hands / 5) * 5))}</b><span>hands-on</span></p><p><b>${time(eat)}</b><span>eat</span></p></div>
      ${behind ? html`<aside class="tip"><h3>That needed to start at ${time(five(o.start))}</h3><p>${o.jobs.some((j) => j.wait >= 480) ? 'One of these has to be started the day before, so pick a later day.' : html`Start now and you’d be eating at about ${time(soonest)}.`}</p>${o.jobs.some((j) => j.wait >= 480) || iso(soonest) !== today ? html`<button class="btn small" data-tomorrow>Make it tomorrow</button>` : html`<button class="btn small" data-at="${time(soonest).padStart(5, '0')}">Eat at ${time(soonest)}</button>`}</aside>` : ''}
      ${o.clash ? html`<p class="note clash"><b>They both want the oven around ${time(five(o.clash.at))}.</b> ${o.clash.dishes.map((c) => `${c.r.title} at ${c.temp}°C`).join(', ')}. Use the higher heat, put the other one on a lower shelf and check it often.</p>` : ''}
      <ol class="order">${groups.map((g) => {
        const d = iso(g.t);
        const head = d === day ? '' : html`<h3 class="which">${(day = d) === s.day && groups[0] === g && s.day === today ? '' : `${dayName(d)}${['Today', 'Tomorrow', 'Yesterday'].includes(dayName(d)) ? '' : `, ${shortDate(d)}`}`}</h3>`;
        return html`${head}<li class="when ${g.jobs.includes(next) ? 'next' : ''} ${g.jobs.every((j) => s.done[key(j)]) ? 'past' : ''}"><h3><time>${time(g.t)}</time></h3><ul>${g.jobs.map(row)}</ul></li>`;
      })}<li class="when table"><h3><time>${time(eat)}</time></h3><p>Everything on the table.</p></li></ol>
      <button class="btn line wide" data-reset ${begun || s.late ? '' : raw('hidden')}>Start the list again</button>`;
  };
  const body = () => {
    if (!s.dishes.length) {
      const planned = Object.entries(state.plan).filter(([d, l]) => d >= today && l.filter((p) => p.serves && recipe(p.id)).length > 1).sort()[0];
      return html`<button class="btn butter big wide-btn" data-add>${icon('plus')} Pick your dishes</button>
        ${planned ? html`<h2 class="or">On your plan</h2><ul class="menus"><li><button data-plan="${planned[0]}"><span class="has">${planned[1].filter((p) => p.serves).map((p) => recipe(p.id)).filter(Boolean).map((r) => html`<img src="${thumb(r.id)}" alt="" />`)}</span><b>${dayName(planned[0])}</b></button></li></ul>` : ''}
        <h2 class="or">Or start with one of these</h2><ul class="menus">${menus().map(([name, ids], i) => html`<li><button data-menu="${i}"><span class="has">${ids.map((id) => html`<img src="${thumb(id)}" alt="" />`)}</span><span><b>${name}</b><small>${ids.map((id) => recipe(id).title.split(/ with |,/)[0]).join(', ')}</small></span></button></li>`)}</ul>`;
    }
    return html`<div class="picked">${s.dishes.map((d, i) => { const r = recipe(d.id); return html`<article class="meal"><a href="#/r/${r.id}"><img src="${thumb(r.id)}" alt="" width="400" height="500" /><span><b>${r.title}</b><small>${duration(r.time)}${r.ahead ? ` + ${r.ahead}` : ''}</small></span></a><div class="meal-row"><span data-i="${i}">${stepper(d.serves, 'servings')}</span><button class="round quiet" data-remove="${i}" aria-label="Take off ${r.title}">${icon('bin')}</button></div></article>`; })}
        <button class="add again" data-add>${icon('plus')} Add another dish</button></div>
      <div class="eat"><label><span>Eat on</span><input type="date" data-day value="${s.day}" min="${today}" max="${iso(addDays(new Date(), 60))}" /></label><label><span>at</span><input type="time" data-time value="${s.at}" step="300" /></label></div>
      <div data-plan-out>${plan()}</div>`;
  };

  return {
    tab: 'plan',
    title: 'All at once',
    ...GREEN_PAGE,
    body: html`${greenHead('All at once', s.dishes.length ? '' : 'Pick a few dishes and when you want to eat. You’ll get one list of what to do and when, so it all lands on the table together.')}<div class=\"together\"><div data-body>${body()}</div></div>
      <div class="late" data-late ${s.dishes.length ? '' : raw('hidden')}><button class="btn">${icon('clock')} Running 10 minutes late</button></div>`,
    mount(el, go) {
      // Keep the screen on while there's cooking to do: from just before the start until an hour after eating.
      const watch = () => { if (!s.dishes.length) return awake(false); const o = order(); const now = Date.now(); awake(now > o.start - 9e5 && now < +eating() + 36e5); };
      const draw = () => {
        el.querySelector('[data-body]').innerHTML = String(body());
        el.querySelector('.intro')?.toggleAttribute('hidden', s.dishes.length > 0);
        el.querySelector('[data-late]').hidden = !s.dishes.length || !Object.keys(s.done).length;
        watch();
      };
      const redo = () => { el.querySelector('[data-plan-out]').innerHTML = String(plan()); el.querySelector('[data-late]').hidden = !Object.keys(s.done).length; watch(); };
      const fresh = () => { s.done = {}; s.late = 0; save(); };
      const pick = () => {
        let plant = false;
        const list = (q) => (q || plant ? find({ q, picks: plant ? { diet: ['plant'] } : {} }) : [...Object.keys(state.saved).map(recipe).filter((r) => r && suits(r)), ...RECIPES.filter((r) => suits(r) && !['main', 'breakfast'].includes(r.course))]).filter((r) => !s.dishes.some((d) => d.id === r.id)).slice(0, 50);
        const rows = (q) => html`${list(q).map((r) => html`<li><button data-pick="${r.id}"><img src="${thumb(r.id)}" alt="" width="400" height="500" loading="lazy" /><span><b>${r.title}</b><small>${duration(r.time)} · ${COURSE[r.course] ?? origin(r)}</small></span></button></li>`)}`;
        sheet(html`<h2>Add a dish</h2><label class="field">${icon('search')}<input type="search" placeholder="Find a recipe" aria-label="Find a recipe" autocomplete="off" /></label><div class="pills only">${plantPill(false)}</div><p class="note" data-what>${Object.keys(state.saved).length ? 'Saved recipes, then bites and sides' : 'Bites and sides, or search for anything'}</p><ul class="pick" data-rows>${rows('')}</ul>`, (sh, close) => {
          const input = sh.querySelector('input');
          const show = () => { const q = input.value.trim(); sh.querySelector('[data-rows]').innerHTML = String(rows(q)); sh.querySelector('[data-what]').textContent = q || plant ? plural(find({ q, picks: plant ? { diet: ['plant'] } : {} }).length, 'recipe') : 'Bites and sides, or search for anything'; };
          input.addEventListener('input', show);
          sh.addEventListener('click', (e) => { const p = e.target.closest('[data-plant]'); if (p) { plant = !plant; p.setAttribute('aria-pressed', String(plant)); show(); return; } const id = e.target.closest('[data-pick]')?.dataset.pick; if (!id) return; s.dishes.push({ id, serves: servesFor(recipe(id)) }); fresh(); close(); draw(); });
        }, { label: 'Add a dish', tall: true });
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        const d = b.dataset;
        if ('add' in d) pick();
        else if (d.menu) { s.dishes = menus()[d.menu][1].map((id) => ({ id, serves: servesFor(recipe(id)) })); fresh(); draw(); scrollTo({ top: 0 }); }
        else if (d.plan) { s.dishes = state.plan[d.plan].filter((p) => p.serves && recipe(p.id)).map((p) => ({ ...p })); s.day = d.plan; fresh(); draw(); scrollTo({ top: 0 }); }
        else if (d.remove) { const old = JSON.stringify(s); s.dishes.splice(Number(d.remove), 1); fresh(); draw(); toast('Taken off', 'Undo', () => { Object.assign(s, JSON.parse(old)); save(); draw(); }); }
        else if (d.step) { const x = s.dishes[b.closest('[data-i]').dataset.i]; x.serves = Math.min(24, Math.max(1, x.serves + Number(d.step))); save(); draw(); }
        else if (d.tick) { if (s.done[d.tick]) delete s.done[d.tick]; else s.done[d.tick] = 1; save(); redo(); }
        else if (d.timer) { const [id, step] = d.timer.split(':'); startTimer(id, Number(step), { s: Number(d.min) * 60, label: duration(Number(d.min)), range: false }); }
        else if (d.at) { s.at = d.at; fresh(); draw(); }
        else if ('tomorrow' in d) { s.day = iso(addDays(new Date(), 1)); fresh(); draw(); }
        else if ('reset' in d) { fresh(); draw(); }
        else if (b.closest('[data-late]')) { s.late += 10; save(); redo(); toast(`Moved on. Now eating at ${time(eating())}`, 'Undo', () => { s.late -= 10; save(); redo(); }); }
      });
      el.addEventListener('change', (e) => {
        if (e.target.matches('[data-day]') && e.target.value >= today) s.day = e.target.value;
        else if (e.target.matches('[data-time]') && e.target.value) s.at = e.target.value;
        else return;
        s.late = 0;
        save();
        redo();
      });
      draw();
      const t = setInterval(watch, 6e4);
      return () => { clearInterval(t); awake(false); };
    },
  };
}
