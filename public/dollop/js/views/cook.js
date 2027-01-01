// Cook mode: one step at a time, big enough to read from across the kitchen.
import { html, state, save, iso } from '../core.js';
import { recipe, timers } from '../data.js';
import { icon, heart, thumb, sheet, toast, badgeOnly, stepper } from '../ui.js';
import { store, portions } from '../freezer.js';
import { awake } from '../awake.js';
import { startTimer, clearTimers } from '../timers.js';
import { servesFor, ingredientRows, stepHtml } from './recipe.js';

const DONE = { main: 'That’s dinner.', snack: 'That’s ready.', sweet: 'That’s pudding.', breakfast: 'That’s breakfast.' };

export default function cook(params, id) {
  const r = recipe(id);
  if (!r) return { title: 'Not found', go: '#/search' };
  const serves = servesFor(r);
  const f = serves / r.serves;
  const n = r.method.length;
  const resume = state.cooking?.id === id && Date.now() - state.cooking.at < 432e5;
  let step = Math.min(n + 1, Number(params.get('step')) || (resume ? state.cooking.step : 0));
  const ticks = new Set();

  const ready = () => html`<div class="slide ready">${badgeOnly()}<h1>Get everything out</h1><p>For ${serves}. Tick things off as they land on the side.</p><ul class="ings">${ingredientRows(r, serves, ticks)}</ul>${r.ahead ? html`<p class="heads-up"><b>Before you start:</b> this one needs ${r.ahead}.</p>` : ''}</div>`;
  const one = (i) => {
    const s = r.method[i];
    const ts = timers(s);
    const why = r.why?.[i + 1];
    return html`<div class="slide ${s.length > 300 ? 'tiny' : s.length > 190 ? 'small' : ''}"><p class="num">${i + 1}<span>of ${n}</span></p><p class="say">${stepHtml(s, f)}</p>${ts.length ? html`<div class="times">${ts.map((t, k) => html`<button class="btn time-btn" data-time="${k}">${icon('timer')} ${t.label}</button>`)}</div>` : ''}${why ? html`<p class="heads-up"><b>${why[0]}</b> ${why[1]}</p>` : ''}${r.freeze?.after === i + 1 && i + 1 < n ? html`<p class="heads-up"><b>Freezing it? Stop here.</b> ${r.freeze.what}</p>` : ''}${i === n - 1 && r.tip ? html`<p class="heads-up">${r.tip}</p>` : ''}</div>`;
  };
  let some = Math.max(1, serves - state.settings.many.dinner);
  let stored = 0;
  const freezeEnd = () => (stored ? html`<p>${icon('snow')} ${portions(stored)} in the freezer</p>` : html`<span>${icon('snow')} Freezing some?</span>${stepper(some, 'portions to freeze', 'freeze')}<button class="btn small" data-store>Add to freezer</button>`);
  const end = () => html`<div class="slide end"><div class="end-pic"><span class="pic"><img src="${thumb(id)}" alt="" width="400" height="500" /></span>${badgeOnly()}</div><h1>${DONE[r.course]}</h1><p>${r.title}, for ${serves}.</p><div class="end-row"><button class="btn big" data-cooked>${icon('check')} I made this</button>${heart(r)}</div>${r.freeze ? html`<div class="end-freeze" data-end-freeze>${freezeEnd()}</div>` : ''}<textarea rows="2" placeholder="Anything to change next time?" aria-label="Your notes">${state.notes[id] ?? ''}</textarea></div>`;

  return {
    title: `Cooking ${r.title}`,
    tint: r.colour[1],
    tone: r.dark ? 'dark' : 'light',
    full: true,
    body: html`<div class="cook" style="--bg:${r.colour[1]}" data-tone="${r.dark ? 'dark' : 'light'}">
      <header><button class="round" data-leave aria-label="Leave cook mode">${icon('close')}</button><div class="dots" aria-hidden="true">${Array.from({ length: n + 2 }, () => html`<i></i>`)}</div><button class="round" data-list aria-label="Ingredients">${icon('list')}</button></header>
      <main data-stage aria-live="polite"></main>
      <footer><button class="round back" data-go="-1" aria-label="Back a step">${icon('back')}</button><button class="btn big grow" data-go="1"></button></footer>
    </div>`,
    mount(el, go) {
      if (params.has('step')) go.replace(`#/cook/${id}`); // so reloading returns to the step you're on now
      const stage = el.querySelector('[data-stage]');
      const next = el.querySelector('footer .grow');
      const draw = (dir = 0) => {
        stage.innerHTML = String(step === 0 ? ready() : step > n ? end() : one(step - 1));
        stage.scrollTop = 0;
        if (dir) stage.firstElementChild.animate([{ transform: `translateX(${dir * 40}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220, easing: 'cubic-bezier(.2,.8,.2,1)' });
        next.textContent = step === 0 ? 'Start cooking' : step < n ? 'Next' : step === n ? 'Done' : 'Finish';
        el.querySelector('.back').hidden = !step;
        el.querySelectorAll('.dots i').forEach((d, i) => d.classList.toggle('on', i <= step));
        state.cooking = step > n ? null : { id, step, at: Date.now() };
        save();
        awake(step <= n); // once dinner's done the phone can sleep
      };
      const leave = () => go.back(`#/r/${id}`);
      const move = (d) => { if (d > 0 && step > n) return finish(); if (step + d < 0) return; step += d; draw(d); };
      const finish = () => { state.cooking = null; clearTimers(id); save(); leave(); };
      const list = () => sheet(html`<h2>Ingredients</h2><p class="note">For ${serves}</p><ul class="ings">${ingredientRows(r, serves, ticks)}</ul>`, (s) => s.addEventListener('click', tick), { label: 'Ingredients', tall: true });
      const tick = (e) => {
        const b = e.target.closest('[data-ing]');
        if (!b) return;
        const i = Number(b.dataset.ing);
        if (ticks.has(i)) ticks.delete(i); else ticks.add(i);
        b.setAttribute('aria-pressed', String(ticks.has(i)));
      };
      el.addEventListener('click', (e) => {
        tick(e);
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.go) move(Number(b.dataset.go));
        else if ('leave' in b.dataset) leave();
        else if ('list' in b.dataset) list();
        else if (b.dataset.time) startTimer(id, step - 1, timers(r.method[step - 1])[b.dataset.time]);
        else if (b.dataset.step && b.closest('[data-end-freeze]')) { some = Math.min(24, Math.max(1, some + Number(b.dataset.step))); b.closest('[data-end-freeze]').innerHTML = String(freezeEnd()); }
        else if ('store' in b.dataset) { stored = some; store(id, some); save(); b.closest('[data-end-freeze]').innerHTML = String(freezeEnd()); }
        else if ('cooked' in b.dataset) {
          (state.cooked[id] ??= []).push(iso());
          save();
          b.disabled = true;
          b.lastChild.textContent = ' Added to Cooked';
          toast('Nice work');
        }
      });
      el.addEventListener('input', (e) => { if (e.target.tagName !== 'TEXTAREA') return; const v = e.target.value; if (v.trim()) state.notes[id] = v; else delete state.notes[id]; save(); });
      let x0 = null;
      let y0;
      stage.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; if (x0 < 24 || e.target.tagName === 'TEXTAREA') x0 = null; }, { passive: true });
      stage.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; const dy = e.changedTouches[0].clientY - y0; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.8 && !(dx < 0 && step > n)) move(dx < 0 ? 1 : -1); }, { passive: true });
      const onKey = (e) => { if (e.target.tagName === 'TEXTAREA' || document.querySelector('.sheet-wrap')) return; if (e.key === 'ArrowRight') move(1); if (e.key === 'ArrowLeft') move(-1); if (e.key === 'Escape') leave(); };
      addEventListener('keydown', onKey);
      draw();
      return () => { removeEventListener('keydown', onKey); awake(false); };
    },
  };
}
