// Shared helpers for the Elevenses usage counts (not an endpoint: files starting with _ are skipped).
// Storage is an Upstash Redis database connected to the Vercel project. Vercel adds its address and
// token as environment variables, named KV_… or UPSTASH_REDIS_… (or with a custom prefix).

export const GAMES = ['mini', 'midi', 'inkling', 'spokes', 'quartets', 'ramble', 'quiz', 'conundrum', 'crossings', 'rebus', 'iconic'];
export const DEVICES = ['iphone', 'ipad', 'android', 'computer'];
/** Levels counted for some games: Spokes ranks r0 (Stabilisers) to r8 (Hors Catégorie), and Full Circle;
 *  for Rebus and Iconic, started, any help used, and each clue solved alone (c), after a Letter (h) or given up (g). */
const clues = (n) => ['st', 'help', ...Array.from({ length: n }, (_, i) => ['c', 'h', 'g'].map((t) => t + (i + 1))).flat()];
const run = (pre, from, to) => Array.from({ length: to - from + 1 }, (_, i) => `${pre}${from + i}`);
// Results sent once a puzzle is finished (see each game's outcome()):
// crosswords: time band t0–t6, Check used, reveals (square, word, whole puzzle); Inkling: guesses or X, hard mode;
// Quartets: mistakes or X, hint; Ramble: hints (h3 = 3+); Pub Quiz: each quiz's score and 50:50, day total;
// Conundrum: solved, hint, time band; Crossings: medal, grid and conundrum stars, clue bought; Rebus/Iconic: score, time band.
const crossword = ['chk', 'rvs', 'rvw', 'rvp', 'rv', ...run('t', 0, 6)];
export const MILESTONES = {
  spokes: ['r0', 'r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8', 'full'],
  rebus: [...clues(9), ...run('s', 0, 9), ...run('t', 0, 6)],
  iconic: [...clues(8), ...run('s', 0, 8)],
  mini: crossword,
  midi: crossword,
  inkling: [...run('g', 1, 6), 'x', 'hard'],
  quartets: [...run('m', 0, 3), 'x', 'hint'],
  ramble: run('h', 0, 3),
  quiz: [...[1, 2, 3].flatMap((q) => [...run(`q${q}s`, 0, 10), `q${q}f`]), ...run('t', 0, 30)],
  conundrum: [...run('s', 0, 5), 'hint', ...run('t', 0, 5)],
  crossings: ['gold', 'silver', 'bronze', 'none', ...run('g', 0, 3), ...run('c', 0, 3), 'clue'],
};
// Every game can also say its puzzle was started from the home screen's "Today's picks",
// or from "Play next" on another game's result screen.
for (const g of Object.keys(MILESTONES)) MILESTONES[g] = [...MILESTONES[g], 'pick', 'next'];

/** One-off prompts: the two Home Screen reminders (shown), the share prompt (shown, and Share tapped). */
export const PROMPTS = ['home1', 'home2', 'share', 'shareTap'];

/** Where a visit came from: a tag on the link (?from=bluesky), the app whose built-in browser opened it,
 *  or the kind of site that linked to it. "app" is a new player's first open from the Home Screen icon;
 *  "direct" is typed in, saved, or from an app that doesn't say (WhatsApp, texts and most email apps). */
export const SOURCES = ['bluesky', 'threads', 'instagram', 'facebook', 'whatsapp', 'x', 'reddit', 'tiktok', 'linkedin', 'email', 'search', 'website', 'other', 'app', 'direct'];

/** Badges (see elevenses/js/achievements.js): a ladder name plus its step, e.g. streak7 = 7 days in a row. */
export const BADGES = [
  'streak2', 'streak3', 'streak5', 'streak7', 'streak10', 'streak14', 'streak21', 'streak30',
  'streak50', 'streak100', 'streak200', 'streak365', 'five1', 'five2', 'five3', 'five7',
  'five14', 'five30', 'house1', 'house5', 'house20', 'explore5', 'explore11', 'total1',
  'total10', 'total25', 'total50', 'total100', 'total250', 'total500', 'total1000', 'perfect1',
  'perfect10', 'perfect50', 'comeback1', 'early1', 'tea1', 'owl1',
];
/** The daily streak, sent once a day as a band rather than the exact number. */
export const STREAK_BANDS = ['0', '1', '2-6', '7-13', '14-29', '30+'];

export function database() {
  const env = process.env;
  let url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  let token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    // A custom prefix chosen when connecting the database, e.g. ELEVENSES_KV_REST_API_URL.
    const urlKey = Object.keys(env).find((k) => /_REST_API_URL$/.test(k) && env[k.replace(/_URL$/, '_TOKEN')]);
    if (urlKey) {
      url = env[urlKey];
      token = env[urlKey.replace(/_URL$/, '_TOKEN')];
    }
  }
  return url && token ? { url: url.replace(/\/+$/, ''), token } : null;
}

/** Run several Redis commands in one request. Returns each command's result. */
export async function pipeline(db, commands) {
  const r = await fetch(`${db.url}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${db.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
  });
  if (!r.ok) throw new Error(`Database replied ${r.status}`);
  const out = await r.json();
  return out.map((x) => x.result);
}

/** Today's date and hour in the UK, which is what the daily totals are filed under. */
export function ukNow(now = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' })
      .formatToParts(now)
      .map((x) => [x.type, x.value]),
  );
  return { date: `${p.year}-${p.month}-${p.day}`, hour: p.hour };
}

export function addDays(date, n) {
  const t = Date.parse(date + 'T12:00:00Z') + n * 864e5;
  return new Date(t).toISOString().slice(0, 10);
}
