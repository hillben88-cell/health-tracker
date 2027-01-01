// Walks through Dollop the way a cook would, on a phone-sized screen, and checks what it finds.
//   node dollop-src/tests/app.cjs [folder for screenshots]
//   ONLY=sync,account node dollop-src/tests/app.cjs     just those groups
// Needs Playwright with Chromium. Starts its own small web server.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { pathToFileURL } = require('url');
const database = require('./database.cjs');

const PUBLIC = path.resolve(__dirname, '..', '..', 'public', 'dollop');
const SHOTS = process.argv[2];
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const api = {}; // the two small server functions, run here as Vercel would run them
const server = http.createServer(async (q, s) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (p === '/api/sync') {
    let body = '';
    for await (const c of q) body += c;
    const r = await api.sync.POST(new Request('http://localhost/api/sync', { method: 'POST', body, headers: { 'sec-fetch-site': q.headers['sec-fetch-site'] } }));
    s.writeHead(r.status, { 'Content-Type': 'application/json' });
    return s.end(await r.text());
  }
  if (p === '/api/import') { s.writeHead(200, { 'Content-Type': 'application/json' }); return s.end(JSON.stringify({ recipe: api.link.findRecipe(PAGE) })); }
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(PUBLIC, p);
  if (!f.startsWith(PUBLIC) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': TYPES[f.split('.').pop()] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
});

// What a recipe website looks like underneath.
const PAGE = `<html><script type="application/ld+json">${JSON.stringify({ '@graph': [{ '@type': 'WebPage' }, { '@type': 'Recipe', name: 'Pea &amp; Ham Soup', recipeYield: '6 servings', prepTime: 'PT15M', cookTime: 'PT1H30M', recipeIngredient: ['500g/1lb 2oz split peas', '1 ham hock', '2 onions finely chopped'], recipeInstructions: [{ '@type': 'HowToStep', text: 'Simmer it all.' }], nutrition: { calories: '410 calories', proteinContent: '32g' } }] })}</script></html>`;
const PASTE = `Nan's Chicken Stew
A proper Sunday stew that gets better the next day.
Serves 6
Prep: 20 mins
Cook: 1 hr 30 mins

Ingredients
1.5kg chicken thighs, skin on
2 onions, sliced
400ml/14fl oz chicken stock
For the dumplings:
200g self-raising flour

Method
1. Brown the chicken in a hot pan for 10 minutes.
2. Add the onions, then pour in the 400ml stock.
3. Simmer for 1 hour.`;

let failed = 0;
const check = (name, ok, got) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  (got: ${JSON.stringify(got)})`}`); };

