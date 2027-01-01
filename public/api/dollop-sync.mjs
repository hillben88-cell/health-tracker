// Keeps a kitchen's devices in step: saved recipes, plan, shopping list and own recipes.
// A kitchen is a random code. Only a scrambled version of the code is stored, with what those devices share.
// An account is an email and a password that remember which kitchen is someone's, so they can sign in on any device. The email is
// scrambled, and the code is locked with the password itself, so nobody can read either from the database.
// Two people with a kitchen each can plan together: the meals they're sharing and one shopping list are in a third kitchen that they both
// know the code to (the "table" in each of theirs), so neither sees the rest of what's in the other's.
// This is Dollop's, not Elevenses'. It lives here because this project already has a database connected, so nobody has
// to set up another. Dollop's own address passes /api/sync on to it (see public/dollop/vercel.json), and everything it
// stores starts with "dollop:", apart from the puzzle counts. Vercel adds the database's address and token as
// environment variables. Without them, every request gets "off" and Dollop works as it does on one device.
//
//   dollop:k:<code, hashed>   hash: item → "time|revision|json", plus _rev (goes up with each change) and _size
//   dollop:ph:<code, hashed>  hash: recipe id → photo
//   dollop:a:<email, hashed>  someone's account: a check on their password, and their kitchen's code locked with it
//   dollop:l:<what>           how many tries there have been, so nobody can guess a password
//   dollop:b:<day>            how much has been sent today, so nobody can fill the database the puzzles share
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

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

