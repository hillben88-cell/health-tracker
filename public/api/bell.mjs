// POST /api/bell: turning the morning notification on or off for one phone, and choosing its hour. See _push.mjs.
import { database, handle } from './_push.mjs';

const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export async function POST(request) {
  const from = request.headers.get('sec-fetch-site');
  if (from && from !== 'same-origin') return reply(403, { why: 'elsewhere' });
  const db = database();
  if (!db) return reply(503, { why: 'off' });
  let q;
  try {
    const text = await request.text();
    if (text.length > 5000) return reply(413, { why: 'big' });
    q = JSON.parse(text);
  } catch {
    return reply(400, { why: 'bad' });
  }
  try {
    const { status, body } = await handle(q, { db });
    return reply(status, body);
  } catch (e) {
    console.error('bell', e.message);
    return reply(502, { why: 'trouble' });
  }
}
