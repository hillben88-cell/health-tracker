// Pieces used on more than one screen: icons, cards, sheets, messages.
import { html, raw, state, save, duration, plural, halves } from './core.js';
import { thumb, full, dish } from './photos.js';
import { origin, suits } from './data.js';
import { short } from './avoid.js';
import { WORDMARK, LETTER, GREEN, PINK } from './logo.js';

const P = {
  home: '<path d="M4 10.6 12 4l8 6.6V19a1.5 1.5 0 0 1-1.5 1.5H15v-5.2a3 3 0 0 0-6 0v5.2H5.5A1.5 1.5 0 0 1 4 19z"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  plan: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 2.8V6.5M16 2.8V6.5"/>',
  shop: '<path d="M4.2 9h15.6l-1.4 9.6a2 2 0 0 1-2 1.7H7.6a2 2 0 0 1-2-1.7zM8 9l3-5.5M16 9l-3-5.5"/>',
  heart: '<path d="M12 20.3C5 15.8 3 12.3 3 9.1A4.9 4.9 0 0 1 12 6.5a4.9 4.9 0 0 1 9 2.6c0 3.2-2 6.7-9 11.2z"/>',
  back: '<path d="M14.5 5 7.5 12l7 7"/>', next: '<path d="m9.5 5 7 7-7 7"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', check: '<path d="m5 12.5 4.7 4.7L19 7.5"/>',
  share: '<path d="M12 15V3.5M7.8 7.5 12 3.3l4.2 4.2M5 12.5V18a2.5 2.5 0 0 0 2.5 2.5h9A2.5 2.5 0 0 0 19 18v-5.5"/>',
  snow: '<path d="M12 2.8v18.4M4 7.4l16 9.2M20 7.4 4 16.6M9.4 4.4 12 6.6l2.6-2.2M9.4 19.6l2.6-2.2 2.6 2.2M4.1 11l3.2-1.2-.6-3.4M19.9 13l-3.2 1.2.6 3.4M4.1 13l3.2 1.2-.6 3.4M19.9 11l-3.2-1.2.6-3.4"/>',
  leaf: '<path d="M5.6 18.4C3.4 10.2 9 4.4 19.6 4.4c.6 10.4-5 16.2-14 14zM4 20.2c2.2-4.6 5.4-7.8 9.6-9.8"/>',
  fridge: '<rect x="6" y="3" width="12" height="18" rx="2.6"/><path d="M6 10h12M9 6.3v1M9 13v2.2"/>', camera: '<path d="M4 8.8A1.8 1.8 0 0 1 5.8 7h2l1.5-2.3h5.4L16.2 7h2A1.8 1.8 0 0 1 20 8.8v8.7a1.8 1.8 0 0 1-1.8 1.8H5.8A1.8 1.8 0 0 1 4 17.5z"/><circle cx="12" cy="13" r="3.4"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3.1-3.1a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3.1 3.1a4 4 0 0 0 5.7 5.7l1-1"/>', cog: '<path d="M10.4 5.5L10.6 3.1L13.4 3.1L13.6 5.5L15.5 6.3L17.3 4.7L19.3 6.7L17.7 8.5L18.5 10.4L20.9 10.6L20.9 13.4L18.5 13.6L17.7 15.5L19.3 17.3L17.3 19.3L15.5 17.7L13.6 18.5L13.4 20.9L10.6 20.9L10.4 18.5L8.5 17.7L6.7 19.3L4.7 17.3L6.3 15.5L5.5 13.6L3.1 13.4L3.1 10.6L5.5 10.4L6.3 8.5L4.7 6.7L6.7 4.7L8.5 6.3z"/><circle cx="12" cy="12" r="2.8"/>',
  alert: '<circle cx="12" cy="12" r="8.700"/><path d="M12 7.500v5.200M12 16.300v.01"/>',
  flame: '<path d="M12.2 2.8c.5 3.9 5.6 5.9 5.6 11.2a5.8 5.8 0 0 1-11.6 0c0-2.3 1.1-3.9 2.5-5 .1 1.7.8 2.7 1.8 3.2-.2-3.3-.2-6.700 1.700-9.400z"/>',
  pulse: '<path d="M3 12.5h4l2.4-6.5 4.6 12 2.6-7 1.2 1.5H21"/>',
  person: '<circle cx="12" cy="8.2" r="4.2"/><path d="M4 20.2c.6-4 3.9-6 8-6s7.4 2 8 6"/>',
  people: '<circle cx="9" cy="8.4" r="3.8"/><path d="M2.200 20c.4-3.900 3-5.900 6.800-5.900s6.400 2 6.800 5.900M15.800 4.900a3.800 3.800 0 0 1 0 7M18 14.700c2.200.7 3.500 2.500 3.800 5.300"/>',
  sync: '<path d="M19.5 10A7.8 7.8 0 0 0 5.6 7.5L4 9.5M4.5 14a7.8 7.8 0 0 0 13.9 2.5l1.6-2M4 5v4.5h4.5M20 19v-4.5h-4.5"/>', dishes: '<circle cx="8.5" cy="9" r="5.2"/><circle cx="16" cy="15.5" r="4.8"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.2V12l3.2 2"/>', timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M9.5 2.8h5M12 2.8V6"/>',
  filter: '<path d="M4 7h9M17.5 7H20M4 17h2.5M11 17h9"/><circle cx="15.2" cy="7" r="2.3"/><circle cx="8.8" cy="17" r="2.3"/>',
  shuffle: '<path d="M3.5 7h3c4.5 0 6 10 10.5 10h3M3.5 17h3c1.7 0 2.9-1.3 4-3M20 7h-3c-1.7 0-2.9 1.3-4 3M17.5 4.5 20 7l-2.5 2.5M17.5 14.5 20 17l-2.5 2.5"/>',
  bin: '<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 11.7a1.8 1.8 0 0 0 1.8 1.7h4.8a1.8 1.8 0 0 0 1.8-1.7L17 7"/>', list: '<path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01"/>', pause: '<path d="M8.5 6v12M15.5 6v12"/>', play: '<path d="M8 5.5v13l10.5-6.5z"/>', pen: '<path d="M4.5 19.5 5.5 15 15.7 4.8a2 2 0 0 1 2.8 0l.7.7a2 2 0 0 1 0 2.8L9 18.5z"/>', flame: '<path d="M12 3c.5 3.5 5.8 5.5 5.8 11a5.8 5.8 0 0 1-11.6 0c0-2.4 1.2-3.9 2.3-5 .3 1.5 1 2.3 1.8 2.6C9.9 8.5 10.3 5.5 12 3z"/>',
};
export const icon = (name, cls = '') => raw(`<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[name]}</svg>`);

