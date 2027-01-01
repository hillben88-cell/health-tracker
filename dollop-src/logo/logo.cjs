// Draws everything that carries the logo, from public/dollop/js/logo.js:   node dollop-src/logo/logo.cjs
//   icons/       the app icons
//   share.jpg    the picture shown when someone shares the link
//   index.html   the pink start screen, between its START markers, and the list of launch pictures
//   img/start/   the three strips of dishes that slide up it
//   launch/      what an iPhone or iPad shows for the instant before the start screen: the same, without the dishes
// Then run node dollop-src/scripts/build.mjs.
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');
const APP = path.resolve(__dirname, '../../public/dollop');
const type = { woff2: 'font/woff2', webp: 'image/webp' };
const inline = (f) => `data:${type[f.split('.').pop()]};base64,${fs.readFileSync(path.join(APP, f)).toString('base64')}`;

// Width, height and pixel density of the iPhones and iPads that can run the app, upright. iPads are drawn both ways round.
const SCREENS = [[440, 956, 3], [420, 912, 3], [402, 874, 3], [430, 932, 3], [393, 852, 3], [428, 926, 3], [390, 844, 3], [375, 812, 3], [414, 896, 3], [414, 896, 2], [375, 667, 2],
  [744, 1133, 2], [768, 1024, 2], [810, 1080, 2], [820, 1180, 2], [834, 1112, 2], [834, 1194, 2], [834, 1210, 2], [1024, 1366, 2], [1032, 1376, 2]];
