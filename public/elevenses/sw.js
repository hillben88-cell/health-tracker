// Elevenses service worker: the app opens from the phone's saved copy, offline or not.
//
// Every file is served from this cache, so opening the app costs the server nothing but the browser's
// own check of this file. When a new version is published, this file changes (FILES below lists every
// file's fingerprint), the phone installs it and downloads only the files that changed.
//
// FILES and VERSION are written by elevenses-src/scripts/stamp-sw.mjs. Run it after changing any file
// in public/elevenses (the puzzle build runs it for you), or phones will keep the old copy.
// FILES:START
const VERSION = 'elevenses-74ba7066b6b1';
const FILES = {
  'css/app.css': 'adb9b3d08e59',
  'data/clues-mini.json': 'b897d199e051',
  'data/clues.json': 'fa44e9ed825e',
  'data/conundrum/2026.json': '045e86dec8f7',
  'data/conundrum/2027.json': 'ff8d1bfded9f',
  'data/conundrum/2028.json': '9735092a0336',
  'data/conundrum/2029.json': '5bc7700006b5',
  'data/conundrum/2030.json': 'a5948831f0d9',
  'data/crossings/2026.json': '96c426d79e34',
  'data/crossings/2027.json': '15c4a43f8898',
  'data/crossings/2028.json': '0e9f5ff5a217',
  'data/crossings/2029.json': 'fa94da6d15fd',
  'data/crossings/2030.json': '28fc7930d355',
  'data/iconic/2026.json': '4f2d40a8d2be',
  'data/iconic/2027.json': 'acca5b2c6fe7',
  'data/iconic/2028.json': '7f36a6667a59',
  'data/iconic/2029.json': 'a5b0e7ec5ff3',
  'data/iconic/2030.json': 'f80d06bc0a8d',
  'data/iconic/bank.json': '0129f136fdc0',
  'data/inkling/2026.json': 'd857500d133a',
  'data/inkling/2027.json': 'fb005c399bb4',
  'data/inkling/2028.json': 'bc86d3aa91e7',
  'data/inkling/2029.json': '310efab81e68',
  'data/inkling/2030.json': '1ea56865aa87',
  'data/midi/2026.json': '9ee72854f5c6',
  'data/midi/2027.json': '64b0e333c3cf',
  'data/midi/2028.json': '1a8f67778949',
  'data/midi/2029.json': '802bdb4c9e43',
  'data/midi/2030.json': '5b4b2f785b92',
  'data/mini/2026.json': '7a6ac8b2d0aa',
  'data/mini/2027.json': 'd9872648b111',
  'data/mini/2028.json': '7efb555f3de1',
  'data/mini/2029.json': '193a2ed4d694',
  'data/mini/2030.json': 'ef4f81564c25',
  'data/quartets/2026.json': '71f9060ab09a',
  'data/quartets/2027.json': 'ef079c5f783c',
  'data/quartets/2028.json': '072ecf8f1bcb',
  'data/quartets/2029.json': 'cf0ed22ccf2e',
  'data/quartets/2030.json': '4a145e70626d',
  'data/quiz/2026.json': 'ab74f9593596',
  'data/quiz/2027.json': '77bbdf052569',
  'data/quiz/2028.json': 'f86be44fa899',
  'data/quiz/2029.json': 'b51e6c6750dc',
  'data/quiz/2030.json': 'b99740338c09',
  'data/quiz/bank.json': '0cface5383a7',
  'data/ramble/2026.json': '0e0499e27261',
  'data/ramble/2027.json': 'bb418c9decbd',
  'data/ramble/2028.json': '9938b9bb773b',
  'data/ramble/2029.json': '4f8aacaf46d5',
  'data/ramble/2030.json': 'e5cf92d32871',
  'data/rebus/2026.json': '73ccb4a0f49d',
  'data/rebus/2027.json': 'c404925f5d6c',
  'data/rebus/2028.json': 'd977b8b6262a',
  'data/rebus/2029.json': '0ae959f2bc98',
  'data/rebus/2030.json': '32ae96f3ff02',
  'data/rebus/bank.json': 'c35b85b14257',
  'data/spokes/2026.json': '74ca231f1346',
  'data/spokes/2027.json': 'e7f7f2f9868f',
  'data/spokes/2028.json': 'e7467cf76387',
  'data/spokes/2029.json': '091bc317900a',
  'data/spokes/2030.json': 'b1c229453fdf',
  'data/words.txt': 'cc02d62f1d03',
  'data/words5.txt': '90176f6c5897',
  'icons/badge.png': 'f5d88459bafa',
  'icons/icon-180.png': 'add0f9986ab6',
  'icons/icon-192.png': 'e9b949089dee',
  'icons/icon-512.png': '9e9c8c219687',
  'icons/icon-maskable-512.png': 'fa6885dd333f',
  'icons/icon.svg': '67208c34f30b',
  'index.html': 'b2a07b62aab5',
  'js/achievements.js': '48f0d536435b',
  'js/app.js': '818b1d770b40',
  'js/bell.js': 'fd83f4f632fe',
  'js/core.js': '5c403a925165',
  'js/festive.js': 'a43d1bd1dddb',
  'js/games/anagram.js': 'e6669500b59d',
  'js/games/christmas.js': 'cae2eaf40436',
  'js/games/conundrum.js': '38af03bee5fa',
  'js/games/crossings.js': 'd015fa0381b3',
  'js/games/crossword.js': '0725c09f14b9',
  'js/games/iconic.js': 'c750e9a6b1c9',
  'js/games/inkling.js': 'fa42311992ec',
  'js/games/midi.js': 'd8f42096d7ff',
  'js/games/mini.js': '165224d66fd7',
  'js/games/picture-play.js': '9af2a4e5429a',
  'js/games/quartets.js': '962afe41f037',
  'js/games/quiz.js': 'a167fa4ae691',
  'js/games/ramble.js': '77e0d6fccb1a',
  'js/games/rebus-scene.js': 'b4ab2f110709',
  'js/games/rebus.js': 'c11f61c60f8f',
  'js/games/spokes.js': '5cb7a564168a',
  'js/icons.js': '766fb49814b8',
  'js/track.js': '95cfe59cd8db',
  'manifest.webmanifest': 'e5ab47176050',
  'og-image.png': '7d829cd31cf0',
};
// FILES:END