(async () => {
  const base2 = await database.start();
  for (const [k, file] of [['sync', '../api/dollop-sync.mjs'], ['link', 'api/import.mjs']]) api[k] = await import(pathToFileURL(path.join(PUBLIC, file)));
  const passedOn = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'vercel.json'), 'utf8')).rewrites.find((r) => r.source === '/api/sync')?.destination ?? '';
  check('syncing is passed on to a function that exists', passedOn.startsWith('https://') && fs.existsSync(path.join(PUBLIC, '..', `${new URL(passedOn).pathname}.mjs`)) && !fs.existsSync(path.join(PUBLIC, 'api', 'sync.mjs')), passedOn);
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const only = process.env.ONLY?.split(','); // ONLY=plan-shop,sync runs just those groups
  const group = async (name, { started = true, ...opts }, fn) => {
    if (only && !only.includes(name)) return;
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce', ...opts });
    if (started) await ctx.addInitScript(() => { try { sessionStorage.dollopStarted = 1; } catch {} }); // skip the start screen, except where it's what's being checked
    const page = await ctx.newPage();
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
    const open = async (hash = '/') => { await page.goto(`${base}#${hash}`); await page.waitForSelector('.screen > *'); };
    const shot = (n) => SHOTS && page.screenshot({ path: path.join(SHOTS, `${name}-${n}.png`) });
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('dollop:v1') || '{}'));
    try { await fn({ page, ctx, open, shot, saved }); } catch (e) { check(`${name}: finished`, false, e.message.split('\n').slice(0, 4).join(' ')); }
    check(`${name}: no errors`, !errors.length, errors.slice(0, 3));
    await ctx.close();
  };

  await Promise.all([
    group('browse', {}, async ({ page, open, shot }) => {
      await open();
      check('the logo is on Home and read out as Dollop', (await page.$$eval('.wordmark svg path', (l) => l.length)) === 6 && (await page.getAttribute('.wordmark', 'aria-label')) === 'Dollop');
      const icons = await page.evaluate(async () => {
        const m = await (await fetch('manifest.webmanifest')).json();
        const all = [...m.icons, ...[...document.querySelectorAll('link[rel*="icon"]')].map((l) => ({ src: l.getAttribute('href'), sizes: /\d+/.exec(l.getAttribute('href'))[0] }))];
        return Promise.all(all.map(async (i) => { const g = new Image(); g.src = i.src; await g.decode().catch(() => {}); return g.naturalWidth === parseInt(i.sizes) ? '' : i.src; }));
      });
      check('every app icon is there at the right size', icons.length === 5 && !icons.some(Boolean), icons);
      const stack = () => page.$$eval('.deck > *', (l) => l.map((x) => x.style.getPropertyValue('--bg')));
      check('tonight’s dish sits on two others, each a different colour', new Set(await stack()).size === 3, await stack());
      const usual = page.viewportSize();
      const wide = [];
      for (const width of [320, 390, 440, 820]) { await page.setViewportSize({ width, height: 800 }); wide.push(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)); }
      await page.setViewportSize(usual);
      check('nothing makes Home scroll sideways', wide.every((w) => w <= 0), wide);
      const first = await page.textContent('.feature h2');
      await page.click('[data-shuffle]');
      check('shuffle shows a different dish', (await page.textContent('.feature h2')) !== first, first);
      const ids = await page.$$eval('.home .rail .card, .home .feature', (l) => l.map((x) => x.dataset.id));
      const lost = await page.evaluate(async () => { const { COLLECTIONS } = await import(new URL('js/collections.js', location.href)); return Object.entries(COLLECTIONS).filter(([k, c]) => c.list().length < (k === 'everyday' ? 1 : 8) || !c.list().some((r) => r.id === c.cover)).map(([k]) => k); });
      check('every collection has plenty in it, its cover included', !lost.length, lost);
      const heads = await page.evaluate(async () => {
        const { COLLECTIONS } = await import(new URL('js/collections.js', location.href)); const { SKILLS } = await import(new URL('js/data.js', location.href)); const { cuisines } = await import(new URL('js/views/home.js', location.href));
        const all = [...Object.values(COLLECTIONS), ...Object.values(SKILLS)].map((c) => `img/cut/${c.cover}.webp`).concat([...String(cuisines(2)).matchAll(/src="([^"]+)"/g)].map((m) => m[1]));
        const found = await Promise.all(all.map(async (u) => u.startsWith('img/cut/') && (await fetch(u, { method: 'HEAD' })).ok)); return { n: all.length, bad: all.filter((_, i) => !found[i]) };
      });
      check('every collection, skill and place heading is a real cut-out photo', heads.n > 45 && !heads.bad.length, heads);
      check('Home has a tile for the plant-based ones', Boolean(await page.$('.home .tile[href="#/c/plants"]')));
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

    group('free from', {}, async ({ page, open, shot }) => {
      const data = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'data', 'recipes.json'), 'utf8'));
      const recipes = [...data.recipes, ...data.versions];
      // A second opinion on allergens.json: plain words that must never turn up in the ingredients of a recipe the filter shows.
      const never = {
        gluten: /(?<!gram.*|rice )\bflour|bread|pasta|spaghetti|soy sauce|barley|couscous|\boats?\b/i, milk: /(?<!nut |cocoa |almond |plant-based )butter(?! bean|nut)|(?<!coconut |almond |oat )milk|cheese|(?<!coconut )yoghurt|(?<!coconut |soya )cream(?!ed coconut)|parmesan|feta|ghee/i, lactose: /(?<!nut |cocoa |almond |plant-based )butter(?! bean|nut)|(?<!coconut |almond |oat )milk|(?<!hard )cheese|(?<!coconut )yoghurt|(?<!coconut |soya )cream(?!ed coconut)|feta|ghee|mozzarella|halloumi|paneer|ricotta|mascarpone/i, eggs: /\beggs?\b|(?<!vegan )mayo|aioli|quorn/i,
        nuts: /almond|hazelnut|walnut|pistachio|cashew|pine nut|amarett/i, peanuts: /peanut|groundnut/i, sesame: /sesame|tahini|hoisin/i, soya: /\bsoy|tofu|miso\b|edamame|hoisin/i, fish: /\bfish\b|salmon|\bcod\b|haddock|anchov|tuna|mackerel|sardine|\bbass\b|worcester/i, crustaceans: /prawn|shrimp|\bcrab/i, molluscs: /mussel|clam|squid|oyster sauce/i,
        celery: /celer|stock\b/i, mustard: /mustard|mayo/i, sulphites: /\bwine\b(?! vinegar)|sherry|dried apricot/i, onion: /onion|shallot|\bleek|\bchive|kimchi|(?:red|green|massaman) curry paste/i, tomato: /salsa fresca|tomato salad/i, strawberry: /strawberr|mixed berries/i, pineapple: /pineapple/i,
      };
      const missed = Object.entries(never).flatMap(([k, re]) => recipes.filter((x) => !x.contains[k]).flatMap((x) => x.ingredients.filter((i) => re.test(i[2]) && !(k === 'gluten' && /corn tortilla|gluten/.test(i[2])) && !/shaoxing/i.test(i[2] + k.replace('sulphites', ''))).map((i) => `${k}: ${x.id} (${i[2]})`)));
      check('nothing slips past the free from filter', !missed.length, missed.slice(0, 6));
      check('raw tomato knows raw from cooked', ['gazpacho', 'panzanella', 'fattoush-halloumi', 'raita-kachumber', 'vongole'].every((id) => recipes.find((x) => x.id === id).contains.tomato) && ['lasagne', 'ratatouille', 'butter-chicken', 'kleftiko'].every((id) => !recipes.find((x) => x.id === id).contains.tomato));
      await open('/search');
      await page.click('[data-filter]');
      for (const k of ['tomato', 'strawberry', 'pineapple']) await page.click(`.sheet [data-g=free][data-k=${k}]`);
      const label = await page.textContent('[data-done]');
      await shot('free-from');
      await page.click('[data-done]');
      await page.waitForTimeout(400);
      const want = new Set(recipes.filter((x) => !x.contains.tomato && !x.contains.strawberry && !x.contains.pineapple).map((x) => x.of ?? x.id)).size;
      check('free from hides the right recipes', label === `Show ${want} recipes`, [label, want]);
      check('and says what it left out', (await page.textContent('.found')) === `${want} recipes, without raw tomato, strawberries or pineapple`, await page.textContent('.found'));
      await page.fill('input[type=search]', 'gazpacho');
      await page.waitForTimeout(250);
      check('searching by name still respects it', !(await page.$('.grid a[href*="gazpacho"]')));
      await open('/r/gazpacho');
      const hard = recipes.filter((x) => x.contains.milk && !x.contains.lactose);
      check('lactose lets mature hard cheese through, and nothing else with milk', hard.length > 8 && hard.every((x) => x.contains.milk.split(', ').every((f) => /Parmesan|Pecorino|Cheddar|Gruyère|Manchego|Kefalotyri|hard cheese/.test(f))), hard.map((x) => `${x.id}: ${x.contains.milk}`));
      check('every recipe without lactose says so, and swaps are sentences', recipes.every((x) => (x.swaps[3] === 'free') === !x.contains.lactose && /^$|^free$|[.]$/.test(x.swaps[3])));
      check('a recipe says what it contains', /Raw tomato\s*very ripe tomatoes/.test(await page.textContent('.contains')), await page.textContent('.contains').catch(() => 'missing'));
      await open('/r/butter-chicken');
      check('milk and lactose share a line when they’re the same', /Milk and lactose\s*Greek yoghurt, butter, double cream/.test(await page.textContent('.contains')) && !/Lactose\s*Greek/.test(await page.textContent('.contains')), await page.textContent('.contains'));
      check('and says how to make it lactose free', /Lactose free\?\s*Use lactose-free or plant-based yoghurt, butter and cream\./.test(await page.textContent('.swaps')), await page.textContent('.swaps'));
      await open('/r/carbonara');
      check('a hard cheese has milk but no lactose', /Milk\s*P/.test(await page.textContent('.contains')) && !(await page.textContent('.contains')).includes('actose') && /Lactose free\?\s*Yes, as it/.test(await page.textContent('.swaps')));
      await open('/search?free=lactose');
      await page.waitForSelector('.card');
      const free = new Set(recipes.filter((x) => !x.contains.lactose).map((x) => x.of ?? x.id)).size;
      check('Search can leave out lactose', (await page.textContent('.found')) === `${free} recipes, without lactose`, [await page.textContent('.found'), free]);
      const noOnion = recipes.filter((x) => x.swaps[1]);
      check('an onion note is a sentence, and only a recipe without any says so', recipes.every((x) => /^$|^free$|[.]$/.test(x.swaps[1]) && !(x.contains.onion && /^free$|^None is/.test(x.swaps[1]))) && ['doro-wat', 'imam-bayildi', 'onion-bhaji', 'soupe-a-loignon'].every((id) => !noOnion.some((x) => x.id === id)));
      await open('/search');
      await page.click('[data-filter]');
      await page.click('.sheet [data-g=free][data-k=onion]');
      await shot('free-from-onion');
      await page.click('[data-done]');
      await page.waitForTimeout(400);
      check('onion shows recipes with none, or that say how to leave it out', (await page.textContent('.found')) === `${new Set(noOnion.map((x) => x.of ?? x.id)).size} recipes, without onion`, await page.textContent('.found'));
      const cards = await page.$$eval('.grid .card', (l) => l.map((c) => [c.dataset.id, c.querySelector('.meta').textContent]));
      check('and the card says when there’s some to leave out', cards.length > 10 && cards.every(([id, m]) => /onion/.test(m) === Boolean(recipes.find((x) => x.id === id).contains.onion)), cards.slice(0, 8));
      await shot('free-from-onion-cards');
      await open('/search?free=onion&q=onion bhaji');
      await page.waitForTimeout(300);
      check('but not one that’s all onion', !(await page.$('.grid a[href="#/r/onion-bhaji"]')));
      await open('/r/sausage-lentils-grapes');
      check('the recipe says how to leave the onion out', /Onion\s*onion/.test(await page.textContent('.contains')) && /Without onion\?\s*Leave the onion out/.test(await page.textContent('.swaps')), await page.textContent('.swaps'));
      await open('/search?needs=lactose');
      await page.waitForSelector('.card');
      check('and find what’s fine with a swap', parseInt(await page.textContent('[data-count]'), 10) > free, await page.textContent('[data-count]'));
    }),

    group('versions', {}, async ({ page, open, saved, shot }) => {
      const kinds = () => page.$$eval('.kinds a', (l) => l.map((a) => a.firstChild.textContent.trim()));
      const names = () => page.$$eval('.grid .card h3', (l) => l.map((x) => x.textContent));
      await open('/r/paneer-ruby');
      check('a curry offers other things to make it with', (await kinds()).join() === 'Paneer,Chicken,Lamb,Quorn,Cauliflower,Tofu', await kinds());
      await page.click('[data-n] [data-step="1"]');
      await page.fill('.notes textarea', 'More chilli');
      await page.click('#tab-m');
      const depth = await page.evaluate(() => history.length);
      await page.click('.kinds a[href$="--tofu"]');
      await page.waitForFunction(() => document.querySelector('.title h1')?.textContent === 'Tofu Ruby');
      const all = await page.textContent('.recipe');
      check('the tofu one has no paneer, butter or double cream in it', /tofu/i.test(all) && !/paneer(?!Chicken)|double cream|[^-]\bghee/i.test(await page.textContent('.panes')), await page.textContent('[data-ings]'));
      check('it stays on the method, with the same number of portions and notes', (await page.getAttribute('#tab-m', 'aria-selected')) === 'true' && (await page.textContent('[data-n] output')) === '5' && (await page.inputValue('.notes textarea')) === 'More chilli');
      check('swapping doesn’t add a step to Back', (await page.evaluate(() => history.length)) === depth);
      check('the vegan one says so', (await page.textContent('.kinds [aria-current]')).includes('vegan'));
      check('it doesn’t contain milk', !(await page.textContent('.contains')).includes('Milk'));
      await shot('tofu');
      await page.click('[data-shop]');
      await page.waitForTimeout(100);
      check('it shops as the tofu one', (await saved()).shop.recipes[0].id === 'paneer-ruby--tofu');
      await open('/shop');
      check('with tofu on the list', /tofu/i.test(await page.textContent('.shop')) && !/paneer/i.test(await page.textContent('.shop [data-list], .shop').then((t) => t.replace(/Paneer Ruby/g, ''))));
      await open('/cook/paneer-ruby--tofu');
      check('and cooks as the tofu one', /tofu/i.test(await page.textContent('.screen')));
      await open('/search?q=ruby');
      check('one card for each dish', (await names()).filter((n) => /Ruby/.test(n)).join() === 'Paneer Ruby', await names());
      await open('/search?q=chicken%20korma');
      check('naming the meat finds that version', (await names())[0] === 'Chicken Korma', (await names()).slice(0, 3));
      const found = [];
      for (const q of ['ruby', 'korma', 'madras']) { await open(`/search?diet=plant&q=${q}`); found.push(...(await names())); }
      check('the plant-based filter finds the tofu versions', ['Tofu Ruby', 'Tofu Korma', 'Tofu Madras'].every((n) => found.includes(n)) && !found.includes('Paneer Ruby'), found);
      await open('/search?diet=vegetarian&q=madras');
      check('and the vegetarian one finds the paneer version', (await names()).includes('Paneer Madras'), await names());
      await open('/r/saag-paneer');
      check('a curry that’s about one thing stays as it is', !(await page.$('.kinds')));
      const odd = await page.evaluate(async () => {
        const d = await (await fetch('data/recipes.json')).json();
        const base = new Map(d.recipes.map((r) => [r.id, r]));
        return d.versions.filter((v) => !base.get(v.of)?.uses || !v.uses || v.id !== `${v.of}--${v.id.split('--')[1]}` || (v.diet.includes('plant-based') && (v.contains.milk || v.contains.eggs || v.contains.fish || v.contains.crustaceans)) || (/chicken|lamb|beef/i.test(v.uses) && v.diet.includes('vegetarian'))).map((v) => v.id);
      });
      check('every version belongs to a recipe and is labelled right', !odd.length, odd);
    }),

    group('nutrition', {}, async ({ page, open, shot }) => {
      await open('/r/paneer-ruby');
      check('macros are at the top, without calories', (await page.$$eval('.macros dt', (l) => l.map((x) => x.textContent))).join() === 'protein,carbs,fat,fibre');
      check('the rest is folded away', !(await page.locator('.nutrition table').first().isVisible()) && !/kcal|calorie/i.test(await page.evaluate(() => document.querySelector('.screen').innerText)));
      await page.click('.nutrition summary');
      const t = await page.innerText('.nutrition');
      check('opening it shows vitamins and minerals, with energy in the small print', ['Iron', 'Calcium', 'Vitamin C', 'Vitamin B12', 'Folate', 'Salt', 'of which saturates'].every((x) => t.includes(x)) && /Energy: about \d+ kcal\.$/.test(t.trim()), t.slice(-120));
      await shot('open');
      const seen = [];
      for (const h of ['/', '/search', '/plan', '/c/light', '/c/protein', '/together', '/skills']) { await open(h); if (/kcal|calorie/i.test(await page.evaluate(() => document.body.innerText))) seen.push(h); }
      await open('/search');
      await page.click('[data-filter]');
      check('no calories anywhere else, the filters included', !seen.length && !/kcal|calorie/i.test(await page.innerText('.sheet')), seen);
      const odd = await page.evaluate(async () => {
        const d = await (await fetch('data/recipes.json')).json();
        return [...d.recipes, ...d.versions].filter((r) => { const [k, p, c, f, b] = r.n; const [sat, sug, salt] = r.m; return r.m.length !== 13 || [...r.n, ...r.m].some((x) => typeof x !== 'number' || !(x >= 0)) || Math.abs(p * 4 + c * 4 + f * 9 + b * 2 - k) > 14 || sat > f + 0.6 || sug > c + 0.6 || salt > 8 || k > 1500; }).map((r) => r.id);
      });
      check('every recipe’s figures add up', !odd.length, odd);
    }),

    group('hide calories', {}, async ({ page, open, shot, saved }) => {
      const mine = { title: 'My Stew', about: '', serves: 2, prep: 5, cook: 20, course: 'main', ingredients: '400g beef', method: 'Cook it for 20 minutes.', tip: '', n: [500, 40, 10, 20, 5], from: '', photo: 0 };
      const energy = async (h) => { await open(h); await page.click('.nutrition summary'); return /kcal|calorie|energy/i.test(await page.innerText('.nutrition')); };
      await open('/');
      await page.evaluate((r) => {
        const two = (n) => String(n).padStart(2, '0');
        const d = new Date();
        localStorage.setItem('dollop:v1', JSON.stringify({ mine: { 'my-test1': r }, plan: { [`${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`]: [{ id: 'pad-thai', serves: 2 }] } }));
      }, mine);
      await page.reload();
      check('calories are in the small print to begin with', (await energy('/r/pad-thai')) && (await energy('/r/my-test1')));
      await open('/saved');
      await page.click('[href="#/settings"]');
      await page.waitForSelector('.settings');
      check('hiding them starts switched off', !(await page.isChecked('[data-set=hideCalories]')));
      await page.click('[data-set=hideCalories]');
      check('the switch is remembered', (await saved()).settings.hideCalories === true);
      await shot('settings');
      await page.reload();
      check('and still on after closing the app', await page.isChecked('[data-set=hideCalories]'));
      check('every recipe loses its calories, your own too', !(await energy('/r/pad-thai')) && !(await energy('/r/paneer-ruby--tofu')) && !(await energy('/r/my-test1')));
      await open('/r/pad-thai');
      check('and keeps everything else', (await page.$$('.macros dt')).length === 4 && (await page.$$('.nutrition tr')).length > 14);
      await open('/plan');
      await page.click('[data-send]');
      await page.click('[data-side=claude]');
      const c = await page.textContent('.letter');
      check('sharing with Claude doesn’t offer them', !(await page.$('[data-flip]')) && !/kcal/.test(c) && c.includes('Macros: protein'), c);
      await open('/edit/my-test1');
      check('nor does the form for your own recipes', !/energy|kcal/i.test(await page.innerText('.write')) && !(await page.locator('[name=n0]').isVisible()));
      await page.fill('[name=n1]', '45');
      await page.click('.write .butter');
      await page.waitForSelector('.recipe');
      check('but the figure you typed in isn’t lost', (await saved()).mine['my-test1'].n.join() === '500,45,10,20,5', (await saved()).mine);
      await open('/settings');
      await page.click('[data-set=hideCalories]');
      check('switching it off brings them back', (await energy('/r/pad-thai')) && (await energy('/r/my-test1')));
    }),

    group('share the week', { permissions: ['clipboard-read', 'clipboard-write'] }, async ({ page, open, shot }) => {
      await open('/plan');
      await page.click('[data-send]');
      check('nothing to share until something’s planned', !(await page.$('.sheet')) && /Plan something/.test(await page.textContent('#toast')));
      await page.evaluate(() => {
        const two = (n) => String(n).padStart(2, '0');
        const day = (n) => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + n); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
        const s = JSON.parse(localStorage.getItem('dollop:v1') || '{}');
        localStorage.setItem('dollop:v1', JSON.stringify({ ...s, plan: { [day(0)]: [{ id: 'miso-butter-salmon', serves: 2 }], [day(4)]: [{ id: 'paneer-ruby--tofu', serves: 4 }, { id: 'garlic-naan', serves: 4 }] } }));
      });
      await page.reload();
      await page.click('[data-send]');
      const note = () => page.textContent('.letter');
      check('a plain list for someone else', /^What we’re eating, .*\n\nMonday: Miso Butter Salmon.*\nFriday: Tofu Ruby, .*Naan/.test(await note()) && !/\d+g|http/.test(await note()), await note());
      const wa = async () => decodeURIComponent((await page.getAttribute('[data-whatsapp]', 'href')).split('?text=')[1]);
      check('WhatsApp gets the same words, with the days in bold', (await wa()).includes('*Friday*: Tofu Ruby') && (await page.getAttribute('[data-whatsapp]', 'href')).startsWith('https://wa.me/?text='), await wa());
      await page.click('[data-flip=links]');
      check('links can go in too', (await wa()).includes('#/r/paneer-ruby--tofu') && (await note()).includes('#/r/garlic-naan'));
      await shot('someone');
      await page.click('[data-side=claude]');
      const c = await note();
      check('Claude gets macros and micros for each meal', ['My meal plan for Monday', 'Tofu Ruby (1 portion)\n  Macros: protein', 'iron ', 'vitamin B12', 'Total: protein', 'AVERAGE FOR A PLANNED DAY (2 days)', 'not everything I cook'].every((x) => c.includes(x)), c);
      check('but no calories', !/kcal/.test(c) && c.includes('rather not focus on calories'));
      await shot('claude');
      await page.click('[data-flip=energy]');
      check('unless you ask for them', /energy \d+ kcal/.test(await note()) && !(await note()).includes('rather not focus'));
      await page.click('[data-flip=energy]');
      await page.click('[data-copy]');
      await page.waitForTimeout(100);
      check('copying puts it all on the clipboard', (await page.evaluate(() => navigator.clipboard.readText())) === c && /paste it into a chat/.test(await page.textContent('#toast')));
    }),

    group('from the freezer', {}, async ({ page, open, saved, shot }) => {
      await open('/plan?week=2031-03-03'); // a week that's all still to come
      const [mon, wed] = ['2031-03-03', '2031-03-05'];
      const on = (d) => `[data-day="${d}"]`;
      await page.evaluate((day) => { const s = JSON.parse(localStorage.getItem('dollop:v1') || '{}'); localStorage.setItem('dollop:v1', JSON.stringify({ ...s, cooked: { 'everyday-bolognese': ['2026-12-01'], 'pad-thai': ['2026-12-02'] }, plan: { [day]: [{ id: 'everyday-bolognese', serves: 6 }, { id: 'pad-thai', serves: 2 }] } })); }, mon);
      await page.reload();
      await page.waitForSelector(on(mon) + ' .meal');
      check('only what freezes can come from the freezer', (await page.$$eval(on(mon) + ' .meal', (l) => l.map((x) => Boolean(x.querySelector('[data-frozen]'))).join())) === 'true,false');
      await page.click(on(wed) + ' [data-add]');
      await page.click('.sheet [data-frozen]');
      const offered = await page.$$eval('.sheet [data-pick]', (l) => l.map((x) => x.dataset.pick));
      check('what you’ve cooked comes first, then everything else that freezes', offered[0] === 'everyday-bolognese' && offered.length > 40 && !offered.includes('pad-thai') && new Set(offered).size === offered.length, offered.slice(0, 5));
      await shot('freezer-pick');
      await page.fill('.sheet input', 'noodles');
      check('searching sticks to the freezer', await page.evaluate(async () => { const { recipe } = await import(new URL('js/data.js', location.href)); return [...document.querySelectorAll('.sheet [data-pick]')].every((x) => recipe(x.dataset.pick).freeze); }));
      await page.fill('.sheet input', 'bolognese');
      await page.click('.sheet [data-pick="everyday-bolognese"]');
      await page.waitForSelector(on(wed) + ' .meal');
      check('it’s planned with nothing to cook', JSON.stringify((await saved()).plan[wed]) === JSON.stringify([{ id: 'everyday-bolognese', serves: 0, frozen: true }]), (await saved()).plan[wed]);
      const card = await page.textContent(on(wed) + ' .meal');
      check('the card says what to add, and asks only what you’ll eat', /Just add spaghetti/.test(card) && /I’ll eat/.test(card) && !/Cooking|Leftovers/.test(card) && /42g protein/.test(await page.textContent(on(wed) + ' .sum')), card);
      check('the day before says to take it out', /Before bed, move Everyday Spaghetti Bolognese from the freezer to the fridge/.test(await page.textContent(on('2031-03-04'))) && (await page.$$('.thaw')).length === 1);
      await open('/r/creamy-tomato-soup');
      await page.click('[data-plan]');
      await page.click('.sheet [data-from=freezer]');
      check('a recipe can be planned from the freezer too', (await page.textContent('[data-when]')) === 'When are you having it?' && !(await page.isVisible('[data-many]')));
      await shot('freezer-sheet');
      await page.click('.day-pick button:nth-child(2)');
      await page.click('[data-plan]');
      await page.waitForSelector('.day-pick .has img');
      check('a day’s pictures are round', await page.$$eval('.day-pick .has img', (l) => l.every((i) => Math.abs(i.getBoundingClientRect().width - i.getBoundingClientRect().height) < 1)));
      await page.keyboard.press('Escape');
      check('and says so', /from the freezer/.test(await page.textContent('#toast')) && Object.values((await saved()).plan).flat().some((p) => p.id === 'creamy-tomato-soup' && p.frozen && p.serves === 0));
      await open('/r/pad-thai');
      await page.click('[data-plan]');
      check('not offered for what doesn’t freeze', !(await page.$('.sheet [data-from]')));
      await page.keyboard.press('Escape');
      await open('/plan?week=2031-03-03');
      await page.waitForSelector(on(wed) + ' .meal');
      await page.click('[data-shop]');
      const bought = (await saved()).shop.recipes.map((x) => `${x.id} ${x.serves}`).sort();
      check('only what you’ll cook goes on the shopping list', bought.join() === 'everyday-bolognese 6,pad-thai 2', bought);
      await page.click('[data-send]');
      await page.click('[data-side=someone]');
      check('sharing says it’s from the freezer', /Wednesday: Everyday Spaghetti Bolognese \(from the freezer\)/.test(await page.textContent('.letter')) && /Monday: Everyday Spaghetti Bolognese, Pad Thai/.test(await page.textContent('.letter')), await page.textContent('.letter'));
      await page.click('[data-side=claude]');
      check('so does the one for Claude', /Everyday Spaghetti Bolognese \(1 portion, from the freezer\)/.test(await page.textContent('.letter')));
      await page.keyboard.press('Escape');
      await page.waitForSelector('.sheet', { state: 'detached' });
      await page.click(on(mon) + ' [data-i="0"] [data-frozen]');
      check('a planned meal can switch to the freezer', (await saved()).plan[mon][0].frozen === true && (await saved()).plan[mon][0].serves === 0);
      await page.click(on(mon) + ' [data-i="0"] [data-frozen]');
      check('and back, for as many as before', JSON.stringify((await saved()).plan[mon][0]) === JSON.stringify({ id: 'everyday-bolognese', serves: 6, got: 6 }), (await saved()).plan[mon][0]);
      await page.click('[data-shop]');
      check('shopping for it again adds nothing twice', (await saved()).shop.recipes.map((x) => `${x.id} ${x.serves}`).sort().join() === 'everyday-bolognese 6,pad-thai 2', (await saved()).shop.recipes);
    }),

    group('cook and eat', {}, async ({ page, open, saved, shot }) => {
      await open('/plan');
      const day = await page.evaluate(() => {
        const d = document.querySelector('[data-day]:not(.past)').dataset.day;
        const s = JSON.parse(localStorage.getItem('dollop:v1') || '{}');
        localStorage.setItem('dollop:v1', JSON.stringify({ ...s, plan: { [d]: [{ id: 'miso-butter-salmon', serves: 2 }, { id: 'garlic-naan', serves: 4 }] } }));
        return d;
      });
      await page.reload();
      const all = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'data', 'recipes.json'), 'utf8')).recipes;
      const [fish, naan] = ['miso-butter-salmon', 'garlic-naan'].map((id) => all.find((x) => x.id === id));
      const sum = () => page.textContent(`[data-day="${day}"] .sum`);
      const tap = (i, kind, way) => page.click(`[data-day="${day}"] [data-i="${i}"] [data-stepper=${kind}] [data-step="${way}"]`);
      check('a plan from before counts one portion of each', (await sum()).includes(`${fish.n[1] + naan.n[1]}g protein`), await sum());
      await tap(0, 'serves', 1);
      check('cooking more doesn’t change what you eat', (await sum()).includes(`${fish.n[1] + naan.n[1]}g protein`) && (await saved()).plan[day][0].serves === 3);
      await tap(0, 'eat', 1);
      await tap(1, 'eat', -1);
      const want = [1, 2, 3].map((k) => Math.round(fish.n[k] * 1.5 + naan.n[k] * .5));
      check('eating more or less does', (await sum()) === `What you’ll eat: ${want[0]}g protein · ${want[1]}g carbs · ${want[2]}g fat`, [await sum(), want]);
      check('halves are shown', (await page.$$eval(`[data-day="${day}"] [data-stepper=eat] output`, (l) => l.map((x) => x.textContent))).join() === '1½,½');
      await shot('plan');
      for (let i = 0; i < 4; i++) await tap(1, 'serves', -1);
      check('cooking none makes it leftovers', /Leftovers/.test(await page.textContent(`[data-day="${day}"] [data-i="1"]`)) && !(await page.$(`[data-day="${day}"] [data-together]`)));
      await page.click('[data-shop]');
      const { shop } = await saved();
      check('the shopping list goes by what you cook, without the leftovers', JSON.stringify(shop.recipes) === JSON.stringify([{ id: 'miso-butter-salmon', serves: 3 }]), shop.recipes);
      await page.click('[data-send]');
      await page.click('[data-side=claude]');
      const c = await page.textContent('.letter');
      check('Claude hears what you eat', c.includes('(1½ portions)') && c.includes('(half a portion, leftovers)') && c.includes(`Total: protein ${want[0]}g`), c);
      await page.keyboard.press('Escape');
      await page.reload();
      await tap(1, 'eat', -1);
      check('and it can be none of it', (await sum()).includes(`${Math.round(fish.n[1] * 1.5)}g protein`), await sum());
    }),

    group('start', { started: false, reducedMotion: 'no-preference' }, async ({ page, open }) => {
      const up = () => page.evaluate(() => Boolean(document.getElementById('start')) && getComputedStyle(document.getElementById('start')).display !== 'none');
      const tint = () => page.getAttribute('meta[name="theme-color"]', 'content');
      await page.goto(base, { waitUntil: 'commit' });
      await page.waitForSelector('#start .name svg');
      check('opens on the pink start screen', (await up()) && (await tint()) === '#ffb3d4', await tint());
      await page.waitForFunction(() => document.querySelectorAll('#start img.in').length === 3);
      check('the start screen has its logo and dishes', (await page.$$('#start .name svg path')).length === 6);
      const clear = await page.evaluate(async () => { await Promise.all([...document.querySelectorAll('#start img')].map((i) => Promise.all(i.getAnimations().map((a) => a.finished)))); const words = document.querySelector('#start p').getBoundingClientRect(); return Math.min(...[...document.querySelectorAll('#start img')].map((i) => i.getBoundingClientRect().top)) - words.bottom; });
      check('the dishes stay clear of the words', clear > 0, clear);
      await page.waitForSelector('.home', { state: 'attached' });
      await page.mouse.click(200, 200);
      await page.waitForTimeout(2500);
      check('it stays until a button is pressed', (await up()) && (await page.isVisible('#start .go')));
      check('nothing behind it can be reached', await page.evaluate(() => ['app', 'tabs'].every((id) => document.getElementById(id).inert)));
      await page.click('#start .go');
      await page.waitForFunction(() => !document.getElementById('start'));
      check('Let’s cook opens Home', !(await page.evaluate(() => document.getElementById('app').inert)) && (await page.isVisible('.home .wordmark svg')) && (await tint()) === '#ffb3d4' && !(await page.getAttribute('html', 'class'))?.includes('start'));
      await page.reload();
      await page.waitForSelector('.feature');
      check('it doesn’t come back on a refresh', !(await up()));
      const other = await page.context().newPage();
      await other.goto(`${base}#/shop`);
      await other.waitForSelector('.shop');
      check('a link to another screen goes straight there', await other.evaluate(() => getComputedStyle(document.getElementById('start')).display === 'none'));
      const today = await page.evaluate(() => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); });
      const fresh = async (path, slow) => {
        const p = await page.context().newPage();
        await p.addInitScript((day) => localStorage.setItem('dollop:v1', JSON.stringify({ plan: { [day]: [{ id: 'pad-thai', serves: 2 }] }, shop: { recipes: [], extra: [{ id: 1, name: 'Oat milk', done: false }, { id: 2, name: 'Foil', done: true }], done: {} } })), today);
        let load = () => {};
        if (slow) await p.route('**/data/recipes.json*', async (route) => { await new Promise((r) => { load = r; }); await route.continue(); });
        await p.goto(base, { waitUntil: 'commit' });
        if (!slow) await p.waitForFunction(() => document.querySelector('[data-line="/plan"]')?.textContent);
        const said = slow ? '' : await p.$$eval('#start small', (l) => l.map((x) => x.textContent).join(' | '));
        await p.waitForSelector('#start .choices button >> nth=2');
        await p.waitForTimeout(slow ? 1200 : 0);
        await p.click(`#start button[onclick*="'${path}'"]`);
        load();
        await p.waitForFunction(() => !document.getElementById('start') && !/start/.test(document.documentElement.className)); // from Thursday the plan scrolls to today, which adds a class of its own
        return { p, said };
      };
      const plan = await fresh('/plan');
      check('the start screen says what’s waiting', plan.said === 'Today: Pad Thai | 1 to buy', plan.said);
      check('Weekly plan goes straight to the plan', (await plan.p.isVisible('.plan .meal')) && plan.p.url().endsWith('#/plan') && (await plan.p.isVisible('#tabs [data-tab="plan"][aria-current]')), plan.p.url());
      await plan.p.goBack();
      await plan.p.waitForSelector('.home');
      check('going back from there shows Home', await plan.p.isVisible('.home .hello'));
      await plan.p.close();
      const list = await fresh('/shop', true);
      check('Shopping list works even if it’s pressed before the app has loaded', (await list.p.isVisible('.shop [data-key="+1"]')) && list.p.url().endsWith('#/shop'), list.p.url());
      await list.p.close();
      await page.evaluate(() => localStorage.clear());
      const again = await page.context().newPage();
      await again.addInitScript(() => localStorage.setItem('dollop:v1', JSON.stringify({ timers: [{ id: '1', recipeId: 'pad-thai', step: 0, label: 'Soak', total: 600, end: Date.now() + 6e5 }] })));
      await again.goto(base);
      await again.waitForSelector('.home');
      check('it stays out of the way while a timer is going', await again.evaluate(() => getComputedStyle(document.getElementById('start')).display === 'none'));
      await other.close();
      await again.close();
      await page.evaluate(() => localStorage.clear());
      await page.bringToFront();
      const appears = (sel) => page.waitForSelector(sel, { timeout: 3000 }).then(() => true, () => false); // screens change with an animation here, so give each one a moment
      for (const [hash, sel] of [['/search', '.top .wordmark svg'], ['/plan', '.top .wordmark svg'], ['/shop', '.top .wordmark svg'], ['/saved', '.top .wordmark svg'], ['/r/pad-thai', '.nav .d-badge svg'], ['/skills', '.nav .d-badge svg'], ['/cook/pad-thai', '.ready .d-badge svg']]) { await open(hash); await page.waitForFunction((h) => document.querySelector(h), { '/search': '.search', '/plan': '.plan', '/shop': '.shop', '/saved': '.saved', '/r/pad-thai': '.recipe', '/skills': '.skills', '/cook/pad-thai': '.cook' }[hash]); check(`the logo is on ${hash}`, await appears(sel)); }
      const page_ = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
      const pink = [];
      for (const [hash, sel] of [['/', '.home'], ['/search', '.search'], ['/plan', '.plan'], ['/shop', '.shop'], ['/saved', '.saved']]) { await open(hash); await appears(sel); pink.push(`${await page_()} ${await tint()}`); }
      check('the five tabs open on pink like the start screen', pink.every((p) => p === 'rgb(255, 179, 212) #ffb3d4'), pink);
      const white = [];
      for (const [hash, sel] of [['/', '.home'], ['/search?all=1', '.search .card']]) {
        await open(hash);
        await appears(sel);
        await page.evaluate(() => scrollTo(0, 900));
        await page.waitForFunction(() => document.querySelector('meta[name="theme-color"]').content === '#ffffff', null, { timeout: 2000 }).catch(() => {});
        await page.waitForTimeout(260);
        white.push(await page.evaluate(() => { const bg = (el) => getComputedStyle(el).backgroundColor; const bar = document.querySelector('.bar'); return [bg(document.documentElement), bg(document.getElementById('app')), bar ? bg(bar) : 'rgb(255, 255, 255)', getComputedStyle(document.documentElement).opacity].join(' '); }));
      }
      check('and turn white further down, search box and all', white.every((w) => w === 'rgb(255, 255, 255) rgb(255, 255, 255) rgb(255, 255, 255) 1'), white);
      for (const id of ['pad-thai', 'shakshuka', 'butter-chicken', 'bibimbap']) { await open(`/r/${id}`); await appears(`.recipe`); await page.waitForTimeout(350); }
      await open('/');
      await appears('.home .finale');
      const bands = await page.$$eval('.home > section, .home > article', (l) => l.map((x) => (/band|finale|feature/.test(x.className) ? 'colour' : 'white')).join(' '));
      check('Home never has more than one white section in a row', !/white white/.test(bands) && (await page.$$eval('.home h2', (l) => l.some((x) => x.textContent === 'Back to these'))), bands);
      await open('/search');
      await appears('.search .band');
      const shown = await page.$$eval('.search .tile', (l) => l.map((x) => x.getAttribute('href')));
      const every = await page.evaluate(async () => Object.entries((await import('./js/collections.js')).COLLECTIONS).map(([k, c]) => c.to ?? `#/c/${k}`));
      check('Search has every collection, once', shown.length === every.length && every.every((h) => shown.includes(h)), shown);
      await open('/r/pad-thai');
      await appears('.recipe');
      check('a recipe is still on white, in its dish’s colour', (await page_()) === 'rgb(255, 255, 255)' && (await tint()) !== '#ffb3d4', [await page_(), await tint()]);
      const green = [];
      for (const hash of ['/skills', '/fridge', '/together', '/add', '/sync', '/settings']) { await open(hash); await appears(`.screen > .${{ '/add': 'edit' }[hash] ?? hash.slice(1)}`); green.push(await page.$eval('.green-head', (h) => getComputedStyle(h).backgroundColor + getComputedStyle(document.querySelector('.nav .d-badge path')).fill).catch(() => hash)); }
      check('the secondary pages are green with a yellow d', green.every((g) => g === 'rgb(18, 105, 74)rgb(255, 214, 64)'), green);
      await open('/r/pad-thai');
      await appears('.recipe');
      await page.click('.nav .d-badge');
      check('the round d goes to Home', await appears('.home'));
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
      for (const k of ['breakfast', 'lunch']) await page.click(`.sheet [data-row=${k}] [data-step="-1"]`);
      await page.click('.sheet [data-go]');
      await page.waitForSelector('.sheet', { state: 'detached' });
      const plan = (await saved()).plan;
      const ids = Object.values(plan).flat().map((p) => p.id);
      check('fills seven dinners, no repeats', ids.length === 7 && new Set(ids).size === 7 && Object.values(plan).flat().every((p) => p.serves === 2 && !p.meal), ids);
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

    group('skills', {}, async ({ page, open, shot }) => {
      await open('/skills');
      const n = (await page.$$('.tile')).length;
      check('every skill has a tile', n >= 15, n);
      await page.click('.tile >> nth=0');
      await page.waitForSelector('.science');
      check('a skill explains itself and has recipes to practise on', (await page.$$('.how li')).length === 3 && (await page.$$('.card')).length > 3);
      await shot('skill');
      await open('/r/rogan-josh');
      await page.click('#tab-m');
      await page.click('.why summary');
      await page.click('.why a');
      await page.waitForSelector('.science');
      check('a why note leads to its skill', page.url().includes('#/skills/'), page.url());
      await open('/r/fresh-egg-pasta-dough');
      const rails = await page.$$eval('.rail-wrap', (l) => l.map((x) => [x.querySelector('h2').textContent, [...x.querySelectorAll('a[href^="#/r/"]')].map((a) => a.hash)]));
      const [use, more] = ['Make something with it', 'More like this'].map((t) => new Set(rails.find((x) => x[0] === t)?.[1]));
      // Everyday meals: its own way in, apart from the collections for cooking properly.
      for (const from of ['/', '/search']) {
        await open(from);
        check(`Everyday meals is easy to get to from ${from === '/' ? 'Home' : 'Search'}`, (await page.$$('.tile.wide[href="#/c/everyday"]')).length === 1 && (await page.$eval('.tile.wide img', (i) => i.decode().then(() => i.naturalWidth > 0))));
      }
      await page.click('.tile.wide');
      await page.waitForSelector('.set-head + .bar ~ [data-found] .card');
      const meals = await page.evaluate(async () => { const { RECIPES, MEALS } = await import(new URL('js/data.js', location.href)); return [RECIPES.filter((r) => r.everyday).map((r) => r.id).sort(), Object.values(MEALS).map((m) => m.toLowerCase())]; });
      const inIt = await page.$$eval('[data-found] .card', (l) => l.map((x) => [x.dataset.id, x.querySelector('.meta').textContent]));
      check('it has every everyday meal and nothing else', inIt.length && inIt.map((x) => x[0]).sort().join() === meals[0].join(), inIt);
      check('and each says which meal it’s for', inIt.every(([, m]) => m.split(' or ').every((x) => meals[1].includes(x.toLowerCase()))), inIt);
      await page.click('.quick [data-g="meal"][data-k="breakfast"]');
      await page.waitForFunction(() => [...document.querySelectorAll('[data-found] .card .meta')].every((m) => /breakfast/i.test(m.textContent)));
      check('the Breakfast button shows just the breakfasts', (await page.$$eval('[data-found] .card', (l) => l.map((x) => x.dataset.id).sort().join())) === await page.evaluate(async () => (await import(new URL('js/data.js', location.href))).RECIPES.filter((r) => r.everyday?.includes('breakfast')).map((r) => r.id).sort().join()));
      await page.click('.quick [data-g="meal"][data-k="dinner"]');
      await page.waitForFunction(() => { const l = [...document.querySelectorAll('[data-found] .card .meta')]; return l.length && l.every((m) => /dinner/i.test(m.textContent)); }, null, { timeout: 4000 }).catch(() => {});
      check('tapping another meal switches to it', (await page.$$eval('[data-found] .card .meta', (l) => l.map((x) => x.textContent))).every((m) => /dinner/i.test(m)) && (await page.$$('.quick [data-g="meal"][aria-pressed="true"]')).length === 1);
      await page.click('.quick [data-g="meal"][data-k="lunch"]');
      await page.click('.quick [data-g="ahead"][data-k="freeze"]');
      await page.waitForFunction(() => document.querySelectorAll('[data-found] .card').length === 3, null, { timeout: 4000 }).catch(() => {});
      const packed = await page.$$eval('[data-found] .card', (l) => l.map((x) => x.dataset.id).sort());
      check('Lunch and Freezes well together find lunches for the freezer', packed.join() === 'creamy-tomato-soup,curried-lamb-meatballs,everyday-bolognese', packed);
      await open('/r/curried-lamb-meatballs');
      check('meatballs are frozen apart, not in the tray', /Stop after step 6[\s\S]*Keep them apart[\s\S]*baking sheet[\s\S]*On the day, just add/.test(await page.textContent('[data-freezing]')), await page.textContent('[data-freezing]'));
      check('breakfasts stay out of the dinner, bites and pudding sets', await page.evaluate(async () => { const { COLLECTIONS } = await import(new URL('js/collections.js', location.href)); return Object.entries(COLLECTIONS).every(([k, c]) => ['everyday', 'plants'].includes(k) || !c.list().some((r) => r.course === 'breakfast')) && COLLECTIONS.plants.list()[0].course === 'main'; }));
      await open('/r/huel-black-shake');
      const huel = await page.evaluate(() => [document.querySelector('.kicker').textContent, document.querySelector('.macros').textContent, document.querySelector('.nutrition .note').textContent, document.querySelector('.cta').textContent.trim(), document.querySelector('[data-with]')]);
      check('Huel has the figures from its own label', /40g/.test(huel[1]) && /17g/.test(huel[1]) && /Huel’s own figures/.test(huel[2]) && /400 kcal/.test(huel[2]), huel);
      check('and says it’s breakfast, not where it’s from', huel[0] === 'Breakfast · Simple' && huel[3] === 'Make it' && !huel[4], huel);
      await open('/search?q=midweek');
      check('searching for midweek finds them', (await page.$$eval('[data-found] .card', (l) => l.map((x) => x.dataset.id))).includes('curried-lamb-meatballs'));
      await open('/r/fresh-egg-pasta-dough');
      check('a basic shows what to make with it', use.has('#/r/tagliatelle-al-limone') && use.has('#/r/lasagne') && more.size > 3 && ![...more].some((x) => use.has(x)), JSON.stringify(rails));
    }),

    group('fridge', {}, async ({ page, open, saved, shot }) => {
      await open('/fridge');
      await page.fill('.fridge input', 'half a cauliflower, spinach and moon dust');
      await page.press('.fridge input', 'Enter');
      check('takes several at once, without the amounts', JSON.stringify((await saved()).fridge) === '["cauliflower","spinach","moon dust"]', (await saved()).fridge);
      check('says when nothing uses it', (await page.textContent('.odd')).includes('moon dust'));
      const first = await page.textContent('.card .meta');
      check('says what’s left to buy', /to buy|got it all/.test(first), first);
      await shot('results');
      await page.click('[data-off="moon dust"]');
      check('takes one off', (await saved()).fridge.length === 2);
    }),

    group('plant-based', {}, async ({ page, open, saved, shot }) => {
      await open('/c/plants');
      const book = await page.evaluate(async () => { const d = await (await fetch('data/recipes.json')).json(); return [...d.recipes, ...d.versions].map((r) => ({ id: r.id, title: r.title, diet: r.diet, course: r.course, of: r.of, says: r.swaps[4], contains: r.contains })); });
      const green = new Set(book.filter((r) => r.diet.includes('plant-based')).map((r) => r.id));
      const ids = () => page.$$eval('.card', (l) => l.map((x) => x.dataset.id));
      const all = async () => { const n = parseInt(await page.textContent('[data-count]'), 10); for (let i = 0; i < 60 && (await ids()).length < n; i++) { await page.evaluate(() => { scrollTo(0, 0); scrollTo(0, 1e6); }); await page.waitForTimeout(60); } return ids(); }; // cards arrive as you scroll
      const pill = () => page.$eval('.quick [data-k="plant"]', (b) => b.getAttribute('aria-pressed'));

      await open('/c/plants');
      const got = await all();
      check('the Plant-based collection has every one, and nothing else', got.length > 60 && got.every((i) => green.has(i)) && new Set(got).size === got.length && [...green].every((i) => got.includes(i)), [got.length, green.size, [...green].filter((i) => !got.includes(i))]);
      check('dinners come first', got.map((i) => ['main', 'snack', 'sweet', 'breakfast'].indexOf(book.find((r) => r.id === i).course)).every((x, i, l) => !i || l[i - 1] <= x));
      check('and it doesn’t offer to filter what’s already filtered', !(await page.$('.quick [data-k="plant"]')) && !(await page.$('.quick [data-k="chicken"]')));

      const sets = await page.evaluate(async () => { const { COLLECTIONS } = await import(new URL('js/collections.js', location.href)); const { matching, isPlant } = await import(new URL('js/data.js', location.href)); return Object.entries(COLLECTIONS).filter(([, c]) => !c.to).map(([k, c]) => [k, c.list().length, matching((r) => c.has(r) && isPlant(r)).length, c.list().map((r) => r.id).join()]); });
      const wrong = [];
      for (const [key, size, plants, order] of sets) {
        await open(`/c/${key}`);
        const before = await all();
        const has = Boolean(await page.$('.quick [data-k="plant"]'));
        if (before.join() !== order || has !== (plants > 0 && plants < size)) wrong.push([key, size, plants, before.length, has]);
        if (!has) continue;
        await page.evaluate(() => scrollTo(0, 0));
        await page.click('.quick [data-k="plant"]');
        const l = await all();
        if (l.length !== plants || !l.every((i) => green.has(i))) wrong.push([key, plants, l]);
      }
      check('every collection with some in it can show just those', !wrong.length, wrong);

      await open('/c/curry');
      await page.click('.quick [data-k="plant"]');
      const curry = await all();
      check('Curry night finds the tofu versions', ['paneer-ruby--tofu', 'cauliflower-korma--tofu', 'beef-madras--tofu', 'tarka-dal'].every((i) => curry.includes(i)) && !curry.includes('paneer-ruby'), curry);
      check('and remembers it for Back', page.url().endsWith('#/c/curry?diet=plant') && (await pill()) === 'true', page.url());
      await page.evaluate(() => scrollTo(0, 0));
      await shot('curry');
      await page.click('.quick [data-k="plant"]');
      check('tapping it again brings the rest back', (await all()).includes('butter-chicken'));

      await open('/search');
      const row = await page.$eval('.quick [data-k="plant"]', (b) => b.getBoundingClientRect().right);
      check('Search shows it without scrolling the row', row <= page.viewportSize().width, row);
      await page.click('.quick [data-k="plant"]');
      check('and it works there', (await page.textContent('[data-count]')) === `${got.length} recipes`, await page.textContent('[data-count]'));

      await open('/freezer');
      const most = (await ids()).length;
      await page.click('[data-plant]');
      const cold = await ids();
      check('the freezer page can too, tofu curries included', cold.length > 10 && cold.length < most && cold.every((i) => green.has(i)) && cold.includes('paneer-ruby--tofu'), cold);
      await page.click('[data-show="soup"]');
      check('along with a kind of dish', (await page.$$('.freezer .grid')).length === 1 && (await ids()).every((i) => green.has(i)) && page.url().endsWith('#/freezer?show=soup&plant=1'), page.url());
      check('and passes it on to Search', (await page.getAttribute('[data-all]', 'href')) === '#/search?ahead=freeze&diet=plant');
      await shot('freezer');
      await open('/freezer?show=bake&plant=1');
      check('it says when there aren’t any', (await ids()).length > 0 || /No plant-based ones/.test(await page.textContent('[data-shown]')));

      await open('/fridge');
      check('Use it up waits until there’s something to filter', !(await page.$('[data-plant]')));
      await page.fill('.fridge input', 'chickpeas, spinach');
      await page.press('.fridge input', 'Enter');
      await page.click('[data-plant]');
      const up = await ids();
      check('then shows only plant-based ideas', up.length > 3 && up.every((i) => green.has(i)) && (await page.getAttribute('[data-plant]', 'aria-pressed')) === 'true', up);
      await shot('fridge');
      for (const x of ['chickpeas', 'spinach']) await page.click(`[data-off="${x}"]`);
      await page.fill('.fridge input', 'chorizo');
      await page.press('.fridge input', 'Enter');
      check('and says when nothing is', /Nothing plant-based uses chorizo yet/.test(await page.textContent('[data-found]')), await page.textContent('[data-found]'));

      await open('/plan');
      await page.click('[data-day]:not(.past) [data-add]');
      await page.waitForSelector('.sheet [data-plant]');
      check('its search box is tall enough to tap', (await page.$eval('.sheet .field', (f) => f.offsetHeight)) >= 44);
      await page.click('.sheet [data-plant]');
      const picks = () => page.$$eval('.sheet [data-pick]', (l) => l.map((x) => x.dataset.pick));
      check('adding a meal can show only plant-based ones', (await picks()).length > 10 && (await picks()).every((i) => green.has(i)), await picks());
      await page.fill('.sheet input', 'ruby');
      check('searching there keeps to it', (await picks()).join() === 'paneer-ruby--tofu', await picks());
      await page.click('.sheet [data-pick]');
      check('and plans the tofu one', JSON.stringify((await saved()).plan).includes('paneer-ruby--tofu'));
      await open('/together');
      await page.click('[data-add]');
      await page.waitForSelector('.sheet [data-plant]');
      await page.click('.sheet [data-plant]');
      check('so can adding a dish to cook alongside', (await picks()).length > 20 && (await picks()).every((i) => green.has(i)));

      check('each one says how it stays that way, and only those do', book.every((r) => (r.says !== '') === green.has(r.id) && /^$|^free$|^Yes.*[.]$/.test(r.says) && (r.says !== 'free' || !['milk', 'eggs', 'fish', 'crustaceans', 'molluscs'].some((k) => r.contains[k]))), book.filter((r) => r.says && r.says !== 'free').map((r) => `${r.id}: ${r.says}`));
      await open('/r/gigantes');
      check('a recipe with an optional extra says to leave it out', /Plant-based\?\s*Yes, if you leave out the feta\./.test(await page.textContent('.swaps')) && /Gluten free\?/.test(await page.textContent('.swaps')), await page.textContent('.swaps'));
      await shot('recipe');
      await open('/r/butter-chicken');
      check('others don’t mention it', !(await page.textContent('.swaps')).includes('Plant-based') && /Peanut free\?\s*Yes/.test(await page.textContent('.swaps')), await page.textContent('.swaps'));
    }),

    group('freezer', {}, async ({ page, open, shot }) => {
      await open('/');
      check('Home offers cooking for the freezer', (await page.textContent('.ways')).includes('freeze for later'));
      const rail = await page.$$eval('.rail-wrap', (l) => [...l.find((x) => x.textContent.includes('freeze the rest')).querySelectorAll('.card .meta')].map((x) => x.textContent));
      check('its rail says what to add on the night', rail.length === 9 && rail.every((t) => /^Just add \S/.test(t)), rail);
      await page.click('.ways [href="#/freezer"]');
      await page.waitForSelector('.freezer');
      const all = await page.$$eval('.freezer .card', (l) => l.map((x) => x.dataset.id));
      const heads = await page.$$eval('.freezer h2', (l) => l.map((x) => x.textContent));
      check('soups, curries, stews, sauces, bakes and the rest, once each', heads.join() === 'In your freezer,Fill it up,Soups,Curries,Stews and chillies,Sauces,Bakes,Everything else' && all.length > 60 && new Set(all).size === all.length, [heads, all.length]);
      await shot('page');
      await page.click('[data-show="carb"]');
      const adds = await page.$$eval('.freezer .meta', (l) => l.map((x) => x.textContent));
      check('can show only the ones that just need a carb', adds.length > 25 && adds.every((t) => !/paneer|cream|egg|greens|spinach|Quorn/.test(t)) && adds.some((t) => t.endsWith('rice')), adds);
      check('and remembers that', page.url().endsWith('#/freezer?show=carb'), page.url());
      await page.click('.how-to > summary');
      check('explains how to freeze things safely', /two hours[\s\S]*24 hours[\s\S]*only once/.test(await page.textContent('.how-to')));

      await open('/r/paneer-ruby');
      const box = () => page.textContent('[data-freezing]');
      check('a recipe says where to stop, how much it fills and what to add', /Stop after step 6[\s\S]*4 × 1-cup cubes \(250 ml\), one each[\s\S]*Paneer and rice/.test(await box()), await box());
      await page.click('.serves [data-step="1"]');
      await page.click('.serves [data-step="1"]');
      check('the cubes follow the servings', (await box()).includes('6 × 1-cup cubes'), await box());
      await page.click('[data-freeze]');
      await page.waitForFunction(() => { const y = document.querySelector('[data-freezing]').getBoundingClientRect().top; return y > 0 && y < 400; });
      check('the note at the top goes to it', true);
      await page.click('#tab-m');
      check('the method marks the place to stop', (await page.$$eval('.method li', (l) => l.findIndex((x) => x.querySelector('.stop')))) === 5);
      await open('/r/paneer-ruby--chicken');
      check('a version can freeze differently', /Stop after step 7[\s\S]*Rice or naan/.test(await box()), await box());
      await open('/r/carbonara');
      check('nothing about it on a dish that doesn’t freeze', !(await page.$('[data-freezing], [data-freeze]')));
      await open('/cook/paneer-ruby?step=6');
      check('cook mode says when to stop', (await page.textContent('.slide')).includes('Freezing it? Stop here.'));
      await open('/search?ahead=freeze');
      await page.waitForSelector('.card');
      const found = parseInt(await page.textContent('[data-count]'), 10);
      check('Search has the same ones as a filter', found === all.length, [found, all.length]);
    }),

    group('together', {}, async ({ page, open, saved, shot }) => {
      await page.clock.setFixedTime(new Date(2027, 0, 9, 10, 0)); // a Saturday morning
      await open('/together');
      await page.click('[data-menu="0"]');
      const times = await page.$$eval('.when time', (l) => l.map((t) => t.textContent.split(':').reduce((h, m) => h * 60 + Number(m), 0)));
      check('the order runs forwards and ends at seven', times.every((t, i) => !i || t > times[i - 1]) && times.at(-1) === 19 * 60, times);
      check('every step of every dish is in it', (await page.$$('.job')).length >= 27, (await page.$$('.job')).length);
      await page.click('.job .tick >> nth=0');
      check('ticking a job keeps it', Object.keys((await saved()).together.done).length === 1);
      await shot('list');
      await page.click('[data-late] button');
      check('running late moves dinner', (await page.textContent('.table time')) === '19:10', await page.textContent('.table time'));
      await page.click('.picked [data-remove="3"]');
      check('taking a dish off starts a new list', (await page.$$('.picked .meal')).length === 3 && !Object.keys((await saved()).together.done).length);
      await page.fill('[data-time]', '11:00');
      check('says when there isn’t time', (await page.textContent('.together .tip')).includes('needed to start'), await page.textContent('[data-plan-out]').then((t) => t.slice(0, 120)));
      await open('/r/tiramisu');
      await page.click('#tab-m');
      await page.click('[data-with]');
      await page.waitForSelector('.picked');
      check('a recipe can be added from its own page', (await saved()).together.dishes.some((d) => d.id === 'tiramisu'));
      await page.click('[data-back]');
      await page.waitForSelector('.recipe');
      check('and Back goes to the recipe', true);
      check('joining the menu already there', (await saved()).together.dishes.length === 4);
    }),

    group('own', {}, async ({ page, open, saved, shot }) => {
      await open('/saved?show=mine');
      await page.click('.empty a');
      await page.fill('[name=paste]', PASTE);
      await page.click('.paste button');
      const v = (k) => page.inputValue(`[name=${k}]`);
      check('a pasted recipe fills the form', (await v('title')) === 'Nan\'s Chicken Stew' && (await v('prep')) === '20' && (await v('cook')) === '90' && (await page.textContent('.write .stepper output')) === '6', [await v('title'), await v('prep'), await v('cook')]);
      check('with the ingredients and method apart', (await v('ingredients')).split('\n').length === 5 && (await v('method')).split('\n').length === 3, await v('method'));
      await shot('form');
      await page.reload();
      await page.waitForSelector('.write');
      check('half-typed work survives closing the app', (await v('title')).startsWith('Nan'));
      await page.setInputFiles('[data-photo]', path.join(PUBLIC, 'img/thumb/moussaka.webp'));
      await page.waitForSelector('.photo.got');
      await page.click('.write .btn.butter');
      await page.waitForSelector('.recipe.own');
      const id = Object.keys((await saved()).mine)[0];
      check('it opens as a recipe, with the photo', (await page.getAttribute('.hero img', 'src')).startsWith('blob:'));
      await shot('recipe');
      check('fits the phone', (await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
      await page.click('[data-step="1"]');
      await page.click('#tab-m');
      check('amounts in the method scale', (await page.textContent('.method')).includes('470ml'), await page.textContent('.method'));
      await page.click('[data-shop]');
      await page.click('[data-back]');
      await open('/shop');
      const shop = await page.textContent('.shop');
      check('its shopping lands in the right aisles', /Fruit & veg.*onions/s.test(shop) && /Meat & fish.*chicken thighs/s.test(shop), shop.slice(0, 300));
      await open('/search?q=stew');
      check('search finds it', (await page.$$(`[data-id="${id}"]`)).length === 1);
      await open('/plan');
      await page.click('.today [data-add]');
      await page.fill('.sheet input', 'nan');
      await page.click(`.sheet [data-pick="${id}"]`);
      check('it can be planned, without made-up nutrition', !/NaN/.test(await page.textContent('.plan')));
      await open('/search?sort=protein');
      check('sorting puts it last, not first', (await page.getAttribute('.grid .card', 'data-id')) !== id);
      await open(`/cook/${id}?step=1`);
      check('cook mode has its timers', (await page.textContent('.times')).includes('10 min'));
      await open(`/edit/${id}`);
      await page.fill('[name=title]', '');
      await page.click('.write .btn.butter');
      check('asks for a name', (await page.textContent('[data-err]')).includes('name'));
      await page.fill('[name=title]', 'Nan’s Best Stew');
      await page.click('.write .btn.butter');
      await page.waitForSelector('.recipe.own');
      check('changes are kept', (await page.textContent('.recipe h1')) === 'Nan’s Best Stew');
      await page.click('[aria-label="Edit this recipe"]');
      await page.click('[data-delete]');
      await page.waitForSelector('.saved');
      check('it can be deleted', !(await page.$$(`[data-id="${id}"]`)).length);
      await page.click('#toast button');
      await page.waitForSelector(`[data-id="${id}"]`);
      check('and brought back, photo and all', (await page.getAttribute(`[data-id="${id}"] img`, 'src')).startsWith('blob:'));
      await open('/add');
      await page.fill('[name=paste]', 'https://example.com/pea-soup');
      await page.click('.paste button');
      await page.waitForSelector('.write');
      check('a link fills the form', (await v('title')) === 'Pea & Ham Soup' && (await v('cook')) === '90' && (await v('n0')) === '410' && (await v('ingredients')).startsWith('500g'), await v('title'));
      await page.click('.write .btn.butter');
      await page.waitForSelector('.recipe.own');
      const last = await page.$eval('.ings li:last-child .name', (x) => [x.querySelector('b').textContent, x.querySelector('small')?.textContent]);
      check('the food is told apart from what’s done to it', last.join('|').toLowerCase() === 'onions|finely chopped', last);
    }),

    group('pair', {}, async ({ page: a, open, shot }) => {
      const has = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('dollop:v1')));
      const seed = (p, s) => p.addInitScript((x) => localStorage.getItem('dollop:v1') || localStorage.setItem('dollop:v1', x), JSON.stringify(s));
      const device = async (s, at = '/saved', size = { width: 820, height: 1180 }) => { const c = await browser.newContext({ viewport: size, serviceWorkers: 'block', reducedMotion: 'reduce' }); await c.addInitScript(() => { try { sessionStorage.dollopStarted = 1; } catch {} }); const p = await c.newPage(); p.setDefaultTimeout(6000); await seed(p, s); await p.goto(`${base}#${at}`); await p.waitForSelector('.screen'); return p; };
      const post = async (q) => { const r = await api.sync.POST(new Request('http://localhost/api/sync', { method: 'POST', body: JSON.stringify(q) })); return { status: r.status, ...(await r.json()) }; };
      const sign = async (p, email) => { await p.fill('.account [name=email]', email); await p.fill('.account [name=password]', 'correct horse'); await p.click('.account button:not([data-peek])'); };
      /** Sync each of these in turn, as leaving the app open would. */
      const sync = async (...pages) => { for (const p of pages) await p.evaluate(async (b) => { const m = await import(`${b}js/sync.js`); for (let i = 0; i < 2; i += 1) { while (m.status.busy) await new Promise((r) => setTimeout(r, 20)); await m.syncNow(); } }, base); };
      const at = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };
      const [today, next, later] = [0, 1, 2].map(at);
      const on = async (p, d) => ((await has(p)).plan[d] ?? []).map((m) => `${m.id}${m.sh ? '*' : ''} ${m.serves}/${m.eat ?? 1}`).join(', ');
      const show = (p, path) => p.evaluate((h) => { location.hash = h; }, `#${path}`).then(() => p.waitForTimeout(80));
      const meal = (p, d, id) => p.locator(`[data-day="${d}"] .meal`, { has: p.locator(`[href="#/r/${id}"]`) });
      const week = (d) => `/plan?week=${d}`;

      await seed(a, { saved: { moussaka: 1 }, notes: { moussaka: 'secret' }, training: { [today]: { l: 2, s: [] } }, plan: { [today]: [{ id: 'moussaka', serves: 2 }], [next]: [{ id: 'tiramisu', serves: 1 }] }, shop: { recipes: [{ id: 'moussaka', serves: 4 }], extra: [{ id: 1, name: 'Kitchen roll', done: false }], done: { aubergines: 1 } } });
      await open('/with');
      check('planning together starts with an account', (await a.textContent('.mates')).includes('Create an account') && !(await a.isVisible('[name=name]')));
      await a.click('text=Create an account');
      await sign(a, 'one@example.com');
      await a.waitForSelector('.with-nudge');
      await a.click('.with-nudge');
      await a.fill('[name=name]', 'Ari');
      await shot('start');
      await a.click('text=Make an invitation');
      await a.waitForSelector('[data-code]');
      const invite = await a.textContent('[data-code]');
      await shot('invite');
      check('the invitation isn’t the code to their kitchen', invite.replace(/-/g, '') !== (await a.evaluate(() => JSON.parse(localStorage.getItem('dollop:sync')).code)) && /^\w{4}-\w{4}-\w{4}$/.test(invite));
      await open(week(today));
      check('nothing to share with until someone joins', !(await a.isVisible('[data-sharing]')));

      // Someone opens the link, makes an account and comes straight back
      const b = await device({ plan: { [today]: [{ id: 'pad-thai', serves: 1 }] }, shop: { recipes: [{ id: 'moussaka', serves: 2 }, { id: 'pad-thai', serves: 1 }], extra: [{ id: 2, name: 'Bin bags', done: false }], done: { 'rice noodles': 1 } } }, `/with?code=${invite.replace(/-/g, '')}`, { width: 390, height: 844 });
      check('an invitation says what it’s for', (await b.textContent('.lead-in')).includes('asked to plan together'));
      await b.click('text=Create an account');
      await sign(b, 'two@example.com');
      await b.waitForSelector('[name=code]');
      check('making an account leads back to the invitation', (await b.inputValue('[name=code]')) === invite);
      await b.screenshot({ path: path.join(SHOTS ?? ".", "pair-join.png") });
      await b.click('form .btn');
      check('a name’s needed', await b.isVisible('[name=name]:invalid'));
      await b.fill('[name=name]', 'Bo');
      await b.click('form .btn');
      await b.waitForSelector('[data-names]');
      check('joined, and told who with', (await b.textContent('[data-names]')) === 'Ari');
      await b.screenshot({ path: path.join(SHOTS ?? ".", "pair-joined.png") });
      await open('/with');
      await sync(a);
      check('the first person sees they’ve joined, without doing anything', (await a.textContent('[data-names]')) === 'Bo');
      const list = async (p) => { const { shop } = await has(p); return `${shop.recipes.map((r) => `${r.id} ${r.serves}`).sort()} | ${shop.extra.map((x) => `${x.name}${x.done ? ' done' : ''}`).sort()} | ${Object.keys(shop.done).sort()}`; };
      check('the two shopping lists become one', (await list(a)) === (await list(b)) && /moussaka 4.*pad-thai 1.*Bin bags.*Kitchen roll/.test(await list(a)), [await list(a), await list(b)]);
      check('their plans don’t', (await on(a, today)) === 'moussaka 2/1' && (await on(b, today)) === 'pad-thai 1/1', [await on(a, today), await on(b, today)]);

      // Sharing a meal
      await open(week(today));
      await meal(a, today, 'moussaka').locator('[data-sharing]').click();
      check('a shared meal says who with', (await meal(a, today, 'moussaka').textContent()).includes('With Bo'));
      await shot('shared');
      await show(b, week(today));
      await sync(a, b);
      check('it’s on the other plan, next to what was there', (await on(b, today)) === 'pad-thai 1/1, moussaka* 2/1', await on(b, today));
      check('and it’s shown there straight away', (await meal(b, today, 'moussaka').textContent()).includes('With Ari'));
      await b.screenshot({ path: path.join(SHOTS ?? ".", "pair-theirs.png") });
      check('a meal that isn’t shared stays private', !(await has(b)).plan[next]);
      const inside = JSON.stringify(await has(b));
      check('so do notes, saved recipes and training', !inside.includes('secret') && !inside.includes('tiramisu') && !Object.keys((await has(b)).training).length);
      const table = await post({ op: 'sync', v: 3, code: invite.replace(/-/g, ''), rev: 0, changes: {} });
      check('they never leave their own kitchen', !/secret|tiramisu|training/.test(JSON.stringify(table)) && Object.keys(table.items).every((k) => /^(?:who|meal|shop)\//.test(k)), Object.keys(table.items));

      // Changing it
      const press = async (p, d, id, kind, way, n = 1) => { for (let i = 0; i < n; i += 1) await meal(p, d, id).locator(`[data-stepper=${kind}] [data-step="${way}"]`).click(); };
      await press(b, today, 'moussaka', 'serves', 1, 2);
      await press(b, today, 'moussaka', 'eat', 1, 2);
      await sync(b, a);
      check('how much is cooked changes for both, how much is eaten doesn’t', (await on(a, today)) === 'moussaka* 4/1' && (await on(b, today)) === 'pad-thai 1/1, moussaka* 4/2', [await on(a, today), await on(b, today)]);
      const kitchen = async (p) => post({ op: 'sync', v: 3, code: await p.evaluate(() => JSON.parse(localStorage.getItem('dollop:sync')).code), rev: 0, changes: {} });
      check('Triline sees what each of them eats', (await kitchen(b)).items[`plan/${today}`][1].find((m) => m.id === 'moussaka').eat === 2 && !(await kitchen(a)).items[`plan/${today}`][1][0].eat);

      // Another of the first person's devices
      const a2 = await device({ shop: { recipes: [], extra: [{ id: 9, name: 'Foil', done: false }], done: {} } }, '/sync');
      await sign(a2, 'one@example.com');
      await a2.waitForSelector('[data-email]');
      await sync(a2, a, b);
      check('signing in elsewhere brings the sharing too', (await on(a2, today)) === 'moussaka* 4/1' && Object.values((await has(a2)).who).map((w) => w.name).sort().join() === 'Ari,Bo', await on(a2, today));
      check('and the one shopping list, with anything that was only on that device', (await list(a2)) === (await list(a)) && (await list(b)).includes('Foil'), [await list(a2), await list(a)]);
      await show(a2, week(today));
      await press(a2, today, 'moussaka', 'eat', 1);
      await press(a2, today, 'moussaka', 'serves', -1);
      await sync(a2, a, b, a2);
      check('a change on one person’s iPad reaches their phone and the other person', (await on(a, today)) === 'moussaka* 3/1.5' && (await on(a2, today)) === 'moussaka* 3/1.5' && (await on(b, today)) === 'pad-thai 1/1, moussaka* 3/2', [await on(a, today), await on(a2, today), await on(b, today)]);

      await show(a2, '/sync');
      await a2.click('[data-out]');
      await a2.click('.sheet [data-out], .sheet [data-yes], .sheet .btn:has-text("Sign out")').catch(() => {});
      await a2.waitForSelector('.account');
      check('signing out takes the sharing off that device', !(await has(a2)).table && !Object.keys((await has(a2)).plan).length && !(await a2.evaluate(() => localStorage.getItem('dollop:table'))));
      await sync(a);
      check('but not off the account', (await a.evaluate(async (base) => (await import(`${base}js/table.js`)).names(), base)) === 'Bo');
      await sign(a2, 'one@example.com');
      await a2.waitForSelector('[data-email]');
      await sync(a2);
      check('and signing in again brings it back', (await on(a2, today)) === 'moussaka* 3/1.5' && (await list(a2)) === (await list(a)), [await on(a2, today), await list(a2)]);
      await show(a2, week(today));

      // Adding one that's shared from the start
      await show(b, week(later));
      await b.click(`[data-day="${later}"] [data-add]`);
      check('a dinner’s shared unless they say not', await b.isChecked('[data-both]'));
      await b.screenshot({ path: path.join(SHOTS ?? ".", "pair-pick.png") });
      await b.click('.sheet [data-when=breakfast]');
      check('a breakfast isn’t, unless they say so', !(await b.isChecked('[data-both]')));
      await b.click('.sheet [data-when=dinner]');
      await b.fill('.sheet input[type=search]', 'green curry');
      const picked = await b.getAttribute('[data-pick]', 'data-pick');
      await b.click('[data-pick]');
      await sync(b, a);
      check('added to both plans at once', (await on(a, later)).startsWith(`${picked}* `), await on(a, later));
      await open('/r/ragu-bolognese').catch(() => {});

      // Shopping
      await open('/shop');
      await a.click('[data-empty]');
      await sync(a, b);
      check('emptying the list empties it for both', (await list(b)) === ' |  | ', await list(b));
      await open(week(today));
      const days = async (p) => Object.entries((await has(p)).plan).filter(([d]) => d >= today).flatMap(([, l]) => l);
      await a.click('[data-shop]');
      const first = await list(a);
      await sync(a, b);
      await show(b, week(today));
      await b.click('[data-shop]');
      await sync(b, a);
      check('shopping for the same meal twice doesn’t double it', (await list(b)).includes('moussaka 3') && (await list(a)) === (await list(b)) && (await list(b)).includes('pad-thai'), [first, await list(b)]);
      await b.click('[data-shop]');
      check('they’re told, and can add it again', (await b.textContent('#toast')).includes('already') && (await b.textContent('#toast button')) === 'Add again');
      await open('/shop');
      await show(b, '/shop');
      await a.waitForSelector('[data-key]');
      const tick = await a.getAttribute('[data-key]', 'data-key');
      await a.click('[data-key]');
      await b.waitForFunction((k) => document.querySelector(`[data-key="${k}"]`)?.getAttribute('aria-pressed') === 'true', tick, { timeout: 9000 });
      check('a tick shows on the other phone within seconds', true);
      check('the list says it’s shared', (await b.textContent('.with-line')).includes('You and Ari share this list'));
      await b.screenshot({ path: path.join(SHOTS ?? ".", "pair-shop.png") });
      check('no doubled shopping', (await days(a)).filter((m) => m.sh).every((m) => m.got === m.serves || !m.serves));

      // Their own recipe goes along with a meal
      await a.evaluate(async (base) => { const m = await import(`${base}js/mine.js`); m.keep('my-pie', { title: 'Family pie', ingredients: '200g flour\n100g butter', method: 'Make the pie.', serves: 2 }); }, base);
      await a.evaluate(async ([base, d]) => { const { state, save } = await import(`${base}js/core.js`); const t = await import(`${base}js/table.js`); (state.plan[d] ??= []).push(t.shareMeal({ id: 'my-pie', serves: 2 })); save(); }, [base, later]);
      await sync(a, b);
      await show(b, week(later));
      await sync(b);
      check('a shared meal brings someone’s own recipe with it', await meal(b, later, 'my-pie').isVisible() && (await has(b)).mine['my-pie'].title === 'Family pie');

      // Taking one off
      await open(week(today));
      await meal(a, today, 'moussaka').locator('[data-remove]').click();
      await shot('take-off');
      await a.click('[data-who=me]');
      await sync(a, b, a2);
      check('leaving a meal to the other person', (await on(a, today)) === '' && (await on(a2, today)) === '' && (await on(b, today)) === 'pad-thai 1/1, moussaka 3/2', [await on(a, today), await on(b, today), await on(a2, today)]);
      await open(week(later));
      await meal(a, later, 'my-pie').locator('[data-remove]').click();
      await a.click('[data-who=all]');
      await sync(a, b, a2);
      check('taking a meal off for everyone', !(await on(b, later)).includes('my-pie') && !(await on(a2, later)).includes('my-pie') && (await on(b, later)).startsWith(picked), await on(b, later));
      await a.click('#toast button');
      await sync(a, b);
      check('and changing your mind', (await on(b, later)).includes('my-pie* 2'), await on(b, later));
      await meal(a, later, 'my-pie').locator('[data-sharing]').click();
      await sync(a, b);
      check('not sharing one any more keeps it for whoever added it', (await on(a, later)).includes('my-pie 2') && !(await on(b, later)).includes('my-pie'), [await on(a, later), await on(b, later)]);

      // From one person's freezer
      await a.evaluate(async ([base, d]) => { const { state, save } = await import(`${base}js/core.js`); const t = await import(`${base}js/table.js`); state.stock.k = { id: 'moussaka', n: 4, at: d }; (state.plan[d] ??= []).push(t.shareMeal({ id: 'moussaka', serves: 0, frozen: true, out: 2, meal: 'lunch' })); save(); }, [base, today]);
      await b.evaluate(async ([base, d]) => { const { state, save } = await import(`${base}js/core.js`); state.stock.k = { id: 'moussaka', n: 4, at: d }; save(); }, [base, today]);
      await sync(a, b);
      await show(b, week(today));
      await sync(b);
      const count = (p) => p.evaluate(async (base) => { const f = await import(`${base}js/freezer.js`); return [f.total('moussaka'), f.left('moussaka')].join(); }, base);
      check('a shared meal comes out of one freezer, not both', (await count(a)) === '4,2' && (await count(b)) === '4,4' && (await b.textContent(`[data-day="${today}"]`)).includes('From Ari’s freezer'), [await count(a), await count(b)]);

      // Fill the gaps
      const ahead = at(7);
      await open(week(ahead));
      await a.click('[data-fill]');
      check('filling the gaps asks which to share', (await a.getAttribute('[data-share=dinner]', 'aria-pressed')) === 'true' && (await a.getAttribute('[data-share=lunch]', 'aria-pressed')) === 'false');
      await shot('fill');
      await a.click('[data-go]');
      await sync(a, b);
      const filled = Object.entries((await has(b)).plan).filter(([d]) => d >= ahead).flatMap(([, l]) => l);
      check('only the dinners are on the other plan', filled.length >= 1 && filled.every((m) => m.sh && !m.meal && m.serves >= 2), filled.slice(0, 2));
      await a.click('#toast button');
      await sync(a, b);
      check('undoing that takes them off again', !Object.entries((await has(b)).plan).some(([d]) => d >= ahead));

      // Codes that aren't invitations
      check('an older Dollop is never sent things it doesn’t know', Object.keys((await post({ op: 'sync', v: 2, code: invite.replace(/-/g, ''), rev: 0, changes: {} })).items).every((k) => k.startsWith('shop/') || k.startsWith('mine/')) && !(await post({ op: 'sync', v: 2, code: (await a.evaluate(() => JSON.parse(localStorage.getItem('dollop:sync')).code)), rev: 0, changes: {} })).items.table);
      const c = await device({}, '/with');
      await c.click('text=Create an account');
      await sign(c, 'three@example.com');
      await c.waitForSelector('.with-nudge');
      await c.fill('.join:not(.account) [name=code], .join [name=code]', invite).catch(() => {});
      await show(c, '/with');
      await c.click('[data-side=join]');
      await c.fill('[name=code]', await a.evaluate(() => JSON.parse(localStorage.getItem('dollop:sync')).code));
      await c.fill('[name=name]', 'Cam');
      await c.click('form .btn');
      await c.waitForFunction(() => document.querySelector('[data-err]')?.textContent);
      check('a whole kitchen’s code is turned away', (await c.textContent('[data-err]')).includes('whole kitchen') && !(await has(c)).table);
      await c.fill('[name=code]', 'AAAABBBBCCCC');
      await c.click('form .btn');
      await c.waitForFunction(() => document.querySelector('[data-err]')?.textContent.includes('Nobody'));
      check('so is one nobody’s using', true);

      // Stopping
      await show(b, '/with');
      const shared = await list(b);
      await b.click('[data-leave]');
      await b.screenshot({ path: path.join(SHOTS ?? ".", "pair-stop.png") });
      await b.click('[data-yes]');
      await b.waitForSelector('[data-side]');
      await sync(a, a2);
      check('stopping keeps the meals and the list for both', (await on(b, later)).startsWith(`${picked} `) && (await on(a, later)).includes(picked) && (await list(b)) === shared && (await list(a)) === shared, [await on(a, later), await on(b, later), await list(b), shared]);
      await b.evaluate(async ([base, d]) => { const { state, save } = await import(`${base}js/core.js`); delete state.plan[d]; state.shop.extra = []; save(); }, [base, later]);
      await sync(b, a);
      check('after that, changes are only their own', (await on(a, later)).includes(picked));
      await open('/with');
      check('the first person can invite someone else', await a.isVisible('[data-code]') && (await a.textContent('.mates')).includes('Cancel the invitation'));
      await a.click('[data-leave]');
      await a.waitForSelector('[data-side]');
      check('the last one out clears it away', (await post({ op: 'sync', v: 3, code: invite.replace(/-/g, ''), rev: 0, changes: {} })).why === 'none');
      await sync(a2, b);
      check('and their other devices follow', !(await has(a2)).table && !(await has(b)).table && (await on(a2, later)).includes(picked) && (await list(a2)) === (await list(a)), [(await has(a2)).table, await on(a2, later), await list(a2), await list(a)]);
      await a2.evaluate(async (base) => { const { state, save } = await import(`${base}js/core.js`); state.shop.extra.push({ id: 77, name: 'Candles', done: false }); save(); }, base);
      await a.fill('[name=name]', 'Ari');
      await a.click('text=Make an invitation');
      await a.waitForSelector('[data-code]');
      await sync(a2, a, a2);
      check('a device that was already signed in joins in, with what it hadn’t sent yet', (await has(a2)).table.code === (await has(a)).table.code && (await list(a2)) === (await list(a)) && (await list(a)).includes('Candles'), [await list(a2), await list(a)]);
      for (const p of [b, a2, c]) await p.context().close();
    }),
    group('allergies', {}, async ({ page, open, saved, shot }) => {
      const d = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'data/recipes.json')));
      const R = new Map([...d.recipes, ...d.versions].map((r) => [r.id, r]));
      const title = (id) => R.get(id).title;
      const bad = (keys) => (id) => { const r = R.get(id); return !r || keys.some((k) => (k === 'onion' ? !r.swaps[1] : r.contains[k])); };
      const pick = async (...keys) => { await open('/settings'); for (const k of keys) await page.click(`[data-avoid=${k}]`); };
      await open('/settings');
      check('Settings has somewhere for allergies, with nothing chosen', (await page.$$('[data-avoid]')).length === 18 && !(await page.$('[data-avoid][aria-pressed=true]')) && (await page.textContent('[data-left]')).includes('everything'));
      await pick('nuts', 'tomato');
      const all = d.recipes.length;
      const fits = d.recipes.filter((r) => [r, ...d.versions.filter((v) => v.of === r.id)].some((x) => !bad(['nuts', 'tomato'])(x.id))).length;
      check('it says how many recipes are left', (await page.textContent('[data-left]')).startsWith(`${fits} of ${all} recipes`), await page.textContent('[data-left]'));
      await shot('settings');
      await page.reload();
      check('the choice is remembered', (await page.$$('[data-avoid][aria-pressed=true]')).length === 2 && Object.keys((await saved()).avoid).sort().join() === 'nuts,tomato');

      // Nothing that's suggested anywhere has either in it
      await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('dollop:v1')); s.fridge = ['tomatoes', 'almonds', 'chicken']; localStorage.setItem('dollop:v1', JSON.stringify(s)); });
      const seen = [];
      const places = ['/', '/search?all=1', '/search?q=tomato', '/freezer', '/fridge', '/pizza', '/skills/sear', '/r/moussaka', ...['everyday', 'quick', 'veg', 'plants', 'curry', 'bites', 'sweet', 'bake', 'guests', 'noodles'].map((k) => `/c/${k}`)];
      for (const at of places) { await open('/settings'); await open(at); await page.waitForTimeout(60); seen.push(...(await page.$$eval('.card[data-id], .feature[data-id]', (l) => l.map((x) => x.dataset.id))).map((id) => [at, id])); }
      check('nothing suggested anywhere has them in', seen.length > 250 && !seen.some(([, id]) => bad(['nuts', 'tomato'])(id)), [seen.length, ...seen.filter(([, id]) => bad(['nuts', 'tomato'])(id)).slice(0, 5)]);
      const ruled = await page.evaluate(async () => { const { COLLECTIONS, tonight } = await import('./js/collections.js'); const f = await import('./js/freezer.js'); const w = await import('./js/week.js'); const u = await import('./js/fridge.js'); return [...Object.values(COLLECTIONS).flatMap((c) => c.list()), ...Array.from({ length: 200 }, (_, n) => tonight('2027-02-03', n)), ...f.freezable(), ...w.ideas('breakfast'), ...w.ideas('lunch'), ...w.ideas('dinner'), ...u.useUp(['tomatoes', 'almonds']).map((x) => x.r)].map((r) => r.id); });
      check('however far you scroll or shuffle', ruled.length > 900 && !ruled.some(bad(['nuts', 'tomato'])), ruled.filter(bad(['nuts', 'tomato'])).slice(0, 5));
      const other = d.versions.find((v) => bad(['nuts', 'tomato'])(v.of) && !bad(['nuts', 'tomato'])(v.id));
      check('a dish with a version that’s fine shows that one', !other || ruled.includes(other.id), other?.id);

      // Searching says what's been left out
      const nutty = d.recipes.find((r) => r.contains.nuts && /almond/i.test(r.title));
      await open(`/search?q=${encodeURIComponent(nutty.title)}`);
      check('a search leaves it out and says so', !(await page.$(`.card[data-id="${nutty.id}"]`)) && /something you avoid/.test(await page.textContent('[data-count]')), await page.textContent('[data-count]'));
      await shot('left-out');
      await page.click('[data-every]');
      check('it can still be found, with a warning', (await page.textContent(`.card[data-id="${nutty.id}"] .avoided`)).includes('Has nuts'));
      await shot('shown');
      await page.click('[data-every]');
      check('and hidden again', !(await page.$(`.card[data-id="${nutty.id}"]`)));
      await open('/search');
      await page.click('[data-filter]');
      check('the filter says it’s already done', (await page.textContent('.filters')).includes('Already leaving out nuts and raw tomato'));
      await page.keyboard.press('Escape');
      await open(`/r/${nutty.id}`);
      check('its recipe warns you at the top', (await page.textContent('.avoid')).includes('Contains nuts'), await page.textContent('.avoid'));
      check('before there’s any need to scroll', await page.$eval('.title .has-it', (x) => x.textContent.includes('Has nuts') && x.getBoundingClientRect().bottom < document.querySelector('.cta .btn').getBoundingClientRect().top));
      await open('/r/padron');
      check('a recipe that’s fine doesn’t', !(await page.$('.avoid, .has-it')));

      // Swaps
      await pick('nuts', 'tomato', 'gluten', 'onion');
      const swap = d.recipes.find((r) => r.contains.gluten && r.swaps[0] && r.swaps[0] !== 'free' && r.contains.onion && r.swaps[1]);
      await open(`/r/${swap.id}`);
      check('it says how to make it anyway, where there’s a way', (await page.textContent('.avoid')).includes(swap.swaps[0]) && (await page.textContent('.avoid')).includes(swap.swaps[1]), await page.textContent('.avoid'));
      await shot('recipe');
      await pick('gluten', 'milk', 'lactose');
      const milky = d.recipes.find((r) => r.contains.milk && r.contains.lactose && r.swaps[3] && r.swaps[3] !== 'free');
      await open(`/r/${milky.id}`);
      check('a milk allergy is never told to use lactose-free milk', !(await page.textContent('.avoid')).includes(milky.swaps[3]) && !(await page.textContent('.avoid')).includes('lactose'), await page.textContent('.avoid'));
      await pick('milk');
      await open(`/r/${milky.id}`);
      check('someone avoiding lactose is', (await page.textContent('.avoid')).includes(milky.swaps[3]));
      await pick('lactose', 'onion');
      check('everything can be taken off', !Object.keys((await saved()).avoid).length);

      // Planning
      await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('dollop:v1')); s.avoid = { gluten: 1, nuts: 1 }; s.saved = { moussaka: 1 }; s.mine = { 'my-pie': { at: 1, title: 'Family pie', ingredients: '200g flour', method: 'Bake it.', serves: 2 } }; s.stock = { k: { id: 'everyday-bolognese', n: 8, at: '2031-03-01' }, l: { id: 'creamy-tomato-soup', n: 8, at: '2031-03-01' } }; localStorage.setItem('dollop:v1', JSON.stringify(s)); });
      await page.reload();
      await open('/r/my-pie');
      check('your own recipes say to check them yourself', (await page.textContent('.avoid')).includes('can’t check your own'));
      await open('/plan?week=2031-03-03');
      const wed = '[data-day="2031-03-05"]';
      await page.click(`${wed} [data-add]`);
      const offered = async () => page.$$eval('[data-pick]', (l) => l.map((x) => x.dataset.pick));
      const ideas = [];
      for (const w of ['breakfast', 'lunch', 'dinner']) { await page.click(`.sheet [data-when=${w}]`); ideas.push(...await offered()); }
      await page.click('.sheet [data-frozen]');
      ideas.push(...await offered());
      check('ideas for a day leave them out', ideas.length > 25 && !ideas.filter((id) => id !== 'my-pie').some(bad(['gluten', 'nuts'])), ideas.filter(bad(['gluten', 'nuts'])).slice(0, 4));
      await page.click('.sheet [data-frozen]');
      await page.fill('.sheet input[type=search]', 'moussaka');
      check('looking for one by name still finds it, marked', /Has .*gluten|Has gluten/.test(await page.textContent('[data-pick=moussaka]')), await page.textContent('[data-rows]'));
      await page.click('[data-pick=moussaka]');
      check('and it’s marked on the plan', (await page.textContent(`${wed} .short`)).includes('Has gluten'));
      await shot('plan');
      await page.click('[data-fill]');
      check('filling the gaps says what it leaves out', (await page.textContent('.safe')).includes('Nothing with gluten or nuts'), await page.textContent('.safe'));
      await page.keyboard.press('Escape');
      const runs = await page.evaluate(async () => {
        const { state } = await import('./js/core.js'); const { fillWeek } = await import('./js/week.js');
        const days = Array.from({ length: 7 }, (_, i) => `2031-04-${String(7 + i).padStart(2, '0')}`); const out = [];
        for (let n = 0; n < 40; n += 1) { for (const x of days) delete state.plan[x]; fillWeek(days, { breakfast: 2, lunch: 2, dinner: 2 }, { freezer: n % 2 > 0 }); out.push(days.flatMap((x) => (state.plan[x] ?? []).map((p) => p.id))); }
        return out;
      });
      check('forty weeks filled, and not one slips through', runs.every((l) => l.length >= 18) && !runs.flat().some(bad(['gluten', 'nuts'])), [Math.min(...runs.map((l) => l.length)), ...runs.flat().filter(bad(['gluten', 'nuts'])).slice(0, 4)]);

      // Everything at once
      await page.evaluate(async () => { const s = JSON.parse(localStorage.getItem('dollop:v1')); const { ALLERGENS } = await import('./js/data.js'); s.avoid = Object.fromEntries(Object.keys(ALLERGENS).map((k) => [k, 1])); s.mine = {}; localStorage.setItem('dollop:v1', JSON.stringify(s)); });
      for (const at of ['/', '/search', '/search?all=1', '/c/bake', '/pizza', '/freezer', '/fridge', '/together', '/skills', '/plan', '/settings']) { await page.goto(`${base}vercel.json`); await open(at); }
      check('avoiding the lot still works', (await page.textContent('[data-left]')).includes('recipes suit you'));
      await open('/c/bake');
      check('with a way to see what’s hidden', (await page.textContent('[data-count]')).includes('something you avoid'));
      await page.setViewportSize({ width: 320, height: 640 });
      for (const at of ['/settings', '/r/moussaka', '/c/bake']) { await open(at); check(`nothing runs off a small screen: ${at}`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); }
    }),
    group('allergies together', {}, async ({ page: a, open, shot }) => {
      const d = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'data/recipes.json')));
      const R = new Map([...d.recipes, ...d.versions].map((r) => [r.id, r]));
      const has = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('dollop:v1')));
      const c2 = async (hash) => { const c = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce' }); await c.addInitScript(() => { try { sessionStorage.dollopStarted = 1; } catch {} }); const p = await c.newPage(); p.setDefaultTimeout(6000); await p.goto(`${base}#${hash}`); await p.waitForSelector('.screen'); return p; };
      const sign = async (p, mail, kind = 'up') => { if (kind === 'up') await p.click('text=Create an account'); await p.fill('.account [name=email]', mail); await p.fill('.account [name=password]', 'correct horse'); await p.click('.account button:not([data-peek])'); };
      const sync = async (...pages) => { for (const p of pages) await p.evaluate(async (b) => { const m = await import(`${b}js/sync.js`); for (let i = 0; i < 2; i += 1) { while (m.status.busy) await new Promise((r) => setTimeout(r, 20)); await m.syncNow(); } }, base); };
      const show = (p, path) => p.evaluate((h) => { location.hash = h; }, `#${path}`).then(() => p.waitForTimeout(80));
      await open('/with');
      check('planning together says allergies are shared', (await a.textContent('.mates')).includes('allergies'));
      await sign(a, 'four@example.com');
      await a.waitForSelector('.with-nudge');
      await open('/settings');
      await a.click('[data-avoid=nuts]');
      await open('/with');
      await a.fill('[name=name]', 'Ari');
      await a.click('text=Make an invitation');
      await a.waitForSelector('[data-code]');
      const invite = (await a.textContent('[data-code]')).replace(/-/g, '');
      const b = await c2(`/with?code=${invite}`);
      await sign(b, 'five@example.com');
      await b.waitForSelector('[name=code]');
      await b.fill('[name=name]', 'Bo');
      await b.click('form .btn');
      await b.waitForSelector('[data-names]');
      await show(b, '/settings');
      check('each sees what the other avoids', (await b.textContent('[data-two]')).includes('Ari avoids nuts'), await b.textContent('[data-two]'));
      await b.click('[data-avoid=tomato]');
      await b.click('[data-avoid=strawberry]');
      await b.screenshot({ path: path.join(SHOTS ?? '.', 'allergies-two.png'), fullPage: true });
      await sync(b, a);
      check('but doesn’t have to avoid it too', Object.keys((await has(a)).avoid).join() === 'nuts' && Object.keys((await has(b)).avoid).sort().join() === 'strawberry,tomato');
      const a2 = await c2('/sync');
      await sign(a2, 'four@example.com', 'in');
      await a2.waitForSelector('[data-email]');
      await sync(a2, a, b, a2, a);
      check('another device gets the same choices', Object.keys((await has(a2)).avoid).join() === 'nuts');
      const said = async (p) => Object.values((await has(p)).who).map((w) => `${w.name}: ${(w.avoid ?? []).join()}`).sort().join(' / ');
      check('and passes on nothing out of date', (await said(a)) === 'Ari: nuts / Bo: strawberry,tomato' && (await said(b)) === (await said(a)) && (await said(a2)) === (await said(a)), [await said(a), await said(a2), await said(b)]);

      const weeks = (p, both) => p.evaluate(async (both) => {
        const { state } = await import('./js/core.js'); const { fillWeek } = await import('./js/week.js'); const keep = JSON.stringify([state.plan, state.shared]);
        const days = Array.from({ length: 7 }, (_, i) => `2031-04-${String(7 + i).padStart(2, '0')}`); const out = [];
        for (let n = 0; n < 40; n += 1) { for (const x of days) delete state.plan[x]; fillWeek(days, { breakfast: 1, lunch: 1, dinner: 2 }, { both }); out.push(...days.flatMap((x) => state.plan[x].map((p) => [p.sh ? 'shared' : 'own', p.id]))); }
        [state.plan, state.shared] = JSON.parse(keep); return out;
      }, both);
      const filled = await weeks(a, { dinner: true });
      const any = (kind, ...keys) => filled.filter(([k, id]) => k === kind && keys.some((x) => R.get(id).contains[x]));
      check('shared dinners suit both of them, every time', filled.filter(([k]) => k === 'shared').length === 280 && !any('shared', 'nuts', 'tomato', 'strawberry').length, any('shared', 'nuts', 'tomato', 'strawberry').slice(0, 4));
      check('their own meals only have to suit them', !any('own', 'nuts').length && any('own', 'tomato', 'strawberry').length > 0);

      const raw = d.recipes.find((r) => r.contains.tomato && !r.contains.nuts && !r.contains.strawberry && r.course === 'main');
      await open(`/r/${raw.id}`);
      check('a recipe says it’s not for the other person', (await a.textContent('.avoid')).includes('Contains raw tomato, which Bo avoids'), await a.textContent('.avoid'));
      await a.click('[data-plan]');
      check('so does planning it, if it’s shared', (await a.textContent('[data-avoid]')) === 'Has raw tomato, not for Bo');
      await shot('sheet');
      await a.click('.sheet .flip.both');
      check('and not if it isn’t', (await a.textContent('[data-avoid]')) === '');
      await a.click('.sheet .flip.both');
      await a.click('.sheet [data-day]');
      await open('/plan');
      check('it’s marked on the plan', (await a.textContent('.day.today .short')) === 'Has raw tomato, not for Bo');
      await a.click('[data-fill]:visible').catch(() => {});
      check('filling the gaps says whose is whose', (await a.textContent('.safe')).replace(/\s+/g, ' ').includes('Nothing with nuts. What you share with Bo won’t have strawberries or raw tomato.'), await a.textContent('.safe'));
      await shot('fill');
      await a.keyboard.press('Escape');

      await show(b, '/settings');
      await b.click('[data-set=tell]');
      await sync(b, a);
      check('it can be kept private', (await said(a)) === 'Ari: nuts / Bo: ' && Object.keys((await has(b)).avoid).length === 2, await said(a));
      await b.reload();
      await b.waitForSelector('.screen');
      await show(b, '/settings');
      await b.click('[data-avoid=celery]');
      await sync(b, a);
      check('and stays that way', (await said(a)) === 'Ari: nuts / Bo: ', await said(a));
      const old = await api.sync.POST(new Request('http://localhost/api/sync', { method: 'POST', body: JSON.stringify({ op: 'sync', v: 3, code: await a.evaluate(() => JSON.parse(localStorage.getItem('dollop:sync')).code), rev: 0, changes: {} }) })).then((r) => r.json());
      check('an older Dollop isn’t sent allergies it can’t use', !Object.keys(old.items).some((k) => k.startsWith('avoid/')) && old.items.table);
      await b.context().close();
      await a2.context().close();
    }),
    group('account', {}, async ({ page: a, ctx, open, shot }) => {
      const has = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('dollop:v1')));
      const seed = (p, s) => p.addInitScript((x) => localStorage.getItem('dollop:v1') || localStorage.setItem('dollop:v1', x), JSON.stringify(s));
      const device = async (s = {}) => { const c = await browser.newContext({ viewport: { width: 820, height: 1180 }, serviceWorkers: 'block', reducedMotion: 'reduce' }); await c.addInitScript(() => { try { sessionStorage.dollopStarted = 1; } catch {} }); const p = await c.newPage(); p.setDefaultTimeout(6000); await seed(p, s); await p.goto(`${base}#/saved`); await p.waitForSelector('.screen > *'); return p; };
      const post = async (q) => { const r = await api.sync.POST(new Request('http://localhost/api/sync', { method: 'POST', body: JSON.stringify(q), headers: { 'x-forwarded-for': q.ip ?? '' } })); return { status: r.status, ...(await r.json()) }; };
      const fill = async (p, email, password) => { await p.fill('.account [name=email]', email); await p.fill('.account [name=password]', password); await p.click('.account button:not([data-peek])'); };
      const day = new Date().toLocaleDateString('en-CA');
      await seed(a, { saved: { moussaka: 1 }, plan: { [day]: [{ id: 'moussaka', serves: 2 }] } });
      await open('/saved');
      check('Yours offers to sign in', (await a.textContent('.nudge')).includes('Sign in'));
      await a.click('.nudge');
      await a.click('[data-side=new]');
      await shot('create');
      await fill(a, 'Cook@Example.com ', 'short');
      check('a short password isn’t accepted', await a.isVisible('.account [name=password]:invalid') && !(await a.evaluate(() => localStorage.getItem('dollop:sync'))));
      await fill(a, 'Cook@Example.com ', 'correct horse');
      await a.waitForSelector('[data-email]');
      check('an account is made from what’s on this device', (await a.textContent('[data-email]')) === 'cook@example.com');
      await a.waitForFunction(() => document.querySelector('[data-says]').textContent.startsWith('Up to date'));
      await shot('signed-in');
      const code = await a.textContent('[data-code]');

      const b = await device({ saved: { tiramisu: 1 } });
      await b.click('.nudge');
      await fill(b, 'cook@example.com', 'wrong horse');
      await b.waitForFunction(() => document.querySelector('[data-err]').textContent);
      check('the wrong password gets nowhere', (await b.textContent('[data-err]')).includes('don’t match') && !(await b.isVisible('[data-email]')));
      await fill(b, ' COOK@example.com', 'correct horse');
      await b.waitForSelector('[data-email]');
      const two = await has(b);
      check('signing in brings the plan and saved recipes, and keeps this device’s', two.plan[day]?.[0].id === 'moussaka' && Object.keys(two.saved).sort().join() === 'moussaka,tiramisu', two.plan);
      await b.goto(`${base}#/r/pad-thai`);
      await b.click('[data-save=pad-thai] >> visible=true');
      await b.waitForFunction(() => !Object.keys(JSON.parse(localStorage.getItem('dollop:sync')).wait).length);
      await a.goto(`${base}vercel.json`); // picked up again later
      await open('/saved');
      await a.waitForFunction(() => document.querySelector('.saved [data-id=pad-thai]'), null, { timeout: 5000 }).catch(() => {});
      check('a recipe saved on the iPad is saved on the phone', await a.isVisible('.saved [data-id=pad-thai]'));

      const other = await post({ op: 'signup', email: 'someone@else.com', password: 'their own one' });
      const theirs = await post({ op: 'sync', v: 2, code: other.code, rev: 0, changes: {} });
      check('someone else’s account has its own empty kitchen', other.code !== code.replace(/-/g, '') && !Object.keys(theirs.items).length, theirs);
      check('one account for each email', (await post({ op: 'signup', email: 'COOK@example.com', password: 'something else' })).why === 'taken');
      check('no such account looks the same as a wrong password', (await post({ op: 'signin', email: 'nobody@example.com', password: 'something' })).why === 'wrong');
      const all = JSON.stringify([...database.data].map(([k, v]) => [k, [...v]]));
      check('nothing in the database can be read or opened', !/example\.com|horse/.test(all) && !all.includes(code.replace(/-/g, '')) && !all.includes(code));
      let last; for (let i = 0; i < 11; i += 1) last = await post({ op: 'signin', email: 'someone@else.com', password: `guess ${i}` });
      check('guessing passwords is stopped', last.why === 'tries' && last.status === 429, last);
      check('even with the right one, until later', (await post({ op: 'signin', email: 'someone@else.com', password: 'their own one' })).why === 'tries');

      await open('/sync');
      await a.click('[data-change]');
      await a.fill('.sheet [name=password]', 'a better one');
      await a.click('.sheet button:not([data-peek])');
      await a.waitForFunction(() => document.getElementById('toast').textContent.includes('New password'));
      check('a new password replaces the old one', (await post({ op: 'signin', email: 'cook@example.com', password: 'correct horse' })).why === 'wrong' && (await post({ op: 'signin', email: 'cook@example.com', password: 'a better one' })).code === code.replace(/-/g, ''));
      check('it takes the kitchen’s own code to change it', (await post({ op: 'password', email: 'cook@example.com', code: other.code, password: 'stolen now' })).why === 'match');

      await b.goto(`${base}#/sync`);
      await b.click('[data-out]');
      await b.waitForSelector('.account');
      const gone = await has(b);
      check('signing out clears this device', !Object.keys(gone.saved).length && !Object.keys(gone.plan).length && !(await b.evaluate(() => localStorage.getItem('dollop:sync'))), gone);
      await b.click('[data-forgot]');
      await b.fill('.sheet [name=email]', 'cook@example.com');
      await b.fill('.sheet [name=code]', code.toLowerCase());
      await b.fill('.sheet [name=password]', 'remembered it');
      await b.click('.sheet .btn');
      await b.waitForSelector('[data-email]');
      check('a forgotten password can be changed with the code', Object.keys((await has(b)).saved).length === 3);

      const friend = await post({ op: 'signup', email: 'friend@example.com', password: 'friend’s own', code });
      check('two people can have an account each for one kitchen', friend.code === code.replace(/-/g, ''));
      await b.goto(`${base}#/sync`);
      await b.click('[data-close]');
      await b.fill('.sheet [name=password]', 'remembered it');
      await b.click('.sheet .btn');
      await b.waitForSelector('[data-side]');
      check('deleting an account leaves the other person’s kitchen', Object.keys((await post({ op: 'sync', v: 2, code, rev: 0, changes: {} })).items).length > 2);
      await post({ op: 'leave', email: 'friend@example.com', password: 'friend’s own' });
      check('and the last to go takes the kitchen with them', (await post({ op: 'sync', v: 2, code, rev: 0, changes: {} })).why === 'none');
      await b.context().close();
    }),

    group('newer', {}, async ({ page, open }) => {
      const post = async (q) => (await api.sync.POST(new Request('http://localhost/api/sync', { method: 'POST', body: JSON.stringify(q) }))).json();
      const { code } = await post({ op: 'create' });
      await post({ op: 'sync', v: 2, code, rev: 0, changes: { 'stock/bolognese-1': [Date.now(), { id: 'bolognese', n: 3, at: '2027-01-01' }], pizza: [Date.now(), { n: 2, size: 12, nights: 2, at: '2027-01-08T19:00', mix: '2027-01-06T19:00' }], 'saved/moussaka': [Date.now(), 1] } });
      const old = await post({ op: 'sync', code, rev: 0, changes: {} });
      check('an older Dollop, or Triline, is only sent what it understands', Object.keys(old.items).join() === 'saved/moussaka', old.items);
      await page.addInitScript(([c, rev]) => localStorage.getItem('dollop:sync') || localStorage.setItem('dollop:sync', JSON.stringify({ code: c, rev, wait: {}, sent: {} })), [code, old.rev]);
      await open('/saved');
      await page.waitForFunction(() => Object.keys(JSON.parse(localStorage.getItem('dollop:v1') || '{}').stock ?? {}).length, null, { timeout: 5000 }).catch(() => {});
      check('and catches up once it’s updated', (await page.evaluate(() => { const x = JSON.parse(localStorage.getItem('dollop:v1')); return [x.stock?.['bolognese-1']?.n, x.pizza?.at].join(); })) === '3,2027-01-08T19:00');
    }),

    group('week', {}, async ({ page, open, saved, shot }) => {
      const W = '/plan?week=2031-03-03';
      const on = (d) => `[data-day="2031-03-0${d}"]`;
      const closed = () => page.waitForSelector('.sheet', { state: 'detached' });
      const plan = async () => (await saved()).plan;
      const same = (...l) => new Set(l.map((x) => JSON.stringify([...x].sort((a, b) => (a.id < b.id ? -1 : 1)).map((p) => [p.id, p.serves, p.meal])))).size === 1;
      await open(W);
      await page.click('[data-usual]');
      check('a usual week needs something planned first', /Plan a few meals first/.test(await page.textContent('.sheet')) && !(await page.$('.sheet [data-keep]')));
      await page.keyboard.press('Escape');
      await closed();
      await page.click('[data-fill]');
      await shot('fill');
      await page.click('.sheet [data-go]');
      await closed();
      const all = Object.entries(await plan());
      const of = (when) => all.map(([, l]) => l.filter((p) => (p.meal ?? 'dinner') === when));
      check('Fill the gaps plans breakfast, lunch and dinner', all.length === 7 && ['breakfast', 'lunch', 'dinner'].every((w) => of(w).every((l) => l.length === 1)), all);
      const lunch = of('lunch').flat();
      check('a lunch that keeps is cooked once for up to three days', lunch.every((p, i) => (p.serves ? lunch.slice(i + 1, i + p.serves).every((x) => x.id === p.id && x.serves === 0) && p.serves <= 3 : lunch[i - 1]?.id === p.id)) && lunch.reduce((n, p) => n + p.serves, 0) === 7, lunch);
      const look = await page.evaluate(async () => { const { recipe } = await import(new URL('js/data.js', location.href)); return Object.fromEntries(Object.values(JSON.parse(localStorage.getItem('dollop:v1')).plan).flat().map((p) => [p.id, [recipe(p.id).time, recipe(p.id).course]])); });
      check('weekday breakfasts are quick', of('breakfast').slice(0, 5).flat().every((p) => look[p.id][0] <= 15), of('breakfast').flat());
      check('each day is in the order it’s eaten', (await page.$$eval(on(4) + ' .when', (l) => l.map((x) => x.textContent).join())) === 'Breakfast,Lunch,Dinner');
      await shot('full');

      await page.click('[data-usual]');
      await page.click('.sheet [data-keep]');
      await closed();
      const mine = JSON.stringify(await plan());
      await open('/plan?week=2031-03-10');
      await page.click('.day:nth-child(1) [data-add]');
      await page.fill('.sheet input', 'pad thai');
      await page.click('.sheet [data-pick=pad-thai]');
      await closed();
      await page.click('[data-usual]');
      await shot('usual');
      await page.click('.sheet [data-use]');
      await closed();
      const next = await plan();
      check('a usual week goes round what’s already planned', next['2031-03-10'].map((p) => p.id).includes('pad-thai') && next['2031-03-10'].length === 3 && same(next['2031-03-12'], next['2031-03-05']), next['2031-03-10']);
      await page.click('#toast button');
      check('and can be undone', JSON.stringify(Object.entries(await plan()).filter(([d]) => d >= '2031-03-10')) === JSON.stringify([['2031-03-10', [next['2031-03-10'].find((p) => p.id === 'pad-thai')]]]));
      await page.click('[data-usual]');
      await page.click('.sheet [data-swap-all]');
      await closed();
      const last = Object.entries(await plan()).filter(([d]) => d >= '2031-03-10').map(([, l]) => l);
      check('or replace it all', last.length === 7 && Object.entries(JSON.parse(mine)).every(([, l], i) => same(l, last[i])));

      await open('/plan?week=2031-03-17');
      await page.click('.day:nth-child(2) [data-add]');
      await page.click('.sheet [data-when=breakfast]');
      const ideas = await page.$$eval('.sheet [data-pick]', (l) => l.map((x) => x.dataset.pick));
      check('adding a breakfast suggests breakfasts', ideas.length >= 4 && ideas.includes('overnight-oats') && !ideas.includes('pad-thai'), ideas);
      await page.click('.sheet [data-pick=overnight-oats]');
      await closed();
      check('and it’s planned as one', (await plan())['2031-03-18'][0].meal === 'breakfast');
      await open('/r/creamy-tomato-soup');
      await page.click('[data-plan]');
      check('a lunch recipe is planned for lunch', (await page.getAttribute('.sheet [data-meal=lunch]', 'aria-selected')) === 'true');
      await page.keyboard.press('Escape');
      await open('/plan?week=2031-03-03');
      await page.click('[data-send]');
      await page.click('[data-side=someone]');
      const letter = await page.textContent('.letter');
      check('sharing says which meal', /Monday: .+ \(breakfast\), .+ \(lunch\), /.test(letter), letter);
    }),

    group('stock', {}, async ({ page, open, saved, shot }) => {
      const closed = () => page.waitForSelector('.sheet', { state: 'detached' });
      const now = new Date(), ago = (n) => { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
      const count = async () => Object.values((await saved()).stock).sort((a, b) => (a.at < b.at ? -1 : 1)).map((b) => `${b.id} ${b.n}`).join();
      await open('/freezer');
      await page.click('[data-put]');
      await page.fill('.sheet input', 'bolognese');
      await page.click('.sheet [data-pick="everyday-bolognese"]');
      await page.click('.sheet [data-step="1"]');
      await page.click('.sheet [data-ago="30"]');
      await page.click('.sheet [data-in]');
      await closed();
      check('what’s already in there can be added', (await count()) === 'everyday-bolognese 3' && Object.values((await saved()).stock)[0].at === ago(30) && /3 portions/.test(await page.textContent('.stock .row-head')), await count());
      await open('/cook/everyday-bolognese');
      await page.evaluate(() => { location.hash = '#/cook/everyday-bolognese?step=99'; });
      await page.waitForSelector('[data-end-freeze]').catch(() => {});
      check('finishing a recipe asks what’s going in the freezer', await page.isVisible('[data-end-freeze] [data-store]'));
      await shot('cooked');
      await page.click('[data-store]');
      check('and adds it', (await count()) === 'everyday-bolognese 3,everyday-bolognese 4' && /4 portions in the freezer/.test(await page.textContent('[data-end-freeze]')), await count());
      await open('/r/everyday-bolognese');
      check('the recipe says how many you’ve got', /7 portions in your freezer/.test(await page.textContent('.in-stock')));
      await page.click('[data-plan]');
      await page.click('.sheet [data-from=freezer]');
      check('planning it asks how many to take out', await page.isVisible('.sheet [data-out]') && !(await page.isVisible('.sheet [data-many]')) && /7 left/.test(await page.textContent('.sheet [data-out]')));
      await page.click('.sheet [data-out] [data-step="1"]');
      await shot('plan-sheet');
      await page.click('.day-pick button:nth-child(3)');
      await closed();
      await open('/freezer');
      check('what’s planned is set aside', /3 planned/.test(await page.textContent('.stock li')), await page.textContent('.stock li'));
      await shot('stock');
      await page.evaluate(([old]) => { const s = JSON.parse(localStorage.getItem('dollop:v1')); s.plan = { [old]: [{ id: 'everyday-bolognese', serves: 0, frozen: true, out: 4 }] }; localStorage.setItem('dollop:v1', JSON.stringify(s)); }, [ago(2)]);
      await page.reload();
      await page.waitForFunction(() => Object.values(JSON.parse(localStorage.getItem('dollop:v1')).plan)[0][0].used, null, { timeout: 4000 }).catch(() => {});
      check('once it’s eaten it comes off, oldest first', (await count()) === 'everyday-bolognese 3', await count());
      await page.reload();
      await page.waitForSelector('.stock li');
      check('and only once', (await count()) === 'everyday-bolognese 3');
      await page.evaluate(([old]) => { const s = JSON.parse(localStorage.getItem('dollop:v1')); s.plan = {}; s.stock = { a: { id: 'creamy-tomato-soup', n: 2, at: old }, b: { id: 'paneer-ruby', n: 2, at: old } }; localStorage.setItem('dollop:v1', JSON.stringify(s)); }, [ago(80)]);
      await open('/');
      await page.reload();
      await page.waitForSelector('.ways');
      check('Home says when something needs eating', /needs eating/.test(await page.textContent('.ways')), await page.textContent('.ways'));
      await open('/plan?week=2031-03-03');
      await page.click('[data-fill]');
      check('filling the week offers the freezer first', /4 portions in there/.test(await page.textContent('.sheet')));
      await page.click('.sheet [data-go]');
      await closed();
      const frozen = Object.values((await saved()).plan).flat().filter((p) => p.frozen);
      check('soup for lunches, curry for a dinner, and never more than there is', frozen.filter((p) => p.id === 'creamy-tomato-soup' && p.meal === 'lunch' && p.out === 1).length === 2 && frozen.filter((p) => p.id === 'paneer-ruby' && !p.meal && p.out === 2).length === 1 && frozen.length === 3, frozen);
      await page.click('.meal:has([data-frozen].on) [data-many] >> nth=0');
      await page.click('[data-frozen].on >> visible=true');
      await open('/freezer');
      for (let i = 0; i < 2; i += 1) await page.click('.stock [data-id=paneer-ruby] [data-step="-1"]');
      check('the last one goes off the list, with a way back', !(await page.$('.stock [data-id=paneer-ruby]')) && /last of it/.test(await page.textContent('#toast')));
      await page.click('#toast button');
      check('there', await page.isVisible('.stock [data-id=paneer-ruby]'));
    }),

    group('pizza', {}, async ({ page, open, saved, shot }) => {
      const at = (day, h, m = 0) => page.clock.setFixedTime(new Date(2027, 0, day, h, m)); // the 5th is a Tuesday
      const dough = async () => (await page.$$eval('.weigh dd', (l) => l.map((x) => x.textContent))).join(' ');
      const when = async () => (await page.$$eval('.by-when li', (l) => l.map((x) => `${x.querySelector('time').innerText.replace(/\s+/g, ' ')} ${x.querySelector(':scope > div b').textContent}`))).join(' | ');
      const nights = () => page.$eval('[data-nights][aria-pressed=true]', (b) => b.textContent);
      await at(5, 10);
      await open('/');
      await page.click('.tile[href="#/pizza"]');
      await page.waitForSelector('.bake-it');
      check('pizza night starts from Friday evening, with two nights in the fridge', (await page.inputValue('[data-day-in]')) === '2027-01-08' && (await page.inputValue('[data-time-in]')) === '19:00' && (await nights()) === '2 nights');
      check('it works back from when they want to eat', (await when()) === '7pm Tomorrow Mix and knead | 9pm Tomorrow Shape it into 2 tight balls | 4pm Friday Take them out of the fridge | 6:30pm Friday Light the oven | 7pm Friday First pizza', await when());
      for (let i = 0; i < 2; i += 1) await page.click('[data-step="1"]');
      const r = await page.evaluate(async () => (await (await fetch('data/recipes.json')).json()).recipes.find((x) => x.id === 'ooni-pizza-dough'));
      const line = (name) => JSON.stringify(r.ingredients.find((x) => JSON.stringify(x).includes(name)));
      const four = await dough();
      check('four 12 inch pizzas are the same as the dough recipe', four.startsWith('605g 375g 15g 1.4g') && /605/.test(line('00 flour')) && /375/.test(line('water')) && /15/.test(line('sea salt')), [four, line('00 flour'), line('water'), line('sea salt')]);
      await page.click('[data-size="16"]');
      check('a bigger pizza takes more', (await dough()).startsWith('800g 495g 20g') && /330g/.test(await page.textContent('.weigh')), await dough());
      await page.click('[data-size="12"]');
      await page.click('[data-nights="0"]');
      check('the same day needs more yeast and warmer water', (await dough()).endsWith('2.4g') && /Lukewarm/.test(await page.textContent('.weigh')) && /^2:30pm Friday Mix.*4:45pm Friday Shape.*6:30pm Friday Light/.test(await when()), [await dough(), await when()]);
      await page.selectOption('[data-day-in]', '2027-01-06');
      check('sooner means fewer nights', (await nights()) === '1 night' && (await page.isDisabled('[data-nights="2"]')) && /^7pm Today Mix/.test(await when()), await when());
      await page.selectOption('[data-day-in]', '2027-01-05');
      await page.fill('[data-time-in]', '19:00');
      check('tonight’s still possible', (await nights()) === 'Same day' && (await page.isDisabled('[data-nights="1"]')));
      await page.fill('[data-time-in]', '12:00');
      check('but not in two hours', /too soon.*today at 2:30pm/.test(await page.textContent('.soon')) && !(await page.$('.weigh')), await page.textContent('.soon').catch(() => ''));
      await page.click('[data-soonest]');
      check('and it offers the soonest', (await page.inputValue('[data-time-in]')) === '14:30' && (await nights()) === 'Same day');
      await page.selectOption('[data-day-in]', '2027-01-08');
      await page.fill('[data-time-in]', '19:30');
      await shot('dough');
      await page.click('[data-buy]');
      const list = (await saved()).shop.extra.map((x) => x.name);
      await page.click('[data-step="-1"]');
      await page.click('[data-buy]');
      check('the flour goes on the shopping list, once', list[0] === '00 flour, 605g' && list.length === 4 && (await saved()).shop.extra.length === 4 && (await saved()).shop.extra[0].name === '00 flour, 455g', [list, (await saved()).shop.extra]);
      await page.click('[data-keep]');
      check('a pizza night’s kept', /3 pizzas, Friday at 7:30pm/.test(await page.textContent('.bake-it h2')) && /tomorrow at 7:30pm/.test(await page.textContent('.up-next')), await page.textContent('.bake-it'));
      await shot('set');
      await at(6, 20, 30);
      await open('/');
      check('Home says what’s next', /Shape it into 3 tight balls.*Today at 9:30pm/.test(await page.textContent('.pizza-next')), await page.textContent('.pizza-next').catch(() => ''));
      await at(8, 17);
      await page.click('.pizza-next');
      await page.waitForSelector('.by-when');
      check('and the page marks it', (await page.textContent('.by-when .next b >> nth=1')) === 'Light the oven' && (await page.$$('.by-when .done')).length === 3);
      await page.click('[data-off]');
      check('it can be cleared', !(await saved()).pizza && (await page.isVisible('[data-keep]')));
      await page.click('#toast button');
      check('and brought back', (await saved()).pizza?.n === 3 && /3 pizzas/.test(await page.textContent('.bake-it h2')));
      await at(9, 9);
      await open('/');
      check('by the next morning it’s gone', !(await page.$('.pizza-next')));
      await open('/c/pizza');
      check('the old sort of link works too', await page.isVisible('.bake-it'));
      await open('/r/marinara-capers');
      check('every pizza leads to the dough', await page.isVisible('.pane .use-up[href="#/pizza"]'));
      await open('/r/moussaka');
      check('and nothing else does', !(await page.$('.pane .use-up')));
    }),

    group('training', {}, async ({ page, open, saved, shot }) => {
      const closed = () => page.waitForSelector('.sheet', { state: 'detached' });
      await open('/plan?week=2031-03-03');
      check('nothing about training unless it’s wanted', !(await page.$('.effort')));
      await page.click('[data-fill]');
      await page.click('.sheet [data-training]');
      await closed();
      await page.click('[data-day="2031-03-05"] [data-effort]');
      await shot('how-hard');
      await page.click('.sheet [data-l="2"]');
      await closed();
      check('a day can be marked by hand', (await saved()).days['2031-03-05'].l === 2 && /Big day/.test(await page.textContent('[data-day="2031-03-05"] .effort')));
      check('the night before says to plan some carbs', /big day tomorrow, so plan plenty of carbs/.test(await page.textContent('[data-day="2031-03-04"]')));
      // What Triline sends.
      await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('dollop:v1')); s.training = { '2031-03-05': { l: 1, s: [['Easy run', 40]] }, '2031-03-08': { l: 2, s: [['Long ride', 190], ['Run off the bike', 20]] }, '2031-03-07': { l: 0, s: [] } }; localStorage.setItem('dollop:v1', JSON.stringify(s)); });
      await page.reload();
      await page.waitForSelector('.effort');
      check('Triline’s sessions show on the day', /Big day\s*Long ride, 3 hrs 10 · Run off the bike, 20 min/.test(await page.textContent('[data-day="2031-03-08"] .effort')), await page.textContent('[data-day="2031-03-08"] .effort'));
      check('what you’ve marked yourself wins', /Big day/.test(await page.textContent('[data-day="2031-03-05"] .effort')));
      const carbs = [];
      for (let i = 0; i < 4; i += 1) {
        await page.click('[data-fill]');
        await page.click('.sheet [data-go]');
        await closed();
        const p = (await saved()).plan;
        carbs.push(...(await page.evaluate(async (ids) => { const { recipe } = await import(new URL('js/data.js', location.href)); return ids.map((x) => recipe(x).carbs); }, ['2031-03-04', '2031-03-07'].map((d) => p[d].find((x) => !x.meal).id))));
        if (!i) { await shot('planned'); check('and says when dinner’s right for it', /Good carbs tonight, ready for a big day tomorrow/.test(await page.textContent('[data-day="2031-03-07"]'))); }
        await page.click('#toast button');
      }
      check('dinner before a big day always has plenty of carbs', carbs.length === 8 && carbs.every((c) => c >= 60), carbs);
      await page.click('[data-day="2031-03-05"] [data-effort]');
      await page.click('.sheet [data-l=""]');
      await closed();
      check('and can go back to Triline’s', /Easy day\s*Easy run, 40 min/.test(await page.textContent('[data-day="2031-03-05"] .effort')) && !(await saved()).days['2031-03-05']);
      await open('/settings');
      check('Settings shows it’s on', await page.isChecked('[data-set=training]'));
      await page.click('[data-set=training]');
      await open('/plan?week=2031-03-03');
      check('and can hide it all', !(await page.$('.effort')));
    }),

    group('sync', {}, async ({ page: a, ctx, open }) => {
      const other = await browser.newContext({ viewport: { width: 820, height: 1180 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
      const b = await other.newPage();
      const seed = (p, s) => p.addInitScript((x) => localStorage.getItem('dollop:v1') || localStorage.setItem('dollop:v1', x), JSON.stringify(s));
      await seed(a, { saved: { moussaka: 1 }, shop: { recipes: [{ id: 'moussaka', serves: 4 }], extra: [], done: {} } });
      await seed(b, { saved: { tiramisu: 1 } });
      const has = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('dollop:v1')));
      await open('/sync');
      await a.click('[data-start]');
      await a.waitForSelector('[data-code]');
      const code = await a.textContent('[data-code]');
      check('a code to share', /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code), code);
      await b.goto(`${base}#/sync`);
      await b.click('[data-enter]');
      await b.fill('.sheet [name=code]', code.toLowerCase());
      await b.click('.sheet .btn');
      await b.waitForSelector('[data-code]');
      check('joining keeps both devices’ recipes', Object.keys((await has(b)).saved).sort().join() === 'moussaka,tiramisu', (await has(b)).saved);
      await b.goto(`${base}#/shop`);
      await open('/shop');
      await b.click('.aisle [data-key] >> nth=0');
      const key = await b.getAttribute('.shop [aria-pressed=true]', 'data-key');
      await a.waitForSelector(`.shop [data-key="${key}"][aria-pressed=true]`, { timeout: 12000 });
      check('a tick on one shows on the other', true);
      await a.fill('.adder input', 'Kitchen r'); // still typing when something arrives
      await b.fill('.adder input', 'Foil');
      await b.press('.adder input', 'Enter');
      await a.waitForFunction(() => JSON.parse(localStorage.getItem('dollop:v1')).shop.extra.length, null, { timeout: 12000 });
      check('and never interrupts typing', (await a.inputValue('.adder input')) === 'Kitchen r');
      await open('/sync');
      await a.click('[data-stop]');
      await a.waitForSelector('[data-start]');
      check('stopping keeps everything here', Object.keys((await has(a)).saved).length === 2);
      await other.close();
      const photo = `data:image/jpeg;base64,${'A'.repeat(400000)}`;
      const sent = [];
      for (let i = 0; i < 70; i += 1) sent.push((await api.sync.POST(new Request('http://localhost/api/sync', { method: 'POST', body: JSON.stringify({ op: 'photo-put', code, id: `my-big${i % 50}`, at: 1, data: photo }) }))).status);
      check('nobody can fill the shared database in a day', sent[0] === 200 && sent.at(-1) === 429 && sent.filter((x) => x === 200).length > 55, sent.join());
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
        for (const h of ['/', '/search', '/c/curry', '/r/paneer-ruby--tofu', '/r/lamb-shoulder-anchovy', '/cook/lamb-shoulder-anchovy?step=2', '/plan', '/shop', '/saved', '/saved?show=mine', '/skills', '/skills/sear', '/fridge', '/together', '/add', '/sync', '/settings']) {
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
  base2.close();
  console.log(failed ? `\n${failed} FAILED` : '\nAll passed');
  process.exit(failed ? 1 : 0);
})();
