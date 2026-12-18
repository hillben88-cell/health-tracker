// Preview: how the nine draft posts sit together on a profile (3:4 grid crops, newest top-left, first row pinned).
const { chromium } = require('playwright');
const fs = require('fs');
const T = __dirname + '/tiles/';
const tiles = fs.readdirSync(T).filter((f) => f.endsWith('.png')).sort();
const src = (f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
const avatar = src(require('path').join(__dirname, '../brand/profile-picture.png'));
(async () => {
  const b = await chromium.launch();
  // 1. The profile grid on a phone.
  const p = await b.newPage({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 3 });
  await p.setContent(`<!doctype html><html><head><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=block" rel="stylesheet"><style>
    body { margin: 0; font: 13px/1.35 Inter, sans-serif; color: #111; background: #fff; }
    .head { display: flex; gap: 18px; align-items: center; padding: 16px 16px 8px; }
    .av { width: 82px; height: 82px; border-radius: 50%; }
    .nums { display: flex; gap: 22px; text-align: center; } .nums b { display: block; font-size: 16px; }
    .bio { padding: 4px 16px 14px; } .bio b { display: block; } .bio a { color: #00376b; font-weight: 600; text-decoration: none; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 2px; }
    .cell { position: relative; aspect-ratio: 3 / 4; overflow: hidden; }
    .cell img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .pin { position: absolute; top: 5px; right: 6px; font-size: 12px; filter: drop-shadow(0 0 2px rgba(0,0,0,.6)); }
    .reel { position: absolute; top: 5px; right: 6px; color: #fff; font-size: 13px; text-shadow: 0 0 3px rgba(0,0,0,.6); }
  </style></head><body>
    <div class="head"><img class="av" src="${avatar}"><div class="nums"><div><b>9</b>posts</div><div><b>0</b>followers</div><div><b>0</b>following</div></div></div>
    <div class="bio"><b>Elevenses · Daily Puzzles</b>11 free British puzzles every day ☕🧩<br>Crosswords, word games, a pub quiz and picture puzzles. New at midnight.<br><a>elevenses-puzzles.vercel.app</a></div>
    <div class="grid">${tiles.map((f, i) => `<div class="cell"><img src="${src(T + f)}">${i < 3 ? '<span class="pin">📌</span>' : ''}${f.includes('reel') ? '<span class="reel">▶</span>' : ''}</div>`).join('')}</div>
  </body></html>`);
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
  await p.screenshot({ path: __dirname + '/grid-preview.png', fullPage: true });
  // 2. All nine posts full size, side by side, for checking the details.
  const q = await b.newPage({ viewport: { width: 1620, height: 700 }, deviceScaleFactor: 1 });
  await q.setContent(`<body style="margin:0;padding:10px;display:grid;grid-template-columns:repeat(3,1fr);gap:10px;background:#ddd">${tiles.map((f) => `<img src="${src(T + f)}" style="width:100%">`).join('')}</body>`);
  await q.screenshot({ path: __dirname + '/tiles-sheet.png', fullPage: true });
  await b.close();
})();
