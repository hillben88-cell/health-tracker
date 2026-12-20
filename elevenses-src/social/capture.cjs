// Screenshots of each game mid-play, from a week-old puzzle (no spoilers for today), at iPhone size.
const { chromium, devices } = require('playwright');
const OUT = __dirname + '/shots/';
const BASE = 'http://localhost:8790/elevenses/';
const DATE = process.argv[2] || '2026-12-11';
const ALL = ['mini', 'midi', 'inkling', 'spokes', 'quartets', 'ramble', 'quiz', 'conundrum', 'crossings', 'rebus', 'iconic'];
require('fs').mkdirSync(OUT, { recursive: true });

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 3 });
  await ctx.addInitScript((all) => {
    try {
      localStorage.setItem('elevenses.track.test', '1');
      localStorage.setItem('elevenses.browserNotice', '2099-01-01');
      localStorage.setItem('elevenses.sharePrompt', '2099-01-01');
      localStorage.setItem('elevenses.homeNotice2', '2099-01-01');
      all.forEach((g) => localStorage.setItem('elevenses.seen.' + g, '1'));
    } catch {}
  }, ALL);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(BASE);
  await page.waitForTimeout(1500);
  const shot = async (name) => { await page.waitForTimeout(500); await page.screenshot({ path: OUT + name + '.png' }); console.log('shot', name); };
  const data = (g) => page.evaluate(async ([g, d]) => {
    const f = await (await fetch(`data/${g}/${d.slice(0, 4)}.json`)).json();
    return f.days[Math.round((Date.parse(d) - Date.parse(f.first)) / 864e5)];
  }, [g, DATE]);
  const open = async (g, splash = false) => {
    await page.goto(BASE + `#play-${g}-${DATE}`);
    await page.waitForTimeout(800);
    if (splash) await shot(g + '-splash');
    const btn = await page.$('.splash .btn.primary');
    if (btn) await btn.click();
    await page.waitForTimeout(1000);
  };

  // Home screen (today, fresh player).
  await page.goto(BASE); await page.waitForTimeout(1200); await shot('home');

  // Quartets: one group found.
  await open('quartets');
  const q = await data('quartets');
  await shot('quartets-start');
  for (const w of q.g[0].m) await page.click(`.q-tile[data-w="${w.replace(/"/g, '\\"')}"]`);
  await page.click('.q-controls .btn.primary');
  await page.waitForTimeout(2400);
  await shot('quartets-one');

  // Inkling: four guesses, not yet solved, so both tile colours show.
  await open('inkling');
  for (const w of ['crane', 'pilot', 'shady', 'hurls']) { await page.keyboard.type(w); await page.keyboard.press('Enter'); await page.waitForTimeout(2600); }
  await shot('inkling');

  // Mini: top two rows filled in.
  await open('mini');
  const flat = await data('mini');
  const cells = await page.$$('.xw-cell');
  for (let i = 0; i < Math.min(10, cells.length); i++) { if (!/[a-z]/i.test(flat[i])) continue; await cells[i].click(); await page.keyboard.press(flat[i].toLowerCase()); }
  await shot('mini');

  // Spokes: ten words in.
  await open('spokes');
  const sp = await data('spokes');
  for (const w of sp.w.slice(0, 10)) { await page.keyboard.type(w); await page.keyboard.press('Enter'); await page.waitForTimeout(120); }
  await page.waitForTimeout(1500);
  await shot('spokes');

  // Ramble: two words traced.
  await open('ramble');
  const rb = await data('ramble');
  await shot('ramble-start');
  for (const path of rb.p.slice(0, 2)) {
    const pts = await page.evaluate((cl) => cl.map((i) => { const r = document.querySelector(`.rb-cell[data-i="${i}"]`).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }), path);
    await page.mouse.move(...pts[0]); await page.mouse.down();
    for (const p of pts.slice(1)) await page.mouse.move(p[0], p[1], { steps: 4 });
    await page.mouse.up(); await page.waitForTimeout(400);
  }
  await page.waitForTimeout(3000);
  await shot('ramble');

  // The rest: as they first appear.
  for (const g of ['quiz', 'conundrum', 'crossings', 'rebus', 'iconic', 'midi']) { await open(g, g === 'quiz'); await shot(g); }

  console.log('errors:', errors.length ? errors : 'none');
  await b.close();
})();
