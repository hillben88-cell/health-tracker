// Use it up: say what's in the fridge, see what to make with it.
import { html, state, save, plural } from '../core.js';
import { fold, isPlant, avoided } from '../data.js';
import { SUGGEST, useUp, known } from '../fridge.js';
import { card, icon, plantPill, greenHead, GREEN_PAGE } from '../ui.js';

const list = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
const needs = ({ need }) => (need.length ? html`<b class="need">${need.length} to buy</b> ${need.slice(0, 3).join(', ')}${need.length > 3 ? '…' : ''}` : html`<b class="did">${icon('check')} You’ve got it all</b>`);

export default function fridge(params) {
  const have = state.fridge;
  let plant = params.has('plant');
  let typed = '';
  const chips = () => html`${have.map((h) => html`<button class="pill had" data-off="${h}" aria-label="Take ${h} off">${h} ${icon('close')}</button>`)}`;
  const ideas = () => {
    const t = fold(typed.trim());
    const left = SUGGEST.filter((s) => !have.includes(s));
    const l = t ? left.filter((s) => fold(s).split(' ').some((w) => w.startsWith(t)) || fold(s).startsWith(t)).slice(0, 8) : left.slice(0, have.length ? 14 : 34);
    return html`${l.map((s) => html`<button class="pill" data-on="${s}">${icon('plus')} ${s}</button>`)}`;
  };
  const found = () => {
    if (!have.length) return '';
    const hits = useUp(have, plant ? isPlant : undefined);
    const odd = have.filter((h) => !known(h));
    const note = odd.length ? html`<p class="note odd">Nothing here uses ${list(odd)} yet.</p>` : '';
    const only = html`<div class="pills only">${plantPill(plant)}</div>`;
    if (!hits.length) return html`${odd.length < have.length ? html`${only}${note}<p class="note none">Nothing ${plant ? 'plant-based ' : ''}${avoided().length ? 'that suits you ' : ''}uses ${list(have.filter((h) => !odd.includes(h)))} yet.</p>` : note}`;
    const n = have.length - odd.length;
    const groups = [];
    for (let k = Math.min(n, hits[0].uses.length); k >= Math.max(1, Math.ceil(n / 2)) && groups.length < 3; k--) {
      const g = hits.filter((x) => x.uses.length === k);
      if (g.length) groups.push([k, g]);
    }
    return html`${only}${note}${groups.map(([k, g]) => html`<section><header class="row-head"><h2>${n === 1 ? `Uses ${have.find((h) => !odd.includes(h))}` : k === n ? (n === 2 ? 'Uses both' : `Uses all ${n}`) : `Uses ${k} of ${n}`}</h2><span class="note">${plural(g.length, 'recipe')}</span></header>
      <div class="grid">${g.slice(0, 18).map((x) => card(x.r, { meta: html`${k < n ? html`${list(x.uses)}<br />` : ''}${needs(x)}` }))}</div></section>`)}`;
  };
  return {
    tab: 'search',
    title: 'Use it up',
    live: true,
    ...GREEN_PAGE,
    body: html`${greenHead('Use it up', 'What needs eating? Add a few things and see what they could be. Oil, salt and spoonfuls from the cupboard don’t count.')}<div class=\"fridge\">
      <form class="field">${icon('plus')}<input type="text" enterkeyhint="done" placeholder="Half a cabbage, spinach…" aria-label="Add something you have" autocomplete="off" autocapitalize="off" maxlength="160" /></form>
      <div class="pills mine" data-have>${chips()}</div><div class="${have.length ? 'quick' : 'pills'} ideas" data-ideas>${ideas()}</div>
      <div data-found role="status">${found()}</div></div>`,
    mount(el, go) {
      const input = el.querySelector('input');
      const suggest = () => { const box = el.querySelector('[data-ideas]'); box.innerHTML = String(ideas()); box.className = have.length || typed ? 'quick ideas' : 'pills ideas'; };
      const draw = () => {
        el.querySelector('[data-have]').innerHTML = String(chips());
        suggest();
        el.querySelector('[data-found]').innerHTML = String(found());
      };
      const add = (what) => {
        // "half a cabbage" and "2 leeks" are about the thing, not how much there is.
        const name = what.toLowerCase().replace(/^\s*(?:(?:\d[\d./]*\s*(?:kg|g|ml|l)?|half|a|an|some|the|few|bit|bits|bag|bunch|pack|tin|tins|jar|leftover|old|of|my)\s+)+/, '').trim();
        const nice = SUGGEST.find((s) => fold(s) === fold(name)) ?? name;
        if (nice && !have.includes(nice)) have.push(nice);
        typed = input.value = '';
        save();
        draw();
      };
      el.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); for (const x of input.value.split(/,| and /)) if (x.trim()) add(x); });
      input.addEventListener('input', () => { typed = input.value.trim(); suggest(); });
      el.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if ('plant' in b.dataset) { plant = !plant; go.replace(`#/fridge${plant ? '?plant=1' : ''}`); draw(); el.querySelector('[data-plant]')?.focus({ preventScroll: true }); }
        if (b.dataset.on) add(b.dataset.on);
        if (b.dataset.off) { have.splice(have.indexOf(b.dataset.off), 1); save(); draw(); }
      });
    },
  };
}
