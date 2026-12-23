// Draws the app icons and the link preview from public/dollop/js/logo.js.   node dollop-src/logo/logo.cjs
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');
const APP = path.resolve(__dirname, '../../public/dollop');
const type = { woff2: 'font/woff2', webp: 'image/webp' };
const inline = (f) => `data:${type[f.split('.').pop()]};base64,${fs.readFileSync(path.join(APP, f)).toString('base64')}`;

(async () => {
  const { MARK, WORDMARK, PINK, RED } = await import(pathToFileURL(path.join(APP, 'js/logo.js')));
  const browser = await chromium.launch();
  const draw = async (w, h, html, out) => {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.setContent(`<!doctype html><style>*{margin:0;box-sizing:border-box}body{background:${PINK};overflow:hidden}svg{display:block}</style>${html}`);
    await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]));
    await page.screenshot({ path: path.join(APP, out), ...(out.endsWith('.jpg') ? { type: 'jpeg', quality: 86 } : {}) });
    await page.close();
  };
  // Android cuts "maskable" icons into its own shapes, so that one keeps more room round the edge.
  const icon = (size, scale) => `<svg viewBox="0 0 512 512" width="${size}" height="${size}"><path fill="${RED}" fill-rule="evenodd" transform="translate(${256 - 241 * scale} ${252 - 245 * scale}) scale(${scale})" d="${MARK}"/></svg>`;
  for (const n of [180, 192, 512]) await draw(n, n, icon(n, 1), `icons/d-${n}.png`);
  await draw(512, 512, icon(512, .74), 'icons/d-maskable-512.png');

  const dishes = [['pad-krapow', 'rogan-josh', 'momos'], ['korean-fried-chicken', 'pad-thai', 'goan-prawn'], ['tinga', 'yakitori', 'chana-masala']];
  await draw(1200, 630, `<style>@font-face{font-family:F;src:url(${inline('fonts/figtree.woff2')});font-weight:300 900}
    body{color:#141416;position:relative;height:630px}.t{position:absolute;left:72px;top:146px;width:440px}.t svg{width:414px;height:auto}
    p{font:600 34px/1.28 F;margin-top:22px;letter-spacing:-.01em;text-wrap:balance}
    .g{position:absolute;left:580px;top:-70px;display:flex;gap:22px;transform:rotate(-6deg)}.g div{display:flex;flex-direction:column;gap:22px}
    .g div:nth-child(2){margin-top:-120px}.g div:nth-child(3){margin-top:-40px}img{width:236px;height:295px;border-radius:26px;display:block;object-fit:cover}</style>
    <div class="t">${WORDMARK}<p>Find a recipe, plan the week, shop once and cook it step by step.</p></div>
    <div class="g">${dishes.map((c) => `<div>${c.map((d) => `<img src="${inline(`img/full/${d}.webp`)}">`).join('')}</div>`).join('')}</div>`, 'share.jpg');
  await browser.close();
})();
