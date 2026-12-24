// The server's side of the morning notification.
//   cd public && npm install && cd .. && node --test elevenses-src/tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createECDH, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { HOURS, fromVercel, handle, keys, message, remindAll, tidyPhone } from '../../public/api/_push.mjs';
import { memoryRedis } from './memory-redis.mjs';

const ece = createRequire(new URL('../../public/package.json', import.meta.url))('http_ece');

/** A pretend phone that can unscramble what it's sent. */
function phone(n, host = 'web.push.apple.com') {
  const k = createECDH('prime256v1');
  k.generateKeys();
  const auth = randomBytes(16).toString('base64url');
  return {
    got: [],
    status: 201,
    sub: { endpoint: `https://${host}/phone-${n}`, keys: { p256dh: k.getPublicKey('base64url'), auth } },
    read: (body) => JSON.parse(ece.decrypt(body, { version: 'aes128gcm', privateKey: k, authSecret: auth }).toString()),
  };
}
function world(...phones) {
  const db = { ...memoryRedis(), secret: 'test secret' };
  const get = async (url, o) => {
    const p = phones.find((x) => x.sub.endpoint === url);
    assert.ok(p, `sent somewhere unexpected: ${url}`);
    assert.match(o.headers.Authorization, /^vapid t=/);
    if (p.status === 201) p.got.push(p.read(o.body));
    return new Response(null, { status: p.status });
  };
  return {
    db,
    ask: (q, now = new Date('2027-01-10T20:00:00Z')) => handle(q, { db, get, now }),
    run: async (when) => (await remindAll({ db, get, now: new Date(when) })).sent,
    saved: () => Object.values(db.kept.get('elevenses:bell') ?? {}).map((x) => JSON.parse(x)),
  };
}

test('it arrives once, in the chosen hour, and again the next day', async () => {
  const p = phone(1);
  const w = world(p);
  assert.equal((await w.ask({ op: 'on', sub: p.sub, at: 9, tz: 'Europe/London', open: true })).status, 200);
  assert.equal(await w.run('2027-01-11T08:40:00Z'), 0, 'not before');
  assert.equal(await w.run('2027-01-11T09:20:00Z'), 1);
  assert.equal(await w.run('2027-01-11T09:21:00Z'), 0, 'never twice');
  assert.equal(await w.run('2027-01-11T10:05:00Z'), 0, 'never twice');
  assert.equal(await w.run('2027-01-12T09:01:00Z'), 1);
  assert.equal(p.got.length, 2);
  assert.equal(p.got[0].title, 'Today’s puzzles are ready');
});

test('two runs at the same moment still send one', async () => {
  const p = phone(1);
  const w = world(p);
  await w.ask({ op: 'on', sub: p.sub, at: 8, tz: 'Europe/London' });
  await Promise.all([w.run('2027-01-11T08:20:00Z'), w.run('2027-01-11T08:20:00Z')]);
  assert.equal(p.got.length, 1);
});

test('a late run still sends, but not hours later', async () => {
  const p = phone(1);
  const w = world(p);
  await w.ask({ op: 'on', sub: p.sub, at: 8, tz: 'Europe/London' });
  assert.equal(await w.run('2027-01-11T10:59:00Z'), 1);
  assert.equal(await w.run('2027-01-12T11:00:00Z'), 0);
});

test('it goes by the clock where the phone is, summer time included', async () => {
  const [london, sydney, delhi] = [phone(1), phone(2, 'fcm.googleapis.com'), phone(3)];
  const w = world(london, sydney, delhi);
  await w.ask({ op: 'on', sub: london.sub, at: 8, tz: 'Europe/London' });
  await w.ask({ op: 'on', sub: sydney.sub, at: 8, tz: 'Australia/Sydney' });
  await w.ask({ op: 'on', sub: delhi.sub, at: 8, tz: 'Asia/Kolkata' });
  await w.run('2027-07-01T07:10:00Z'); // 8:10 in London in summer
  assert.deepEqual([london, sydney, delhi].map((p) => p.got.length), [1, 0, 0]);
  await w.run('2027-07-01T22:10:00Z'); // 8:10 the next morning in Sydney
  assert.deepEqual([london, sydney, delhi].map((p) => p.got.length), [1, 1, 0]);
  await w.run('2027-07-02T02:45:00Z'); // 8:15 in Delhi
  assert.deepEqual([london, sydney, delhi].map((p) => p.got.length), [1, 1, 1]);
});

test('nothing is sent to someone who has already opened the app that day, or after the last puzzle', async () => {
  const p = phone(1);
  const w = world(p);
  await w.ask({ op: 'on', sub: p.sub, at: 8, tz: 'Europe/London', open: true }, new Date('2027-01-11T06:30:00Z'));
  assert.equal(await w.run('2027-01-11T08:10:00Z'), 0);
  assert.equal(await w.run('2027-01-12T08:10:00Z'), 1);
  assert.equal(await w.run('2030-12-31T08:10:00Z'), 1);
  assert.equal(await w.run('2031-01-01T08:10:00Z'), 0);
});

