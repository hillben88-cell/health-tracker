// Anonymous usage counts, so we can see how many people play and which games they finish.
//
// What is sent: small events like "a Quartets puzzle was started today", "today's Quartets was finished
// with one mistake" or "today's Spokes reached Yellow Jersey", plus once a day the kind of device
// (iPhone, iPad, Android or computer) and whether it's the installed app. Results are sent as bands
// (e.g. "1–2 minutes"), and each lands in a separate daily total. When someone arrives by a link, the
// name of where it came from (such as "bluesky" or "whatsapp", from a fixed list) is sent too. Once a day
// the length of the player's daily streak goes as a band ("2–6 days"), and when a badge is earned, its name.
// What is never sent: names, IDs, words, answers or anything else from your stats.
// The server adds each event to daily totals and keeps nothing else (see /api/collect.mjs).
//
// The only thing remembered on this device is when this phone was last counted (so a player is
// counted once a day, week and month) and the events waiting to be sent. They go in one message when
// the player leaves the app (or after ten minutes of play), so a visit costs the server one request.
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

// Where this visit came from, worked out once when the page loads, as one name from a fixed list:
// a tag on the link (elevenses-puzzles.vercel.app/?from=bluesky), else the app whose built-in browser
// opened it (Instagram, Threads, Facebook), else the kind of site that linked here. WhatsApp, texts
// and most email apps don't say, so their links only show up when tagged. Null: typed in or unknown.
const SOURCES = ['bluesky', 'threads', 'instagram', 'facebook', 'whatsapp', 'x', 'reddit', 'tiktok', 'linkedin', 'email', 'search', 'website', 'other'];
const TAG_ALIASES = { bsky: 'bluesky', ig: 'instagram', insta: 'instagram', fb: 'facebook', wa: 'whatsapp', twitter: 'x', mail: 'email', newsletter: 'email', google: 'search' };
function arrivalSource() {
  let tag = '';
  try {
    const u = new URL(location.href);
    for (const k of ['from', 'utm_source', 'ref', 'src']) tag ||= (u.searchParams.get(k) || '').toLowerCase().replace(/[^a-z]/g, '');
    // Tidy the address, so a Home Screen icon or a copied link doesn't carry the tag.
    const drop = [...u.searchParams.keys()].filter((k) => /^(from|ref|src|utm_\w+|fbclid|igsh(id)?|gclid)$/.test(k));
    if (drop.length) {
      drop.forEach((k) => u.searchParams.delete(k));
      history.replaceState(history.state, '', u.pathname + u.search + u.hash);
    }
  } catch {}
  if (tag) return SOURCES.includes(tag) ? tag : TAG_ALIASES[tag] || 'other';
  const ua = navigator.userAgent;
  if (/Barcelona/.test(ua)) return 'threads'; // Threads' built-in browser
  if (/Instagram/.test(ua)) return 'instagram';
  if (/FBAN|FBAV|FB_IAB|FBIOS/.test(ua)) return 'facebook';
  if (/musical_ly|BytedanceWebview|TikTok/i.test(ua)) return 'tiktok';
  if (/LinkedInApp/.test(ua)) return 'linkedin';
  let host = '';
  try {
    host = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : '';
  } catch {}
  if (!host || host === location.hostname) return null;
  const is = (...ds) => ds.some((d) => host === d || host.endsWith('.' + d));
  if (is('bsky.app', 'bsky.social')) return 'bluesky';
  if (is('threads.net', 'threads.com')) return 'threads';
  if (is('instagram.com')) return 'instagram';
  if (is('facebook.com', 'fb.com', 'messenger.com')) return 'facebook';
  if (is('whatsapp.com')) return 'whatsapp';
  if (is('t.co', 'x.com', 'twitter.com')) return 'x';
  if (is('reddit.com')) return 'reddit';
  if (is('tiktok.com')) return 'tiktok';
  if (is('linkedin.com', 'lnkd.in')) return 'linkedin';
  if (/(^|\.)(google|bing|yahoo|duckduckgo|ecosia|qwant)\.|^search\.brave\.com$/.test(host)) return 'search';
  if (/(^|\.)mail\.|^outlook\.(live|office)\.com$/.test(host)) return 'email';
  return 'website';
}
const ARRIVAL = arrivalSource();
let arrivalCounted = false;

