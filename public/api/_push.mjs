// The morning notification (not an endpoint: files starting with _ are skipped).
// It goes through Apple, Google, Mozilla or Microsoft to the phone, scrambled so only that phone can read it.
//
// The database is shared with other apps, so everything here starts with "elevenses:".
//   elevenses:vapid             the pair of keys that proves a notification came from Elevenses. Made the first
//                               time they're needed, with the private one encrypted
//   elevenses:bell              hash: phone id → its push address, time zone, chosen hour and the last day it opened
//                               the app. There are no accounts, so each phone stands alone
//   elevenses:rang:<id>:<day>   stops a phone getting the same day's notification twice
//   elevenses:tried:<id>        stops "Send one now" being tapped over and over
//   elevenses:joined:<day>      how many phones were added today, so nobody can fill the database
import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import * as webpush from 'web-push';
import { database as address } from './_db.mjs';

export const HOURS = [6, 7, 8, 9, 10, 11]; // also in elevenses/js/bell.js
export const USUAL = 8;
const LATE = 3; // hours after the chosen one that a late run still sends it
const LAST = '2030-12-31'; // the last day with puzzles (as in elevenses/js/core.js)
const MAX = { phones: 20_000, perDay: 500 };
const SITE = 'https://elevenses-puzzles.vercel.app';
const BELL = 'elevenses:bell';