const STRIPS = [['pizza-margherita', 'rogan-josh', 'shoyu-ramen'], ['shakshuka', 'pad-thai', 'butter-chicken'], ['tom-yum', 'pesto-pasta', 'bulgogi']];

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

  await draw(1200, 630, `<style>@font-face{font-family:F;src:url(${inline('fonts/figtree.woff2')});font-weight:300 900}
    body{color:#141416;position:relative;height:630px}.t{position:absolute;left:72px;top:146px;width:440px}.t svg{width:414px;height:auto}
    p{font:600 34px/1.28 F;margin-top:22px;letter-spacing:-.01em;text-wrap:balance}
    .g{position:absolute;left:580px;top:-70px;display:flex;gap:22px;transform:rotate(-6deg)}.g div{display:flex;flex-direction:column;gap:22px}
    .g div:nth-child(2){margin-top:-120px}.g div:nth-child(3){margin-top:-40px}img{width:236px;height:295px;border-radius:26px;display:block;object-fit:cover}</style>
    <div class="t">${WORDMARK}<p>Find a recipe, plan the week, shop once and cook it step by step.</p></div>
    <div class="g">${STRIPS.map((c) => `<div>${c.map((d) => `<img src="${inline(`img/full/${d}.webp`)}">`).join('')}</div>`).join('')}</div>`, 'share.jpg');

  // The start screen. Everything is measured from the bottom left, which is the same place in a launch picture as in the app.
  const strip = (list) => `<div style="display:flex;flex-direction:column;gap:44px">${list.map((d) => `<img src="${inline(`img/full/${d}.webp`)}" style="width:472px;height:590px;border-radius:52px;object-fit:cover;display:block">`).join('')}</div>`;
  fs.mkdirSync(path.join(APP, 'img/start'), { recursive: true });
  for (const [i, list] of STRIPS.entries()) {
    const page = await browser.newPage({ viewport: { width: 472, height: 1858 } });
    await page.setContent(`<style>*{margin:0}</style>${strip(list)}`);
    await page.evaluate(() => Promise.all([...document.images].map((x) => x.decode())));
    const png = await page.screenshot({ omitBackground: true });
    const webp = await page.evaluate(async (b64) => { const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode(); const c = document.createElement('canvas'); c.width = 472; c.height = 1858; c.getContext('2d').drawImage(img, 0, 0); return c.toDataURL('image/webp', 0.82).split(',')[1]; }, png.toString('base64'));
    fs.writeFileSync(path.join(APP, `img/start/${i + 1}.webp`), Buffer.from(webp, 'base64'));
    await page.close();
  }
  const style = `html.starting{background:${PINK};overflow:hidden}#start{display:none}.starting #start,.started #start{display:block;position:fixed;inset:0;z-index:90;overflow:hidden;color:#141416}
.started #start{pointer-events:none}#start .pink{position:absolute;inset:0;background:${PINK}}
#start .name{position:absolute;z-index:1;left:7.2vw;bottom:min(120vw,100svh - 215px);width:62vw}#start svg{display:block;width:100%;height:auto;transform-origin:0 0}
#start p{margin:4vw 0 0;font:600 5.7vw/1.28 Figtree,system-ui,sans-serif;letter-spacing:-.01em;width:74vw;text-wrap:balance}
#start .dishes{position:absolute;left:-7vw;top:calc(100% - 87vw);display:flex;gap:3.4vw;transform:rotate(-6deg);transform-origin:0 0}
#start img{width:37vw;height:auto;max-width:none;translate:0 90vh}#start img.in{animation:deal .8s cubic-bezier(.16,.9,.24,1) both}#start img:nth-child(2){margin-top:-15vw;animation-delay:.07s}#start img:nth-child(3){margin-top:-6vw;animation-delay:.14s}
#start .fade{position:absolute;z-index:1;inset:auto 0 0;height:calc(252px + env(safe-area-inset-bottom,0px));background:linear-gradient(rgb(255 179 212 / 0),${PINK} 62%)}
#start .choices{position:absolute;z-index:2;left:20px;right:20px;bottom:max(calc(env(safe-area-inset-bottom,0px) + 12px),24px);max-width:420px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;animation:go .5s .5s cubic-bezier(.16,.9,.24,1) both}
#start button{min-height:70px;padding:0 9px;border:0;border-radius:26px;background:#fff;color:#141416;font:700 17px/1.2 Figtree,system-ui,sans-serif;cursor:pointer;touch-action:manipulation}#start button:active,#start .on{opacity:.75}
#start small{display:block;height:1.35em;margin-top:3px;font-size:14px;font-weight:500;line-height:1.35;color:#5e2843;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#start .go{grid-column:1/-1;min-height:62px;border-radius:31px;background:#141416;color:#fff;font-size:20px}
#start .sign{display:none}.guest #start .sign{display:block;position:absolute;z-index:3;right:18px;top:calc(env(safe-area-inset-top,0px) + 16px);min-height:46px;padding:0 20px;border-radius:23px;font-size:16px}
@keyframes go{from{opacity:0;translate:0 24px}to{opacity:1;translate:0 0}}
@keyframes deal{from{translate:0 90vh}to{translate:0 0}}
@media(min-width:700px){#start .name{bottom:94vw;width:44vw}#start p{font-size:3.6vw;margin-top:2.6vw;width:48vw}#start .dishes{top:calc(100% - 68vw)}#start img{width:34vw}#start .choices{max-width:560px;gap:12px;bottom:max(calc(env(safe-area-inset-bottom,0px) + 16px),38px)}#start button{min-height:86px;font-size:21px}#start small{font-size:16px}#start .go{min-height:76px;border-radius:38px;font-size:25px}#start .fade{height:330px}}
@media(min-aspect-ratio:1/1){#start .name{left:6vw;bottom:calc(50% + 6.4vw);transform:translateY(50%);width:34vw}#start p{font-size:2.7vw;margin-top:1.8vw;width:37vw}#start .dishes{left:48vw;top:-6vw;gap:1.8vw}#start img{width:19.6vw}#start img:nth-child(2){margin-top:-10vw}#start img:nth-child(3){margin-top:-3.4vw}#start .fade{display:none}#start .choices{left:6vw;right:auto;top:calc(50% + 8.6vw);bottom:auto;width:36vw;max-width:480px;margin:0}}
@media(max-height:500px){#start .choices{grid-template-columns:repeat(3,auto);gap:8px;width:auto;max-width:none}#start button,#start .go{grid-column:auto;min-height:52px;padding:0 16px;border-radius:26px;font-size:16px;white-space:nowrap}#start small{display:none}}
@media(prefers-reduced-motion:reduce){#start img.in,#start .choices{animation:none;translate:0 0}}`;
  const words = `<div class="pink"></div><div class="name">${WORDMARK}<p>Find a recipe, plan the week, shop once and cook it step by step.</p></div>`;
  const shots = SCREENS.flatMap(([w, h, x]) => (w < 700 ? [[w, h, x, w, h]] : [[w, h, x, w, h], [h, w, x, w, h]]));
  fs.rmSync(path.join(APP, 'launch'), { recursive: true, force: true });
  fs.mkdirSync(path.join(APP, 'launch'));
  const todo = [...shots];
  await Promise.all([1, 2, 3, 4].map(async () => {
    for (let s = todo.shift(); s; s = todo.shift()) {
      const [w, h, x] = s;
      const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: x });
      await page.setContent(`<!doctype html><html class="starting"><style>@font-face{font-family:Figtree;src:url(${inline('fonts/figtree.woff2')});font-weight:300 900}*{box-sizing:border-box;margin:0}${style}</style><div id="start">${words}</div></html>`);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: path.join(APP, `launch/${w * x}x${h * x}.png`) });
      await page.close();
    }
  }));
  const links = shots.map(([w, h, x, dw, dh]) => `    <link rel="apple-touch-startup-image" media="screen and (device-width: ${dw}px) and (device-height: ${dh}px) and (-webkit-device-pixel-ratio: ${x}) and (orientation: ${w > h ? 'landscape' : 'portrait'})" href="launch/${w * x}x${h * x}.png" />`).join('\n');
  const file = path.join(APP, 'index.html');
  const put = (html, name, text) => { const re = new RegExp(`(<!-- START ${name} -->)[\\s\\S]*?(\\s*<!-- END ${name} -->)`); if (!re.test(html)) throw new Error(`index.html has lost its START ${name} marker`); return html.replace(re, (_, a, b) => `${a}\n${text}${b}`); };
  let page = fs.readFileSync(file, 'utf8');
  page = put(page, 'head', `    <style>\n${style}\n    </style>\n    <script>
      // Only when the app is opened on Home, once each time it's opened, and not while a kitchen timer is going. js/start.js takes it away.
      if (/^(#\\/?)?$/.test(location.hash)) try { if (!sessionStorage.dollopStarted && !JSON.parse(localStorage['dollop:v1'] || '{}').timers?.length) { sessionStorage.dollopStarted = 1; document.documentElement.classList.add('starting'); if (!localStorage['dollop:sync']) document.documentElement.classList.add('guest'); document.querySelector('meta[name="theme-color"]').content = '${PINK}'; } } catch {}
    </script>\n${links}`);
  page = put(page, 'body', `    <div id="start" role="dialog" aria-label="Dollop">${words}<div class="dishes">${STRIPS.map((_, i) => `<img src="img/start/${i + 1}.webp" alt="" width="472" height="1858" onload="this.className='in'" />`).join('')}</div><div class="fade"></div><button class="sign" onclick="window.dollopGo = '/sync'; this.classList.add('on')">Sign in</button><div class="choices">${[['/', 'Let’s cook'], ['/plan', 'Weekly plan'], ['/shop', 'Shopping list']].map(([to, name], i) => `<button ${i ? '' : 'class="go" '}onclick="window.dollopGo = '${to}'; this.classList.add('on')">${name}${i ? `<small data-line="${to}"></small>` : ''}</button>`).join('')}</div></div>`);
  fs.writeFileSync(file, page);
  await browser.close();
})();