export { thumb, full, dish };

/** The logo at the top of each tab. Home has its own, as its heading. */
const letterhead = () => html`<header class="top"><a class="wordmark" href="#/" aria-label="Dollop, home">${raw(WORDMARK)}</a></header>`;
/** The round pink d. On the inner pages it goes to Home. */
export const badge = () => html`<a class="d-badge" href="#/" aria-label="Dollop, home">${raw(LETTER(.72))}</a>`;
/** The five tabs open on pink, like the start screen, and turn white below their header. Spread this into the view. */
export const PINK_PAGE = { tint: PINK, look: 'pink' };
/** That header: the logo, then the page's title and buttons. `narrow` lines them up with a narrow page. */
export const pinkHead = (body, cls = '') => html`<header class="pink-head ${cls}">${letterhead()}${body}</header>`;
/** The secondary pages (Skills, Use it up and so on) open on the logo's other colours. Spread GREEN_PAGE into the view as well. */
export const GREEN_PAGE = { back: true, tint: GREEN, look: 'green' };
export const greenHead = (title, line) => html`<header class="green-head"><h1 class="page-title">${title}</h1>${line ? html`<p class="intro">${line}</p>` : ''}</header>`;
export const badgeOnly = () => html`<span class="d-badge">${raw(LETTER(.72))}</span>`;

export const heart = (r) => html`<button class="heart" data-save="${r.id}" aria-pressed="${state.saved[r.id] ? 'true' : 'false'}" aria-label="Save ${r.title}">${icon('heart')}</button>`;
export function toggleSave(id) {
  if (state.saved[id]) delete state.saved[id];
  else state.saved[id] = Date.now();
  save();
  for (const b of document.querySelectorAll(`[data-save="${id}"]`)) b.setAttribute('aria-pressed', String(Boolean(state.saved[id])));
  return Boolean(state.saved[id]);
}

/** "Thai · 34g protein", or as much of that as is known. */
export const about = (r) => [origin(r), r.n ? `${r.protein}g protein` : ''].filter(Boolean).join(' · ');
export const card = (r, { eager = false, meta, solo = false } = {}) => html`<article class="card ${solo ? 'solo' : ''}" data-id="${r.id}">
  <a href="#/r/${r.id}" class="card-link"><span class="pic" style="background:${r.colour[1]}"><img src="${(solo ? full : thumb)(r.id)}" alt="" width="400" height="500" ${eager ? '' : raw('loading="lazy"')} decoding="async" /><span class="tag">${duration(r.time)}</span></span>
  <h3>${r.title}</h3>${suits(r) ? '' : html`<p class="avoided">${short(r, { them: false })}</p>`}<p class="meta">${meta ?? about(r)}</p></a>${heart(r)}</article>`;
