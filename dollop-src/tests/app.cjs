// Walks through Dollop the way a cook would, on a phone-sized screen, and checks what it finds.
//   node dollop-src/tests/app.cjs [folder for screenshots]
// Needs Playwright with Chromium. Starts its own small web server.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const PUBLIC = path.resolve(__dirname, '..', '..', 'public', 'dollop');
const SHOTS = process.argv[2];
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const server = http.createServer((q, s) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(PUBLIC, p);
  if (!f.startsWith(PUBLIC) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': TYPES[f.split('.').pop()] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
});

let failed = 0;
const check = (name, ok, got) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  (got: ${JSON.stringify(got)})`}`); };

(async () => {
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const group = async (name, opts, fn) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce', ...opts });
    const page = await ctx.newPage();
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
    const open = async (hash = '/') => { await page.goto(`${base}#${hash}`); await page.waitForSelector('.screen > *'); };
    const shot = (n) => SHOTS && page.screenshot({ path: path.join(SHOTS, `${name}-${n}.png`) });
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('dollop:v1') || '{}'));
    try { await fn({ page, ctx, open, shot, saved }); } catch (e) { check(`${name}: finished`, false, e.message.split('\n')[0]); }
    check(`${name}: no errors`, !errors.length, errors.slice(0, 3));
    await ctx.close();
  };

  await Promise.all([
    group('browse', {}, async ({ page, open, shot }) => {
      await open();
      const first = await page.textContent('.feature h2');
      await page.click('[data-shuffle]');
      check('shuffle shows a different dish', (await page.textContent('.feature h2')) !== first, first);
      const ids = await page.$$eval('.home .rail .card, .home .feature', (l) => l.map((x) => x.dataset.id));
      check('no dish appears twice on Home', new Set(ids).size === ids.length, ids.filter((x, i) => ids.indexOf(x) !== i));
      await page.evaluate(() => scrollTo(0, 1500));
      await page.waitForTimeout(150);
      const y = await page.evaluate(() => scrollY);
      await page.locator('.home .rail-wrap .card-link').filter({ visible: true }).nth(12).click();
      await page.waitForSelector('.recipe');
      check('a recipe opens at the top', (await page.evaluate(() => scrollY)) === 0);
      await page.click('[data-back]');
      await page.waitForSelector('.home');
      check('Back returns to the same place', Math.abs((await page.evaluate(() => scrollY)) - y) < 30, await page.evaluate(() => scrollY));
      await open('/search');
      await page.fill('input[type=search]', 'gruyere');
      await page.waitForTimeout(200);
      check('search ignores accents', (await page.$$('.grid .card')).length > 2);
      await page.fill('input[type=search]', 'eggplant');
      await page.waitForTimeout(200);
      check('search knows other names', (await page.textContent('.found')).includes('recipes'), await page.textContent('.found'));
      await page.fill('input[type=search]', 'zzzz');
      await page.waitForTimeout(200);
      check('says so when nothing matches', (await page.textContent('.found')).includes('Nothing'));
      await page.click('[data-reset]');
      await page.click('[data-filter]');
      await page.click('.sheet [data-g=time][data-k="30"]');
      await page.click('.sheet [data-g=needs][data-k=gluten]');
      await page.click('.sheet [data-sort=protein]');
      const label = await page.textContent('[data-done]');
      await shot('filters');
      await page.click('[data-done]');
      await page.waitForTimeout(400);
      check('the filter button counts right', label.replace(/\D/g, '') === (await page.textContent('.found')).replace(/\D/g, ''), label);
      const p = await page.$$eval('.grid .meta', (l) => l.map((x) => +/(\d+)g/.exec(x.textContent)[1]));
      check('sorted by protein', p.every((v, i) => !i || v <= p[i - 1]), p);
      await page.reload();
      await page.waitForSelector('.found');
      check('filters survive a reload', (await page.textContent('[data-filter-label]')) === 'Filter (3)', await page.textContent('[data-filter-label]'));
    }),

    group('recipe', {}, async ({ page, open, saved, shot }) => {
      await open('/r/boeuf-bourguignon');
      const amt = () => page.textContent('.ings li:first-child .amt');
      check('amounts as written', (await amt()) === '1.3kg', await amt());
      for (let i = 0; i < 3; i++) await page.click('[data-step="-1"]');
      check('amounts scale down', (await amt()) === '650g', await amt());
      await page.click('#tab-m');
      check('the method scales too', (await page.textContent('.method')).includes('380ml wine'), (await page.textContent('.method li')).slice(0, 60));
      const why = () => page.$eval('.why', (d) => [d.open, d.querySelector('p').checkVisibility()].join());
      check('a why starts as just its question', (await why()) === 'false,false', await why());
      await page.click('.why summary');
      await page.click('#tab-i');
      await page.click('[data-step="1"]');
      await page.click('[data-step="-1"]');
      await page.click('#tab-m');
      check('it opens on a tap and stays open when portions change', (await why()) === 'true,true', await why());
      check('no more than three to a recipe', (await page.$$('.why')).length === 3);
      await page.reload();
      await page.waitForSelector('.recipe');
      check('serving size is remembered', (await page.textContent('.stepper output')) === '3');
      await page.click('.nav [data-save]');
      check('saved', Boolean((await saved()).saved['boeuf-bourguignon']));
      await page.fill('textarea', 'Less salt <b>next</b> time');
      await page.click('[data-shop]');
      check('added to the list for 3', (await saved()).shop.recipes[0].serves === 3, (await saved()).shop);
      await page.click('[data-plan]');
      await shot('plan-sheet');
      await page.click('.day-pick button:nth-child(2)');
      check('planned', Object.values((await saved()).plan)[0]?.[0].id === 'boeuf-bourguignon', (await saved()).plan);
      await open('/saved');
      check('shows in Yours', (await page.$$('.grid .card')).length === 1);
      await open('/r/boeuf-bourguignon');
      check('notes are kept, as plain text', (await page.inputValue('textarea')) === 'Less salt <b>next</b> time');
      await open('/r/nope');
      check('an unknown recipe says so', (await page.textContent('.empty')).includes('isn’t here'));
    }),

    group('cook', {}, async ({ page, open, saved, shot }) => {
      await open('/r/rogan-josh');
      await page.click('.cta a');
      await page.waitForSelector('.cook');
      await page.click('.ings li:first-child button');
      check('ticks an ingredient', (await page.getAttribute('.ings li:first-child button', 'aria-pressed')) === 'true');
      const steps = (await page.$$('.dots i')).length - 2;
      for (let i = 0; i < 5; i++) await page.click('footer .grow');
      check('on step 5', (await page.textContent('.num')).startsWith('5'), await page.textContent('.num'));
      check('cook mode explains the step', (await page.textContent('.slide .heads-up')).includes('collagen'));
      await page.click('[data-time]');
      await page.waitForSelector('.timer');
      check('a 2 hour timer starts', /^(2:00:00|1:59:5\d)$/.test(await page.textContent('.timer .time')), await page.textContent('.timer .time'));
      await page.click('.timer [data-t=more]');
      check('adds a minute', /^2:0/.test(await page.textContent('.timer .time')), await page.textContent('.timer .time'));
      await page.click('.timer [data-t=hold]');
      const held = await page.textContent('.timer .time');
      await page.waitForTimeout(1300);
      check('pauses', held === (await page.textContent('.timer .time')));
      await shot('timer');
      await page.click('[data-go="-1"]');
      await page.click('.timer a');
      check('a timer takes you to its step', (await page.textContent('.num')).startsWith('5'), await page.textContent('.num'));
      await page.reload();
      await page.waitForSelector('.cook');
      check('timer and step survive a reload', (await page.textContent('.num')).startsWith('5') && (await page.$$('.timer')).length === 1);
      await page.evaluate(() => { const s = JSON.parse(localStorage['dollop:v1']); s.timers[0].end = Date.now() + 900; localStorage['dollop:v1'] = JSON.stringify(s); });
      await page.reload();
      await page.waitForSelector('.timer.rung', { timeout: 4000 });
      check('rings when it’s up', (await page.textContent('.timer .what')).includes('up'));
      await page.click('.timer [data-t=stop]');
      check('dismissed', (await page.$$('.timer')).length === 0);
      for (let i = 0; i < steps - 4; i++) await page.click('footer .grow');
      check('finish screen', (await page.textContent('.end h1')) === 'That’s dinner.', await page.textContent('[data-stage]'));
      await page.click('[data-cooked]');
      await page.click('footer .grow');
      await page.waitForSelector('.recipe');
      check('counted as cooked', (await saved()).cooked['rogan-josh']?.length === 1);
      check('the recipe says so', (await page.textContent('.notes')).includes('once'));
      check('Back from here goes Home, not round again', await page.evaluate(() => history.state.depth <= 1));
    }),

    group('plan-shop', {}, async ({ page, open, saved, shot }) => {
      await open('/plan');
      await page.click('[aria-label="Week after"]');
      check('moves to next week', (await page.textContent('.page-title')) === 'Next week');
      await page.click('[data-fill]');
      const plan = (await saved()).plan;
      const ids = Object.values(plan).flat().map((p) => p.id);
      check('fills seven days, no repeats', ids.length === 7 && new Set(ids).size === 7, ids);
      await shot('week');
      await page.click('[data-shop]');
      check('the whole week goes on the list', (await saved()).shop.recipes.length === 7);
      await page.click('.day:first-child [data-remove]');
      check('removes a meal', (await page.$$('.meal')).length === 6);
      await page.click('#toast button');
      check('and undoes it', (await page.$$('.meal')).length === 7);
      await page.click('.day:first-child [data-add]');
      await page.fill('.sheet input', 'tiramisu');
      await page.click('.sheet [data-pick=tiramisu]');
      check('adds a second meal to a day', (await page.$$('.day:first-child .meal')).length === 2);
      await page.click('[data-tab=shop]');
      await page.waitForSelector('.shop');
      const rows = (await page.$$('.shop [data-key]')).length;
      const aisles = await page.$$eval('.shop .aisle h2', (l) => l.map((x) => x.textContent));
      check('everything sits in its own aisle', aisles.includes('Herbs & spices') && !aisles.some((a) => /already/i.test(a)), aisles);
      await page.click('.shop .aisle li:first-child button');
      check('ticking brings the count down', (await page.textContent('.progress b')) === String(rows - 1), await page.textContent('.progress b'));
      await page.fill('.adder input', 'Kitchen roll');
      await page.press('.adder input', 'Enter');
      check('adds something of your own', (await page.textContent('.shop')).includes('Kitchen roll'));
      check('ticks are kept', (await page.$$('.shop [aria-pressed=true]')).length === 1);
      await shot('shop');
      await page.click('[data-empty]');
      check('empties', (await page.textContent('.shop')).includes('Nothing to buy'));
      await page.click('#toast button');
      check('and brings it back', (await page.$$('.shop [data-key]')).length === rows + 1);
    }),

    group('awake', {}, async ({ page, open }) => {
      // Stands in for an iPhone: refuses to stay on until the screen has been touched, and lets go when the app is hidden.
      await page.addInitScript(() => {
        const held = new Set();
        let touched = false;
        window.lit = () => held.size;
        addEventListener('touchend', () => { touched = true; }, true);
        const lock = () => { const l = { released: false, release: async () => { l.released = true; held.delete(l); } }; held.add(l); return l; };
        Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { await new Promise((ok) => setTimeout(ok, 20)); if (!touched) throw new DOMException('Permission was denied', 'NotAllowedError'); return lock(); } } });
        window.hide = (on) => { Object.defineProperty(document, 'visibilityState', { value: on ? 'hidden' : 'visible', configurable: true }); if (on) for (const l of [...held]) l.release(); document.dispatchEvent(new Event('visibilitychange')); };
      });
      const lit = async () => { await page.waitForTimeout(250); return page.evaluate(() => window.lit()); };
      await open('/r/rogan-josh');
      await page.tap('[data-ing]');
      check('the screen can sleep on the ingredients', (await lit()) === 0, await lit());
      await page.tap('#tab-m');
      check('the method keeps it on', (await lit()) === 1, await lit());
      await page.tap('#tab-i');
      check('checking an amount doesn’t undo that', (await lit()) === 1, await lit());
      await page.evaluate(() => window.hide(true));
      check('let go when the app is hidden', (await lit()) === 0, await lit());
      await page.evaluate(() => window.hide(false));
      check('and back on when it returns', (await lit()) === 1, await lit());
      await page.tap('.cta a');
      await page.waitForSelector('.cook');
      check('cook mode keeps it on, once', (await lit()) === 1, await lit());
      await page.reload();
      await page.waitForSelector('.cook');
      check('refused before a touch', (await lit()) === 0, await lit());
      await page.tap('.slide');
      check('so the first touch turns it on', (await lit()) === 1, await lit());
      while ((await page.textContent('footer .grow')) !== 'Finish') await page.tap('footer .grow');
      check('it can sleep once dinner’s done', (await lit()) === 0, await lit());
      await page.tap('.back');
      check('and stays on again going back a step', (await lit()) === 1, await lit());
      await page.tap('[data-leave]');
      await page.waitForSelector('.recipe');
      check('leaving lets it sleep', (await lit()) === 0, await lit());
    }),

    group('offline', { serviceWorkers: 'allow' }, async ({ page, ctx, open }) => {
      await open();
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.waitForFunction(() => navigator.serviceWorker.controller);
      await page.evaluate(() => navigator.serviceWorker.controller.postMessage('pictures'));
      const count = () => page.evaluate(async () => { const c = await caches.open((await caches.keys())[0]); return (await c.keys()).filter((r) => r.url.includes('/thumb/')).length; });
      const want = fs.readdirSync(path.join(PUBLIC, 'img/thumb')).length;
      for (let i = 0; i < 60 && (await count()) < want; i++) await page.waitForTimeout(250);
      check('every small picture is saved', (await count()) === want, `${await count()} of ${want}`);
      await ctx.setOffline(true);
      await page.reload();
      await page.waitForSelector('.home');
      check('opens with no signal', true);
      await page.goto(`${base}#/r/moussaka`);
      await page.waitForSelector('.recipe');
      await page.waitForTimeout(300);
      check('a recipe never opened before has its picture', await page.$eval('.hero img', (i) => i.complete && i.naturalWidth > 0));
    }),

    ...[[320, 'small phone'], [768, 'tablet'], [1280, 'laptop']].map(([width, name]) =>
      group(name, { viewport: { width, height: 800 }, isMobile: width < 700 }, async ({ page, open, shot }) => {
        for (const h of ['/', '/search', '/c/curry', '/r/lamb-shoulder-anchovy', '/cook/lamb-shoulder-anchovy?step=2', '/plan', '/shop', '/saved']) {
          await open(h);
          const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
          check(`${name} ${h} fits`, wide <= 0, wide);
          await shot(h.replace(/\W+/g, '_'));
        }
      }),
    ),
  ]);
  await browser.close();
  server.close();
  console.log(failed ? `\n${failed} FAILED` : '\nAll passed');
  process.exit(failed ? 1 : 0);
})();
