// Elevenses — app shell: routing, home, archive, stats, settings.
import {
  h, svg, store, today, addDays, daysBetween, longDate, dayMonth, monthName, shortDate, puzzleNo, isPlayable, EPOCH, LAST,
  modal, closeModal, modalOpen, toast, share, countdownEl, ICON, iconBtn, flush, appUrl, persistStorage, isStandalone,
  reduceMotion, wait, fadeIn, hash, seeded, APP_PITCH, confetti, streaks,
} from './core.js';
import { progress, badges, GROUPS, nextGoal, unseen, markSeen, notViewed, markViewed, introCount, counts, playedTodayExcept, plural, streakBand, resetBadges, MAX_RESTS, REST_EVERY } from './achievements.js';
import { GAME_ICONS, LOGO } from './icons.js';
import { trackOpen, trackStart, trackFinish, trackMilestones, trackShare, trackPrompt, trackBadges, setStreakSource, browserOptOut } from './track.js';
import { HOURS, canRing, chosenHour, isOn, keepOn, permission, sendOne, setHour, turnOff, turnOn } from './bell.js';
import mini from './games/mini.js';
import midi from './games/midi.js';
import inkling from './games/inkling.js';
import spokes from './games/spokes.js';
import quartets from './games/quartets.js';
import ramble from './games/ramble.js';
import quiz from './games/quiz.js';
import conundrum from './games/conundrum.js';
import crossings from './games/crossings.js';
import rebus from './games/rebus.js';
import iconic from './games/iconic.js';
import christmas from './games/christmas.js';
import { isChristmasDay, festiveGreeting, santaHat, lights, snow, hills, isNewYear, newYearLine, fireworks, isNewYearsDay, fireworkShow } from './festive.js';

export const GAMES = [mini, midi, inkling, spokes, quartets, ramble, quiz, conundrum, crossings, rebus, iconic];
// The eleven daily games plus the Christmas Day special, which counts towards the daily streak.
const ALL = [...GAMES, christmas];
const byId = Object.fromEntries(ALL.map((g) => [g.id, g]));
const app = document.getElementById('app');
let cleanup = null;

/* ---------------- Theme ---------------- */
let themeSetByApp = false;
function applyTheme() {
  const t = store.settings().theme;
  // Only clear a theme attribute this app set itself (a host page may set its own).
  if (t === 'auto') {
    if (themeSetByApp) delete document.documentElement.dataset.theme;
    themeSetByApp = false;
  } else {
    document.documentElement.dataset.theme = t;
    themeSetByApp = true;
  }
  const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#15171d' : '#fbf7f0');
}
applyTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);

/* ---------------- Router ---------------- */
// Routes use plain hashes: #play-inkling-2026-10-31, #archive-mini-2026-10, #stats.
// (Older #/play/inkling/2026-10-31 links still work.)
const hashFor = (path) => '#' + path.replace(/^\//, '').replace(/\//g, '-');
function parse() {
  const [view, game, ...rest] = location.hash.replace(/^#\/?/, '').replace(/\//g, '-').split('-');
  return [view || '', game, rest.join('-') || undefined];
}
export function go(path, replace = false) {
  const url = hashFor(path);
  if (replace || location.hash === url) {
    history.replaceState(null, '', url);
    route();
  } else location.hash = url;
}
addEventListener('hashchange', route);

/**
 * Replace the screen with a transition: games slide in from the right and back out,
 * tabs cross-fade. Uses View Transitions where the browser has them, else a fade.
 */
function swap(update, dir) {
  const root = document.documentElement;
  if (!dir || !document.startViewTransition) {
    const done = update();
    if (dir) app.firstElementChild?.classList.add('enter');
    return done;
  }
  root.dataset.nav = dir;
  // Wait for the new screen to draw (briefly), so it arrives complete.
  const vt = document.startViewTransition(() => Promise.race([update(), wait(80)]));
  vt.finished.catch(() => {}).finally(() => root.dataset.nav === dir && delete root.dataset.nav);
  return vt.updateCallbackDone.catch(() => {});
}

let lastView = null;
let navSeq = 0;
let nextDir = null; // set by "Play next": the next game slides in like one opened from home
let updateReady = false; // a new version of the app is waiting to be loaded
function route() {
  const seq = ++navSeq;
  const [view, a, b] = parse();
  const v = view === 'play' && byId[a] && (!byId[a].special || isChristmasDay()) ? 'play' : view === 'archive' || view === 'stats' ? view : 'home';
  if (updateReady && v !== 'play') return location.reload();
  const dir = lastView == null ? null : reduceMotion() ? 'fade' : nextDir || (v === 'play' && lastView !== 'play' ? 'forward' : lastView === 'play' && v !== 'play' ? 'back' : 'fade');
  nextDir = null;
  lastView = v;
  closeModal();
  const show = (render) =>
    swap(() => {
      cleanup?.();
      cleanup = null;
      window.scrollTo(0, 0);
      document.body.dataset.view = view || 'home';
      return render();
    }, dir);
  if (v === 'play') {
    const g = byId[a];
    const date = b && isPlayable(b) && !g.special ? b : today();
    const data = g.load(date);
    data.catch(() => {});
    // Give the puzzle a moment to load, so the game slides in ready rather than as a spinner.
    return Promise.race([data, wait(300)])
      .catch(() => {})
      .then(() => seq === navSeq && show(() => playScreen(g, date, data)));
  }
  if (v === 'archive') return show(() => archiveScreen(byId[a] && !byId[a].special ? a : GAMES[0].id, b));
  if (v === 'stats') return show(statsScreen);
  return show(homeScreen);
}

/* ---------------- Shared bits ---------------- */
function tabBar(active) {
  const tab = (id, label, icon, path) =>
    h('a', { class: `tab ${active === id ? 'on' : ''}`, href: hashFor(path) || '#', 'aria-current': active === id ? 'page' : null, html: ICON[icon] + `<span>${label}</span>` });
  return h('nav', { class: 'tabbar' }, tab('home', 'Today', 'home', ''), tab('archive', 'Archive', 'calendar', 'archive'), tab('stats', 'Stats', 'stats', 'stats'));
}
function greeting() {
  const hr = new Date().getHours();
  const m = new Date().getMinutes();
  if (hr === 10 && m >= 45) return 'Nearly elevenses — kettle on?';
  if (hr === 11 && m < 30) return 'It’s elevenses. Perfect timing.';
  if (hr < 5) return 'Burning the midnight oil?';
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}
const rec = (g, d) => store.get(g.id, d);

/* ---------------- Home ---------------- */
// The most-played games carry a strip of the past week's puzzles under their card, to swipe through.
const WEEK_GAMES = new Set(['spokes', 'inkling', 'rebus']);
const WEEKDAY = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' });
function weekStrip(g, d) {
  const days = [1, 2, 3, 4, 5, 6, 7].map((n) => addDays(d, -n)).filter(isPlayable);
  if (!days.length) return null;
  return h(
    'div',
    { class: 'week' },
    h('div', { class: 'week-head' }, h('span', null, 'The past week'), h('a', { href: hashFor(`archive/${g.id}`) }, 'Archive')),
    h(
      'div',
      { class: 'week-row', role: 'list' },
      days.map((day) => {
        const r = rec(g, day);
        const state = r?.done ? 'done' : r ? 'started' : '';
        return h(
          'a',
          { class: `wk ${state}`, role: 'listitem', href: hashFor(`play/${g.id}/${day}`), 'aria-label': `${g.name}, ${longDate(day)}${r?.done ? ', finished' : r ? ', in progress' : ''}` },
          h('span', { class: 'wk-day' }, WEEKDAY(day)),
          h('span', { class: 'wk-num' }, String(+day.slice(8))),
          r?.done ? h('span', { class: 'wk-state', html: ICON.check }) : r ? h('span', { class: 'wk-dot', 'aria-hidden': 'true' }) : null,
        );
      }),
    ),
  );
}
function homeScreen() {
  const d = today();
  const festive = festiveGreeting(d);
  const newYear = isNewYear(d);
  const done = GAMES.filter((g) => rec(g, d)?.done || (g.id === 'spokes' && rec(g, d)?.found?.length)).length;
  const cards = GAMES.map((g) => {
    const r = rec(g, d);
    const status = g.summary(r, d);
    const finished = r?.done;
    const card = h(
      'a',
      { class: `card game-${g.id}`, href: hashFor(`play/${g.id}/${d}`), style: { '--accent': g.color, '--tint': g.tint } },
      h('div', { class: 'card-icon', html: GAME_ICONS[g.id] }),
      h('div', { class: 'card-body' }, h('div', { class: 'card-name' }, g.name), h('div', { class: 'card-blurb' }, g.blurb), h('div', { class: `card-status ${finished ? 'done' : ''}` }, finished ? h('span', { class: 'tick', html: ICON.check }) : null, status)),
      h('div', { class: `card-cta ${finished ? 'ghost' : ''}` }, finished ? 'View' : r ? 'Resume' : 'Play'),
    );
    return WEEK_GAMES.has(g.id) ? h('div', { class: 'card-group', style: { '--accent': g.color, '--tint': g.tint } }, card, weekStrip(g, d)) : card;
  });
  app.replaceChildren(
    h(
      'div',
      { class: `screen home ${festive ? 'festive' : newYear ? 'festive newyear' : ''}` },
      h(
        'header',
        { class: 'home-head' },
        h('div', { class: 'brand' }, h('span', { class: 'logo', html: LOGO }), festive ? santaHat() : null, h('span', { class: 'wordmark' }, 'Elevenses')),
        iconBtn('gear', 'Settings', settingsModal),
      ),
      h(
        'section',
        { class: 'hero' },
        festive ? [snow(), hills(), lights()] : newYear ? fireworks() : null,
        h('p', { class: 'hero-greet' }, festive || (newYear ? 'Happy New Year!' : greeting())),
        h('h1', { class: 'hero-date' }, dayMonth(d)),
        newYear ? safely(() => h('p', { class: 'ny-line' }, newYearLine(progress(ALL)))) : null,
        h('div', { class: 'hero-progress' }, h('div', { class: 'pips' }, GAMES.map((g) => h('i', { class: rec(g, d)?.done ? 'on' : rec(g, d) ? 'half' : '', style: { '--accent': g.color } }))), h('span', null, done === GAMES.length ? 'All done for today — lovely work.' : `${done} of ${GAMES.length} played today`)),
      ),
      isChristmasDay(d) ? christmasCard(d) : null,
      safely(streakCard),
      installTip(),
      picksSection(d),
      h('section', { class: 'cards' }, cards),
      h('footer', { class: 'home-foot' }, brandLock(), h('p', null, 'New puzzles every day at midnight. Puzzle No. ', puzzleNo(d), '.')),
    ),
    tabBar('home'),
  );
  setTimeout(() => newYearShow() || homePrompts(), 900); // once the home screen has settled
}
const homePrompts = () => christmasPopup() || browserNotice() || bellPrompt() || sharePrompt();

/* ---------------- New Year's Day ---------------- */
// Fireworks over the whole screen, the first time the home screen is opened on 1 January. The other
// prompts wait until they've finished. Phones set to reduce motion just get the panel.
const NEW_YEAR_KEY = 'elevenses.newYear'; // the day they were shown
let showing = false;
function newYearShow() {
  if (showing) return true; // the home screen was redrawn underneath them
  const d = today();
  if (!isNewYearsDay(d) || document.hidden || parse()[0] || modalOpen() || ls.get(NEW_YEAR_KEY) === d) return false;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !ls.set(NEW_YEAR_KEY, d)) return false;
  showing = true;
  fireworkShow(() => {
    showing = false;
    homePrompts();
  });
  return true;
}

/* ---------------- Christmas Day ---------------- */
// A greeting that pops up once on Christmas Day, with a button straight into the 12 Questions of
// Christmas. It goes ahead of the other prompts, which wait for the next visit to the home screen.
const CHRISTMAS_KEY = 'elevenses.christmas'; // the day it was shown
let straightIn = false; // skip the game's start screen: the pop-up's button has already said Play
function playChristmas() {
  straightIn = true;
  go(`play/${christmas.id}/${today()}`);
}
function christmasCard(d) {
  const r = rec(christmas, d);
  return h('a', { class: 'xm-card', href: hashFor(`play/${christmas.id}/${d}`) },
    h('div', { class: 'card-icon', html: GAME_ICONS.christmas }),
    h('div', { class: 'card-body' },
      h('div', { class: 'xm-tag' }, 'Today only'),
      h('div', { class: 'card-name' }, christmas.name),
      h('div', { class: 'xm-status' }, christmas.summary(r))),
    h('div', { class: 'card-cta' }, r?.done ? 'View' : r ? 'Resume' : 'Play'));
}
function christmasPopup() {
  const d = today();
  if (!isChristmasDay(d) || parse()[0] || modalOpen() || ls.get(CHRISTMAS_KEY) === d || rec(christmas, d)?.done) return false;
  if (!ls.set(CHRISTMAS_KEY, d)) return false;
  const sheet = modal(
    h('div', { class: 'notice xm-popup' },
      h('div', { class: 'xm-scene', 'aria-hidden': 'true' }, snow(18), hills(), lights(), h('div', { class: 'xm-cup' }, h('span', { class: 'logo', html: LOGO }), santaHat())),
      h('h2', { class: 'notice-title' }, 'Happy Christmas!'),
      h('p', { class: 'notice-lead' }, 'Thank you for playing Elevenses. Here’s a little present: the 12 Questions of Christmas, a festive quiz for today only.'),
      h('div', { class: 'notice-actions' },
        h('button', { class: 'btn primary big xm-play', onclick: playChristmas }, rec(christmas, d) ? 'Carry on with the quiz' : 'Play the Christmas quiz'),
        h('button', { class: 'btn ghost', onclick: () => sheet.close() }, 'Maybe later')),
    ),
    { label: 'Happy Christmas!', cls: 'notice-sheet' },
  );
  return true;
}

/* ---------------- Install ---------------- */
// Android (and desktop Chrome/Edge) offer an install prompt we can trigger from our own button.
// iPhone has no such prompt, so iPhone users get Safari's "Add to Home Screen" steps instead.
let installPrompt = null;
const refreshHome = () => !parse()[0] && !modalOpen() && route();
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); // use our Install button rather than the browser's own banner
  installPrompt = e;
  noticeRefresh?.();
  refreshHome();
});
addEventListener('appinstalled', () => {
  installPrompt = null;
  toast('Installed. Open Elevenses from your Home screen.', { ms: 3000 });
  refreshHome();
});
async function installApp() {
  const p = installPrompt;
  if (!p) return;
  installPrompt = null;
  try {
    await p.prompt();
    await p.userChoice;
  } catch {}
  refreshHome();
}

