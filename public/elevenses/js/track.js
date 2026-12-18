// Anonymous usage counts, so we can see how many people play and which games they finish.
//
// What is sent: small events like "a Quartets puzzle was started today", "today's Quartets was finished
// with one mistake" or "today's Spokes reached Yellow Jersey", plus once a day the kind of device
// (iPhone, iPad, Android or computer) and whether it's the installed app. Results are sent as bands
// (e.g. "1–2 minutes"), and each lands in a separate daily total.
// What is never sent: names, IDs, words, answers or anything else from your stats.
// The server adds each event to daily totals and keeps nothing else (see /api/collect.mjs).
//
// The only thing remembered on this device is when this phone was last counted (so a player is
// counted once a day, week and month) and any events waiting for a signal.
// Off when Settings → "Share anonymous usage counts" is off, or the browser sends Global Privacy Control.
import { store, today, isStandalone } from './core.js';

const KEY = 'elevenses.track';
const ENDPOINT = new URL('../../api/collect', import.meta.url).href;

function readState() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}
function writeState(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {}
}

/** The browser has asked sites not to track (Global Privacy Control or Do Not Track). */
export const browserOptOut = () => navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';

function on() {
  if (browserOptOut() || store.settings().shareStats === false) return false;
  if (!/^https?:$/.test(location.protocol)) return false;
  try {
    if (window.top !== window) return false; // shown inside another page, e.g. a preview
    if (/^(localhost|127\.)/.test(location.hostname) && !localStorage.getItem('elevenses.track.test')) return false;
  } catch {
    return false;
  }
  return true;
}

function device() {
  const ua = navigator.userAgent;
  if (/iPhone|iPod/.test(ua)) return 'iphone';
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ipad';
  if (/Android/.test(ua)) return 'android';
  return 'computer';
}

function isoWeek(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const y = t.getUTCFullYear();
  return `${y}-W${String(Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7)).padStart(2, '0')}`;
}

let sending = false;
async function send() {
  if (sending) return;
  const batch = (readState().out || []).slice(0, 30);
  if (!batch.length) return;
  sending = true;
  let done = false;
  try {
    const r = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ v: 1, ev: batch }),
      keepalive: true,
      credentials: 'omit',
    });
    done = r.status < 500; // sent, or this site has no counter (404): either way, don't retry
  } catch {
    /* no signal: keep them for next time */
  }
  sending = false;
  if (done) {
    const s = readState();
    s.out = (s.out || []).slice(batch.length);
    writeState(s);
    if (s.out.length) send();
  }
}

function queue(ev) {
  if (!on()) return;
  const s = readState();
  s.out = [...(s.out || []), ev].slice(-60);
  writeState(s);
  send();
}

let lastOpen = 0;
/** The app was opened (or brought back after a while). */
export function trackOpen() {
  if (!on()) return;
  const s = readState();
  const d = today();
  if (Date.now() - lastOpen < 30 * 60e3 && s.day === d) return;
  lastOpen = Date.now();
  const wk = isoWeek();
  const ev = { t: 'o', d };
  if (s.day !== d) {
    Object.assign(ev, { day: 1, dv: device(), app: isStandalone() ? 1 : 0 });
    s.day = d;
  }
  if (s.week !== wk) (ev.wk = 1), (s.week = wk);
  if (s.month !== d.slice(0, 7)) (ev.mo = 1), (s.month = d.slice(0, 7));
  if (!s.counted) {
    ev.first = 1;
    if (!store.hasAny()) ev.fresh = 1; // brand new, not someone who played before counting began
    s.counted = d;
  }
  writeState(s);
  queue(ev);
}

/** A puzzle was started. For today's: which of the day's starts it was on this device (1 = first), and whether
 *  this game was also played yesterday (a sign people come back to it). */
export function trackStart(game, isToday, { yesterday = false } = {}) {
  if (!on()) return;
  const d = today();
  if (!isToday) return queue({ t: 's', g: game, d, x: 1 });
  const s = readState();
  const n = (s.seq?.d === d ? s.seq.n : 0) + 1;
  s.seq = { d, n };
  writeState(s);
  queue({ t: 's', g: game, d, n, ...(yesterday ? { ry: 1 } : {}) });
}
/** The Share button on a result was tapped. */
export const trackShare = (game) => queue({ t: 'h', g: game, d: today() });
/** A one-off prompt was shown or acted on (Home Screen reminders, the share prompt): no game, no detail. */
export const trackPrompt = (k) => queue({ t: 'p', k, d: today() });
/** New levels reached on today's puzzle, e.g. Spokes ranks. */
export const trackMilestones = (game, keys) => queue({ t: 'm', g: game, d: today(), k: keys });
export const trackFinish = (game, isToday, perfect) => queue({ t: 'f', g: game, d: today(), ...(isToday ? {} : { x: 1 }), ...(perfect ? { p: 1 } : {}) });

addEventListener('online', send);
document.addEventListener('visibilitychange', () => !document.hidden && trackOpen());
