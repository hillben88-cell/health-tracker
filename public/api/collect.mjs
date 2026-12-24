// POST /api/collect: anonymous usage counts for Elevenses.
//
// Each event only adds 1 to a few daily totals, such as "Quartets finished on 17 Dec" or
// "a player in GB opened the app today". Nothing that identifies a person is stored or logged:
// no IP address, cookie, device ID, user agent or puzzle answers. Country comes from Vercel's
// own lookup (a two-letter code), and each kind of total is kept separately, so they can't be
// combined into a picture of any one player. Players can switch this off in Settings.
//
// Without a connected database this does nothing and returns 204.
import { GAMES, DEVICES, MILESTONES, PROMPTS, SOURCES, BADGES, STREAK_BANDS, database, pipeline, ukNow, addDays } from './_db.mjs';

const games = new Set([...GAMES, 'christmas']); // and the one-off Christmas Day quiz
const devices = new Set(DEVICES);
const sources = new Set(SOURCES);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const db = database();
  if (!db) return res.status(204).end();

  let body = req.body;
  try {
    if (typeof body === 'string' || Buffer.isBuffer(body)) body = JSON.parse(String(body));
  } catch {
    return res.status(400).json({ error: 'Bad JSON' });
  }
  const events = Array.isArray(body?.ev) ? body.ev.slice(0, 60) : [];
  const cc = String(req.headers['x-vercel-ip-country'] || '').toUpperCase();
  const country = /^[A-Z]{2}$/.test(cc) ? cc : 'XX';
  const now = ukNow();

  const totals = new Map(); // key -> Map(field -> amount)
  const add = (key, field, by = 1) => {
    const m = totals.get(key) || totals.set(key, new Map()).get(key);
    m.set(field, (m.get(field) || 0) + by);
  };

  for (const e of events) {
    if (!e || typeof e !== 'object') continue;
    // Events saved up while offline keep their own day, if it's recent.
    const day = typeof e.d === 'string' && /^\d{4}-\d\d-\d\d$/.test(e.d) && e.d >= addDays(now.date, -7) && e.d <= addDays(now.date, 1) ? e.d : now.date;
    const key = `ev:${day}`;
    if (e.t === 'o') {
      add(key, 'open');
      if (day === now.date) add(key, `h:${now.hour}`);
      if (e.day) {
        add(key, 'dau');
        add(key, `c:${country}`);
        add(key, `dv:${devices.has(e.dv) ? e.dv : 'computer'}`);
        add(key, e.app ? 'app' : 'web');
        if (STREAK_BANDS.includes(e.sk)) add(key, `sk:${e.sk}`); // the player's daily streak, as a band
      }
      if (e.wk) add(key, 'wau');
      if (e.mo) add(key, 'mau');
      if (e.first) {
        add(key, 'first');
        add('tot', 'players');
        add('tot', `c:${country}`);
        // Where a new player came from (just a name from SOURCES, never the page or address).
        if (sources.has(e.src)) add(key, `ns:${e.src}`), add('tot', `ns:${e.src}`);
      }
      // A visit (new or returning player) that arrived by a link from somewhere.
      if (sources.has(e.via) && e.via !== 'app' && e.via !== 'direct') add(key, `vs:${e.via}`);
      if (e.fresh) add(key, 'fresh');
    } else if ((e.t === 's' || e.t === 'f') && games.has(e.g)) {
      add(key, `${e.x ? 'x' : ''}${e.t}:${e.g}`);
      if (e.t === 'f' && e.p && !e.x) add(key, `p:${e.g}`);
      if (e.t === 's' && !e.x) {
        // Which of the day's starts this was on the device (for "played first" and average order),
        // and whether the same game was played the day before.
        if (Number.isInteger(e.n) && e.n >= 1 && e.n <= 20) {
          add(key, `ps:${e.g}`, e.n);
          add(key, `pc:${e.g}`);
          if (e.n === 1) add(key, `o1:${e.g}`);
        }
        if (e.ry) add(key, `ry:${e.g}`);
      }
    } else if (e.t === 'h' && games.has(e.g)) {
      add(key, `sh:${e.g}`); // a result was shared
    } else if (e.t === 'p' && PROMPTS.includes(e.k)) {
      add(key, `pr:${e.k}`); // e.g. "the share prompt was shown"
    } else if (e.t === 'm' && Object.hasOwn(MILESTONES, e.g) && Array.isArray(e.k)) {
      // Levels reached on the day's puzzle, e.g. "a Spokes player reached Yellow Jersey".
      for (const k of new Set(e.k.slice(0, 40))) if (MILESTONES[e.g].includes(k)) add(key, `m:${e.g}:${k}`);
    } else if (e.t === 'b' && Array.isArray(e.k)) {
      // Badges earned, e.g. "someone reached a 7-day streak".
      for (const k of new Set(e.k.slice(0, 40))) if (BADGES.includes(k)) add(key, `b:${k}`), add('tot', `b:${k}`);
    }
  }

  const commands = [];
  for (const [key, fields] of totals) for (const [field, n] of fields) commands.push(['HINCRBY', key, field, n]);
  if (totals.has('tot')) commands.push(['HSETNX', 'tot', 'since', now.date]);
  if (events.some((e) => sources.has(e?.src))) commands.push(['HSETNX', 'tot', 'srcSince', now.date]);
  if (commands.length) {
    try {
      await pipeline(db, commands);
    } catch {
      return res.status(503).json({ error: 'Database unavailable' });
    }
  }
  return res.status(204).end();
}