/* ---------------- Browser notice ---------------- */
// Shown on the home screen every time someone opens Elevenses in a phone or tablet's browser
// rather than from the Home Screen icon: once per open (or return to the tab after half an hour),
// not each time they come back to the home screen. Browser-tab storage can be cleared (Safari wipes a site's data after about a week unused),
// and on iPhone it isn't shared with the Home Screen app.
const NOTICE_KEY = 'elevenses.browserNotice'; // the day it was first shown on this device
let noticeShown = false; // already shown since the app was opened
const ls = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
      return true;
    } catch {
      return false; // can't remember it was shown, so don't risk showing it every time
    }
  },
};
let noticeRefresh = null;
const mobileOs = () => {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  return /Android/.test(ua) ? 'android' : null;
};
/** Which browser an iPhone or iPad is using: they each put Share (and so Add to Home Screen) in a different place. */
const iosBrowser = () => {
  const ua = navigator.userAgent;
  if (/CriOS/.test(ua)) return 'chrome';
  if (/FxiOS|EdgiOS|OPiOS|DuckDuckGo|GSA\//.test(ua) || !/Safari\//.test(ua)) return 'other';
  return 'safari';
};
const finishedCount = () => GAMES.reduce((n, g) => n + Object.values(store.all(g.id)).filter((r) => r?.done).length, 0);

/** Show the Home Screen notice if this browser tab hasn't had it since the app was opened. Returns true if a sheet opened. */
function browserNotice() {
  const os = mobileOs();
  if (noticeShown || !os || isStandalone() || !appUrl() || parse()[0] || modalOpen()) return false;
  noticeShown = true;
  const first = !ls.get(NOTICE_KEY);
  if (first) ls.set(NOTICE_KEY, today());
  showNotice(os, !first);
  trackPrompt(first ? 'home1' : 'home2'); // home2: any later open
  return true;
}
// Coming back to a browser tab after half an hour or more counts as opening the app again: phones
// keep tabs in memory for hours, so the page often isn't reloaded.
const REOPEN_AFTER = 30 * 60e3;
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hiddenAt = Date.now();
    return;
  }
  if (hiddenAt && Date.now() - hiddenAt >= REOPEN_AFTER) {
    noticeShown = false;
    setTimeout(browserNotice, 900); // on the home screen now, or the next time they reach it
  }
  hiddenAt = 0;
});

