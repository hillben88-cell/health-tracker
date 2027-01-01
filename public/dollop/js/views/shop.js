import { html, state, save } from '../core.js';
import { recipe, shopping, shopText } from '../data.js';
import { names } from '../table.js';
import { icon, empty, stepper, share, thumb, toast, sheet, pinkHead, PINK_PAGE } from '../ui.js';

export default function shop() {
  const s = state.shop;
  const row = (key, name, amt, done, from) => html`<li><button class="ing" data-key="${key}" aria-pressed="${done ? 'true' : 'false'}"><span class="box">${icon('check')}</span><span class="name"><b>${name}</b>${from ? html`<small>${from}</small>` : ''}</span><span class="amt">${amt}</span></button></li>`;
  const content = () => {
    const groups = [...shopping()];
    const together = names() ? html`<a class="with-line" href="#/with">${icon('people')} You and ${names()} share this list</a>` : '';
    const ask = state.table ? '' : html`<a class="use-up mint ask-with" href="#/with">${icon('people')}<span><b>Shop from one list</b>Share it live with someone you eat with</span>${icon('next')}</a>`;
    if (!s.recipes.length && !s.extra.length) return html`${together}${empty('Nothing to buy', 'Add a recipe and its ingredients land here, sorted by aisle and added together.', '#/search', 'Find something to cook')}${adder()}${ask}`;
    const all = groups.flatMap(([, l]) => l);
    const done = all.filter((i) => s.done[i.key]).length + s.extra.filter((x) => x.done).length;
    const total = all.length + s.extra.length;
    return html`${together}${s.recipes.length ? html`<div class="rail shop-recipes">${s.recipes.map((x) => { const r = recipe(x.id); return r ? html`<button data-edit="${x.id}"><img src="${thumb(x.id)}" alt="" width="400" height="500" /><span>${r.title}</span><small>for ${x.serves}</small></button>` : ''; })}</div>` : ''}
      <div class="progress"><span><b>${total - done}</b> to get</span><i><u style="width:${total ? (done / total) * 100 : 0}%"></u></i></div>${adder()}
      ${s.extra.length ? html`<section class="aisle"><h2>Also</h2><ul class="ings">${s.extra.map((x) => row(`+${x.id}`, x.name, '', x.done))}</ul></section>` : ''}
      ${groups.map(([aisle, items]) => html`<section class="aisle"><h2>${aisle}</h2><ul class="ings">${items.map((i) => row(i.key, i.name, i.amount, s.done[i.key], s.recipes.length > 1 ? [...i.from].join(', ') : ''))}</ul></section>`)}
      <div class="two foot"><button class="btn line" data-tidy ${done ? '' : 'hidden'}>Untick all</button><button class="btn line" data-empty>${icon('bin')} Empty the list</button></div>${ask}`;
  };
  const adder = () => html`<form class="field adder">${icon('plus')}<input type="text" enterkeyhint="done" placeholder="Add anything else" aria-label="Add anything else" autocomplete="off" maxlength="80" /></form>`;

  return {
    tab: 'shop',
    title: 'Shop',
    ...PINK_PAGE,
    live: true,
    body: html`${pinkHead(html`<div class="week"><h1 class="page-title">Shopping</h1><button class="round quiet" data-share-list aria-label="Send the list to someone">${icon('share')}</button></div>`, 'narrow')}<div class="shop"><div data-body>${content()}</div></div>`,
    mount(el) {
      const box = el.querySelector('[data-body]');
      const draw = () => { box.innerHTML = String(content()); el.querySelector('[data-share-list]').hidden = !s.recipes.length && !s.extra.length; };
      draw();
      el.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = e.target.querySelector('input').value.trim();
        if (!name) return;
        s.extra.push({ id: Date.now(), name, done: false });
        save();
        draw();
        box.querySelector('.adder input').focus();
      });
      el.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.key) {
          const k = b.dataset.key;
          const x = k[0] === '+' && s.extra.find((y) => `+${y.id}` === k);
          const now = x ? (x.done = !x.done) : !s.done[k];
          if (!x) { if (now) s.done[k] = 1; else delete s.done[k]; }
          save();
          b.setAttribute('aria-pressed', String(now));
          const all = box.querySelectorAll('[data-key]');
          const n = box.querySelectorAll('[data-key][aria-pressed="true"]').length;
          box.querySelector('.progress b').textContent = all.length - n;
          box.querySelector('.progress u').style.width = `${(n / all.length) * 100}%`;
          box.querySelector('[data-tidy]').hidden = !n;
          if (n === all.length) toast('That’s everything');
        } else if ('tidy' in b.dataset) { s.done = {}; s.extra.forEach((x) => { x.done = false; }); save(); draw(); }
        else if ('empty' in b.dataset) {
          const before = JSON.stringify(s);
          Object.assign(s, { recipes: [], extra: [], done: {} });
          save();
          draw();
          toast(names() ? 'List emptied for everyone' : 'List emptied', 'Undo', () => { Object.assign(s, JSON.parse(before)); save(); draw(); });
        } else if ('shareList' in b.dataset) share({ title: 'Shopping list', text: shopText() || 'All done!' });
        else if (b.dataset.edit) {
          const x = s.recipes.find((y) => y.id === b.dataset.edit);
          const r = recipe(x.id);
          sheet(html`<h2>${r.title}</h2><div class="serves"><span>Shopping for</span><span data-n>${stepper(x.serves, 'servings')}</span></div><div class="sheet-foot"><button class="btn line grow" data-off>${icon('bin')} Take it off</button><a class="btn butter grow" href="#/r/${r.id}">Open recipe</a></div>`, (sh, close) => sh.addEventListener('click', (ev) => {
            const st = ev.target.closest('[data-step]');
            if (st) { x.serves = Math.min(24, Math.max(1, x.serves + Number(st.dataset.step))); save(); sh.querySelector('[data-n]').innerHTML = String(stepper(x.serves, 'servings')); draw(); }
            if (ev.target.closest('[data-off]')) { s.recipes = s.recipes.filter((y) => y !== x); if (!s.recipes.length) s.done = {}; save(); close(); draw(); }
          }), { label: r.title });
        }
      });
    },
  };
}