function isoWeek(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const y = t.getUTCFullYear();
  return `${y}-W${String(Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7)).padStart(2, '0')}`;
}

const MAX_WAIT = 10 * 60e3; // longest an event waits while the app stays open
const RETRY_AFTER = 15 * 60e3; // after the counter fails, e.g. its database is over its monthly allowance
const BATCH = 60; // the most /api/collect takes at once

/** Remove the first n events, once they have been sent. */
function drop(n) {
  const s = readState();
  s.out = (s.out || []).slice(n);
  if (s.out.length) s.since = Date.now();
  else delete s.since;
  writeState(s);
}

let sending = false;
async function send() {
  if (sending || !on()) return;
  const s0 = readState();
  if (s0.retryAt > Date.now()) return;
  const batch = (s0.out || []).slice(0, BATCH);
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
    drop(batch.length);
    if (readState().out?.length) send();
  } else {
    const s = readState();
    s.retryAt = Date.now() + RETRY_AFTER; // don't keep knocking: try again later
    writeState(s);
  }
}

/** The app is being hidden or closed: send what's waiting in one go, in a way that survives the page going. */
function flush() {
  if (!on()) return;
  const s = readState();
  if (s.retryAt > Date.now()) return;
  const batch = (s.out || []).slice(0, BATCH);
  if (!batch.length) return;
  let queued = false;
  try {
    // text/plain keeps it a simple request; the counter reads it as JSON either way.
    queued = !!navigator.sendBeacon?.(ENDPOINT, new Blob([JSON.stringify({ v: 1, ev: batch })], { type: 'text/plain' }));
  } catch {}
  if (queued) drop(batch.length);
  else send();
}

let timer = null;
function schedule() {
  if (timer) return;
  const s = readState();
  if (!s.out?.length) return;
  timer = setTimeout(() => {
    timer = null;
    send();
  }, Math.max(1000, (s.since || Date.now()) + MAX_WAIT - Date.now()));
}

function queue(ev) {
  if (!on()) return;
  const s = readState();
  const out = s.out || [];
  // Levels and results for the same game and day travel as one event.
  const same = ev.t === 'm' && out.find((x) => x.t === 'm' && x.g === ev.g && x.d === ev.d);
  if (same) same.k = [...new Set([...same.k, ...ev.k])];
  else out.push(ev);
  s.out = out.slice(-120);
  s.since ||= Date.now();
  writeState(s);
  if (document.hidden) flush();
  else schedule();
}

// The daily streak as a band ("0", "1", "2-6", "7-13", "14-29", "30+"), supplied by the app.
let streakOf = null;
export const setStreakSource = (fn) => (streakOf = fn);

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
    try {
      if (streakOf) ev.sk = streakOf();
    } catch {}
    s.day = d;
  }
  if (s.week !== wk) (ev.wk = 1), (s.week = wk);
  if (s.month !== d.slice(0, 7)) (ev.mo = 1), (s.month = d.slice(0, 7));
  if (!s.counted) {
    ev.first = 1;
    if (!store.hasAny()) ev.fresh = 1; // brand new, not someone who played before counting began
    ev.src = isStandalone() ? 'app' : ARRIVAL || 'direct';
    s.counted = d;
  }
  // Each page load that arrived by a link counts once as a visit from there.
  if (!arrivalCounted && ARRIVAL && !isStandalone()) ev.via = ARRIVAL;
  arrivalCounted = true;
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
/** Badges just earned (their names, from a fixed list). */
export const trackBadges = (ids) => queue({ t: 'b', k: ids, d: today() });
export const trackFinish = (game, isToday, perfect) => queue({ t: 'f', g: game, d: today(), ...(isToday ? {} : { x: 1 }), ...(perfect ? { p: 1 } : {}) });

addEventListener('online', schedule);
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => (document.hidden ? flush() : trackOpen()));