function showNotice(os, second, words) {
  const done = finishedCount();
  const step = (n, ...text) => h('li', null, h('span', { class: 'notice-n' }, n), h('span', null, ...text));
  const actions = h('div', { class: 'notice-actions' });
  const steps = h('div');
  // On iPhone the Home Screen app keeps its own storage, so offer a backup to carry scores across.
  const carry = os === 'ios' && done > 0;
  const browser = os === 'ios' ? iosBrowser() : null;
  const shareStep = (n, tail) => step(n, 'Tap ', h('b', null, 'Share'), h('span', { class: 'notice-glyph', html: ICON.share }),
    browser === 'chrome' ? ' in Chrome’s address bar' : browser === 'safari' ? ' in Safari' : ' in your browser',
    ...(tail ? [', then ', h('b', null, 'Add to Home Screen')] : []),
    h('small', null, browser === 'chrome' ? 'At the right-hand end. If you can’t see the bar, scroll up a little' : browser === 'safari' ? 'On newer iPhones, it’s under ⋯' : 'If Add to Home Screen isn’t there, open this page in Safari'));
  const fill = () => {
    const later = h('button', { class: 'btn ghost', onclick: () => sheet.close() }, 'Not now');
    if (os === 'android' && installPrompt) {
      steps.replaceChildren();
      actions.replaceChildren(h('button', { class: 'btn primary big', onclick: () => { sheet.close(); installApp(); } }, 'Install Elevenses'), later);
      return;
    }
    steps.replaceChildren(
      os === 'ios'
        ? carry
          ? h('ol', { class: 'notice-steps' },
              h('li', { class: 'notice-save' }, h('span', { class: 'notice-n' }, 1), h('span', null, h('b', null, 'Save your scores'), h('small', null, 'Choose “Save to Files”')), h('button', { class: 'btn primary sm', onclick: exportScores }, 'Save')),
              shareStep(2, true),
              step(3, 'Open the new icon: ', h('b', null, 'Settings → Import'), ' the file'))
          : h('ol', { class: 'notice-steps' },
              shareStep(1, false),
              step(2, 'Tap ', h('b', null, 'Add to Home Screen'), browser === 'chrome' ? h('small', null, 'Scroll down the list if you don’t see it') : null))
        : h('ol', { class: 'notice-steps' },
            step(1, 'Tap ', h('b', null, '⋮'), ' in Chrome'),
            step(2, 'Tap ', h('b', null, 'Add to Home screen'), ' or ', h('b', null, 'Install app'))),
    );
    actions.replaceChildren(h('button', { class: 'btn primary big', onclick: () => sheet.close() }, 'Got it'));
  };
  fill();
  const title = words ? words.title : second ? 'Still playing in your browser?' : 'Keep your streaks safe';
  const lead = words ? words.lead : second && done
    ? `You’ve finished ${done} puzzle${done === 1 ? '' : 's'} here, but a browser tab can wipe them. Add Elevenses to your Home Screen to keep your scores and streaks.`
    : 'In a browser tab, your scores and streaks can be wiped. Add Elevenses to your Home Screen to keep them.';
  const sheet = modal(
    h('div', { class: 'notice' },
      h('img', { class: 'notice-icon', src: 'icons/icon-192.png', alt: '', width: 64, height: 64 }),
      h('h2', { class: 'notice-title' }, title),
      h('p', { class: 'notice-lead' }, lead),
      steps,
      actions,
    ),
    { label: title, cls: 'notice-sheet', onClose: () => (noticeRefresh = null) },
  );
  noticeRefresh = fill;
}

/** Save a backup file of this device's scores (Settings → Import reads it back). */
function exportScores() {
  const blob = new Blob([store.exportJSON()], { type: 'application/json' });
  const file = new File([blob], `elevenses-backup-${today()}.json`, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) navigator.share({ files: [file] }).catch(() => {});
  else h('a', { href: URL.createObjectURL(blob), download: file.name }).click();
}

/* ---------------- Morning notification ---------------- */
// One a day, saying the puzzles are ready (bell.js, and api/_push.mjs on the server). The installed app asks about it
// when it's opened, until it gets an answer: after a no (or closing the question) it never asks again, and the
// notification can still be turned on in Settings.
const BELL_ANSWERED = 'elevenses.bellAnswered'; // the day the question was answered, either way
const clock = (n) => (n === 12 ? '12pm' : n > 12 ? `${n - 12}pm` : `${n}am`);
const between = (at) => `between ${clock(at)} and ${clock(at + 1)}`;
const BELL_TROUBLE = {
  offline: 'You seem to be offline. Try again in a moment.',
  unsupported: 'This browser’s notifications don’t work with Elevenses.',
  wait: 'Just sent one. Give it a few seconds.',
  gone: 'That didn’t reach this device. Turn it off, then on again.',
};

function bellPrompt() {
  if (parse()[0] || modalOpen() || !isStandalone() || !canRing() || isOn() || permission() === 'denied' || ls.get(BELL_ANSWERED)) return false;
  bellSheet({ asking: true });
  return true;
}

/** `asking`: the app brought it up, rather than the player opening it from Settings. */
function bellSheet({ asking = false } = {}) {
  const os = mobileOs();
  if (os === 'ios' && !isStandalone()) {
    return showNotice(os, false, {
      title: 'First, add it to your Home Screen',
      lead: 'iPhones and iPads only allow notifications from apps on the Home Screen. Add Elevenses, open it from there, then go to Settings.',
    });
  }
  let at = chosenHour();
  let busy = false;
  const body = h('div', { class: 'notice bell' });
  const top = (title, lead) => [
    h('img', { class: 'notice-icon', src: 'icons/icon-192.png', alt: '', width: 64, height: 64 }),
    h('h2', { class: 'notice-title' }, title),
    h('p', { class: 'notice-lead' }, lead),
  ];
  const button = (cls, label, onclick) => h('button', { class: `btn ${cls}`, onclick }, label);
  /** Runs one job at a time, and says so if it doesn't work. */
  const run = (job) => async (e) => {
    if (busy) return;
    busy = true;
    const pressed = e.currentTarget;
    pressed.classList.add('busy');
    try {
      await job();
    } catch (err) {
      toast(BELL_TROUBLE[err.message] || 'That didn’t work. Try again in a minute.', { ms: 3000 });
    }
    busy = false;
    pressed.classList.remove('busy');
    draw();
  };
  const hours = (pick) =>
    h('div', { class: 'seg hours', role: 'group', 'aria-label': 'Time' },
      HOURS.map((n) => h('button', { class: n === at ? 'on' : '', 'aria-pressed': String(n === at), onclick: pick(n) }, clock(n))));
  const steps = (list) => h('ol', { class: 'notice-steps' }, list.map((t, i) => h('li', null, h('span', { class: 'notice-n' }, i + 1), h('span', null, t))));
  const b = (t) => h('b', null, t);
  const close = () => closeModal();

  function draw() {
    if (!canRing()) {
      body.replaceChildren(
        ...top('Not on this device yet', os === 'ios' ? 'Notifications need iOS 16.4 or later. Update in Settings → General → Software Update, then come back here.' : 'This browser can’t show notifications. Try Elevenses in Chrome.'),
        h('div', { class: 'notice-actions' }, button('primary big', 'Got it', close)),
      );
    } else if (permission() === 'denied') {
      body.replaceChildren(
        ...top('Notifications are blocked', 'This device is set not to show them from Elevenses. Here’s how to change that.'),
        steps(
          os === 'ios'
            ? [['Open your ', b('Settings'), ' app'], ['Tap ', b('Notifications'), ', then ', b('Elevenses')], ['Turn on ', b('Allow Notifications')], 'Come back here']
            : os === 'android' && isStandalone()
              ? [['Press and hold the Elevenses icon, then tap ', b('App info')], ['Tap ', b('Notifications'), ' and turn them on'], 'Come back here']
              : [['Tap the icon beside the web address'], ['Tap ', b('Permissions'), ' or ', b('Site settings'), ', and allow ', b('Notifications')], 'Reload the page'],
        ),
        h('div', { class: 'notice-actions' }, button('primary big', 'Got it', close)),
      );
    } else if (isOn()) {
      body.replaceChildren(
        ...top('Your morning notification is on', `It arrives some time ${between(at)}. If you’ve already opened Elevenses that day, it won’t bother you.`),
        hours((n) => run(async () => {
          await setHour(n);
          at = n;
        })),
        h('div', { class: 'notice-actions' },
          button('primary big', 'Send one now', run(async () => {
            await sendOne();
            toast('Sent. It should appear in a few seconds.', { ms: 3000 });
          })),
          button('ghost', 'Turn off', run(async () => {
            await turnOff();
            toast('Notifications are off');
          }))),
      );
    } else {
      body.replaceChildren(
        ...top('Puzzles with your morning brew?', 'Get one notification a day when the new puzzles are ready. Pick a time:'),
        hours((n) => () => {
          at = n;
          draw();
        }),
        h('p', { class: 'fine' }, `It arrives some time ${between(at)}.`),
        h('div', { class: 'notice-actions' },
          // turnOn asks for permission straight away: iPhones only allow the question as part of the tap.
          button('primary big', 'Turn on', run(async () => {
            const answer = await turnOn(at);
            if (answer === 'granted') toast('Notifications are on');
            else if (asking && answer === 'denied') {
              // They've just said no, so leave it there rather than showing how to undo it.
              close();
              toast('No problem. You can change this in Settings.', { ms: 3000 });
            }
          })),
          button('ghost', asking ? 'No thanks' : 'Not now', close)),
      );
    }
  }
  draw();
  // Back from the phone's own settings: show how things stand now.
  const back = () => !document.hidden && !busy && draw();
  document.addEventListener('visibilitychange', back);
  modal(body, { label: 'Morning notification', cls: 'notice-sheet', onClose: () => {
    document.removeEventListener('visibilitychange', back);
    ls.set(BELL_ANSWERED, today());
  } });
}

