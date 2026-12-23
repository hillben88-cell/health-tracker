// Keeps a kitchen's devices in step: saved recipes, plan, shopping list and own recipes.
// A kitchen is a random code. Only a scrambled version of the code is stored, with what those devices share.
// This is Dollop's, not Elevenses'. It lives here because this project already has a database connected, so nobody has
// to set up another. Dollop's own address passes /api/sync on to it (see public/dollop/vercel.json), and everything it
// stores starts with "dollop:", apart from the puzzle counts. Vercel adds the database's address and token as
// environment variables. Without them, every request gets "off" and Dollop works as it does on one device.
//
//   dollop:k:<code, hashed>   hash: item → "time|revision|json", plus _rev (goes up with each change) and _size
//   dollop:ph:<code, hashed>  hash: recipe id → photo
//   dollop:b:<day>            how much has been sent today, so nobody can fill the database the puzzles share
import { createHash, randomInt } from 'node:crypto';

const KEEP = 400 * 86400; // seconds: a kitchen nobody opens for over a year is cleared away
const LETTERS = 'ABCDEFGHJKMNPQRSTVWXYZ23456789'; // nothing that looks like something else
const MAX = { items: 300, value: 24_000, kitchen: 3_000_000, photo: 420_000, photos: 60, body: 1_500_000, perPerson: 40, perDay: 200, sent: 25_000_000 };
const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const hash = (s) => createHash('sha256').update(`dollop ${s}`).digest('hex').slice(0, 40);
export const tidyCode = (c) => { const t = String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return t.length === 12 && [...t].every((x) => LETTERS.includes(x)) ? t : null; };

