// Christmas 2026 and New Year 2027: which days the home screen is dressed up, and the drawings it uses.
// Everything here switches itself on and off by the date on the player's phone.
import { h, today } from './core.js';

export const CHRISTMAS_DAY = '2026-12-25'; // the pop-up and the 12 Questions of Christmas
const THEMED = {
  '2026-12-25': 'Happy Christmas!',
  '2026-12-26': 'Happy Boxing Day!',
  '2026-12-27': 'Still feeling festive?',
};
const NEW_YEAR = new Set(['2027-01-01', '2027-01-02', '2027-01-03']);
export const isNewYearsDay = (d = today()) => d === '2027-01-01'; // the firework display
export const isNewYear = (d = today()) => NEW_YEAR.has(d);
export const isChristmasDay = (d = today()) => d === CHRISTMAS_DAY;
/** The home screen's greeting on a themed day, or null on any other day. */
export const festiveGreeting = (d = today()) => THEMED[d] || null;

/** A Santa hat, placed over the teacup by the stylesheet. */
const HAT = `<svg viewBox="0 0 40 30" aria-hidden="true"><path d="M6 23C8 10 17 3 27 5c5 1 8 5 9 11-4-4-7-4-9-2 2 3 3 6 3 9z" fill="#d0312d"/><path d="M27 14c-2 3-3 6-3 9h6c0-3-1-6-3-9z" fill="#a82420"/><rect x="3" y="21" width="30" height="7.5" rx="3.75" fill="#fff" stroke="#e4ddd0" stroke-width=".8"/><circle cx="36" cy="17.5" r="3.7" fill="#fff" stroke="#e4ddd0" stroke-width=".8"/></svg>`;
export const santaHat = () => h('span', { class: 'xm-hat', html: HAT });

/** A string of coloured lights, stretched across the top of the panel. */
export function lights() {
  const colours = ['#f4c542', '#e5533d', '#7cc7f2', '#8fd16a'];
  const bulbs = Array.from({ length: 12 }, (_, i) => {
    const x = 15 + i * 30;
    const t = ((x % 90) / 90) * 2 - 1; // the wire dips between hooks every 90 units
    const y = 4 + 13 * (1 - t * t);
    return `<g class="xm-bulb" style="animation-delay:${(i % 4) * -0.7}s"><rect x="${x - 2}" y="${y - 1}" width="4" height="4" rx="1" fill="#0d2b20"/><ellipse cx="${x}" cy="${y + 8}" rx="4" ry="5.5" fill="${colours[i % 4]}"/></g>`;
  }).join('');
  return h('div', { class: 'xm-lights', 'aria-hidden': 'true', html: `<svg viewBox="0 0 360 34" preserveAspectRatio="xMidYMin slice"><path d="M0 4Q45 30 90 4T180 4M180 4Q225 30 270 4M270 4Q315 30 360 4M90 4Q135 30 180 4" fill="none" stroke="#0d2b20" stroke-width="1.6"/>${bulbs}</svg>` });
}

/** Gently falling snow, inside whichever panel it's added to. */
export function snow(n = 22) {
  return h('div', { class: 'xm-snow', 'aria-hidden': 'true' },
    Array.from({ length: n }, (_, i) => {
      const size = 3 + ((i * 7) % 4);
      return h('i', { style: { left: `${(i * 37 + 5) % 100}%`, top: `${(i * 53 + 8) % 92}%`, width: `${size}px`, height: `${size}px`, animationDuration: `${7 + ((i * 5) % 6)}s`, animationDelay: `${-((i * 13) % 11)}s` } });
    }));
}