/* ---------------- Share prompt ---------------- */
// After a player's second finished puzzle of the day, ask them to pass Elevenses on: the first
// time, then again once it's been 2 days since they last saw it, or 4 days once they've shared from it.
// It shows when they close the result sheet, when they tap Play next (over the next game's
// start screen), or on the home screen, so it isn't missed by players who go straight on.
const SHARE_PROMPT_KEY = 'elevenses.sharePrompt'; // date it last showed
const SHARED_KEY = 'elevenses.sharedApp'; // set once they share from the prompt
const SHARE_EVERY = 2; // days between prompts
const SHARE_EVERY_SHARED = 4; // days between prompts for players who have shared before
function sharePromptDue(d = today()) {
  if (!appUrl()) return false;
  const gap = ls.get(SHARED_KEY) ? SHARE_EVERY_SHARED : SHARE_EVERY;
  const last = ls.get(SHARE_PROMPT_KEY);
  if (last && !(/^\d{4}-\d{2}-\d{2}$/.test(last) && daysBetween(last, d) >= gap)) return false;
  return GAMES.filter((g) => rec(g, d)?.done).length >= 2;
}
function sharePrompt() {
  const d = today();
  if (modalOpen() || !sharePromptDue(d) || !ls.set(SHARE_PROMPT_KEY, d)) return false;
  trackPrompt('share');
  const sheet = modal(
    h('div', { class: 'notice share-prompt' },
      h('img', { class: 'notice-icon', src: 'icons/icon-192.png', alt: '', width: 64, height: 64 }),
      h('h2', { class: 'notice-title' }, 'Enjoying Elevenses?'),
      h('p', { class: 'notice-lead' }, 'Two puzzles down today. If you know someone who’d enjoy a daily puzzle, send them Elevenses. It’s free, and there’s nothing to sign up for.'),
      h('div', { class: 'notice-actions' },
        h('button', {
          class: 'btn primary big',
          html: ICON.share + '<span>Share Elevenses</span>',
          onclick: async () => {
            trackPrompt('shareTap');
            if (await share(APP_PITCH)) {
              ls.set(SHARED_KEY, d);
              sheet.close();
              toast('Thank you for sharing!');
            }
          },
        }),
        h('button', { class: 'btn ghost', onclick: () => sheet.close() }, 'Not now')),
    ),
    { label: 'Enjoying Elevenses?', cls: 'notice-sheet' },
  );
  return true;
}

/* ---------------- Streaks and badges ---------------- */
// The daily streak counts any finished puzzle. Badges are worked out from saved scores (achievements.js).
let justExtended = null; // "game/date" of the puzzle that just kept the daily streak going
const STREAK_STEPS = GROUPS[0].steps;
const barPct = (a, b) => `${Math.max(0, Math.min(100, (a / b) * 100))}%`;
const shortNum = (n) => (n >= 1000 ? `${n / 1000}k` : String(n));
// Bronze, silver and gold by how far up its ladder a badge sits; one-off badges are special.
function tierOf(b) {
  const k = b.group.steps.length;
  if (k === 1) return 'special';
  const f = b.step / (k - 1);
  return f < 0.34 ? 'bronze' : f < 0.67 ? 'silver' : 'gold';
}

/** Badges earned since last time: noted as celebrated, and counted anonymously. */
function claimNew(list) {
  const fresh = unseen(list);
  if (fresh.length) {
    markSeen(fresh.map((b) => b.id));
    trackBadges(fresh.map((b) => b.id));
  }
  return fresh;
}

function badgeToken(b, { size = '', isNew = false } = {}) {
  const mystery = !b.earned && b.hidden;
  return h(
    'span',
    { class: `bt ${size} tier-${tierOf(b)} ${b.earned ? '' : 'locked'} ${isNew ? 'new' : ''}`, 'aria-hidden': 'true' },
    h('span', { class: 'bt-icon' }, mystery ? '?' : b.icon),
    b.group.steps.length > 1 ? h('span', { class: 'bt-n' }, shortNum(b.n)) : null,
  );
}
const badgeName = (b) => (b.earned || !b.hidden ? b.name : 'Hidden badge');

function badgeModal(b) {
  const unit = b.group.unit ? b.group.unit(b.n) : String(b.n);
  const left = b.n - b.progress;
  modal(
    h(
      'div',
      { class: 'badge-detail' },
      badgeToken(b, { size: 'xl' }),
      h('h2', null, badgeName(b)),
      h('p', { class: 'bd-group' }, b.hidden ? 'Hidden badge' : b.group.name),
      h('p', { class: 'bd-how' }, b.earned || !b.hidden ? b.how : 'A surprise. Keep playing to find it.'),
      b.earned
        ? h('p', { class: 'bd-status' }, h('span', { class: 'tick', html: ICON.check }), 'Earned')
        : b.hidden
          ? null
          : h(
              'div',
              { class: 'bd-progress' },
              h('div', { class: 'sk-bar' }, h('i', { style: { width: barPct(b.progress, b.n) } })),
              h('span', null, `${b.progress} of ${unit}`, left > 0 && b.progress > 0 ? ` · ${left} to go` : ''),
              b.group.id === 'streak' || b.group.id === 'five' ? h('small', null, 'Your current run counts towards this.') : null,
            ),
    ),
    { label: badgeName(b), cls: 'badge-sheet' },
  );
}

/** Home screen: the daily streak, what it's heading for, and any new badges. */
function streakCard() {
  const p = progress(ALL);
  const list = badges(p);
  const earned = list.filter((b) => b.earned).length;
  const fresh = notViewed(list);
  const intro = introCount();
  const now = new Date();
  let title, msg, goal = null;
  if (!p.total) {
    title = 'Start a streak';
    msg = 'Finish any puzzle today to begin.';
    goal = { target: 2, label: '2 days in a row earns your first badge' };
  } else if (!p.current) {
    // After a break, talk about what's been built rather than the streak that ended.
    title = isNewYear() ? 'New year, fresh start' : now.getDate() === 1 ? 'New month, fresh start' : now.getDay() === 1 ? 'New week, fresh start' : 'Today’s a fresh start';
    msg = `${plural(p.total, 'puzzle')}, ${plural(earned, 'badge')} so far. Finish one today for a new streak.`;
  } else {
    title = `${p.current}-day streak`;
    goal = nextGoal(p);
    const next = p.current + 1;
    const step = STREAK_STEPS.find(([n]) => n === next && n > p.best);
    if (p.playedToday) {
      msg =
        p.todayCount >= 2 && p.todayCount < 5 ? `Played today ✓ ${5 - p.todayCount} more today for Five a Day.`
        : step ? `Played today ✓ Come back tomorrow to earn ${step[1]}.`
        : `Played today ✓ See you tomorrow for day ${next}.`;
    } else {
      const lead = p.restSaved ? 'A rest day saved your streak. ' : now.getHours() >= 18 ? 'Still time today. ' : '';
      msg = lead + (step ? `Finish any puzzle today to earn ${step[1]}.` : `Finish any puzzle today to make it ${next}.`);
    }
  }
  // New badges get a small tag beside the title; otherwise that spot shows the best streak and rest days.
  const tag = intro ? `${earned} badges` : fresh.length === 1 ? 'New badge' : fresh.length ? `${fresh.length} new badges` : null;
  const side = tag
    ? h('span', { class: 'sk-pill' }, '🎉 ', tag, h('span', { html: ICON.chevR }))
    : p.best > p.current || p.rests
      ? h('span', { class: 'sk-side' }, p.best > p.current ? `Best ${p.best}` : null, p.rests ? `🛋️ ${plural(p.rests, 'rest day')}` : null)
      : null;
  return h(
    'button',
    {
      class: `streak-card ${p.playedToday ? 'lit' : ''} ${p.current ? '' : 'cold'}`,
      onclick: () => go('stats'),
      'aria-label': `${title}. ${msg}${goal ? ` ${goal.label}.` : ''}${tag ? ` ${tag}: see them.` : ''}`,
    },
    h('span', { class: 'sk-flame', 'aria-hidden': 'true' }, h('span', { class: 'sk-emoji' }, '🔥'), h('b', null, p.current)),
    h(
      'span',
      { class: 'sk-body', 'aria-hidden': 'true' },
      h('span', { class: 'sk-top' }, h('span', { class: 'sk-title' }, title), side),
      h('span', { class: 'sk-msg' }, msg),
      goal ? h('span', { class: 'sk-bar' }, h('i', { style: { width: barPct(p.current, goal.target) } })) : null,
      goal ? h('span', { class: 'sk-goal' }, goal.label) : null,
    ),
  );
}

/** "Your longest Inkling streak yet": this game's own streak beat its previous best today. */
function personalBest(g, date) {
  const rule = g.streakRule;
  const r = rec(g, date);
  if (!rule || date !== today() || !r?.onDay || !rule(r)) return null;
  const all = store.all(g.id);
  const now = streaks(all, rule).current;
  const before = streaks({ ...all, [date]: null }, rule).max;
  return now >= 2 && now > before ? `🏅 Your longest ${g.name} streak yet: ${now} days` : null;
}

/** Runs an optional extra (such as the streak strip): if it fails, it's left out rather than stopping the screen. */
function safely(fn) {
  try {
    return fn();
  } catch (e) {
    console.error(e);
    return null;
  }
}