/* ---------------- Database ---------------- */
/** The connected database, or null. `secret` is what the private key is encrypted with. */
export function database(env = process.env) {
  const db = address();
  if (!db) return null;
  const run = async (...commands) => {
    const r = await fetch(`${db.url}/pipeline`, { method: 'POST', headers: { Authorization: `Bearer ${db.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(commands) });
    if (!r.ok) throw new Error(`Database replied ${r.status}`);
    const out = await r.json();
    const bad = out.find((x) => x.error);
    if (bad) throw new Error(bad.error);
    return out.map((x) => x.result);
  };
  return { run, secret: env.APP_SECRET || db.token };
}

/* ---------------- Keys ---------------- */
const keyFrom = (secret) => createHash('sha256').update(`elevenses ${secret}`).digest();
function lock(secret, text) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', keyFrom(secret), iv);
  const d = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), d].map((x) => x.toString('base64url')).join('.');
}
function unlock(secret, kept) {
  try {
    const [iv, tag, d] = kept.split('.').map((x) => Buffer.from(x, 'base64url'));
    const c = createDecipheriv('aes-256-gcm', keyFrom(secret), iv);
    c.setAuthTag(tag);
    return Buffer.concat([c.update(d), c.final()]).toString('utf8');
  } catch {
    return null;
  }
}
export async function keys(db) {
  const read = async () => {
    const [text] = await db.run(['GET', 'elevenses:vapid']);
    if (!text) return null;
    const kept = JSON.parse(text);
    const priv = unlock(db.secret, kept.k);
    return priv ? { pub: kept.pub, priv } : undefined; // undefined: the secret has changed, so these can't be used
  };
  const old = await read();
  if (old) return old;
  const fresh = webpush.generateVAPIDKeys();
  await db.run(['SET', 'elevenses:vapid', JSON.stringify({ pub: fresh.publicKey, k: lock(db.secret, fresh.privateKey) }), ...(old === null ? ['NX'] : [])]);
  return read(); // read back, in case someone else got there first
}

/* ---------------- Phones ---------------- */
const SERVICES = /^https:\/\/(?:[\w-]+\.)*(?:push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)\//; // nowhere else is ever sent anything
const B64 = /^[\w-]+=*$/;
export function tidyPhone(sub) {
  const e = String(sub?.endpoint ?? '');
  const p = String(sub?.keys?.p256dh ?? '');
  const a = String(sub?.keys?.auth ?? '');
  const ok = SERVICES.test(e) && e.length < 1200 && B64.test(p) && p.length > 80 && p.length < 100 && B64.test(a) && a.length > 18 && a.length < 30;
  return ok ? { e, p, a } : null;
}
const idOf = (endpoint) => createHash('sha256').update(String(endpoint)).digest('hex').slice(0, 32);
function tidyZone(tz) {
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: tz });
    return String(tz ?? 'Europe/London').slice(0, 50);
  } catch {
    return 'Europe/London';
  }
}
/** The day and hour where a phone is. */
export function whenIn(tz, now) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' })
      .formatToParts(now)
      .map((x) => [x.type, x.value]),
  );
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}

/* ---------------- What it says ---------------- */
const LINES = [
  (day) => `Eleven fresh ones for ${day}. Kettle on?`,
  () => 'Two minutes spare? Start with the Mini Crossword.',
  () => 'A new Inkling, a new Quartets and nine more to choose from.',
  (day) => `${day}’s eleven are in, from the Mini to the Pub Quiz.`,
  () => 'Crosswords, anagrams, picture puzzles and a pub quiz. Take your pick.',
  () => 'How many of the eleven will you get through today?',
  (day) => `Your ${day} brew deserves a puzzle. There are eleven.`,
  () => 'Fancy a Ramble, or straight to the Pub Quiz?',
];
export function message(date) {
  const noon = new Date(`${date}T12:00:00Z`);
  const day = noon.toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });
  return { title: 'Today’s puzzles are ready', body: LINES[Math.floor(noon / 864e5) % LINES.length](day) };
}

/* ---------------- Sending ---------------- */
/** Sends to one phone: 'sent', 'failed', or 'gone' when that phone doesn't want them any more. */
async function send(key, phone, msg, get) {
  try {
    const r = webpush.generateRequestDetails({ endpoint: phone.e, keys: { p256dh: phone.p, auth: phone.a } }, JSON.stringify(msg), {
      vapidDetails: { subject: SITE, publicKey: key.pub, privateKey: key.priv },
      TTL: 6 * 3600, // a phone that's switched off still gets it if it's back on within six hours
      urgency: 'normal',
    });
    const headers = Object.fromEntries(Object.entries(r.headers).filter(([k]) => k !== 'Content-Length').map(([k, v]) => [k, String(v)]));
    const res = await get(r.endpoint, { method: 'POST', headers, body: r.body, signal: AbortSignal.timeout(8000), redirect: 'error' });
    if (res.ok) return 'sent';
    if (res.status === 404 || res.status === 410) return 'gone';
    console.error('notification refused', res.status);
    return 'failed';
  } catch (e) {
    console.error('notification', e.name);
    return 'failed';
  }
}

/** Is this phone's notification due? Not if its owner has already opened the app today: there's nothing to tell them. */
export function due(phone, now) {
  const { date, hour } = whenIn(phone.tz, now);
  return hour >= phone.at && hour < phone.at + LATE && phone.seen !== date && date <= LAST ? date : null;
}

/** Called every hour: sends to everyone whose chosen hour it is where they are. */
export async function remindAll({ db, get = fetch, now = new Date(), secs = 45 }) {
  const stop = Date.now() + secs * 1000;
  const [flat] = await db.run(['HGETALL', BELL]);
  const ready = [];
  for (let i = 0; i < flat.length; i += 2) {
    try {
      const phone = JSON.parse(flat[i + 1]);
      const date = due(phone, now);
      if (date) ready.push({ id: flat[i], phone, date });
    } catch (e) {
      console.error('phone skipped', e.name);
    }
  }
  if (!ready.length) return { sent: 0 };
  const key = await keys(db);
  let sent = 0;
  // Anyone not reached before time runs out isn't locked, so the next hour's run picks them up.
  for (let i = 0; i < ready.length && Date.now() < stop; i += 25) {
    const batch = ready.slice(i, i + 25);
    const locks = await db.run(...batch.map((x) => ['SET', `elevenses:rang:${x.id}:${x.date}`, '1', 'NX', 'EX', 2 * 86400]));
    const mine = batch.filter((_, j) => locks[j] === 'OK');
    const results = await Promise.all(mine.map((x) => send(key, x.phone, message(x.date), get)));
    sent += results.filter((r) => r === 'sent').length;
    const gone = mine.filter((_, j) => results[j] === 'gone').map((x) => x.id);
    if (gone.length) await db.run(['HDEL', BELL, ...gone]);
  }
  return { sent };
}

/* ---------------- What the app asks for ---------------- */
const no = (status, why) => ({ status, body: { why } });
const yes = (body) => ({ status: 200, body });
/** One request from the app or its service worker. */
export async function handle(q, { db, get = fetch, now = new Date() }) {
  if (q?.op === 'key') return yes({ key: (await keys(db)).pub });

  // Turn on, change the hour, or check in (once a day, when the app is opened).
  if (q?.op === 'on') {
    const phone = tidyPhone(q.sub);
    if (!phone) return no(400, 'unsupported');
    const id = idOf(phone.e);
    const oldId = q.old && idOf(q.old) !== id ? idOf(q.old) : null;
    const [mine, before] = await db.run(['HGET', BELL, id], ['HGET', BELL, oldId ?? id]);
    const was = JSON.parse(mine ?? before ?? 'null');
    if (!was) {
      const k = `elevenses:joined:${now.toISOString().slice(0, 10)}`;
      const [joined, , all] = await db.run(['INCR', k], ['EXPIRE', k, 90000], ['HLEN', BELL]);
      if (joined > MAX.perDay || all >= MAX.phones) return no(429, 'full');
    }
    const tz = tidyZone(q.tz);
    const at = HOURS.includes(q.at) ? q.at : was?.at ?? USUAL;
    const seen = q.open ? whenIn(tz, now).date : was?.seen;
    await db.run(['HSET', BELL, id, JSON.stringify({ ...phone, tz, at, seen })], ...(oldId ? [['HDEL', BELL, oldId]] : []));
    return yes({ key: (await keys(db)).pub, at });
  }

  if (q?.op === 'off') {
    await db.run(['HDEL', BELL, idOf(q.e)]);
    return yes({});
  }

  if (q?.op === 'test') {
    const id = idOf(q.e);
    const [text] = await db.run(['HGET', BELL, id]);
    if (!text) return no(404, 'gone');
    const [first] = await db.run(['SET', `elevenses:tried:${id}`, '1', 'NX', 'EX', 10]);
    if (first !== 'OK') return no(429, 'wait');
    const phone = JSON.parse(text);
    const result = await send(await keys(db), phone, message(whenIn(phone.tz, now).date), get);
    if (result === 'gone') await db.run(['HDEL', BELL, id]);
    return result === 'sent' ? yes({}) : no(result === 'gone' ? 404 : 502, result);
  }
  return no(400, 'bad');
}

/** Only Vercel's scheduler may set off the sending. With CRON_SECRET set, Vercel proves itself with it. */
export function fromVercel(request, secret = process.env.CRON_SECRET) {
  if (!secret) return (request.headers.get('user-agent') ?? '').startsWith('vercel-cron');
  const digest = (s) => createHash('sha256').update(s).digest();
  return timingSafeEqual(digest(request.headers.get('authorization') ?? ''), digest(`Bearer ${secret}`));
}