/** Snowy hills and fir trees along the bottom of the panel. */
export const hills = () => h('div', { class: 'xm-hills', 'aria-hidden': 'true', html: `<svg viewBox="0 0 360 64" preserveAspectRatio="xMaxYMax slice">
  <path d="M0 50Q90 26 190 44T360 32V64H0z" fill="#bcd6cd" opacity=".45"/>
  ${[[262, 46, 1], [292, 42, 1.35], [326, 45, 1.05]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-1.6" y="-2" width="3.2" height="6" fill="#5b3a24"/><path d="M0-32L9-18H5L12-8H7L14 1H-14L-7-8H-12L-5-18H-9z" fill="#2f7a55"/><path d="M0-32L9-18Q4-21 0-18T-9-18z" fill="#fff"/></g>`).join('')}
  <path d="M0 58Q110 40 220 54T360 46V64H0z" fill="#fff"/></svg>` });

/** The line under the New Year greeting: an invitation to start a daily streak, or a nod to the one they have. */
export function newYearLine(p) {
  if (!p.current) return 'New year, new streak? One puzzle a day, in any game, is all it takes.';
  if (!p.playedToday) return p.current === 1 ? 'You’ve started a streak. Can you keep it going in 2027?' : `You’re on a ${p.current}-day streak. Can you keep it going in 2027?`;
  return p.current === 1 ? 'Your new streak has begun. How far can you take it in 2027?' : `${p.current} days in a row. How far can you take it in 2027?`;
}

/** Fireworks over the New Year panel, clear of the words on the left. */
export function fireworks() {
  const burst = ([x, y, r, colour, delay]) => {
    const rays = Array.from({ length: 12 }, (_, i) => {
      const a = (i * Math.PI) / 6;
      const at = (k) => `${(Math.cos(a) * r * k).toFixed(1)} ${(Math.sin(a) * r * k).toFixed(1)}`;
      const [cx, cy] = at(1.16).split(' ');
      return `<path d="M${at(0.35)}L${at(i % 2 ? 0.72 : 0.95)}"/>${i % 2 ? '' : `<circle cx="${cx}" cy="${cy}" r="1.3" fill="${colour}" stroke="none"/>`}`;
    }).join('');
    return `<g transform="translate(${x} ${y})"><g class="ny-burst" style="animation-delay:${delay}s" stroke="${colour}" stroke-width="1.8" stroke-linecap="round">${rays}</g></g>`;
  };
  const bursts = [[312, 40, 27, '#f4c542', 0], [252, 26, 15, '#7cc7f2', -1.3], [340, 84, 10, '#f08a6c', -2.4], [196, 20, 9, '#8fd16a', -3.1]];
  return h('div', { class: 'ny-fireworks', 'aria-hidden': 'true', html: `<svg viewBox="0 0 360 130" preserveAspectRatio="xMaxYMin meet" fill="none">${bursts.map(burst).join('')}</svg>` });
}

/** The New Year's Day display: a few seconds of fireworks over the whole screen. A tap, or Escape, ends it early.
 *  Calls `onEnd` once, when it's gone. */
export function fireworkShow(onEnd) {
  const SHOW = 6500; // milliseconds, including the fade at the end
  const COLOURS = ['#ffd75e', '#7cc7f2', '#ff8f70', '#9be07a', '#d9a6ff', '#ffffff'];
  const canvas = h('canvas', { 'aria-hidden': 'true' });
  const show = h('div', { class: 'ny-show', role: 'status', onclick: () => end() }, canvas, h('p', null, 'Happy New Year!'));
  document.body.append(show);
  const W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const c = canvas.getContext('2d');
  c.scale(dpr, dpr);
  c.lineCap = 'round';
  const rand = (a, b) => a + Math.random() * (b - a);
  const size = Math.min(W, 620);
  // When each rocket goes up, and where it bursts, as shares of the screen: spread out, and clear of the words.
  const rockets = [[0, 0.28, 0.24], [500, 0.74, 0.17], [1000, 0.5, 0.33], [1550, 0.18, 0.15], [2000, 0.82, 0.34], [2550, 0.42, 0.14], [3000, 0.24, 0.74], [3350, 0.76, 0.72], [3700, 0.5, 0.22], [4050, 0.2, 0.32], [4200, 0.8, 0.18]]
    .map(([at, x, y], i) => ({ at, x: x * W, y: y * H, colour: COLOURS[i % COLOURS.length], burst: false }));
  const RISE = 650;
  let sparks = [], start = 0, last = 0, frame = 0, ended = false;

  function draw(now) {
    if (!start) start = last = now;
    const t = now - start, dt = Math.min(now - last, 50) / 1000;
    last = now;
    // Fade what's there rather than wiping it, which leaves each spark a tail.
    c.globalCompositeOperation = 'destination-out';
    c.globalAlpha = 1 - Math.pow(0.002, dt);
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'source-over';
    for (const r of rockets) {
      const k = (t - r.at) / RISE;
      if (k < 0 || r.burst) continue;
      if (k < 1) {
        const y = H + (r.y - H) * (1 - (1 - k) ** 2);
        c.globalAlpha = 0.9;
        c.fillStyle = '#ffe9b0';
        c.fillRect(r.x - 1, y, 2, Math.max(7, (r.last ?? H) - y));
        r.last = y;
        continue;
      }
      r.burst = true;
      const speed = size * rand(0.5, 0.68);
      for (let i = 0; i < 64; i++) {
        const a = (i / 64) * Math.PI * 2 + rand(-0.05, 0.05), v = speed * (i % 2 ? rand(0.85, 1) : rand(0.3, 0.75));
        sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: rand(1, 1.6), colour: i % 5 ? r.colour : '#fff' });
      }
    }
    const drag = Math.pow(0.09, dt);
    for (const s of sparks) {
      const { x, y } = s;
      s.age += dt;
      s.vx *= drag;
      s.vy = s.vy * drag + 60 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      c.globalAlpha = Math.max(0, 1 - s.age / s.life);
      c.strokeStyle = s.colour;
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(s.x, s.y);
      c.stroke();
    }
    sparks = sparks.filter((s) => s.age < s.life);
    frame = requestAnimationFrame(draw);
  }
  function end() {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    removeEventListener('keydown', key);
    removeEventListener('hashchange', end);
    show.classList.add('out');
    setTimeout(() => {
      cancelAnimationFrame(frame);
      show.remove();
      onEnd();
    }, 500);
  }
  const key = (e) => e.key === 'Escape' && end();
  const timer = setTimeout(end, SHOW - 500);
  addEventListener('keydown', key);
  addEventListener('hashchange', end);
  frame = requestAnimationFrame(draw);
}