/** Result screen: the daily streak, progress to the next milestone and any badges just earned. */
function streakStrip(g, date) {
  const p = progress(ALL);
  if (!p.playedToday) return null;
  const fresh = claimNew(badges(p));
  const extendedNow = justExtended === `${g.id}/${date}`;
  if (extendedNow) justExtended = null;
  const goal = nextGoal(p);
  const newBest = extendedNow && p.current >= 2 && p.current > p.prevBest;
  // The bar fills to today's mark once the sheet is up.
  const bar = h('i', { style: { width: barPct(extendedNow ? p.current - 1 : p.current, goal.target) } });
  if (extendedNow) setTimeout(() => (bar.style.width = barPct(p.current, goal.target)), reduceMotion() ? 0 : 550);
  if (fresh.length) setTimeout(() => confetti(), 600);
  const note = newBest ? 'New best streak!' : extendedNow ? (p.current === 1 ? 'Streak started' : 'Streak extended') : `${plural(p.todayCount, 'puzzle')} today`;
  const five = p.todayCount >= 2 && p.todayCount < 5 ? `🍎 ${p.todayCount} of 5 today for Five a Day` : null;
  const best = personalBest(g, date);
  return h(
    'div',
    { class: `rs-streak ${extendedNow ? 'extended' : ''}` },
    h(
      'div',
      { class: 'rs-top' },
      h('span', { class: 'rs-flame', 'aria-hidden': 'true' }, '🔥'),
      h('strong', null, extendedNow ? `Day ${p.current}` : `${p.current}-day streak`),
      h('span', { class: `rs-note ${newBest ? 'best' : ''}` }, note),
      p.best > p.current ? h('span', { class: 'rs-best' }, `Best ${p.best}`) : null,
    ),
    h('div', { class: 'sk-bar' }, bar),
    h('div', { class: 'rs-goal' }, goal.label),
    five ? h('div', { class: 'rs-line' }, five) : null,
    best ? h('div', { class: 'rs-line' }, best) : null,
    fresh.length
      ? h(
          'div',
          { class: 'rs-badges' },
          fresh.map((b, i) =>
            h('div', { class: 'badge-chip', style: { '--i': i } }, badgeToken(b), h('span', { class: 'bc-text' }, h('small', null, 'New badge'), h('b', null, b.name), h('span', null, b.how))),
          ),
        )
      : null,
  );
}

/** A puzzle started counting with no result screen to follow (Spokes at Club Run): a short message. */
function quietCelebrate(g, date) {
  const p = progress(ALL);
  const fresh = claimNew(badges(p));
  const parts = [];
  if (justExtended === `${g.id}/${date}`) {
    justExtended = null;
    parts.push(p.current === 1 ? '🔥 Streak started' : `🔥 Day ${p.current}: streak extended`);
  }
  if (fresh.length) parts.push(fresh.length === 1 ? `New badge: ${fresh[0].name}` : `${fresh.length} new badges`);
  if (parts.length) toast(parts.join(' · '), { ms: 3200 });
}

/** Stats screen: streak tiles, rest days and the badge collection. */
function achievementsSection() {
  const p = progress(ALL);
  const list = badges(p);
  const isNew = new Set(notViewed(list).map((b) => b.id));
  claimNew(list);
  markViewed(list);
  const earned = list.filter((b) => b.earned).length;
  const goal = p.current ? nextGoal(p) : null;
  const tile = (icon, v, label) => h('div', { class: 'ach-tile' }, h('span', { class: 'ach-icon', 'aria-hidden': 'true' }, icon), h('b', null, v), h('span', null, label));
  const groupRow = (title, items) => {
    const got = items.filter((b) => b.earned).length;
    const next = items.find((b) => !b.earned && !b.hidden);
    return h(
      'div',
      { class: 'bg' },
      h('div', { class: 'bg-head' }, h('strong', null, title), h('span', null, `${got} of ${items.length}`)),
      h(
        'div',
        { class: 'bg-grid' },
        items.map((b) =>
          h(
            'button',
            { class: `bg-item ${b === next ? 'next' : ''}`, onclick: () => badgeModal(b), 'aria-label': `${badgeName(b)}${b.earned ? ', earned' : ''}` },
            badgeToken(b, { isNew: isNew.has(b.id) }),
            h('span', { class: 'bg-name' }, b.earned || !b.hidden ? b.name : '???'),
            b === next ? h('span', { class: 'bg-prog' }, h('i', { style: { width: barPct(b.progress, b.n) } })) : null,
          ),
        ),
      ),
    );
  };
  return h(
    'section',
    { class: 'ach' },
    h('div', { class: 'ach-tiles' }, tile('🔥', p.current, 'Day streak'), tile('🏆', p.best, 'Best streak'), tile('☕', p.total, 'Puzzles finished'), tile('🎖️', `${earned}/${list.length}`, 'Badges')),
    goal ? h('div', { class: 'ach-goal' }, h('div', { class: 'sk-bar' }, h('i', { style: { width: barPct(p.current, goal.target) } })), h('span', null, goal.label)) : null,
    h('p', { class: 'ach-rest' }, `🛋️ ${p.rests ? `${plural(p.rests, 'rest day')} saved. ` : ''}Every ${REST_EVERY} days in a row earns a rest day (you can save ${MAX_RESTS}). Miss a day and one is used for you, so your streak stays safe.`),
    h('h2', { class: 'ach-h' }, 'Badges'),
    GROUPS.filter((grp) => !grp.hidden).map((grp) => groupRow(`${grp.icon} ${grp.name}`, list.filter((b) => b.group === grp))),
    groupRow('🔍 Hidden', list.filter((b) => b.hidden)),
  );
}

/* ---------------- Today's picks ---------------- */
// Three games to try, chosen once a day for each player from what they have and haven't played.
const PICKS_KEY = 'elevenses.picks';
const PICK_TAP = 'elevenses.pickTap';
const NEXT_TAP = 'elevenses.nextTap';
const MINUTES = { mini: 2, midi: 6, inkling: 3, spokes: 10, quartets: 4, ramble: 5, quiz: 10, conundrum: 3, crossings: 6, rebus: 6, iconic: 5 };
const SHORT = { mini: 'Mini', midi: 'Midi' };
const KIND = { mini: 'Crossword', midi: 'Crossword', inkling: 'Word game', spokes: 'Word game', quartets: 'Groups', ramble: 'Word search', quiz: 'Quiz', conundrum: 'Anagrams', crossings: 'Word grid', rebus: 'Picture puzzle', iconic: 'Emoji puzzle' };

function todaysPicks(d) {
  try {
    const saved = JSON.parse(localStorage.getItem(PICKS_KEY));
    if (saved?.d === d && Array.isArray(saved.p)) {
      const p = saved.p.filter(([id]) => byId[id]);
      if (p.length) return p;
    }
  } catch {}
  const open = GAMES.filter((g) => !rec(g, d)?.done);
  if (open.length < 4) return []; // nearly everything's done already
  const hist = new Map(GAMES.map((g) => {
    const days = Object.entries(store.all(g.id)).filter(([day]) => day < d);
    return [g.id, { n: days.filter(([, r]) => r?.done).length, last: days.map(([day]) => day).sort().pop() || null }];
  }));
  const rnd = seeded(hash('picks' + d));
  const mix = (list) => list.map((g) => [rnd(), g]).sort((a, b) => a[0] - b[0]).map(([, g]) => g);
  const picks = [];
  const add = (g, why) => picks.length < 3 && !picks.some(([id]) => id === g.id) && picks.push([g.id, why]);
  const played = [...hist.values()].some((x) => x.last);
  if (played) {
    const fav = open.filter((g) => hist.get(g.id).n >= 3).sort((a, b) => hist.get(b.id).n - hist.get(a.id).n)[0];
    if (fav) add(fav, 'Your favourite');
    mix(open.filter((g) => !hist.get(g.id).last)).forEach((g) => add(g, 'New to you'));
    mix(open.filter((g) => hist.get(g.id).last < addDays(d, -7))).forEach((g) => add(g, 'Been a while'));
    mix(open.filter((g) => MINUTES[g.id] <= 3)).forEach((g) => add(g, 'Quick one'));
    mix(open).forEach((g) => add(g, 'Mix it up'));
  } else {
    // New here: one quick game and two of a different kind, described by what they are.
    mix(open.filter((g) => MINUTES[g.id] <= 3)).slice(0, 1).forEach((g) => add(g, KIND[g.id]));
    mix(open).forEach((g) => !picks.some(([id]) => KIND[id] === KIND[g.id]) && add(g, KIND[g.id]));
  }
  try {
    localStorage.setItem(PICKS_KEY, JSON.stringify({ d, p: picks }));
  } catch {}
  return picks;
}

function picksSection(d) {
  const picks = todaysPicks(d).map(([id, why]) => [byId[id], why]);
  if (!picks.length) return null;
  const done = picks.filter(([g]) => rec(g, d)?.done).length;
  return h('section', { class: 'picks', 'aria-labelledby': 'picks-title' },
    h('div', { class: 'picks-head' },
      h('h2', { class: 'picks-title', id: 'picks-title' }, 'Today’s picks'),
      h('span', { class: 'picks-count' }, done ? `${done} of ${picks.length} done` : 'Chosen for you')),
    h('div', { class: 'picks-row' }, picks.map(([g, why]) => {
      const finished = rec(g, d)?.done;
      return h('a', {
        class: `pick game-${g.id}${finished ? ' done' : ''}`,
        href: hashFor(`play/${g.id}/${d}`),
        style: { '--accent': g.color, '--tint': g.tint },
        'aria-label': `${g.name}: ${finished ? 'done' : `${why}, about ${MINUTES[g.id]} minutes`}`,
        onclick: () => {
          try {
            sessionStorage.setItem(PICK_TAP, g.id);
          } catch {}
        },
      },
        h('div', { class: 'pick-top' },
          h('div', { class: 'card-icon pick-icon', html: GAME_ICONS[g.id] }),
          finished ? h('span', { class: 'pick-tick', html: ICON.check }) : null),
        h('div', { class: 'pick-name' }, SHORT[g.id] || g.name),
        h('div', { class: 'pick-why' }, finished ? 'Done' : why),
        h('div', { class: 'pick-time' }, `About ${MINUTES[g.id]} min`));
    })));
}

