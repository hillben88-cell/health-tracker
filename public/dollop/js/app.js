// Dollop: the router and the frame around every screen.
import { html, onSave, save, iso } from './core.js';
import { loadRecipes, setCuisines, toBuy } from './data.js';
import { icon, toggleSave, toast, share, closeSheet, blob, badge as dBadge } from './ui.js';
import { starting, curtainUp } from './start.js';
import { initTimers } from './timers.js';
import { refreshMine } from './mine.js';
import { loadPhotos } from './photos.js';
import { initSync, status as sync } from './sync.js';
import { settle } from './freezer.js';
import home from './views/home.js';
import search from './views/search.js';
import recipeView from './views/recipe.js';
import cook from './views/cook.js';
import plan from './views/plan.js';
import shop from './views/shop.js';
import saved from './views/saved.js';
import fridge from './views/fridge.js';
import freezer from './views/freezer.js';
import syncView from './views/sync.js';
import settings from './views/settings.js';
import edit from './views/edit.js';
import together from './views/together.js';
import pizza from './views/pizza.js';
import withView from './views/with.js';
import skills from './views/skills.js';

const ROUTES = [[/^$/, home], [/^search$/, search], [/^(?:c\/)?pizza$/, pizza], [/^c\/([\w-]+)$/, search], [/^r\/([\w-]+)$/, recipeView], [/^cook\/([\w-]+)$/, cook], [/^plan$/, plan], [/^shop$/, shop], [/^with$/, withView], [/^saved$/, saved], [/^fridge$/, fridge], [/^freezer$/, freezer], [/^together$/, together], [/^sync$/, syncView], [/^settings$/, settings], [/^add$/, edit], [/^edit\/([\w-]+)$/, edit], [/^skills(?:\/(\w+))?$/, skills]];
const TABS = [['home', 'Home', '#/'], ['search', 'Search', '#/search'], ['plan', 'Plan', '#/plan'], ['shop', 'Shop', '#/shop'], ['saved', 'Yours', '#/saved', 'heart']];

const app = document.getElementById('app');
const root = document.documentElement;
const theme = document.querySelector('meta[name="theme-color"]');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let leave;
let view;
let depth = 0; // how many screens deep we are, so Back never leaves the app by accident

