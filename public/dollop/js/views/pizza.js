// Pizza night: dough worked out for however many, whatever size and whenever, then what to put on it.
import { html, raw, state, save, iso, addDays, fromIso, dayName, shortDate, plural, DAYS } from '../core.js';
import { collection } from '../collections.js';
import { LONG, SIZES, weights, soonest, fits, best, begin, timeline, stamp, unstamp, clock, sayDay, inLine, usualTime, night } from '../dough.js';
import { grid, greenHead, GREEN_PAGE, icon, stepper, toast } from '../ui.js';

const HOW = [
  ['Flour the peel, and be quick', 'Dust it lightly, top the pizza, then give it a shake. If it won’t slide, lift the edge and throw a little more flour under.'],
  ['Check the stone, not the air', 'An infrared thermometer is the one gadget worth having. Without one, a pinch of flour on the stone should brown in a few seconds.'],
  ['Go easy on toppings', 'About 3 tablespoons of sauce and 80g of cheese for a 12 inch. Any more and the middle stays wet.'],
  ['Turn it every 20 seconds', 'The flame’s at the back, so that side cooks fastest. Wait for the base to set first, or it’ll tear.'],
  ['Let it heat back up', 'Each pizza cools the stone. Give it a few minutes before the next, or the base comes out pale.'],
];
const WHY = [
  ['Why such a hot oven?', 'The rim sets in about a minute, before it’s had time to dry out. That’s why it’s crisp outside and still soft inside.'],
  ['Why so little yeast?', 'It’s working for days, not hours. Too much would use up all the sugar, and the dough would go slack and pale.'],
  ['Why 00 flour?', 'It’s milled very fine, so it stretches thin without tearing and doesn’t burn as quickly. Strong white bread flour works too, with a chewier crust.'],
];

let want = null; // what's in the form, kept while the app's open

