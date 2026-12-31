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
