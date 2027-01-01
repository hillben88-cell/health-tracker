// The pink start screen: shown when the app is opened on Home. It asks where to go: cooking, the weekly plan or the shopping
// list, or to sign in. Then the dishes drop away, the logo glides to its place at the top, and the page comes up from below. The five tabs
// open on the same pink, so it all happens in one place. Its markup and styles are in index.html, so it's there before anything
// else has loaded.
import { state, iso } from './core.js';
import { recipe, toBuy } from './data.js';
import { upNext } from './week.js';

const root = document.documentElement;
export const starting = () => root.classList.contains('starting');

/** What's waiting behind each choice. */
function lines() {
  const today = iso();
  const on = (d) => (state.plan[d] ?? []).map((p) => recipe(p.id)).filter(Boolean);
  const first = upNext();
  const later = Object.keys(state.plan).filter((d) => d > today).flatMap(on).length;
  const left = toBuy();
  return {
    '/plan': first ? `Today: ${recipe(first.id).title}` : later ? `${later} ${later === 1 ? 'meal' : 'meals'} coming up` : 'Nothing planned yet',
    '/shop': left ? `${left} to buy` : state.shop.recipes.length || state.shop.extra.length ? 'All ticked off' : 'Nothing on it yet',
  };
}

/** Home is ready underneath: once a choice has been made, `open` it and lift the pink away. With `now` it doesn't wait for one. */
export async function curtainUp({ now = false, open } = {}) {
  if (!starting()) return;
  const start = document.getElementById('start');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const under = ['app', 'dock', 'tabs'].map((id) => document.getElementById(id));
  if (!now) {
    for (const el of under) el.inert = true;
    for (const [to, line] of Object.entries(lines())) start.querySelector(`[data-line="${to}"]`).textContent = line;
    // The buttons note where to go in dollopGo themselves, in case one is pressed before this file has loaded.
    if (!window.dollopGo) await new Promise((done) => { start.addEventListener('click', () => { if (window.dollopGo) done(); }); });
    if (window.dollopGo !== '/') { open(window.dollopGo); await new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); }); } // the plan scrolls itself to today
  }
  for (const el of under) el.inert = false;
  root.classList.replace('starting', 'started');
  const ease = 'cubic-bezier(.6, 0, .1, 1)';
  const move = (el, frames, duration, delay = 0) => el.animate(frames, { duration: calm ? 180 : duration, delay: calm ? 0 : delay, easing: ease, fill: 'both' }).finished;
  const logo = start.querySelector('svg');
  const home = document.querySelector('.top .wordmark svg');
  const all = [move(start.querySelector('.pink'), [{ opacity: 1 }, { opacity: 0 }], 320)];
  for (const el of start.querySelectorAll('p, .choices, .fade, .sign')) all.push(move(el, [{ opacity: 1 }, { opacity: 0 }], 160));
  if (calm || !home) all.push(move(start, [{ opacity: 1 }, { opacity: 0 }], 200));
  else {
    const a = logo.getBoundingClientRect(), b = home.getBoundingClientRect();
    home.style.visibility = 'hidden';
    all.push(move(logo, [{ transform: 'none' }, { transform: `translate(${b.left - a.left}px, ${b.top - a.top}px) scale(${b.width / a.width})` }], 620));
    start.querySelectorAll('img').forEach((img, i) => all.push(move(img, [{ translate: '0 0', opacity: 1 }, { translate: '0 70vh', opacity: 1, offset: 0.98 }, { translate: '0 70vh', opacity: 0 }], 520, i * 40)));
  }
  if (!calm && home) {
    const up = (el, from, delay) => all.push(el.animate([{ translate: `0 ${from}` }, { translate: '0 0' }], { duration: 760, delay, easing: 'cubic-bezier(.16, .9, .24, 1)', fill: 'backwards' }).finished);
    if (document.querySelector('.home')) {
      all.push(document.querySelector('.hello').animate([{ opacity: 0, translate: '0 24px' }, { opacity: 1, translate: '0 0' }], { duration: 380, delay: 400, easing: 'ease-out', fill: 'backwards' }).finished);
      [...document.querySelectorAll('.deck > *')].reverse().forEach((el, i) => up(el, '90vh', 180 + i * 90));
      up(document.querySelector('.ways'), '90vh', 420);
    } else up(document.querySelector('.pink-head + *'), `${scrollY + innerHeight * 0.9}px`, 180);
  }
  await Promise.all(all).catch(() => {});
  if (home) home.style.visibility = '';
  start.remove();
  root.classList.remove('started', 'guest');
}
