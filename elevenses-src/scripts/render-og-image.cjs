// Render public/elevenses/og-image.png, the link preview card (1200x630), from the app's own logo, icons and colours.
// Needs Playwright and the app served at localhost:8790 (any static server on public/ will do): node elevenses-src/scripts/render-og-image.cjs
const { chromium } = require('playwright');
const OUT = process.argv[2] || require('path').resolve(__dirname, '../../public/elevenses/og-image.png');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, colorScheme: 'light' });
  await p.goto('http://localhost:8790/elevenses/');
  await p.waitForTimeout(500);
  await p.evaluate(async () => {
    const { LOGO, GAME_ICONS } = await import('./js/icons.js');
    const order = ['mini', 'midi', 'inkling', 'spokes', 'quartets', 'ramble', 'quiz', 'conundrum', 'crossings', 'rebus', 'iconic'];
    document.head.insertAdjacentHTML('beforeend', `
      <link rel="preconnect" href="https://fonts.googleapis.com">
      <link href="https://fonts.googleapis.com/css2?family=Source+Serif+4:opsz,wght@8..60,600;8..60,700&family=Inter:wght@500;600;700&display=block" rel="stylesheet">
      <style>
        html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: var(--bg); }
        .og { position: relative; box-sizing: border-box; width: 1200px; height: 630px; padding: 64px 0 0 72px; font-family: Inter, var(--sans); color: var(--ink); }
        .og::after { content: ''; position: absolute; inset: auto 0 0 0; height: 14px;
          background: linear-gradient(90deg, ${order.map((g, i) => `var(--${g}) ${(i * 100 / 11).toFixed(2)}% ${((i + 1) * 100 / 11).toFixed(2)}%`).join(', ')}); }
        .og-brand { display: flex; align-items: center; gap: 18px; }
        .og-brand svg { width: 92px; height: 92px; }
        .og-word { font: 700 84px/1 'Source Serif 4', var(--serif); letter-spacing: -0.02em; color: var(--brand); }
        .og-tag { margin: 44px 0 0; max-width: 560px; font: 700 54px/1.08 'Source Serif 4', var(--serif); letter-spacing: -0.015em; color: var(--ink); }
        .og-sub { margin: 22px 0 0; max-width: 540px; font: 500 25px/1.4 Inter, var(--sans); color: var(--ink-2); }
        .og-pill { position: absolute; left: 72px; bottom: 58px; display: inline-flex; align-items: center; gap: 12px; padding: 13px 24px;
          border-radius: 999px; background: var(--brand); color: #fff; font: 600 23px/1 Inter, var(--sans); }
        .og-grid { position: absolute; right: 60px; top: 308px; transform: translateY(-50%); width: 500px; display: flex; flex-wrap: wrap; justify-content: center; gap: 16px; }
        .og-tile { width: 113px; height: 113px; border-radius: 26px; background: var(--tint); display: grid; place-items: center; }
        .og-tile .card-icon { width: 72px; height: 72px; }
      </style>`);
    document.body.className = '';
    document.body.innerHTML = `
      <div class="og">
        <div class="og-brand">${LOGO}<span class="og-word">Elevenses</span></div>
        <p class="og-tag">11 free British puzzles, every&nbsp;day</p>
        <p class="og-sub">Crosswords, word games, a pub quiz and picture puzzles. Nothing to sign up for.</p>
        <div class="og-pill">New puzzles every day at midnight</div>
        <div class="og-grid">${order.map((g) => `<div class="og-tile" style="--accent: var(--${g}); --tint: var(--${g}-tint)"><div class="card-icon">${GAME_ICONS[g]}</div></div>`).join('')}</div>
      </div>`;
    await document.fonts.ready;
  });
  await p.waitForTimeout(1500);
  await p.screenshot({ path: OUT, type: OUT.endsWith('.jpg') ? 'jpeg' : 'png', ...(OUT.endsWith('.jpg') ? { quality: 90 } : {}) });
  console.log('wrote', OUT, require('fs').statSync(OUT).size, 'bytes');
  await b.close();
})();