/* ---------------- Play next ---------------- */
// The game offered on a result screen, pinned to the foot of the sheet so it shows without scrolling. Today: an unstarted pick first, then unstarted games in home-screen
// order after this one, then any left half-played. On an archive day, the same day's other puzzles in order.
const finishedOn = (g, d) => rec(g, d)?.done || (g.id === 'spokes' && rec(g, d)?.found?.length > 0);
function nextGame(cur, d) {
  const i = GAMES.indexOf(cur);
  const after = [...GAMES.slice(i + 1), ...GAMES.slice(0, i)].filter((g) => !finishedOn(g, d));
  const fresh = after.filter((g) => !rec(g, d));
  if (d === today()) {
    const pick = todaysPicks(d).map(([id, why]) => [byId[id], why]).find(([g]) => g !== cur && fresh.includes(g));
    if (pick) return { g: pick[0], why: 'Today’s pick' };
  }
  if (fresh.length) return { g: fresh[0], why: null };
  return after.length ? { g: after[0], why: 'Carry on' } : null;
}

function playNextTile(cur, d, leave) {
  const next = nextGame(cur, d);
  if (!next) return h('p', { class: 'result-alldone' }, d === today() ? 'That’s all eleven done today. Lovely work.' : 'That’s every puzzle from this day done.');
  const { g, why } = next;
  const meta = [why, `About ${MINUTES[g.id]} min`].filter(Boolean).join(' · ');
  return h('div', { class: 'upnext-dock' }, h('button', {
    class: `upnext game-${g.id}`,
    style: { '--accent': g.color, '--tint': g.tint },
    'aria-label': `Play next: ${g.name}. ${meta}`,
    onclick: () => {
      try {
        sessionStorage.setItem(NEXT_TAP, g.id);
      } catch {}
      leave();
      nextDir = reduceMotion() ? 'fade' : 'forward';
      go(`play/${g.id}/${d}`, true); // replaces this game in the history, so Back goes home
      if (d === today()) setTimeout(sharePrompt, 700); // over the next game's start screen, once it has slid in
    },
  },
    h('div', { class: 'card-icon upnext-icon', html: GAME_ICONS[g.id] }),
    h('div', { class: 'upnext-body' },
      h('span', { class: 'upnext-label' }, 'Play next'),
      h('strong', { class: 'upnext-name' }, g.name),
      h('span', { class: 'upnext-meta' }, meta)),
    h('span', { class: 'upnext-go', html: ICON.chevR })));
}

/** A one-off nudge for computers that can install Elevenses (phones and tablets get the notice above). */
function installTip() {
  let dismissed = false;
  try {
    dismissed = !!localStorage.getItem('elevenses.tipDismissed');
  } catch {}
  if (dismissed || isStandalone() || !appUrl() || mobileOs()) return null;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const why = 'It opens full-screen, works offline and keeps your stats safe.';
  const tip = h(
    'aside',
    { class: 'install-tip', role: 'note' },
    h(
      'div',
      null,
      h('strong', null, installPrompt ? 'Install Elevenses' : 'Add Elevenses to your Home Screen'),
      installPrompt
        ? h('span', null, `Put it on your Home screen like any other app. ${why}`)
        : ios
          ? h('span', null, 'In Safari, tap Share ', h('span', { class: 'share-glyph', html: ICON.share }), ` then “Add to Home Screen”. ${why}`)
          : h('span', null, `Use your browser menu’s “Install app” or “Add to Home screen”. ${why}`),
      installPrompt ? h('button', { class: 'btn primary sm install-btn', onclick: installApp }, 'Install') : null,
    ),
    h('button', {
      class: 'icon-btn', 'aria-label': 'Dismiss tip', html: ICON.close,
      onclick: () => {
        try { localStorage.setItem('elevenses.tipDismissed', '1'); } catch {}
        tip.remove();
      },
    }),
  );
  return tip;
}

/* ---------------- Brand ---------------- */
// The teacup mark and wordmark, used small on the game screens so the brand travels with every puzzle.
const brandLock = (cls = '') => h('span', { class: `brand-lock ${cls}` }, h('span', { class: 'logo', html: LOGO }), h('span', null, 'Elevenses'));

/* ---------------- Play ---------------- */
function splash(g, date, onPlay) {
  const r = rec(g, date);
  return h(
    'div',
    { class: `splash game-${g.id}`, style: { '--accent': g.color, '--tint': g.tint } },
    h('button', { class: 'icon-btn splash-back', 'aria-label': 'Back', onclick: () => history.length > 1 ? history.back() : go(''), html: ICON.back }),
    h(
      'div',
      { class: 'splash-inner' },
      brandLock('splash-brand'),
      h('div', { class: 'splash-icon', html: GAME_ICONS[g.id] }),
      h('h1', { class: 'splash-name' }, g.name),
      h('p', { class: 'splash-blurb' }, g.tagline || g.blurb),
      h('button', { class: 'btn primary big', onclick: onPlay }, r ? 'Continue' : 'Play'),
      h('button', { class: 'btn ghost', onclick: () => helpModal(g) }, 'How to play'),
      h('div', { class: 'splash-meta' }, h('strong', null, longDate(date)), h('span', null, g.special ? 'Today only' : `No. ${puzzleNo(date)}`), date !== today() ? h('span', { class: 'chip' }, 'From the archive') : null),
    ),
  );
}

function helpModal(g) {
  modal(h('div', { class: 'help' }, g.help()), { title: `How to play ${g.name}`, cls: 'tall' });
}

function statsModal(g) {
  const records = store.all(g.id);
  modal(h('div', { class: 'stats-body' }, g.stats(records)), { title: `${g.name} statistics` });
}

/** Called by games when a puzzle ends. */
function resultModal(g, date, { headline, sub, shareText, extra }) {
  const isToday = date === today();
  let leaving = false; // off to the next game: the share prompt can wait for the home screen
  const body = h(
    'div',
    { class: 'result' },
    h('div', { class: 'result-brand' }, brandLock()),
    h('div', { class: 'result-icon', html: GAME_ICONS[g.id], style: { '--accent': g.color, '--tint': g.tint } }),
    h('h2', { class: 'result-head' }, headline),
    sub ? h('p', { class: 'result-sub' }, sub) : null,
    extra || null,
    safely(() => streakStrip(g, date)),
    g.stats ? h('div', { class: 'stats-body' }, g.stats(store.all(g.id), date)) : null,
    h(
      'div',
      { class: 'result-actions' },
      shareText ? h('button', { class: 'btn primary', onclick: () => { share(shareText); trackShare(g.id); }, html: ICON.share + '<span>Share</span>' }) : null,
      g.special ? null : h('a', { class: 'btn ghost', href: hashFor(`archive/${g.id}`) }, 'Play the archive'),
    ),
    isToday && !g.special ? h('p', { class: 'result-next' }, 'New ', g.name, ' in ', countdownEl()) : null,
    playNextTile(g, date, () => (leaving = true)),
  );
  modal(body, { cls: 'result-sheet', onClose: () => !leaving && setTimeout(sharePrompt, 450) });
}