test('phones that have gone are forgotten; a passing fault is not', async () => {
  const [a, b, c] = [phone(1), phone(2), phone(3)];
  const w = world(a, b, c);
  for (const p of [a, b, c]) await w.ask({ op: 'on', sub: p.sub, at: 8, tz: 'Europe/London' });
  a.status = 410;
  b.status = 404;
  c.status = 500;
  assert.equal(await w.run('2027-01-11T08:10:00Z'), 0);
  assert.deepEqual(w.saved().map((x) => x.e), [c.sub.endpoint]);
});

test('a new push address takes over from the old one and keeps its hour', async () => {
  const [a, b] = [phone(1), phone(2)];
  const w = world(a, b);
  await w.ask({ op: 'on', sub: a.sub, at: 6, tz: 'Europe/London' });
  assert.equal((await w.ask({ op: 'on', sub: b.sub, old: a.sub.endpoint, tz: 'Europe/London' })).body.at, 6);
  assert.deepEqual(w.saved().map((x) => [x.e, x.at]), [[b.sub.endpoint, 6]]);
});

test('Send one now works, is not a tap-tap-tap, and Turn off deletes everything', async () => {
  const p = phone(1);
  const w = world(p);
  await w.ask({ op: 'on', sub: p.sub, at: 8 });
  assert.equal((await w.ask({ op: 'test', e: p.sub.endpoint })).status, 200);
  assert.equal((await w.ask({ op: 'test', e: p.sub.endpoint })).status, 429);
  assert.equal(p.got.length, 1);
  await w.ask({ op: 'off', e: p.sub.endpoint });
  assert.deepEqual(w.saved(), []);
  assert.equal((await w.ask({ op: 'test', e: p.sub.endpoint })).status, 404);
});

test('only real push services are ever sent anything', async () => {
  const p = phone(1);
  const at = (endpoint) => tidyPhone({ ...p.sub, endpoint });
  for (const good of ['https://web.push.apple.com/x', 'https://fcm.googleapis.com/fcm/send/x', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://wns2-ln2p.notify.windows.com/w/?token=x']) assert.ok(at(good), good);
  for (const bad of ['https://evil.example/push.apple.com/x', 'http://web.push.apple.com/x', 'https://push.apple.com.evil.example/x', 'https://evilpush.apple.com/x', 'https://user@evil.example/x', '']) assert.equal(at(bad), null, bad);
  assert.equal((await world().ask({ op: 'on', sub: { ...p.sub, endpoint: 'https://evil.example/x' } })).status, 400);
});

test('odd requests are turned away or tidied', async () => {
  const p = phone(1);
  const w = world(p);
  for (const q of [null, {}, { op: 'nope' }, { op: 'on' }]) assert.equal((await w.ask(q)).status, 400);
  await w.ask({ op: 'on', sub: p.sub, at: 3, tz: 'Not/AZone' });
  assert.deepEqual(w.saved().map((x) => [x.at, x.tz]), [[8, 'Europe/London']]);
});

test('the keys are made once, the private one is encrypted, and only this app’s keys are used', async () => {
  const p = phone(1);
  const w = world(p);
  const [a, b] = await Promise.all([keys(w.db), keys(w.db)]);
  assert.deepEqual(a, b);
  await w.ask({ op: 'on', sub: p.sub, at: 8 });
  await w.run('2027-01-11T08:10:00Z');
  const text = w.db.kept.get('elevenses:vapid');
  assert.ok(!text.includes(a.priv));
  assert.deepEqual((await w.ask({ op: 'key' })).body, { key: a.pub });
  for (const k of w.db.kept.keys()) assert.ok(k.startsWith('elevenses:'), k);
});

test('only Vercel can set off the sending', () => {
  const from = (headers) => new Request('https://x.example/api/remind', { headers });
  assert.ok(fromVercel(from({ authorization: 'Bearer s3cret' }), 's3cret'));
  assert.ok(!fromVercel(from({ authorization: 'Bearer wrong', 'user-agent': 'vercel-cron/1.0' }), 's3cret'));
  assert.ok(!fromVercel(from({}), 's3cret'));
  assert.ok(!fromVercel(from({ 'user-agent': 'curl' }), ''));
});

test('the schedule covers every hour, and the words read properly every day', () => {
  const { crons } = JSON.parse(fs.readFileSync(new URL('../../public/vercel.json', import.meta.url)));
  assert.deepEqual(crons.map((c) => c.schedule), Array.from({ length: 24 }, (_, i) => `0 ${i} * * *`));
  assert.ok(crons.every((c) => c.path === '/api/remind'));
  assert.equal(message('2027-01-11').title, 'Today’s puzzles are ready');
  for (let d = 1; d <= 28; d++) assert.ok(message(`2027-02-${String(d).padStart(2, '0')}`).body.length < 90);
  const app = fs.readFileSync(new URL('../../public/elevenses/js/bell.js', import.meta.url), 'utf8');
  assert.ok(app.includes(`HOURS = [${HOURS.join(', ')}]`), 'the app offers the hours the server accepts');
});
