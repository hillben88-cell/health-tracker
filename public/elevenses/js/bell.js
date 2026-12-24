// This phone's side of the morning notification: asking permission, and telling the server where and when to
// send it (see public/api/_push.mjs). The screen for it is in app.js.
//
// Remembered on this device: the push address, the chosen hour, the time zone and the day it last checked in.
// Nothing here is linked to scores or to the anonymous usage counts.
import { today } from './core.js';

const KEY = 'elevenses.bell';
const ENDPOINT = new URL('../../api/bell', import.meta.url).href;
export const HOURS = [6, 7, 8, 9, 10, 11]; // also in api/_push.mjs
const USUAL = 8;

const kept = {
  get() {
    try {
      return JSON.parse(localStorage.getItem(KEY));
    } catch {
      return null;
    }
  },
  set(v) {
    try {
      if (v) localStorage.setItem(KEY, JSON.stringify(v));
      else localStorage.removeItem(KEY);
    } catch {}
  },
};
const zone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return 'Europe/London';
  }
};
export const canRing = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
/** 'default' (not asked yet), 'granted' or 'denied'. */
export const permission = () => ('Notification' in window ? Notification.permission : 'default');
export const isOn = () => !!kept.get() && canRing() && permission() === 'granted';
export const chosenHour = () => kept.get()?.at ?? USUAL;

async function ask(op, body = {}) {
  let r;
  try {
    r = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, ...body }) });
  } catch {
    throw new Error('offline');
  }
  const x = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(x.why || 'trouble');
  return x;
}

const bytes = (key) => Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(key.length / 4) * 4, '=')), (c) => c.charCodeAt(0));
/** Was this subscription made with the server's current key? If not, nothing sent to it would arrive. */
function madeWith(sub, key) {
  const had = sub.options?.applicationServerKey;
  if (!had) return true; // this browser doesn't say
  const a = new Uint8Array(had);
  const b = bytes(key);
  return a.length === b.length && a.every((v, i) => v === b[i]);
}
/** The app's service worker, once it's running. Gives up rather than waiting for ever. */
const worker = () =>
  Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('trouble')), 15000))]);

/** Register this phone (or register it again), and tell the server its hour and time zone. */
async function sign(at, { open = false } = {}) {
  const reg = await worker();
  let sub = await reg.pushManager.getSubscription();
  const { key } = sub ? {} : await ask('key');
  const join = (k) => reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(k) });
  sub ??= await join(key);
  const save = (old) => ask('on', { sub: sub.toJSON(), at, tz: zone(), open, old });
  let r = await save(kept.get()?.e);
  if (!madeWith(sub, r.key)) {
    const old = sub.endpoint;
    await sub.unsubscribe();
    sub = await join(r.key);
    r = await save(old);
  }
  kept.set({ e: sub.endpoint, at: r.at, tz: zone(), d: open ? today() : kept.get()?.d });
}

/** Must be the first thing a tap does, or iPhones won't show the question. Resolves to the answer. */
export async function turnOn(at) {
  const answer = await Notification.requestPermission();
  if (answer === 'granted') await sign(at, { open: true });
  return answer;
}
export const setHour = (at) => sign(at);
export async function turnOff() {
  const e = kept.get()?.e;
  const sub = await (await worker()).pushManager.getSubscription();
  // Unsubscribing here is enough to stop them, so being offline doesn't matter: the server forgets
  // this phone the next time it tries to send to it.
  await sub?.unsubscribe();
  kept.set(null);
  if (e || sub) await ask('off', { e: e || sub.endpoint }).catch(() => {});
}
export const sendOne = () => ask('test', { e: kept.get()?.e });

let checking = false;
/** Each time the app opens: make sure a phone that wants them is still registered. The phone itself is checked
 *  every time; the server hears once a day (which also tells it there's no need to send today's), or when
 *  the phone's push address or time zone has changed. */
export async function keepOn() {
  if (checking || !isOn()) return;
  checking = true;
  try {
    const was = kept.get();
    const sub = await (await worker()).pushManager.getSubscription();
    if (sub?.endpoint !== was.e || was.d !== today() || was.tz !== zone()) await sign(was.at, { open: true });
  } catch {
    /* no signal: it tries again next time */
  } finally {
    checking = false;
  }
}