// Saved on install, so the whole app works offline straight away.
const SHELL = [
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/app.js',
  'js/core.js',
  'js/track.js',
  'js/bell.js',
  'js/achievements.js',
  'js/icons.js',
  'js/games/crossword.js',
  'js/games/mini.js',
  'js/games/midi.js',
  'js/games/inkling.js',
  'js/games/spokes.js',
  'js/games/quartets.js',
  'js/games/ramble.js',
  'js/games/quiz.js',
  'js/games/anagram.js',
  'js/games/conundrum.js',
  'js/games/crossings.js',
  'js/games/rebus-scene.js',
  'js/games/picture-play.js',
  'js/games/rebus.js',
  'js/games/iconic.js',
  'js/games/christmas.js',
  'js/festive.js',
  'icons/icon.svg',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'data/clues.json',
  'data/clues-mini.json',
  'data/quiz/bank.json',
  'data/rebus/bank.json',
  'data/iconic/bank.json',
  'data/words5.txt',
  'data/words.txt',
];
const GAMES = ['mini', 'midi', 'inkling', 'spokes', 'quartets', 'ramble', 'quiz', 'conundrum', 'crossings', 'rebus', 'iconic'];
const BASE = new URL('./', self.location).pathname; // /elevenses/
const MANIFEST_KEY = '__files__'; // the FILES a cache was filled from
const rel = (url) => new URL(url, self.location).pathname.slice(BASE.length) || 'index.html';

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      // The version this phone has now, if any: files that haven't changed are copied, not downloaded.
      let old = null;
      let had = {};
      for (const k of await caches.keys()) {
        if (k === VERSION || !k.startsWith('elevenses-')) continue;
        const c = await caches.open(k);
        const m = await c.match(MANIFEST_KEY);
        if (m || !old) {
          old = c; // prefer a complete earlier version (one with its list of files)
          had = m ? await m.json().catch(() => ({})) : {};
        }
      }
      const y = new Date().getFullYear();
      const core = [...SHELL, ...GAMES.map((g) => `data/${g}/${y}.json`)];
      const kept = old ? (await old.keys()).map((r) => rel(r.url)).filter((p) => p in FILES) : [];
      const todo = [...new Set([...core, ...kept])];
      await Promise.all(
        todo.map(async (p) => {
          if (old && had[p] && had[p] === FILES[p]) {
            const same = await old.match(p);
            if (same) return cache.put(p, same);
          }
          if (!core.includes(p)) return; // changed, and not needed offline: fetched when next used
          // A new version skips the browser's own cache, so it never installs an old file. The very first
          // install can use it: the page has just loaded these files.
          const res = await fetch(new Request(p, { cache: old ? 'reload' : 'default' })).catch(() => null);
          if (res?.ok) return cache.put(p, res);
          if (SHELL.includes(p)) throw new Error(`Couldn’t save ${p}`); // keep the old version instead
        }),
      );
      await cache.put(MANIFEST_KEY, new Response(JSON.stringify(FILES), { headers: { 'Content-Type': 'application/json' } }));
      self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k !== VERSION && k.startsWith('elevenses-')) await caches.delete(k);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (!VERSION.startsWith('elevenses-') || VERSION === 'elevenses-unstamped') return; // not stamped: leave it all to the network
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith(BASE)) return;
  const path = rel(url);
  if (e.request.mode === 'navigate' && path !== 'index.html') return; // only the app's own page
  if (!(path in FILES) && path !== 'index.html') return; // not one of ours: straight to the network
  e.respondWith(fromCache(e, path));
});

