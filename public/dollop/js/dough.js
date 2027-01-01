// Pizza dough for a very hot oven: what to weigh, and when to do it so it's ready when they want to eat.
// The ball weights for 12, 14 and 16 inches and the cold prove are Ooni's own (ooni.com/blogs/recipes/cold-prove-pizza-dough).
// 10 inches is scaled down from those.
import { state, iso, fromIso, addDays, dayName, shortDate, DAYS } from './core.js';

const MIN = 6e4, HOUR = 60 * MIN, DAY = 24 * HOUR;
export const SIZES = { 10: 190, 12: 250, 14: 290, 16: 330 };
const WATER = .62, SALT = .025; // of the flour's weight
/** How long the dough gets, by nights in the fridge. Longer means less yeast and more flavour. */
export const LONG = [
  { name: 'Same day', line: 'Good, and quickest. The flavour’s milder.', yeast: .004 },
  { name: '1 night', line: 'Lighter, with more flavour.', yeast: .0023 },
  { name: '2 nights', line: 'The best balance of flavour and bounce.', yeast: .0023 },
  { name: '3 nights', line: 'The deepest flavour, and a softer dough to handle.', yeast: .002 },
];
const QUICK = 4.5 * HOUR;

const spoons = (g) => {
  const q = Math.max(1, Math.round((g / 3.1) * 4)); // quarter teaspoons: a level one of fast-action yeast weighs about 3.1g
  if (g < .6) return 'a good pinch';
  return `about ${Math.floor(q / 4) || ''}${['', '¼', '½', '¾'][q % 4]} tsp`;
};
export function weights({ n, size, nights }) {
  const ball = SIZES[size], total = n * ball, y = LONG[nights].yeast, flour = total / (1 + WATER + SALT + y);
  const near = (g) => (total >= 500 ? Math.round(g / 5) * 5 : Math.round(g));
  const yeast = Math.max(.1, Math.round(flour * y * 10) / 10);
  return { ball, flour: near(flour), water: near(flour * WATER), salt: Math.max(1, Math.round(flour * SALT)), yeast, spoons: spoons(yeast) };
}

const quarter = (t) => Math.ceil(t / (15 * MIN)) * 15 * MIN;
/** The soonest anyone could eat, starting now. */
export const soonest = (now = Date.now()) => quarter(now + QUICK);
/** Which of LONG there's time for. A night needs at least 16 hours from start to finish. */
export const fits = (at, now = Date.now()) => LONG.map((_, k) => (k ? now <= at - k * DAY + 8 * HOUR : now <= at - QUICK + 10 * MIN));
/** Two nights if there's time, and if not, as long as there is. */
export const best = (at, now) => { const f = fits(at, now); return f[2] ? 2 : f[1] ? 1 : f[0] ? 0 : null; };
/** When to start: a whole number of days before, or now if that's already gone. */
export const begin = (at, nights, now = Date.now()) => (nights ? Math.max(at - nights * DAY, quarter(now)) : at - QUICK);

/** [when, what, a bit more] from mixing to eating. */
export function timeline({ at, nights, mix, n }) {
  const balls = n === 1 ? 'one tight ball' : `${n} tight balls`;
  const them = n === 1 ? 'it' : 'them';
  return [
    [mix, 'Mix and knead', nights ? 'Then cover it and leave it on the side.' : 'Use lukewarm water, then cover it and leave it somewhere warm until it’s doubled.'],
    ...(nights ? [[mix + 2 * HOUR, `Shape it into ${balls}`, `Put ${n === 1 ? 'it in a lidded tub' : 'each in a lidded tub'} with room to double, and straight into the fridge.`], [at - 3 * HOUR, `Take ${them} out of the fridge`, 'Keep the lids on. Cold dough’s too tight to stretch.']]
      : [[mix + 2.25 * HOUR, `Shape it into ${balls}`, `Cover ${them} and leave on the side until soft and puffy.`]]),
    [at - .5 * HOUR, 'Light the oven', 'Full flame. The stone needs the time more than the air does, so wait until the middle reads 400 to 450°C.'],
    [at, n === 1 ? 'Pizza' : 'First pizza', '60 to 90 seconds each, turning every 20.'],
  ];
}

// Times are kept as the phone's own clock reads, '2027-01-09T19:00', so a plan means the same on every device.
const two = (n) => String(n).padStart(2, '0');
export const stamp = (t) => { const d = new Date(t); return `${iso(d)}T${two(d.getHours())}:${two(d.getMinutes())}`; };
export const unstamp = (s) => { const [d, t] = s.split('T'); const [h, m] = t.split(':').map(Number); const x = fromIso(d); x.setHours(h, m); return x.getTime(); };
/** 19:30 → '7:30pm' */
export const clock = (t) => { const d = new Date(t); const h = d.getHours(); const m = d.getMinutes(); return h === 0 && !m ? 'midnight' : h === 12 && !m ? 'midday' : `${h % 12 || 12}${m ? `:${two(m)}` : ''}${h < 12 ? 'am' : 'pm'}`; };
export const sayDay = (t) => { const d = iso(new Date(t)); const gap = Math.round((fromIso(d) - fromIso(iso())) / DAY); return gap > 6 ? `${DAYS[fromIso(d).getDay()].slice(0, 3)} ${shortDate(d)}` : dayName(d); };

/** The same, partway through a sentence. */
export const inLine = (t) => sayDay(t).replace(/^To(?=day|morrow)/, 'to');

/** The next Friday or Saturday evening that leaves at least a night. */
export function usualTime(now = new Date()) {
  for (let i = 1; i < 9; i += 1) { const d = addDays(now, i); if ([5, 6].includes(d.getDay())) { d.setHours(19, 0, 0, 0); if (fits(d.getTime(), now.getTime())[1]) return d.getTime(); } }
  return soonest(now.getTime());
}

/** The pizza night they've set, until a few hours after they've eaten. `next` is the step that's coming up. */
export function night(now = Date.now()) {
  const p = state.pizza;
  if (!p?.at || !SIZES[p.size] || !LONG[p.nights]) return null;
  const at = unstamp(p.at);
  if (!(now < at + 4 * HOUR)) return null;
  const list = timeline({ ...p, at, mix: unstamp(p.mix) });
  // A step stays the next one for a while after its time, as nobody's that punctual.
  const k = list.findIndex(([t]) => now < t + 30 * MIN);
  return { ...p, at, list, k, next: list[k] ?? null };
}
