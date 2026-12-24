// Fill the freezer: soups, sauces and stews to make now, with what's left to add on the night.
import { html, raw, plural } from '../core.js';
import { isPlant } from '../data.js';
import { GROUPS, freezable, justCarb } from '../freezer.js';
import { card, plantPill, greenHead, GREEN_PAGE } from '../ui.js';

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
  return {
    tab: 'home',
    title: 'Fill the freezer',
    ...GREEN_PAGE,
    body: html`${greenHead('Fill the freezer', 'Cook once and freeze the rest in portions. On the night, heat a cube and just add the rice, pasta or bread.')}
      <div class="freezer">
        <details class="how-to"><summary>How to freeze it well</summary><ol>${HOW.map(([t, x]) => html`<li><p><b>${t}.</b> ${x}</p></li>`)}</ol>${WHY.map(([t, x]) => html`<details class="why"><summary>${t}</summary><p>${x}</p></details>`)}</details>
        <div class="quick">${plantPill(plant)}${pills.map(([k, name]) => html`<button class="pill" data-show="${k}" aria-pressed="${k === pick ? 'true' : 'false'}">${name}</button>`)}</div>
        <div data-shown>${shown()}</div>
        <a class="btn line" data-all href="#/search?ahead=freeze${plant ? '&diet=plant' : ''}">Search and filter these</a>
      </div>`,
    mount(el, go) {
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
