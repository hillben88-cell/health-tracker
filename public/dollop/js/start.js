// The pink start screen: shown when the app is opened on Home. Press its button and the dishes drop away, the logo glides to
// its place at the top, and tonight's stack comes up from below. Home is the same pink, so it all happens in one place.
// Its markup and styles are in index.html, so it's there before anything else has loaded.
const root = document.documentElement;
export const starting = () => root.classList.contains('starting');

/** The screen underneath is ready: lift the pink off it once the button's been pressed. `now` doesn't wait for that. */
export async function curtainUp(theme, now = false) {
  if (!starting()) return;
  const start = document.getElementById('start');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const under = ['app', 'dock', 'tabs'].map((id) => document.getElementById(id));
  for (const el of under) el.inert = true;
  // dollopGo: it was pressed before this file had loaded
  if (!now && !window.dollopGo) await new Promise((done) => { start.querySelector('.go').addEventListener('click', done, { once: true }); });
  for (const el of under) el.inert = false;
  root.classList.replace('starting', 'started');
  const ease = 'cubic-bezier(.6, 0, .1, 1)';
  const move = (el, frames, duration, delay = 0) => el.animate(frames, { duration: calm ? 180 : duration, delay: calm ? 0 : delay, easing: ease, fill: 'both' }).finished;
  const logo = start.querySelector('svg');
  const home = document.querySelector('.home .wordmark svg');
  const all = [move(start.querySelector('.pink'), [{ opacity: 1 }, { opacity: 0 }], 160)];
  for (const el of start.querySelectorAll('p, .go, .fade')) all.push(move(el, [{ opacity: 1 }, { opacity: 0 }], 160));
  if (calm || !home) all.push(move(start, [{ opacity: 1 }, { opacity: 0 }], 200));
  else {
    const a = logo.getBoundingClientRect(), b = home.getBoundingClientRect();
    home.style.visibility = 'hidden';
    all.push(move(logo, [{ transform: 'none' }, { transform: `translate(${b.left - a.left}px, ${b.top - a.top}px) scale(${b.width / a.width})` }], 620));
    start.querySelectorAll('img').forEach((img, i) => all.push(move(img, [{ translate: '0 0', opacity: 1 }, { translate: '0 70vh', opacity: 1, offset: 0.98 }, { translate: '0 70vh', opacity: 0 }], 520, i * 40)));
  }
  if (!calm && home) {
    const up = (el, from, delay) => all.push(el.animate([{ translate: `0 ${from}` }, { translate: '0 0' }], { duration: 760, delay, easing: 'cubic-bezier(.16, .9, .24, 1)', fill: 'backwards' }).finished);
    all.push(document.querySelector('.hello').animate([{ opacity: 0, translate: '0 24px' }, { opacity: 1, translate: '0 0' }], { duration: 380, delay: 400, easing: 'ease-out', fill: 'backwards' }).finished);
    [...document.querySelectorAll('.deck > *')].reverse().forEach((el, i) => up(el, '90vh', 180 + i * 90));
    up(document.querySelector('.ways'), '90vh', 420);
  }
  await Promise.all(all).catch(() => {});
  if (home) home.style.visibility = '';
  start.remove();
  root.classList.remove('started');
}