function playScreen(g, date, pending) {
  const body = h('main', { class: 'game-body' }, h('div', { class: 'loading' }, h('span', { class: 'loading-cup', html: LOGO }), 'Brewing your puzzle…'));
  // The teacup sits beside every game's name, and the line under it carries the Elevenses name.
  const title = h('div', { class: 'gh-title' },
    h('strong', null, h('span', { class: 'gh-logo', html: LOGO, 'aria-hidden': 'true' }), g.name),
    h('span', null, h('b', { class: 'gh-brand' }, 'Elevenses'), ' · ', date === today() ? shortDate(date) : `${shortDate(date)} · No. ${puzzleNo(date)}`));
  const extraSlot = h('div', { class: 'gh-extra' });
  const header = h(
    'header',
    { class: 'game-head' },
    h('button', { class: 'icon-btn', 'aria-label': 'Back', onclick: () => go(date === today() ? '' : `archive/${g.id}/${date.slice(0, 7)}`), html: ICON.back }),
    title,
    extraSlot,
    iconBtn('help', 'How to play', () => helpModal(g)),
    g.stats ? iconBtn('stats', 'Statistics', () => statsModal(g)) : null,
    iconBtn('gear', 'Settings', settingsModal),
  );
  const screen = h('div', { class: `screen play game-${g.id}`, style: { '--accent': g.color, '--tint': g.tint } }, header, body);
  // A finished puzzle keeps a "See results" button, so its result sheet (and Play next) is never lost:
  // e.g. after leaving before it appeared, or closing it by mistake.
  const reopenResult = () => {
    const r = rec(g, date);
    if (!r?.done) return;
    const kept = r.result || {};
    resultModal(g, date, { headline: kept.headline || 'Puzzle complete', sub: kept.sub || g.summary?.(r, date), shareText: kept.shareText });
  };
  const resultBar = h('div', { class: 'result-bar' }, h('button', { class: 'btn primary result-bar-btn', onclick: reopenResult }, h('span', null, 'See results'), h('span', { class: 'rb-go', html: ICON.chevR })));
  const showResultBar = () => resultBar.isConnected || screen.append(resultBar);
  let alive = true;
  let unmount = null;
  cleanup = () => {
    alive = false;
    unmount?.();
    flush();
  };

  const start = async (loading) => {
    const t0 = performance.now();
    let data;
    try {
      data = await (loading || g.load(date));
    } catch (e) {
      body.replaceChildren(h('div', { class: 'loading err' }, 'Couldn’t load this puzzle. ', h('br'), String(e.message || e), h('br'), h('button', { class: 'btn ghost', onclick: () => start() }, 'Try again')));
      return;
    }
    if (!alive) return;
    body.replaceChildren();
    // Levels reached so far (e.g. Spokes ranks) and, once finished, the result summary: each is counted once.
    const keysOf = (r) => (r ? [...(g.milestones?.(r) || []), ...(r.done && g.outcome ? g.outcome(r) : [])] : []);
    const reached = new Set(keysOf(rec(g, date)));
    // Opened from the home screen's "Today's picks"? Counted once, with the puzzle's start.
    // Or from "Play next" on another game's result screen.
    let fromPick = false;
    let fromNext = false;
    try {
      fromPick = sessionStorage.getItem(PICK_TAP) === g.id;
      fromNext = sessionStorage.getItem(NEXT_TAP) === g.id;
      sessionStorage.removeItem(PICK_TAP);
      sessionStorage.removeItem(NEXT_TAP);
    } catch {}
    let counted = counts(g.id, rec(g, date)); // already counting towards the daily streak?
    const ctx = {
      root: body,
      date,
      data,
      isToday: date === today(),
      rec: rec(g, date) || null,
      extraSlot,
      alive: () => alive,
      save(r) {
        const fresh = !ctx.rec;
        // The first time this puzzle counts towards the daily streak (finished, or Spokes at Club Run).
        const nowCounts = !counted && counts(g.id, r);
        let extended = false;
        if (nowCounts) {
          counted = true;
          r.solvedAt ??= Date.now();
          extended = !playedTodayExcept(ALL, g.id, date);
        }
        ctx.rec = r;
        store.set(g.id, date, r);
        if (extended) justExtended = `${g.id}/${date}`;
        // No result screen for this one (e.g. Spokes reaching Club Run): celebrate with a message instead.
        if (nowCounts && !r.done) setTimeout(() => alive && quietCelebrate(g, date), 2600);
        if (fresh) trackStart(g.id, ctx.isToday, { yesterday: !!rec(g, addDays(date, -1)) });
        if (ctx.isToday) {
          const now = keysOf(r).filter((k) => !reached.has(k));
          if (fresh && fromPick) now.push('pick');
          if (fresh && fromNext) now.push('next');
          now.forEach((k) => reached.add(k));
          if (now.length) trackMilestones(g.id, now);
        }
      },
      finish(r, result) {
        const already = ctx.rec?.done && ctx.rec.finishedAt;
        r.done = true;
        r.onDay = today() === date;
        r.finishedAt = Date.now();
        // Kept so the result sheet can be opened again later ("See results").
        if (result) r.result = { headline: result.headline, sub: result.sub, shareText: result.shareText };
        ctx.save(r);
        if (!already) trackFinish(g.id, ctx.isToday, !!g.perfect?.(r));
        if (result) setTimeout(() => {
          if (!alive) return;
          showResultBar();
          resultModal(g, date, result);
        }, result.delay ?? 900);
        else showResultBar();
      },
      showResult: (result) => resultModal(g, date, result),
      settings: store.settings(),
    };
    unmount = g.mount(ctx);
    if (rec(g, date)?.done) showResultBar();
    // If the puzzle took a while (the spinner showed), ease the game in.
    if (performance.now() - t0 > 60) fadeIn(body, { dy: 8 });
    let seen = true;
    if (g.special) return; // explains itself, so no How to play on the first go
    try {
      seen = !!localStorage.getItem('elevenses.seen.' + g.id);
      if (!seen) localStorage.setItem('elevenses.seen.' + g.id, '1');
    } catch {}
    if (!seen) setTimeout(() => alive && helpModal(g), 350); // after the screen has settled
  };

  const skipSplash = straightIn;
  straightIn = false;
  if (!rec(g, date) && !skipSplash) {
    const play = () =>
      swap(() => {
        app.replaceChildren(screen);
        return start(pending);
      }, reduceMotion() ? 'fade' : 'up');
    app.replaceChildren(splash(g, date, play));
    return;
  }
  app.replaceChildren(screen);
  return start(pending);
}

/* ---------------- Archive ---------------- */
function archiveScreen(gameId, month) {
  const g = byId[gameId];
  const t = today();
  const firstMonth = EPOCH.slice(0, 7);
  const lastMonth = (t < LAST ? t : LAST).slice(0, 7);
  let m = month && month >= firstMonth && month <= lastMonth ? month : lastMonth;
  const records = store.all(g.id);

  const chips = h(
    'div',
    { class: 'chips', role: 'tablist' },
    GAMES.map((x) => h('a', { class: `chip-btn ${x.id === g.id ? 'on' : ''}`, href: hashFor(`archive/${x.id}/${m}`), style: { '--accent': x.color }, role: 'tab', 'aria-selected': x.id === g.id ? 'true' : 'false' }, h('span', { class: 'chip-ico', html: GAME_ICONS[x.id] }), x.short || x.name)),
  );
  const cal = h('div', { class: 'cal' });
  const title = h('h2', { class: 'cal-title' });
  const prev = iconBtn('chevL', 'Previous month', () => setMonth(-1));
  const next = iconBtn('chevR', 'Next month', () => setMonth(1));

  function setMonth(delta) {
    const [y, mo] = m.split('-').map(Number);
    const d = new Date(Date.UTC(y, mo - 1 + delta, 1)).toISOString().slice(0, 7);
    if (d < firstMonth || d > lastMonth) return;
    m = d;
    history.replaceState(null, '', hashFor(`archive/${g.id}/${m}`));
    draw();
    fadeIn(cal, { dx: delta * 28, dy: 0, duration: 300 });
  }
  function draw() {
    title.textContent = monthName(m + '-01');
    prev.disabled = m <= firstMonth;
    next.disabled = m >= lastMonth;
    const first = m + '-01';
    const dow = (new Date(Date.parse(first + 'T00:00:00Z')).getUTCDay() + 6) % 7; // Monday first
    const cells = [];
    ['M', 'T', 'W', 'T', 'F', 'S', 'S'].forEach((d) => cells.push(h('div', { class: 'cal-dow' }, d)));
    for (let i = 0; i < dow; i++) cells.push(h('div', { class: 'cal-blank' }));
    for (let day = first; day.slice(0, 7) === m; day = addDays(day, 1)) {
      const r = records[day];
      const playable = isPlayable(day);
      const state = !r ? '' : r.done ? (r.win === false ? 'lost' : 'won') : 'started';
      const star = r?.done && g.perfect?.(r);
      cells.push(
        playable
          ? h(
              'a',
              { class: `cal-day ${state} ${day === t ? 'today' : ''}`, href: hashFor(`play/${g.id}/${day}`), 'aria-label': `${longDate(day)}${state ? ', ' + state : ''}` },
              h('span', { class: 'cal-num' }, Number(day.slice(8))),
              star ? h('span', { class: 'cal-star' }, '★') : null,
            )
          : h('div', { class: 'cal-day off' }, h('span', { class: 'cal-num' }, Number(day.slice(8)))),
      );
    }
    cal.replaceChildren(...cells);
  }
  draw();
  const total = Object.values(records).filter((r) => r.done).length;
  const avail = Math.min(puzzleNo(t), puzzleNo(LAST));
  app.replaceChildren(
    h(
      'div',
      { class: 'screen archive', style: { '--accent': g.color, '--tint': g.tint } },
      h('header', { class: 'page-head' }, h('h1', null, h('span', { class: 'logo', html: LOGO }), 'Archive'), h('p', null, 'Every puzzle since 1 September 2026.')),
      chips,
      h('div', { class: 'cal-card' }, h('div', { class: 'cal-nav' }, prev, title, next), cal, h('div', { class: 'cal-legend' }, h('span', null, h('i', { class: 'lg won' }), 'Solved'), h('span', null, h('i', { class: 'lg started' }), 'In progress'), h('span', null, h('i', { class: 'lg lost' }), 'Not solved'), g.perfect ? h('span', null, '★ ', g.perfectLabel) : null)),
      h('p', { class: 'archive-sum' }, `You’ve finished ${total} of ${avail} ${g.name} puzzles.`),
      h('button', { class: 'btn ghost', onclick: () => { const unplayed = []; for (let d = EPOCH; d <= t && d <= LAST; d = addDays(d, 1)) if (!records[d]?.done) unplayed.push(d); if (!unplayed.length) return toast('You’ve played them all!'); go(`play/${g.id}/${unplayed[Math.floor(Math.random() * unplayed.length)]}`); } }, 'Surprise me with an unplayed puzzle'),
    ),
    tabBar('archive'),
  );
}