export default function pizza() {
  const list = collection('pizza').list();
  const kept = () => night();
  let editing = !kept();
  if (!want) want = { n: Math.min(12, Math.max(1, state.settings.many?.dinner ?? 2)), size: 12, at: usualTime(), nights: null };
  const again = () => { if (best(want.at) == null) Object.assign(want, { at: usualTime(), nights: null }); }; // the evening they had in mind has gone
  again();
  const nightsNow = () => { const f = fits(want.at); return want.nights != null && f[want.nights] ? want.nights : best(want.at); };
  const plan = () => { const nights = nightsNow(); return nights == null ? null : { n: want.n, size: want.size, nights, at: want.at, mix: begin(want.at, nights) }; };

  const days = () => { const chosen = iso(new Date(want.at)); const l = Array.from({ length: 11 }, (_, i) => iso(addDays(new Date(), i))); if (!l.includes(chosen)) l.push(chosen); return l.map((d, i) => html`<option value="${d}" ${d === chosen ? raw('selected') : ''}>${i < 2 ? dayName(d) : `${DAYS[fromIso(d).getDay()]} ${shortDate(d)}`}</option>`); };
  const weigh = (p) => { const w = weights(p); return html`<div class="weigh"><h2>Your dough</h2><dl>${[['00 flour', `${w.flour}g`], [p.nights ? 'Cold water' : 'Lukewarm water', `${w.water}g`], ['Fine sea salt', `${w.salt}g`], ['Fast-action yeast', `${w.yeast}g`, w.spoons]].map(([name, g, more]) => html`<div><dt>${name}${more ? html`<small>${more}</small>` : ''}</dt><dd>${g}</dd></div>`)}</dl><p>Makes ${p.n === 1 ? 'one ball' : `${p.n} balls`} of ${w.ball}g. Weigh the water too, as it’s far more accurate than a jug.</p></div>`; };
  const steps = (l, k = -1) => html`<ol class="by-when">${l.map(([t, what, more], i) => html`<li class="${i < k ? 'done' : i === k ? 'next' : ''}"><time><b>${clock(t)}</b>${sayDay(t)}</time><div><b>${what}</b><p>${more}</p></div></li>`)}</ol>`;

  const form = () => {
    const p = plan();
    const f = fits(want.at);
    return html`<section class="bake-it"><div class="ask"><h2>Work out your dough</h2>
      <div class="count"><span>How many pizzas?</span><span data-n>${stepper(want.n, 'pizzas', 'pizzas')}</span></div>
      <fieldset><legend>What size?</legend><div class="pills">${Object.keys(SIZES).map((s) => html`<button class="pill" data-size="${s}" aria-pressed="${Number(s) === want.size ? 'true' : 'false'}">${s} inch</button>`)}</div></fieldset>
      <fieldset><legend>When do you want to eat?</legend><div class="day-time"><select aria-label="Day" data-day-in>${days()}</select><input type="time" aria-label="Time" step="900" value="${stamp(want.at).slice(11)}" data-time-in /></div></fieldset>
      ${p ? html`<fieldset><legend>How long in the fridge?</legend><div class="pills">${LONG.map(({ name }, k) => html`<button class="pill" data-nights="${k}" aria-pressed="${k === p.nights ? 'true' : 'false'}" ${f[k] ? '' : raw('disabled')}>${name}</button>`)}</div><p class="note">${LONG[p.nights].line}</p></fieldset>`
        : html`<p class="soon" role="status">That’s too soon for this dough. The earliest you could eat is ${inLine(soonest())} at ${clock(soonest())}.<button class="btn line" data-soonest>Use that time</button></p>`}</div>
      ${p ? html`<div class="answer">${weigh(p)}<h2>When to do it</h2>${steps(timeline(p))}
        <div class="two"><button class="btn butter" data-keep>Set pizza night</button><button class="btn line" data-buy>${icon('shop')} Add to shop</button></div>
        <a class="text-btn" href="#/r/ooni-pizza-dough">How to make the dough, step by step</a></div>` : ''}</section>`;
  };
  const shown = () => {
    const p = kept();
    const { next } = p;
    return html`<section class="bake-it set"><div class="ask"><h2>${plural(p.n, 'pizza')}, ${inLine(p.at)} at ${clock(p.at)}</h2>${next ? html`<p class="up-next">${icon('flame')}<span><small>Next, ${inLine(next[0])} at ${clock(next[0])}</small><b>${next[1]}</b></span></p>` : html`<p class="up-next">${icon('flame')}<span><b>Time to cook</b></span></p>`}${weigh(p)}</div>
      <div class="answer"><h2>When to do it</h2>${steps(p.list, p.k < 0 ? p.list.length : p.k)}
        <div class="two"><button class="btn line" data-edit>Change it</button><button class="btn line" data-buy>${icon('shop')} Add to shop</button></div>
        <button class="text-btn" data-off>Clear this pizza night</button><a class="text-btn" href="#/r/ooni-pizza-dough">How to make the dough, step by step</a></div></section>`;
  };
  const top = () => (editing || !kept() ? form() : shown());

  return {
    tab: 'home',
    title: 'Pizza night',
    live: true,
    ...GREEN_PAGE,
    body: html`${greenHead('Pizza night', 'For an Ooni, or any oven that gets properly hot. Say when you want to eat, and Dollop works back from there.')}
      <div class="oven"><div data-top>${top()}</div>
        ${list.some((r) => r.course === 'main') ? html`<section><header class="row-head"><h2>Put this on it</h2></header>${grid(list.filter((r) => r.course === 'main' && r.id !== 'pizza-margherita'))}</section>` : html`<p class="note">Every pizza in Dollop has something you avoid. You can change that in <a href="#/settings">Settings</a>.</p>`}
        <details class="how-to"><summary>Getting it right in the oven</summary><ol>${HOW.map(([t, x]) => html`<li><p><b>${t}.</b> ${x}</p></li>`)}</ol>${WHY.map(([t, x]) => html`<details class="why"><summary>${t}</summary><p>${x}</p></details>`)}</details>
        <a class="use-up ice" href="#/r/pizza-margherita">${icon('flame')}<span><b>No pizza oven?</b>This dough’s made for a normal one</span>${icon('next')}</a>
      </div>`,
    mount(el) {
      const box = el.querySelector('[data-top]');
      const draw = (focus) => { box.innerHTML = String(top()); if (focus) box.querySelector(focus)?.focus({ preventScroll: true }); };
      const setTime = () => {
        const day = box.querySelector('[data-day-in]').value;
        const time = box.querySelector('[data-time-in]').value;
        if (!/^\d\d:\d\d$/.test(time)) return;
        want.at = unstamp(`${day}T${time}`);
        want.nights = null;
      };
      box.addEventListener('change', (e) => { if (e.target.matches('[data-day-in], [data-time-in]')) { setTime(); draw(e.target.matches('select') ? '[data-day-in]' : '[data-time-in]'); } });
      box.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        const d = b.dataset;
        if (d.step) { want.n = Math.min(12, Math.max(1, want.n + Number(d.step))); draw(`[data-step="${d.step}"]`); }
        else if (d.size) { want.size = Number(d.size); draw(`[data-size="${d.size}"]`); }
        else if (d.nights) { want.nights = Number(d.nights); draw(`[data-nights="${d.nights}"]`); }
        else if ('soonest' in d) { want.at = soonest(); want.nights = null; draw('[data-time-in]'); }
        else if ('keep' in d) {
          const p = plan();
          state.pizza = { ...p, at: stamp(p.at), mix: stamp(p.mix) };
          save();
          editing = false;
          draw();
          el.scrollIntoView({ block: 'start' });
          toast('That’s set. It’s on your Home page too.');
        } else if ('edit' in d) { const p = kept(); if (p) want = { n: p.n, size: p.size, at: p.at, nights: p.nights }; editing = true; draw(); }
        else if ('off' in d) { const was = state.pizza; state.pizza = null; save(); editing = true; again(); draw(); toast('Cleared', 'Undo', () => { state.pizza = was; save(); editing = false; draw(); }); }
        else if ('buy' in d) {
          const p = editing || !kept() ? plan() : kept();
          const w = weights(p);
          const names = { '00 flour': `00 flour, ${w.flour}g`, 'Fine sea salt': 'Fine sea salt', 'Fast-action yeast': 'Fast-action yeast', 'Fine semolina': 'Fine semolina, for dusting' };
          const s = state.shop;
          let id = Date.now();
          for (const [k, name] of Object.entries(names)) { const there = s.extra.find((x) => x.name.startsWith(k)); if (there) Object.assign(there, { name, done: false }); else s.extra.push({ id: id++, name, done: false }); }
          save();
          toast('Flour, salt, yeast and semolina are on your list');
        }
      });
    },
  };
}
