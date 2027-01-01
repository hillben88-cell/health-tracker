// Fill the freezer: soups, sauces and stews to make now, with what's left to add on the night.
import { html, raw, state, save, iso, addDays, shortDate, plural } from '../core.js';
import { isPlant, find } from '../data.js';
import { GROUPS, freezable, justCarb, stocked, store, take, putBack, batches, bestBy, portions, spoken } from '../freezer.js';
import { card, plantPill, greenHead, GREEN_PAGE, icon, stepper, thumb, sheet, toast } from '../ui.js';
import { planSheet } from './recipe.js';

const HOW = [
  ['Cool it quickly', 'Spread it out in something shallow, and get it in the freezer within two hours of cooking.'],
  ['Fill the tray', 'Leave a finger’s width at the top, as food swells when it freezes. Once it’s solid, pop the cubes into a bag with the name and date on.'],
  ['Defrost it in the fridge', 'Overnight is best, then eat it within 24 hours. Soups and smooth sauces can go straight into a pan with a splash of water.'],
  ['Heat it properly', 'Steaming hot all the way through, and only once. Take out what you’ll eat.'],
];
const WHY = [
  ['Why freeze it in small cubes?', 'Small portions freeze fast, which keeps the ice crystals small. Big crystals burst the food open, and that’s what makes it watery later.'],
  ['Why leave out the rice and pasta?', 'They keep soaking up the sauce, then turn soft and grainy. Cooked fresh, they’re ready by the time the sauce is hot.'],
  ['Why does it look split when it thaws?', 'Fat and water part as they freeze. A splash of water and a good stir over the heat brings them back together.'],
];

const WHEN = [['Today', 0], ['A week ago', 7], ['A month ago', 30], ['2 months ago', 61]];
/** How many portions are going in, and when they were frozen. */
export function putSheet(r, n, done) {
  let days = 0;
  sheet(html`<h2>Into the freezer</h2><p class="note">${r.title}</p><div class="count"><span>Portions</span><span data-n>${stepper(n, 'portions', 'freeze')}</span></div>
    <p class="note">When did you freeze it?</p><div class="pills only">${WHEN.map(([name, d]) => html`<button class="pill" data-ago="${d}" aria-pressed="${d ? 'false' : 'true'}">${name}</button>`)}</div><div class="sheet-foot"><button class="btn butter big grow" data-in>Add to your freezer</button></div>`, (el, close) => el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.step) { n = Math.min(24, Math.max(1, n + Number(b.dataset.step))); el.querySelector('[data-n]').innerHTML = String(stepper(n, 'portions', 'freeze')); }
    else if (b.dataset.ago) { days = Number(b.dataset.ago); el.querySelectorAll('[data-ago]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); } else {
      store(r.id, n, iso(addDays(new Date(), -days)));
      save();
      close();
      toast(`${portions(n)} in your freezer`);
      done?.();
    }
  }), { label: 'Into the freezer' });
}
/** Find what went in. */
function findSheet(done) {
  const rows = (l) => l.slice(0, 60).map((r) => html`<li><button data-pick="${r.id}"><img src="${thumb(r.id)}" alt="" width="400" height="500" loading="lazy" /><span><b>${r.title}</b><small>${GROUPS[r.freeze.as]}</small></span></button></li>`);
  const first = () => { const made = Object.keys(state.cooked); return freezable().sort((a, b) => made.includes(b.id) - made.includes(a.id)); };
  let list = first();
  sheet(html`<h2>What’s in there?</h2><label class="field">${icon('search')}<input type="search" placeholder="Find a recipe" aria-label="Find a recipe" autocomplete="off" /></label><ul class="pick" data-rows>${rows(list)}</ul>`, (el) => {
    el.addEventListener('input', (e) => { const q = e.target.value.trim(); list = q ? find({ q, picks: { ahead: ['freeze'] }, every: true }) : first(); el.querySelector('[data-rows]').innerHTML = rows(list).join('') || '<li class="note">Nothing that freezes by that name.</li>'; });
    el.addEventListener('click', (e) => { const id = e.target.closest('[data-pick]')?.dataset.pick; if (id) putSheet(list.find((r) => r.id === id), 2, done); });
  }, { label: 'What’s in the freezer?', tall: true });
}