const ITEM = /^(?:(?:saved|cooked|notes|serves|plan|mine|stock|training|days|usual|avoid|who|meal)\/[\w-]{1,60}|shop\/[rxd]\/[^\u0000-\u001f]{1,120}|fridge|together|pizza|table)$/;
/** Which version of the app first understood this. A phone still running an older one wouldn't know what to do with it. */
const since = (k) => (/^avoid\//.test(k) ? 4 : /^(?:(?:who|meal)\/|table$)/.test(k) ? 3 : /^(?:(?:stock|training|days|usual)\/|pizza$)/.test(k) ? 2 : 1);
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

// ------------------------------------------------------------------ accounts
const stretch = promisify(scrypt);
const COST = { N: 32768, r: 8, p: 1, maxmem: 96 * 1024 * 1024 };
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;
const tidyEmail = (e) => { const t = String(e ?? '').trim().toLowerCase(); return t.length < 200 && EMAIL.test(t) ? t : null; };
const goodPassword = (p) => typeof p === 'string' && p.length >= 8 && p.length <= 200;
const account = (email) => hash(`email ${email}`);
/** Half of what the password turns into checks it next time. The other half locks the code, and isn't kept. */
async function seal(password, code) {
  const salt = randomBytes(16);
  const k = await stretch(password.normalize('NFKC'), salt, 64, COST);
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', k.subarray(32), iv);
  const d = Buffer.concat([c.update(code, 'utf8'), c.final()]);
  return JSON.stringify({ s: salt.toString('base64'), p: k.subarray(0, 32).toString('base64'), c: [iv, c.getAuthTag(), d].map((x) => x.toString('base64')), k: hash(code) });
}
async function unseal(password, kept) {
  const a = kept ? JSON.parse(kept) : { s: 'A'.repeat(22), p: 'A'.repeat(43) }; // just as much work when there's no such account, so timing gives nothing away
  const k = await stretch(String(password ?? '').slice(0, 200).normalize('NFKC'), Buffer.from(a.s, 'base64'), 64, COST);
  if (!timingSafeEqual(k.subarray(0, 32), Buffer.from(a.p, 'base64')) || !kept) return null;
  const [iv, tag, d] = a.c.map((x) => Buffer.from(x, 'base64'));
  const c = createDecipheriv('aes-256-gcm', k.subarray(32), iv);
  c.setAuthTag(tag);
  return Buffer.concat([c.update(d), c.final()]).toString('utf8');
}
/** Too many tries in the last quarter of an hour? */
async function tooMany(db, what, most) { const k = `dollop:l:${what}`; const [n] = await run(db, ['INCR', k]); if (n === 1) await run(db, ['EXPIRE', k, 900]); return n > most; }
const caller = (request) => hash(request.headers.get('x-forwarded-for')?.split(',')[0] ?? '').slice(0, 16);

/** A new kitchen, unless there have been too many today. */
async function newKitchen(db, request, now) {
  const day = new Date(now).toISOString().slice(0, 10);
  const who = `dollop:n:${day}:${caller(request)}`;
  const [mine, , all] = await run(db, ['INCR', who], ['EXPIRE', who, 90000], ['INCR', `dollop:n:${day}`], ['EXPIRE', `dollop:n:${day}`, 90000]);
  if (mine > MAX.perPerson || all > MAX.perDay) return null;
  const code = Array.from({ length: 12 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
  await opened(db, code);
  return code;
}
const opened = (db, code) => { const k = `dollop:k:${hash(code)}`; return run(db, ['HSET', k, '_rev', '1', '_size', '0'], ['EXPIRE', k, KEEP]); };

const ACCOUNT = {
  // With a code, the account goes with a kitchen that's already there: this device's, or someone else's they've been asked to share.
  async signup({ db, q, email, request, now }) {
    if (!goodPassword(q.password)) return reply(400, { why: 'short' });
    const a = account(email);
    const [had] = await run(db, ['EXISTS', `dollop:a:${a}`]);
    if (had) return reply(409, { why: 'taken' });
    let code = q.code ? tidyCode(q.code) : null;
    if (q.code && (!code || !(await run(db, ['EXISTS', `dollop:k:${hash(code)}`]))[0])) return reply(404, { why: 'none' });
    code ??= await newKitchen(db, request, now);
    if (!code) return reply(429, { why: 'busy' });
    const [made] = await run(db, ['SET', `dollop:a:${a}`, await seal(q.password, code), 'NX', 'EX', KEEP * 2]);
    if (made !== 'OK') return reply(409, { why: 'taken' });
    await run(db, ['HINCRBY', `dollop:k:${hash(code)}`, '_n', 1]);
    return reply(200, { code, key: a });
  },
  async signin({ db, q, email }) {
    const a = account(email);
    const [kept] = await run(db, ['GET', `dollop:a:${a}`]);
    const code = await unseal(q.password, kept);
    if (!code) return reply(401, { why: 'wrong' });
    const [there] = await run(db, ['EXISTS', `dollop:k:${hash(code)}`], ['EXPIRE', `dollop:a:${a}`, KEEP * 2], ['DEL', `dollop:l:in:${a}`]);
    if (!there) { await opened(db, code); await run(db, ['HINCRBY', `dollop:k:${hash(code)}`, '_n', 1]); } // cleared away, or deleted by someone they shared it with
    return reply(200, { code, key: a });
  },
  // A device that's signed in knows the code, which already opens everything the password does. So that's enough to choose a new one.
  async password({ db, q, email }) {
    if (!goodPassword(q.password)) return reply(400, { why: 'short' });
    const a = account(email);
    const code = tidyCode(q.code);
    const [kept] = await run(db, ['GET', `dollop:a:${a}`]);
    if (!code || !kept || JSON.parse(kept).k !== hash(code)) return reply(401, { why: 'match' });
    await run(db, ['SET', `dollop:a:${a}`, await seal(q.password, code), 'EX', KEEP * 2]);
    return reply(200, { code, key: a });
  },
  // Share someone else's kitchen from now on.
  async move({ db, q, email }) {
    const a = account(email);
    const [kept] = await run(db, ['GET', `dollop:a:${a}`]);
    const old = await unseal(q.password, kept);
    if (!old) return reply(401, { why: 'wrong' });
    const code = tidyCode(q.code);
    if (!code || !(await run(db, ['EXISTS', `dollop:k:${hash(code)}`]))[0]) return reply(404, { why: 'none' });
    await run(db, ['SET', `dollop:a:${a}`, await seal(q.password, code), 'EX', KEEP * 2], ['HINCRBY', `dollop:k:${hash(code)}`, '_n', 1]);
    await left(db, old);
    return reply(200, { code, key: a });
  },
  async leave({ db, q, email }) {
    const a = account(email);
    const [kept] = await run(db, ['GET', `dollop:a:${a}`]);
    const code = await unseal(q.password, kept);
    if (!code) return reply(401, { why: 'wrong' });
    await run(db, ['DEL', `dollop:a:${a}`]);
    await left(db, code);
    return reply(200, {});
  },
};
/** Someone's account no longer goes with this kitchen. It's deleted with the last of them, so nothing of theirs is left behind. */
async function left(db, code) {
  const k = `dollop:k:${hash(code)}`;
  const [there] = await run(db, ['EXISTS', k]);
  if (!there) return;
  const [n] = await run(db, ['HINCRBY', k, '_n', -1]);
  if (n <= 0) await run(db, ['DEL', k, `dollop:ph:${hash(code)}`]);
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
      const code = await newKitchen(db, request, now);
      return code ? reply(200, { code, rev: 1 }) : reply(429, { why: 'busy' });
    }
    if (Object.hasOwn(ACCOUNT, q.op)) {
      const email = tidyEmail(q.email);
      if (!email) return reply(400, { why: 'email' });
      if ((await tooMany(db, `in:${account(email)}`, 10)) || (await tooMany(db, `ip:${caller(request)}`, 60))) return reply(429, { why: 'tries' });
      return await ACCOUNT[q.op]({ db, q, email, request, now });
    }
    const code = tidyCode(q.code);
    if (!code) return reply(404, { why: 'none' });
    const k = `dollop:k:${hash(code)}`;
    const ph = `dollop:ph:${hash(code)}`;
    if (q.op === 'sync') {
      const args = tidy(q.changes, now);
      if (!args) return reply(400, { why: 'bad' });
      if (args.length && !(await room(db, args.join('').length, now))) return reply(429, { why: 'later' });
      const known = Number(q.rev) || 0;
      if (/^[0-9a-f]{40}$/.test(q.key)) await run(db, ['EXPIRE', `dollop:a:${q.key}`, KEEP * 2]); // the app says this once a day, so an account in use is never cleared away
      let rev;
      let full = false;
      if (args.length) [rev] = await run(db, ['EVAL', MERGE, 1, k, KEEP, MAX.kitchen, ...args]);
      else [rev] = await run(db, ['HGET', k, '_rev']);
      if (rev == null || Number(rev) === -1) return reply(404, { why: 'none' });
      if (Number(rev) === -2) { full = true; [rev] = await run(db, ['HGET', k, '_rev']); }
      if (Number(rev) === known) return reply(200, { rev: known, items: {}, full });
      const [flat] = await run(db, ['HGETALL', k]);
      const items = {};
      let latest = known;
      for (let i = 0; i < flat.length; i += 2) {
        if (flat[i] === '_rev') latest = Number(flat[i + 1]);
        if (flat[i][0] === '_') continue;
        const [, t, r, json] = /^(\d+)\|(\d+)\|([\s\S]*)$/.exec(flat[i + 1]) ?? [];
        if (since(flat[i]) > (Number(q.v) || 1)) continue;
        if (Number(r) > known || known > Number(rev)) items[flat[i]] = [Number(t), JSON.parse(json)];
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