/* ---------------- Stats ---------------- */
function statsScreen() {
  app.replaceChildren(
    h(
      'div',
      { class: 'screen stats-screen' },
      h('header', { class: 'page-head' }, h('h1', null, h('span', { class: 'logo', html: LOGO }), 'Stats'), h('p', null, 'Finish any puzzle to keep your daily streak going.')),
      achievementsSection(),
      h('h2', { class: 'ach-h' }, 'Games'),
      h('p', { class: 'ach-sub' }, 'Each game’s streak counts its puzzles finished on their own day.'),
      GAMES.map((g) =>
        h(
          'button',
          { class: 'stat-card', style: { '--accent': g.color, '--tint': g.tint }, onclick: () => statsModal(g) },
          h('div', { class: 'stat-card-head' }, h('span', { class: 'card-icon sm', html: GAME_ICONS[g.id] }), h('strong', null, g.name), h('span', { class: 'more', html: ICON.chevR })),
          h('div', { class: 'mini-stats' }, g.statsSummary(store.all(g.id)).map(([v, l]) => h('div', null, h('b', null, v), h('span', null, l)))),
        ),
      ),
    ),
    tabBar('stats'),
  );
}

/* ---------------- Settings ---------------- */
function settingsModal() {
  const s = store.settings();
  const seg = (key, opts) =>
    h(
      'div',
      { class: 'seg' },
      opts.map(([v, label]) =>
        h('button', { class: s[key] === v ? 'on' : '', onclick: (e) => { store.setSetting(key, v); [...e.target.parentNode.children].forEach((b) => b.classList.remove('on')); e.target.classList.add('on'); if (key === 'theme') applyTheme(); } }, label),
      ),
    );
  const toggle = (key, label, desc) => {
    const input = h('input', { type: 'checkbox', role: 'switch', checked: !!s[key] || null, onchange: (e) => store.setSetting(key, e.target.checked) });
    return h('label', { class: 'setting toggle' }, h('div', null, h('strong', null, label), desc ? h('small', null, desc) : null), input);
  };
  const fileInput = h('input', {
    type: 'file', accept: 'application/json,.json', style: { display: 'none' },
    onchange: async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        store.importJSON(await f.text());
        resetBadges(); // badges in the backup are introduced afresh, not each celebrated
        toast('Progress restored');
        closeModal();
        route();
      } catch (err) {
        toast(err.message || 'Import failed');
      }
    },
  });
  modal(
    h(
      'div',
      { class: 'settings' },
      appUrl()
        ? h(
            'div',
            { class: 'setting share-app' },
            h('div', null, h('strong', null, 'Share Elevenses with friends'), h('small', null, 'Send them the link. Everyone gets their own stats, saved on their own phone.')),
            h('button', { class: 'btn primary sm', onclick: () => share(APP_PITCH), html: ICON.share + '<span>Share the link</span>' }),
          )
        : null,
      appUrl() || canRing()
        ? h('div', { class: 'setting toggle' },
            h('div', null, h('strong', null, 'Morning notification'), h('small', null, isOn() ? `On. Arrives ${between(chosenHour())}.` : 'Know when the day’s puzzles are ready.')),
            h('button', { class: `btn ${isOn() ? 'ghost' : 'primary'} sm`, onclick: bellSheet, html: ICON.bell + `<span>${isOn() ? 'Change' : 'Set up'}</span>` }))
        : null,
      h('div', { class: 'setting' }, h('strong', null, 'Appearance'), seg('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']])),
      toggle('inklingHard', 'Inkling hard mode', 'Any revealed hints must be used in later guesses.'),
      toggle('showTimer', 'Show crossword timer', 'The clock still runs in the background for your stats.'),
      toggle('autocheck', 'Crossword autocheck', 'Wrong letters are flagged as you type (counts as a check).'),
      browserOptOut()
        ? h('div', { class: 'setting toggle' }, h('div', null, h('strong', null, 'Share anonymous usage counts'), h('small', null, 'Off: your browser asks sites not to track you, so nothing is sent.')), h('input', { type: 'checkbox', role: 'switch', disabled: true }))
        : toggle('shareStats', 'Share anonymous usage counts', 'Helps us see how many people play, which games they finish and how tricky they find them. No names or IDs. See About.'),
      h(
        'div',
        { class: 'setting' },
        h('div', null, h('strong', null, 'Back up your progress'), h('small', null, 'Your stats live on this device. Save a backup file now and then, especially before changing phone.')),
        h(
          'div',
          { class: 'row-btns' },
          h('button', { class: 'btn ghost sm', onclick: exportScores }, 'Export'),
          h('button', { class: 'btn ghost sm', onclick: () => fileInput.click() }, 'Import'),
          fileInput,
        ),
      ),
      installPrompt && !isStandalone()
        ? h('div', { class: 'setting toggle' }, h('div', null, h('strong', null, 'Install Elevenses'), h('small', null, 'Add it to your Home screen. It opens full-screen and works offline.')), h('button', { class: 'btn primary sm', onclick: () => { closeModal(); installApp(); } }, 'Install'))
        : null,
      h('details', { class: 'setting about' }, h('summary', null, h('strong', null, 'Add Elevenses to your Home Screen')),
        h('p', null, h('b', null, 'iPhone or iPad')),
        h('ol', null, h('li', null, 'Open the Elevenses link in Safari.'), h('li', null, 'Tap the Share button.'), h('li', null, 'Choose “Add to Home Screen”, then “Add”.')),
        h('p', null, h('b', null, 'Android')),
        h('ol', null, h('li', null, 'Open the Elevenses link in Chrome.'), h('li', null, 'Tap Install on the home screen tip, or ⋮ → “Install app”.')),
        h('p', null, 'Then open Elevenses from its icon. It runs full-screen and works offline.')),
      h('details', { class: 'setting about' }, h('summary', null, h('strong', null, 'About')), h('p', null, 'Elevenses is a small daily puzzle collection made in Britain: two crosswords, word games, a pub quiz and picture puzzles. Puzzles are generated from original British clue and category banks. Word lists derive from SCOWL (© Kevin Atkinson) and are used under its permissive licence.'), h('p', null, 'Your progress and stats are stored only on this device, in this browser. There are no accounts.'), h('p', null, 'To see how many people play, Elevenses sends anonymous counts, such as “today’s Quartets was finished with one mistake”, “the Mini took 1–2 minutes” or “someone reached Yellow Jersey in Spokes” and, once a day, your country and the kind of device (iPhone, iPad, Android or computer). If you arrived by a link, the name of where it came from (such as Bluesky or WhatsApp) is counted too, as are the length of your daily streak as a range (such as “2–6 days”) and the name of any badge you earn. They are added to daily totals. No names, IDs, words, answers or IP addresses are stored, and nothing is used for advertising. You can switch this off above with “Share anonymous usage counts”.'), h('p', null, 'If you turn on the morning notification, Elevenses also saves what it needs to send it: the address your device’s notification service (Apple, Google, Mozilla or Microsoft) gives it, your time zone, the hour you chose and the last day you opened the app, so it can skip days you’ve already been in. None of this is linked to your scores or the counts above. Turning the notification off deletes it.')),
      h('button', {
        class: 'btn danger sm',
        onclick: (e) => {
          // Two taps to confirm (no pop-up dialogs, which some hosts block).
          const b = e.currentTarget;
          if (b.dataset.armed) {
            store.reset();
            resetBadges();
            toast('Progress reset');
            closeModal();
            route();
            return;
          }
          b.dataset.armed = '1';
          b.textContent = 'Tap again to delete all progress';
          setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = 'Reset all progress'; } }, 4000);
        },
      }, 'Reset all progress'),
    ),
    { title: 'Settings' },
  );
}

/* ---------------- Boot ---------------- */
unseen(badges(progress(ALL))); // first run after badges arrived: note those already earned
setStreakSource(() => streakBand(progress(ALL).current));
route();
trackOpen();
keepOn();
addEventListener('pointerdown', persistStorage, { once: true });
// Refresh the home screen when the day ticks over while the app is open.
let lastDay = today();
setInterval(() => {
  if (today() !== lastDay) {
    lastDay = today();
    if (!parse()[0]) route();
  }
}, 30000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) keepOn();
  if (!document.hidden && today() !== lastDay) {
    lastDay = today();
    if (!parse()[0]) route();
  }
});
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker
    .register('sw.js')
    .then((reg) => {
      // Opening the app checks for a new version by itself; when it's brought back from the background,
      // check at most once an hour (each check is a request to the server).
      let checked = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (document.hidden || Date.now() - checked < 60 * 60e3) return;
        checked = Date.now();
        reg?.update().catch(() => {});
      });
    })
    .catch(() => {});
  // The morning notification was tapped while the app was open.
  navigator.serviceWorker.addEventListener('message', (e) => e.data?.to === 'today' && go(''));
  // A new version has taken over: reload into it now, or as soon as the current game is left.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || updateReady) return;
    updateReady = true;
    if (document.body.dataset.view !== 'play') location.reload();
  });
}
export { go as navigate };