export default function freezer(params) {
  let plant = params.has('plant');
  const pills = [['', 'All'], ['carb', 'Just add a carb'], ...Object.entries(GROUPS)];
  let pick = pills.some(([k]) => k === params.get('show')) ? params.get('show') : '';
  const cards = (l) => html`<div class="grid">${l.map((r) => card(r, { meta: html`<b class="did">Just add</b> ${r.freeze.add}` }))}</div>`;
  const shown = () => {
    const all = freezable(plant ? isPlant : undefined);
    const groups = pick === 'carb' ? [['', 'Just add a carb', all.filter(justCarb)]] : Object.entries(GROUPS).filter(([k]) => !pick || k === pick).map(([k, name]) => [k, name, all.filter((r) => r.freeze.as === k)]).filter(([, , l]) => l.length);
    if (!groups.length) return html`<p class="note none">No plant-based ones here yet.</p>`;
    return html`${groups.map(([, name, l]) => html`<section><header class="row-head"><h2>${name}</h2><span class="note">${plural(l.length, 'recipe')}</span></header>${cards(l)}</section>`)}`;
  };
  const inside = () => {
    const l = stocked({ all: true });
    const item = ({ r, n, at, soon }) => { const due = spoken(r.id); return html`<li data-id="${r.id}"><a href="#/r/${r.id}"><img src="${thumb(r.id)}" alt="" width="400" height="500" /><span><b>${r.title}</b><small>${soon ? html`<em>Best by ${bestBy(at)}</em>` : `Frozen ${shortDate(at)}`}${due ? ` · ${due} planned` : ''}</small></span></a><div>${stepper(n, `portions of ${r.title}`, 'left', 0)}<button class="pill" data-plan>${icon('plan')} Plan it</button></div></li>`; };
    return html`<section class="stock"><header class="row-head"><h2>In your freezer</h2>${l.length ? html`<span class="note">${portions(l.reduce((n, s) => n + s.n, 0))}</span>` : ''}</header>
      ${l.length ? html`<p class="note">Oldest first. Anything you plan from here is taken off once you’ve eaten it.</p><ul>${l.map(item)}</ul>` : html`<p class="note">Keep count of what’s in there. Dollop will use the oldest first when it plans your week, and take it off once you’ve eaten it.</p>`}
      <button class="btn line wide-btn" data-put>${icon('plus')} ${l.length ? 'Add something else' : 'Add what’s in there now'}</button></section>`;
  };
  return {
    tab: 'home',
    title: 'The freezer',
    live: true,
    ...GREEN_PAGE,
    body: html`${greenHead('The freezer', 'Cook once and freeze the rest in portions. On the night, heat a cube and just add the rice, pasta or bread.')}
      <div class="freezer"><div data-stock>${inside()}</div>
        <h2 class="fill-it">Fill it up</h2>
        <details class="how-to"><summary>How to freeze it well</summary><ol>${HOW.map(([t, x]) => html`<li><p><b>${t}.</b> ${x}</p></li>`)}</ol>${WHY.map(([t, x]) => html`<details class="why"><summary>${t}</summary><p>${x}</p></details>`)}</details>
        <div class="quick">${plantPill(plant)}${pills.map(([k, name]) => html`<button class="pill" data-show="${k}" aria-pressed="${k === pick ? 'true' : 'false'}">${name}</button>`)}</div>
        <div data-shown>${shown()}</div>
        <a class="btn line" data-all href="#/search?ahead=freeze${plant ? '&diet=plant' : ''}">Search and filter these</a>
      </div>`,
    mount(el, go) {
      const drawStock = () => { el.querySelector('[data-stock]').innerHTML = String(inside()); };
      el.querySelector('[data-stock]').addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        const id = b.closest('[data-id]')?.dataset.id;
        if ('put' in b.dataset) findSheet(drawStock);
        else if ('plan' in b.dataset) planSheet(stocked({ all: true }).find((s) => s.r.id === id).r, drawStock, { freezer: true });
        else {
          const was = JSON.stringify(state.stock);
          const up = b.dataset.step === '1';
          if (up) putBack(id); else take(id, 1);
          save();
          drawStock();
          if (!up && !batches(id).length) toast('That’s the last of it', 'Undo', () => { state.stock = JSON.parse(was); save(); drawStock(); });
          else el.querySelector(`[data-stock] [data-id="${id}"] [data-step="${b.dataset.step}"]:not(:disabled)`)?.focus({ preventScroll: true });
        }
      });
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-show], [data-plant]');
        if (!b) return;
        if ('plant' in b.dataset) plant = !plant;
        else pick = b.dataset.show;
        for (const p of el.querySelectorAll('[data-show]')) p.setAttribute('aria-pressed', String(p.dataset.show === pick));
        el.querySelector('[data-plant]').setAttribute('aria-pressed', String(plant));
        el.querySelector('[data-all]').setAttribute('href', `#/search?ahead=freeze${plant ? '&diet=plant' : ''}`);
        el.querySelector('[data-shown]').innerHTML = String(shown());
        b.scrollIntoView({ block: 'nearest', inline: 'center' });
        const u = [pick && `show=${pick}`, plant && 'plant=1'].filter(Boolean).join('&');
        go.replace(`#/freezer${u ? `?${u}` : ''}`);
      });
    },
  };
}