async function fromCache(e, path) {
  const cache = await caches.open(VERSION);
  const saved = await cache.match(path);
  if (saved) return saved;
  try {
    const res = await fetch(e.request);
    if (res.ok) e.waitUntil(cache.put(path, res.clone()));
    return res;
  } catch {
    return Response.error();
  }
}

/* ---------------- Morning notification ---------------- */
// Phones insist that every message shows something, even one that can't be read.
self.addEventListener('push', (e) => {
  let m = {};
  try {
    m = e.data.json();
  } catch {}
  e.waitUntil(
    self.registration.showNotification(m.title || 'Today’s puzzles are ready', {
      body: m.body || '',
      icon: `${BASE}icons/icon-192.png`,
      badge: `${BASE}icons/badge.png`,
      tag: 'elevenses-morning', // a new one replaces yesterday's rather than piling up
      renotify: true,
    }),
  );
});

// Tapped: go to today's puzzles, in the app if it's already open.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    (async () => {
      const open = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).find((c) => new URL(c.url).pathname.startsWith(BASE));
      if (!open) return self.clients.openWindow(BASE);
      await open.focus();
      open.postMessage({ to: 'today' });
    })(),
  );
});

// Phones change their push address now and then: pass on the new one, keeping the chosen hour.
self.addEventListener('pushsubscriptionchange', (e) => {
  e.waitUntil(
    (async () => {
      const applicationServerKey = e.oldSubscription?.options?.applicationServerKey;
      const sub = e.newSubscription ?? (applicationServerKey && (await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })));
      if (!sub) return; // the app sorts it out the next time it's opened
      await fetch(new URL('../api/bell', self.location), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op: 'on', sub: sub.toJSON(), old: e.oldSubscription?.endpoint, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      });
    })(),
  );
});