function database() {
  const env = process.env;
  let url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  let token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) { // a custom prefix chosen when connecting it
    const k = Object.keys(env).find((x) => /_REST(?:_API)?_URL$/.test(x) && env[x.replace(/_URL$/, '_TOKEN')]);
    if (k) [url, token] = [env[k], env[k.replace(/_URL$/, '_TOKEN')]];
  }
  return url && token ? { url: url.replace(/\/+$/, ''), token } : null;
}
async function run(db, ...commands) {
  const r = await fetch(`${db.url}/pipeline`, { method: 'POST', headers: { Authorization: `Bearer ${db.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(commands) });
  if (!r.ok) throw new Error(`Database replied ${r.status}`);
  const out = await r.json();
  const bad = out.find((x) => x.error);
  if (bad) throw new Error(bad.error);
  return out.map((x) => x.result);
}

/** Is there room today for this much more? */
async function room(db, size, now) {
  const k = `dollop:b:${new Date(now).toISOString().slice(0, 10)}`;
  const [used] = await run(db, ['INCRBY', k, size], ['EXPIRE', k, 90000]);
  return used <= MAX.sent;
}

// All or nothing, so nobody can read the new revision number before the change it stands for is there.
// The latest change to each item wins. Returns the revision, -1 if there's no such kitchen, -2 if it's full.
export const MERGE = `local k=KEYS[1]
local cur=redis.call('HGET',k,'_rev')
if not cur then return -1 end
local rev=tonumber(cur)+1
local size=tonumber(redis.call('HGET',k,'_size') or '0')
local wrote=false
local full=false
for i=3,#ARGV,3 do
  local old=redis.call('HGET',k,ARGV[i])
  local was=old and tonumber(string.match(old,'^(%d+)')) or -1
  if tonumber(ARGV[i+1])>was then
    local s=ARGV[i+1]..'|'..string.format('%d',rev)..'|'..ARGV[i+2]
    local after=size+#s-(old and #old or 0)
    if after>tonumber(ARGV[2]) and #s>40 then full=true else
      redis.call('HSET',k,ARGV[i],s)
      size=after
      wrote=true
    end
  end
end
if wrote then redis.call('HSET',k,'_rev',string.format('%d',rev),'_size',string.format('%d',size)) end
redis.call('EXPIRE',k,ARGV[1])
if full then return -2 end
return wrote and rev or tonumber(cur)`;

const ITEM = /^(?:(?:saved|cooked|notes|serves|plan|mine)\/[\w-]{1,60}|shop\/[rxd]\/[^\u0000-\u001f]{1,120}|fridge|together)$/;
function tidy(changes, now) {
  const args = [];
  const list = Object.entries(changes ?? {});
  if (list.length > MAX.items) return null;
  for (const [key, c] of list) {
    if (!ITEM.test(key) || !Array.isArray(c) || !Number.isFinite(c[0])) return null;
    const value = JSON.stringify(c[1] ?? null);
    if (value.length > MAX.value) return null;
    args.push(key, String(Math.max(0, Math.min(Math.round(c[0]), now))), value); // a phone with its clock set ahead can't win for ever
  }
  return args;
}

export async function POST(request) {
  const from = request.headers.get('sec-fetch-site');
  if (from && from !== 'same-origin') return reply(403, { why: 'elsewhere' });
  const db = database();
  if (!db) return reply(503, { why: 'off' });
  let q;
  try {
    const body = await request.text();
    if (body.length > MAX.body) return reply(413, { why: 'big' });
    q = JSON.parse(body);
  } catch { return reply(400, { why: 'bad' }); }
  const now = Date.now();
  try {
    if (q.op === 'create') {
      const day = new Date(now).toISOString().slice(0, 10);
      const who = `dollop:n:${day}:${hash(request.headers.get('x-forwarded-for')?.split(',')[0] ?? '').slice(0, 16)}`;
      const [mine, , all] = await run(db, ['INCR', who], ['EXPIRE', who, 90000], ['INCR', `dollop:n:${day}`], ['EXPIRE', `dollop:n:${day}`, 90000]);
      if (mine > MAX.perPerson || all > MAX.perDay) return reply(429, { why: 'busy' });
      const code = Array.from({ length: 12 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
      const k = `dollop:k:${hash(code)}`;
      await run(db, ['HSET', k, '_rev', '1', '_size', '0'], ['EXPIRE', k, KEEP]);
      return reply(200, { code, rev: 1 });
    }
    const code = tidyCode(q.code);
    if (!code) return reply(404, { why: 'none' });
    const k = `dollop:k:${hash(code)}`;
    const ph = `dollop:ph:${hash(code)}`;
    if (q.op === 'sync') {
      const args = tidy(q.changes, now);
      if (!args) return reply(400, { why: 'bad' });
      if (args.length && !(await room(db, args.join('').length, now))) return reply(429, { why: 'later' });
      const since = Number(q.rev) || 0;
      let rev;
      let full = false;
      if (args.length) [rev] = await run(db, ['EVAL', MERGE, 1, k, KEEP, MAX.kitchen, ...args]);
      else [rev] = await run(db, ['HGET', k, '_rev']);
      if (rev == null || Number(rev) === -1) return reply(404, { why: 'none' });
      if (Number(rev) === -2) { full = true; [rev] = await run(db, ['HGET', k, '_rev']); }
      if (Number(rev) === since) return reply(200, { rev: since, items: {}, full });
      const [flat] = await run(db, ['HGETALL', k]);
      const items = {};
      let latest = since;
      for (let i = 0; i < flat.length; i += 2) {
        if (flat[i] === '_rev') latest = Number(flat[i + 1]);
        if (flat[i][0] === '_') continue;
        const [, t, r, json] = /^(\d+)\|(\d+)\|([\s\S]*)$/.exec(flat[i + 1]) ?? [];
        if (Number(r) > since || since > Number(rev)) items[flat[i]] = [Number(t), JSON.parse(json)];
      }
      return reply(200, { rev: latest, items, full });
    }
    if (q.op === 'photo-put') {
      if (!/^my-[\w-]{1,50}$/.test(q.id) || !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(q.data ?? '') || q.data.length > MAX.photo) return reply(400, { why: 'bad' });
      const [there, n, had] = await run(db, ['EXISTS', k], ['HLEN', ph], ['HEXISTS', ph, q.id]);
      if (!there) return reply(404, { why: 'none' });
      if (n >= MAX.photos && !had) return reply(200, { full: true });
      if (!(await room(db, q.data.length, now))) return reply(429, { why: 'later' });
      await run(db, ['HSET', ph, q.id, `${Number(q.at) || 0}|${q.data}`], ['EXPIRE', ph, KEEP]);
      return reply(200, {});
    }
    if (q.op === 'photo-get') {
      const [v] = await run(db, ['HGET', ph, String(q.id)]);
      const cut = v?.indexOf('|');
      return v ? reply(200, { at: Number(v.slice(0, cut)), data: v.slice(cut + 1) }) : reply(200, { data: null });
    }
    if (q.op === 'delete') { await run(db, ['DEL', k, ph]); return reply(200, {}); }
    return reply(400, { why: 'bad' });
  } catch (err) {
    console.error(err.message);
    return reply(502, { why: 'trouble' });
  }
}