export const grid = (list, opts) => html`<div class="grid">${list.map((r) => card(r, opts))}</div>`;
/** A row of cards to swipe through. `band` sets it on a colour, from edge to edge. */
export const rail = (title, list, href, meta, band = '') => (list.length ? html`<section class="rail-wrap ${band}"><header class="row-head"><h2>${title}</h2>${href ? html`<a class="more" href="${href}">See all</a>` : ''}</header><div class="rail">${list.map((r) => card(r, meta ? { meta: meta(r) } : {}))}</div></section>` : '');

export const stepper = (n, label, name = 'serves', least = 1) => html`<div class="stepper" data-stepper="${name}"><button data-step="-1" aria-label="Fewer ${label}" ${n <= least ? raw('disabled') : ''}>${icon('minus')}</button><output aria-live="polite">${halves(n)}</output><button data-step="1" aria-label="More ${label}" ${n >= 24 ? raw('disabled') : ''}>${icon('plus')}</button></div>`;

/** The switch on lists that don't have the full filter. */
export const plantPill = (on) => html`<button class="pill" type="button" data-plant aria-pressed="${on ? 'true' : 'false'}">${icon('leaf')} Plant-based</button>`;

/** The same look, for having something you cooked earlier. */
export const frozenPill = (on) => html`<button class="pill" type="button" data-frozen aria-pressed="${on ? 'true' : 'false'}">${icon('snow')} From the freezer</button>`;

export const blob = () => html`<span class="blob" aria-hidden="true">${raw(LETTER(.74))}</span>`;
export const empty = (title, text, href, label) => html`<div class="empty">${blob()}<h2>${title}</h2><p>${text}</p>${href ? html`<a class="btn butter" href="${href}">${label}</a>` : ''}</div>`;

// ------------------------------------------------------------------ messages
let toastTimer;
export function toast(text, action, onAction) {
  let t = document.getElementById('toast');
  t.innerHTML = String(html`<span>${text}</span>${action ? html`<button>${action}</button>` : ''}`);
  t.querySelector('button')?.addEventListener('click', () => { t.classList.remove('on'); onAction(); });
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), action ? 5000 : 2600);
}
document.addEventListener('dollop:toast', (e) => toast(e.detail));

// ------------------------------------------------------------------ bottom sheets
let open = null;
/** Show a sheet. mount(el, close) wires it up. Swipe it down, tap outside or press Escape to close. */
export function sheet(content, mount, { label = '', tall = false } = {}) {
  open?.close(true);
  const from = document.activeElement;
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = String(html`<div class="scrim"></div><div class="sheet ${tall ? 'tall' : ''}" role="dialog" aria-modal="true" aria-label="${label}" tabindex="-1"><div class="grab"><span></span></div><div class="sheet-body">${content}</div></div>`);
  document.body.append(wrap);
  document.documentElement.classList.add('locked');
  const el = wrap.querySelector('.sheet');
  const body = wrap.querySelector('.sheet-body');
  const onKey = (e) => {
    if (e.key === 'Escape') close();
    if (e.key !== 'Tab') return;
    const f = [...el.querySelectorAll('button:not([disabled]), a[href], input, textarea')].filter((x) => x.offsetParent);
    if (!f.length) return;
    if (e.shiftKey && (document.activeElement === f[0] || document.activeElement === el)) { e.preventDefault(); f.at(-1).focus(); }
    else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
  };
  const close = (now) => {
    if (open !== me) return;
    open = null;
    removeEventListener('keydown', onKey);
    document.documentElement.classList.remove('locked');
    wrap.classList.remove('on');
    from?.focus?.({ preventScroll: true });
    if (now) wrap.remove();
    else setTimeout(() => wrap.remove(), 320);
  };
  const me = { close };
  open = me;
  addEventListener('keydown', onKey);
  wrap.querySelector('.scrim').addEventListener('click', () => close());
  let y0 = null;
  let dy = 0;
  el.addEventListener('touchstart', (e) => { y0 = body.scrollTop <= 0 || e.target.closest('.grab') ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (y0 == null) return;
    dy = e.touches[0].clientY - y0;
    if (dy < 0 || (body.scrollTop > 0 && !e.target.closest('.grab'))) { dy = 0; el.style.transform = ''; return; }
    if (dy > 6) { el.style.transition = 'none'; el.style.transform = `translateY(${dy}px)`; }
  }, { passive: true });
  el.addEventListener('touchend', () => { el.style.transition = ''; el.style.transform = ''; if (dy > 110) close(); dy = 0; });
  mount?.(body, close);
  void el.offsetHeight; // start from the closed position, then slide up
  wrap.classList.add('on');
  el.focus({ preventScroll: true });
  return close;
}
export const closeSheet = () => open?.close(true);

export async function share({ title, text, url }) {
  if (navigator.share) {
    try { await navigator.share(url ? { title, text, url } : { title, text }); } catch { /* they changed their mind */ }
    return;
  }
  try { await navigator.clipboard.writeText([text, url].filter(Boolean).join('\n')); toast('Copied'); } catch { toast('Couldn’t copy that'); }
}
export { plural, duration };
