// GET /api/stats?days=30: the daily totals behind the Elevenses stats page.
// Private: needs the password saved in the project's STATS_KEY environment variable.
import { createHash, timingSafeEqual } from 'node:crypto';
import { GAMES, database, pipeline, ukNow, addDays } from './_db.mjs';

const digest = (s) => createHash('sha256').update(String(s)).digest();

function toObject(flat) {
  const o = {};
  if (Array.isArray(flat)) for (let i = 0; i + 1 < flat.length; i += 2) o[flat[i]] = Number(flat[i + 1]) || flat[i + 1];
  return o;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const key = process.env.STATS_KEY;
  if (!key) return res.status(503).json({ error: 'nokey' });
  const given = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!given || !timingSafeEqual(digest(given), digest(key))) {
    await new Promise((r) => setTimeout(r, 600));
    return res.status(401).json({ error: 'wrong' });
  }
  const db = database();
  if (!db) return res.status(503).json({ error: 'nodb' });

  const n = Math.min(400, Math.max(1, parseInt(req.query.days, 10) || 30));
  const today = ukNow().date;
  const days = Array.from({ length: n }, (_, i) => addDays(today, i - n + 1));
  let results;
  try {
    results = await pipeline(db, [...days.map((d) => ['HGETALL', `ev:${d}`]), ['HGETALL', 'tot']]);
  } catch {
    return res.status(503).json({ error: 'nodb' });
  }
  return res.status(200).json({
    today,
    games: GAMES,
    days: days.map((d, i) => ({ d, ...toObject(results[i]) })),
    total: toObject(results[n]),
  });
}
