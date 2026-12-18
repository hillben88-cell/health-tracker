// Draft launch posts for Instagram (1080x1350, text kept inside the 3:4 grid crop), in the app's own colours,
// icons and fonts. Needs the app served at localhost:8790. Writes social/tiles/NN-name.png.
const { chromium } = require('playwright');
const fs = require('fs');
const DIR = __dirname;
const SHOTS = DIR + '/shots/';
const OUT = DIR + '/tiles/';
fs.mkdirSync(OUT, { recursive: true });
const img = (f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
const iconSvg = fs.readFileSync(require('path').join(__dirname, '../../public/elevenses/icons/icon.svg'), 'utf8');
const MARK = iconSvg.replace(/<rect[^>]*\/>/, '').replace('<svg ', '<svg class="mark" ');

const phone = (shot, h, pos = 'top') => `<div class="phone" style="height:${h}px"><img src="${img(SHOTS + shot + '.png')}" style="object-position:${pos}"></div>`;
const foot = (dark) => `<div class="foot ${dark ? 'dark' : ''}">${MARK}<span>Elevenses</span><em>daily British puzzles</em></div>`;

// Each tile: [file name, background, html]. Dark and light alternate so the grid reads as a chequerboard.
const TILES = [
  ['01-hello', 'var(--brand)', `
    <div class="center">
      <div class="bigmark">${MARK}</div>
      <div class="word">Elevenses</div>
      <p class="tag">11 free British puzzles,<br>every day</p>
      <div class="pill amber">New at midnight · link in bio</div>
    </div>`],
  ['02-games', 'var(--bg)', `
    <p class="kicker">Meet the eleven</p>
    <h1>Eleven puzzles.<br>One cup of tea.</h1>
    <div class="icons">__ICONS__</div>
    <p class="swipe">Swipe to meet them →</p>${foot(false)}`],
  ['03-home-screen', 'var(--brand)', `
    <p class="kicker amber-t">Keep your streak</p>
    <h1 class="light">Add Elevenses to your Home&nbsp;Screen</h1>
    <ol class="steps">
      <li><b>1</b>Open the link in Safari or Chrome</li>
      <li><b>2</b>Tap Share, or the ⋮ menu</li>
      <li><b>3</b>Add to Home Screen</li>
    </ol>
    <div class="phone-wrap right">${phone('home', 760)}</div>`],
  ['04-rebus', 'var(--rebus-tint)', `
    <p class="kicker" style="color:var(--rebus)">Picture puzzle · Rebus</p>
    <h1>What phrase is&nbsp;this?</h1>
    <div class="scene">RO<span class="emo">🐘</span>OM</div>
    <p class="hint">Four words</p>
    <p class="swipe">Answer on the next slide →</p>${foot(false)}`],
  ['05-quartets-reel', 'var(--brand)', `
    <p class="kicker amber-t">Quartets</p>
    <h1 class="light">Sixteen words.<br>Four groups.</h1>
    <div class="phone-wrap">${phone('quartets-one', 880)}</div>`],
  ['06-iconic', 'var(--iconic-tint)', `
    <p class="kicker" style="color:var(--iconic)">Iconic · In the kitchen</p>
    <h1>Name the kitchen&nbsp;item</h1>
    <div class="emoji-clue">🥚 🏆</div>
    <p class="hint">3, 3</p>
    <p class="swipe">Answer on the next slide →</p>${foot(false)}`],
  ['07-pub-quiz', 'var(--brand)', `
    <p class="kicker amber-t">Pub Quiz · Music</p>
    <h1 class="light">What does ‘a&nbsp;cappella’ mean?</h1>
    <div class="opts">
      <div><b>A</b>With a choir</div><div><b>B</b>Singing without instruments</div>
      <div><b>C</b>Very fast</div><div><b>D</b>Very quietly</div>
    </div>
    <p class="swipe light">No phones under the table →</p>${foot(true)}`],
  ['08-inkling', 'var(--inkling-tint)', `
    <p class="kicker" style="color:var(--inkling)">Inkling</p>
    <h1>Five letters.<br>Six goes.<br>One word a&nbsp;day.</h1>
    <div class="phone-wrap">${phone('inkling', 880, '0 10%')}</div>`],
  ['09-spokes', 'var(--brand)', `
    <p class="kicker amber-t">Spokes</p>
    <h1 class="light">How many words can you&nbsp;make?</h1>
    <div class="wheel">__WHEEL__</div>
    <p class="swipe light">Every word uses the O. Go for the Yellow Jersey.</p>${foot(true)}`],
];

// The Spokes wheel, drawn the way the app draws it (js/games/spokes.js): six ring segments with gaps, letters centred in each.
const spokesWheel = (centre, outer, gap = 'var(--brand)') => {
  const R1 = 104, R0 = 42, pt = (r, a) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  const segs = [...outer].map((l, k) => {
    const a0 = (-120 + k * 60) * Math.PI / 180, a1 = a0 + Math.PI / 3, am = a0 + Math.PI / 6;
    return `<path d="M ${pt(R0, a0)} L ${pt(R1, a0)} A ${R1} ${R1} 0 0 1 ${pt(R1, a1)} L ${pt(R0, a1)} A ${R0} ${R0} 0 0 0 ${pt(R0, a0)} Z" fill="#fbf7f0" stroke="${gap}" stroke-width="3.5"/>
      <text x="${(73 * Math.cos(am)).toFixed(2)}" y="${(73 * Math.sin(am)).toFixed(2)}" dominant-baseline="central" text-anchor="middle" font-family="Inter" font-weight="800" font-size="30" fill="var(--ink)">${l.toUpperCase()}</text>`;
  }).join('');
  return `<svg viewBox="-110 -110 220 220">${segs}<circle r="${R0 - 4}" fill="var(--spokes)" stroke="${gap}" stroke-width="4"/>
    <text x="0" y="0" dominant-baseline="central" text-anchor="middle" font-family="Inter" font-weight="800" font-size="34" fill="#fff">${centre.toUpperCase()}</text></svg>`;
};
const wheel = spokesWheel('o', 'rntpey');

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1, colorScheme: 'light' });
  await p.goto('http://localhost:8790/elevenses/');
  await p.waitForTimeout(600);
  const icons = await p.evaluate(async () => {
    const { GAME_ICONS } = await import('./js/icons.js');
    const names = { mini: 'Mini', midi: 'Midi', inkling: 'Inkling', spokes: 'Spokes', quartets: 'Quartets', ramble: 'Ramble', quiz: 'Pub Quiz', conundrum: 'Conundrum', crossings: 'Crossings', rebus: 'Rebus', iconic: 'Iconic' };
    return Object.keys(names).map((g) => `<div class="ic"><div class="ic-tile" style="--accent: var(--${g}); --tint: var(--${g}-tint)"><div class="card-icon">${GAME_ICONS[g]}</div></div><span>${names[g]}</span></div>`).join('');
  });
  await p.evaluate(() => {
    document.head.insertAdjacentHTML('beforeend', `
      <link href="https://fonts.googleapis.com/css2?family=Source+Serif+4:opsz,wght@8..60,600;8..60,700&family=Inter:wght@500;600;700&display=block" rel="stylesheet">
      <style>
        html, body { margin: 0; width: 1080px; height: 1350px; overflow: hidden; }
        .t { position: relative; box-sizing: border-box; width: 1080px; height: 1350px; padding: 110px 96px 0; overflow: hidden; font-family: Inter, sans-serif; color: var(--ink); }
        .kicker { margin: 0 0 22px; font: 700 30px/1 Inter, sans-serif; letter-spacing: .08em; text-transform: uppercase; color: var(--brand-2); }
        .amber-t { color: #e8a33d; }
        h1 { margin: 0; font: 700 88px/1.04 'Source Serif 4', serif; letter-spacing: -0.02em; color: var(--brand); }
        h1.light, .light { color: #fbf7f0; }
        .swipe { position: absolute; left: 96px; right: 96px; bottom: 150px; margin: 0; font: 600 32px/1.3 Inter, sans-serif; color: var(--ink-2); }
        .swipe.light { color: #d9dfe8; }
        .hint { margin: 40px 0 0; text-align: center; font: 600 36px/1 Inter, sans-serif; color: var(--ink-2); letter-spacing: .04em; }
        .foot { position: absolute; left: 96px; bottom: 64px; display: flex; align-items: center; gap: 14px; font: 700 30px/1 'Source Serif 4', serif; color: var(--brand); }
        .foot .mark { width: 52px; height: 52px; background: var(--brand); border-radius: 12px; }
        .foot em { font: 500 24px/1 Inter, sans-serif; font-style: normal; color: var(--ink-2); margin-left: 6px; }
        .foot.dark { color: #fbf7f0; } .foot.dark em { color: #b9c3d1; } .foot.dark .mark { background: #fbf7f0; }
        .foot.dark .mark path[fill="#fbf7f0"] { fill: var(--brand); } .foot.dark .mark path[stroke="#fbf7f0"] { stroke: var(--brand); } .foot.dark .mark path[fill="#1f3a5f"] { fill: #fbf7f0; }
        .center { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; margin-top: -60px; text-align: center; }
        .bigmark .mark { width: 520px; height: 520px; }
        .word { margin-top: -10px; font: 700 128px/1 'Source Serif 4', serif; letter-spacing: -0.02em; color: #fbf7f0; }
        .tag { margin: 30px 0 0; font: 600 54px/1.15 'Source Serif 4', serif; color: #fbf7f0; }
        .pill { margin-top: 56px; padding: 22px 40px; border-radius: 999px; font: 700 32px/1 Inter, sans-serif; }
        .pill.amber { background: #e8a33d; color: var(--brand); }
        .icons { margin-top: 70px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 34px 20px; }
        .ic { display: flex; flex-direction: column; align-items: center; gap: 14px; font: 600 26px/1 Inter, sans-serif; color: var(--ink); }
        .ic-tile { width: 150px; height: 150px; border-radius: 36px; background: var(--tint); display: grid; place-items: center; }
        .ic-tile .card-icon { width: 96px; height: 96px; }
        .steps { margin: 50px 0 0; padding: 0; list-style: none; display: grid; gap: 26px; max-width: 520px; }
        .steps li { display: flex; align-items: center; gap: 22px; font: 600 34px/1.2 Inter, sans-serif; color: #fbf7f0; }
        .steps b { flex: none; width: 60px; height: 60px; border-radius: 50%; background: #e8a33d; color: var(--brand); display: grid; place-items: center; font: 700 30px/1 Inter, sans-serif; }
        .phone-wrap { position: absolute; left: 50%; bottom: -40px; transform: translateX(-50%); }
        .phone-wrap.right { left: auto; right: 60px; transform: rotate(-4deg); bottom: -120px; }
        .phone { width: 580px; border: 16px solid #10151f; border-bottom: 0; border-radius: 72px 72px 0 0; overflow: hidden; background: #fff; box-shadow: 0 30px 80px rgba(0,0,0,.28); }
        .phone img { display: block; width: 100%; height: 100%; object-fit: cover; }
        .play { position: absolute; right: 120px; top: 120px; width: 96px; height: 96px; border-radius: 50%; background: #e8a33d; color: var(--brand); display: grid; place-items: center; font-size: 40px; padding-left: 8px; box-sizing: border-box; }
        .scene { margin: 150px auto 0; width: 860px; padding: 110px 0; border-radius: 40px; background: #fff; text-align: center; font: 700 190px/1 'Source Serif 4', serif; letter-spacing: .02em; color: var(--ink); box-shadow: 0 10px 40px rgba(0,0,0,.08); }
        .scene .emo { font-size: 170px; vertical-align: -6px; }
        .emoji-clue { margin: 150px auto 0; width: 860px; padding: 110px 0; border-radius: 40px; background: #fff; text-align: center; font-size: 210px; line-height: 1; letter-spacing: .1em; box-shadow: 0 10px 40px rgba(0,0,0,.08); }
        .opts { margin-top: 60px; display: grid; gap: 22px; }
        .opts div { display: flex; align-items: center; gap: 24px; padding: 28px 30px; border-radius: 24px; background: rgba(255,255,255,.1); border: 2px solid rgba(255,255,255,.18); font: 600 38px/1.2 Inter, sans-serif; color: #fbf7f0; }
        .opts b { flex: none; width: 56px; height: 56px; border-radius: 50%; background: #fbf7f0; color: var(--brand); display: grid; place-items: center; font: 700 28px/1 Inter, sans-serif; }
        .wheel { margin-top: 64px; display: grid; place-items: center; }
        .wheel svg { width: 600px; height: 600px; }
      </style>`);
  });
  await p.evaluate(() => document.fonts.ready);
  for (const [name, bg, html] of TILES) {
    await p.evaluate(([bg, html]) => { document.body.className = ''; document.body.innerHTML = `<div class="t" style="background:${bg}">${html}</div>`; }, [bg, html.replace('__ICONS__', icons).replace('__WHEEL__', wheel)]);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(600);
    await p.screenshot({ path: OUT + name + '.png' });
    console.log('tile', name);
  }
  await b.close();
})();