const parse = () => { const [path, q = ''] = location.hash.replace(/^#\/?/, '').split('?'); return { path: decodeURIComponent(path), params: new URLSearchParams(q) }; };
const go = {
  back(fallback = '#/') { if (depth > 0) history.back(); else { history.replaceState({ depth: 0 }, '', fallback); render(); } },
  to(url) { remember(); depth += 1; history.pushState({ depth, key: `${Date.now()}` }, '', url); swap(() => render(), 'in'); },
  replace(url) { history.replaceState({ ...history.state }, '', url); },
  refresh(kind) { swap(() => render({ keep: true }), kind); },
  share: null,
  restored: false,
};

function frame(v) {
  document.getElementById('tabs').innerHTML = String(html`${TABS.map(([key, name, href, ic]) => html`<a href="${href}" data-tab="${key}" ${v.tab === key ? 'aria-current=page' : ''}><span class="spot">${icon(ic ?? key)}</span>${name}</a>`)}`);
  badge();
}
function badge() {
  const n = toBuy();
  const spot = document.querySelector('[data-tab="shop"] .spot');
  if (spot) { spot.querySelector('em')?.remove(); if (n) spot.insertAdjacentHTML('beforeend', `<em>${n > 99 ? '99+' : n}</em>`); }
}

/** Fade the sharp picture in over the small one. */
function sharpen(el) {
  for (const img of el.querySelectorAll('img[data-full]')) {
    const big = new Image();
    big.onload = () => { if (img.isConnected) { img.src = big.src; img.removeAttribute('data-full'); } };
    big.src = img.dataset.full;
  }
}

function render({ keep = false, y } = {}) {
  const { path, params } = parse();
  closeSheet();
  leave?.();
  leave = null;
  go.share = null;
  let match;
  const route = ROUTES.find(([re]) => (match = re.exec(path)));
  if (!route) { history.replaceState(history.state, '', '#/'); return render(); }
  view = route[1](params, match[1]);
  if (view.go) { history.replaceState(history.state, '', view.go); return render(); }
  document.title = view.title === 'Dollop' ? 'Dollop' : `${view.title} · Dollop`;
  root.dataset.frame = view.full ? 'full' : view.bare ? 'bare' : 'tabs';
  root.dataset.tone = view.tone ?? '';
  root.dataset.look = view.look ?? '';
  if (!starting()) theme.content = view.tint ?? '#ffffff';
  go.restored = y != null;
  app.innerHTML = String(html`${view.back ? html`<header class="nav"><button class="round" data-back aria-label="Back">${icon('back')}</button>${dBadge()}<b class="nav-title">${view.title}</b>${view.actions ?? html`<span></span>`}</header>` : ''}<div class="screen">${view.body}</div>`);
  frame(view);
  leave = view.mount?.(app.querySelector('.screen'), go) ?? null;
  sharpen(app);
  if (!keep) scrollTo({ top: y ?? 0, behavior: 'instant' });
  onScroll();
}

// ------------------------------------------------------------------ moving between screens
const pics = (id) => [...document.querySelectorAll(`[data-id="${CSS.escape(id)}"] .pic`)].find((p) => { const b = p.getBoundingClientRect(); return b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth; });
/** Change the screen, letting a dish's picture grow into (or shrink out of) its place where the browser can. */
function swap(change, kind, id) {
  if (!document.startViewTransition || calm.matches || document.visibilityState !== 'visible') return change();
  const old = id && pics(id);
  if (old) old.style.viewTransitionName = 'dish';
  root.dataset.move = kind ?? '';
  const t = document.startViewTransition(() => {
    if (old) old.style.viewTransitionName = '';
    change();
    const now = id && old && pics(id);
    if (now) now.style.viewTransitionName = 'dish';
  });
  t.ready.catch(() => {}); // another tap came before this one had finished moving
  t.finished.finally(() => { delete root.dataset.move; for (const p of document.querySelectorAll('.pic[style*="view-transition-name"]')) p.style.viewTransitionName = ''; });
}
const dishIn = (hash) => /^#\/r\/([\w-]+)/.exec(hash)?.[1];

const spots = new Map(); // where each visited screen was scrolled to
const remember = () => spots.set(history.state?.key ?? 'first', scrollY);
document.addEventListener('click', (e) => {
  const heart = e.target.closest('[data-save]');
  if (heart) {
    e.preventDefault();
    const on = toggleSave(heart.dataset.save);
    if (on && !calm.matches) heart.querySelector('svg').animate([{ transform: 'scale(.6)' }, { transform: 'scale(1.25)' }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
    toast(on ? 'Saved' : 'Taken out of your saved recipes');
    return;
  }
  if (e.target.closest('[data-back]')) return go.back('#/');
  if (e.target.closest('[data-share]') && go.share) return share(go.share());
  const a = e.target.closest('a[href^="#/"]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault();
  const href = a.getAttribute('href');
  if (href === location.hash || (href === '#/' && !location.hash)) return scrollTo({ top: 0, behavior: 'smooth' });
  remember();
  const from = dishIn(location.hash);
  const pot = /^#\/cook\/[\w-]+/; // a timer's link to another step of the recipe on screen
  if ('swap' in a.dataset || (pot.test(href) && pot.exec(href)[0] === pot.exec(location.hash)?.[0])) { history.replaceState(history.state, '', href); return swap(() => render({ keep: true })); }
  if (a.dataset.tab) depth = 0;
  depth += 1;
  history.pushState({ depth, key: `${Date.now()}` }, '', href);
  swap(() => render(), a.dataset.tab ? 'tab' : 'in', a.dataset.tab ? null : dishIn(href) ?? from);
});
addEventListener('popstate', (e) => {
  const from = dishIn(shown);
  depth = e.state?.depth ?? 0;
  const y = spots.get(e.state?.key ?? 'first') ?? 0;
  if (e.hasUAVisualTransition) render({ y });
  else swap(() => render({ y }), 'out', from ?? dishIn(location.hash));
});
let shown = location.hash;
let ticking = false;
function onScroll() {
  shown = location.hash;
  // The pink at the top of a tab goes once its header has. On Search the search box stays, so that turns white instead.
  if (view?.look === 'pink') {
    const bar = app.querySelector('.bar');
    const past = bar ? bar.getBoundingClientRect().top <= 0 : app.querySelector('.pink-head, .deck').getBoundingClientRect().bottom <= 0;
    root.classList.toggle('pink-off', past);
    if (!starting()) theme.content = past ? '#ffffff' : view.tint;
  }
  root.classList.toggle('scrolled', scrollY > (view?.bare ? Math.min(innerWidth, 520) * 0.9 : 8));
  ticking = false;
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { onScroll(); if (!root.dataset.move) remember(); }); } }, { passive: true });

// ------------------------------------------------------------------ start
history.scrollRestoration = 'manual';
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.dollopInstall = e; });
document.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') e.target.classList.add('missing'); }, true);
onSave(badge);
// Once a day, count out what's been eaten from the freezer. With other devices to keep in step with, hear from them first.
let settled = '';
const count = () => { if (settled === iso() || (sync.on && !sync.at && sync.trouble !== 'signal')) return; settled = iso(); if (settle()) save(); };
document.addEventListener('dollop:sync', count);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(count, 1500); });
// Something changed on another device. Lists show it straight away, unless someone's in the middle of typing.
const typing = () => /^(?:INPUT|TEXTAREA)$/.test(document.activeElement?.tagName) || document.querySelector('.sheet-wrap');
let stale = false;
const freshen = () => { if (!stale || !view?.live || typing()) return; stale = false; render({ keep: true }); };
document.addEventListener('dollop:fresh', () => { stale = true; freshen(); });
document.addEventListener('focusout', () => setTimeout(freshen, 300));

try {
  await Promise.all([loadRecipes(), Promise.race([loadPhotos(), new Promise((r) => setTimeout(r, 1500))])]);
  refreshMine();
  setCuisines();
  if (!history.state) history.replaceState({ depth: 0, key: 'first' }, '');
  depth = history.state.depth ?? 0;
  render();
  curtainUp({ open(path) { depth = 1; history.pushState({ depth, key: `${Date.now()}` }, '', `#${path}`); render(); } }).then(() => { theme.content = view.tint ?? '#ffffff'; onScroll(); });
  initTimers();
  initSync();
  count();
  navigator.storage?.persist?.().catch(() => {});
} catch (err) {
  console.error(err);
  curtainUp({ now: true });
  app.innerHTML = String(html`<div class="empty">${blob()}<h2>The recipes didn’t load</h2><p>Check your signal, then try again.</p><button class="btn butter" onclick="location.reload()">Try again</button></div>`);
}

if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') {
  navigator.serviceWorker?.register('sw.js').then(() => navigator.serviceWorker.ready).then((reg) => {
    // Once the app has settled, save every small picture so browsing works with no signal.
    setTimeout(() => reg.active?.postMessage('pictures'), 4000);
  }).catch(() => {});
}
