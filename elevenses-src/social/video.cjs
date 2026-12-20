// The Elevenses demo video (1080x1920, 30fps, about 28s) for pinning to the top of social profiles.
// Every frame is drawn from a timeline (no screen recording), so motion is smooth and repeatable.
// Needs Playwright, ffmpeg, the app served at localhost:8790, and shots/ from capture.cjs.
// Run soundtrack.py first so the video has its music and sound effects.
//   node video.cjs                 render every frame and encode elevenses-demo.mp4 (+ a cover image)
//   node video.cjs 1.2,7.5,12      render just those moments to stills/ for checking
//   node video.cjs cover           remake only the cover image
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const DIR = __dirname;
const FPS = 30, DUR = 28.4;
const FRAMES = path.join(DIR, 'frames');
const shot = (n) => 'data:image/png;base64,' + fs.readFileSync(path.join(DIR, 'shots', n + '.png')).toString('base64');
const ELEVEN = fs.readFileSync(path.join(DIR, '../scripts/render-icons.cjs'), 'utf8').match(/const ELEVEN = '([^']+)'/)[1];

const NAVY = '#1f3a5f', CREAM = '#fbf7f0', AMBER = '#e8a33d';
const GAMES = ['mini', 'midi', 'inkling', 'spokes', 'quartets', 'ramble', 'quiz', 'conundrum', 'crossings', 'rebus', 'iconic'];

// Kinetic text: each word in its own mask so it can rise into place. *word* is amber.
const kt = (id, cls, text) => `<div id="${id}" class="${cls}">${text.split(' ').map((w) => {
  const hi = /^\*.*\*[.,!?]?$/.test(w);
  return `<span class="kw"><span${hi ? ' class="hi"' : ''}>${w.replace(/\*/g, '')}</span></span>`;
}).join(' ')}</div>`;
const label = (id, kicker, title) => `<div id="${id}" class="label">${kt(id + '-k', 'kick', kicker)}${kt(id + '-t', 'title', title)}</div>`;

// ---------- Inkling screen (app sizes, 390px wide) ----------
const INK = { answer: 'lurch', rows: [['crane', 'ppaaa', 6.6], ['pilot', 'aapaa', 7.55], ['lurch', 'ccccc', 8.5]] };
const inkScreen = () => {
  let tiles = '';
  for (let r = 0; r < 6; r++) for (let c = 0; c < 5; c++) tiles += `<div class="ik" id="ik-${r}-${c}" style="left:${43 + c * 62}px;top:${150 + r * 62}px"><span></span></div>`;
  const rows = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  let keys = '';
  rows.forEach((row, r) => {
    const w = 33, g = 5, total = row.length * w + (row.length - 1) * g, x0 = (390 - total) / 2;
    [...row].forEach((k, i) => { keys += `<div class="key" id="kb-${k}" style="left:${x0 + i * (w + g)}px;top:${600 + r * 56}px">${k.toUpperCase()}</div>`; });
  });
  return `<div class="scr" id="sc-ink">${appHead('Inkling')}${tiles}${keys}<div class="toast" id="ik-toast">Brilliant!</div></div>`;
};
const appHead = (name) => `<div class="ahead"><span class="chev">‹</span><div><b>${name}</b><small>11 Dec 2026 · No. 102</small></div><span class="ico">?</span><span class="ico">⚙</span></div>`;

// ---------- Quartets screen ----------
const Q = {
  order: ['MUL', 'LEAGUE', 'ROPEY', 'LEOPARDING', 'PROVE', 'HUCKLE', 'DOUGH', 'YARD', 'DIRE', 'RASP', 'FATHOM', 'GRIM', 'CORNICIONE', 'CHRONIC', 'HAND', 'STRAW'],
  group: ['FATHOM', 'LEAGUE', 'HAND', 'YARD'], title: 'Imperial units of length',
};
Q.final = [...Q.group, ...Q.order.filter((w) => !Q.group.includes(w))];
const QW = (366 - 24) / 4, QH = QW / 1.08;
const qPos = (i) => [12 + (i % 4) * (QW + 8), 150 + Math.floor(i / 4) * (QH + 8)];
const qScreen = () => `<div class="scr" id="sc-q">${appHead('Quartets')}
  <div class="qintro">Create four groups of four!</div><div class="qhint">Hint</div>
  ${Q.order.map((w, i) => `<div class="qt${w.length > 8 ? ' xs' : ''}" id="qt-${i}" style="width:${QW}px;height:${QH}px">${w}</div>`).join('')}
  <div class="qbar" id="qbar" style="left:12px;top:150px;width:366px;height:${QH}px"><strong>${Q.title}</strong><span>${Q.group.join(', ')}</span></div>
  <div class="qmist">Mistakes remaining: <i></i><i></i><i></i><i></i></div>
  <div class="qbtns"><span>Shuffle</span><span class="off">Deselect all</span><span id="qsubmit" class="sub">Submit</span></div></div>`;

// ---------- Spokes wheel (same geometry as the app) ----------
const spokesWheel = () => {
  const R1 = 104, R0 = 42, pt = (r, a) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  const segs = [...'rntpey'].map((l, k) => {
    const a0 = (-120 + k * 60) * Math.PI / 180, a1 = a0 + Math.PI / 3, am = a0 + Math.PI / 6;
    return `<path id="sg-${l}" d="M ${pt(R0, a0)} L ${pt(R1, a0)} A ${R1} ${R1} 0 0 1 ${pt(R1, a1)} L ${pt(R0, a1)} A ${R0} ${R0} 0 0 0 ${pt(R0, a0)} Z" fill="${CREAM}" stroke="${NAVY}" stroke-width="3.5"/>
      <text x="${(73 * Math.cos(am)).toFixed(2)}" y="${(73 * Math.sin(am)).toFixed(2)}" dominant-baseline="central" text-anchor="middle" font-family="Inter" font-weight="800" font-size="30" fill="#1c1f2a">${l.toUpperCase()}</text>`;
  }).join('');
  return `<svg viewBox="-110 -110 220 220">${segs}<circle id="sg-o" r="${R0 - 4}" fill="#d9483b" stroke="${NAVY}" stroke-width="4"/>
    <text x="0" y="0" dominant-baseline="central" text-anchor="middle" font-family="Inter" font-weight="800" font-size="34" fill="#fff">O</text></svg>`;
};
const SPOKES = [['note', 14.3], ['pony', 14.75], ['poetry', 15.2], ['entropy', 15.75]];

// ---------- Rebus ----------
const RB = { words: ['ELEPHANT', 'IN', 'THE', 'ROOM'] };
const rbBoxes = () => {
  const rows = [['ELEPHANT', 'IN'], ['THE', 'ROOM']];
  let k = 0;
  return rows.map((ws) => `<div class="rbrow">${ws.map((w) => `<div class="rbw">${[...w].map(() => `<div class="rbb" id="rbb-${k++}"></div>`).join('')}</div>`).join('')}</div>`).join('');
};

// ---------- Montage cards ----------
const MONTAGE = [['mini', 'Mini Crossword', 'Crosswords'], ['ramble', 'Ramble', 'Word searches'], ['quiz', 'Pub Quiz', 'A pub quiz'],
  ['conundrum', 'Conundrum', 'Anagrams against the clock'], ['crossings', 'Crossings', 'Criss-cross grids'], ['iconic', 'Iconic', 'Emoji riddles']];

// ---------- Background particles (letter tiles drifting upwards) ----------
let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const PARTS = Array.from({ length: 24 }, () => {
  const d = 0.25 + rnd() * 0.75;
  return { x: Math.round(rnd() * 1040), y0: Math.round(rnd() * 2300), v: 18 + 46 * d, r0: rnd() * 40 - 20, vr: (rnd() - 0.5) * 8, s: 0.5 + d * 0.9, d, l: 'ELEVNSPUZQ'[Math.floor(rnd() * 10)] };
});

const STAGE = (icons, shots) => `
<div id="stage">
  <div id="bg"></div>
  <div id="floorwrap"><div id="floor"></div></div>
  ${PARTS.map((q, i) => `<div class="pt" id="pt-${i}" style="opacity:${(0.03 + 0.09 * q.d).toFixed(2)};filter:blur(${((1 - q.d) * 5).toFixed(1)}px)">${q.l}</div>`).join('')}
  <div id="glow"></div>

  <div id="logo">
    <svg id="mark" viewBox="-300 -300 600 600"><g transform="translate(-27 23.5)">
      <g transform="translate(84 -4) rotate(24)"><g id="m-pencil-in">
        <rect x="-28" y="-176" width="56" height="210" fill="${AMBER}"/><rect x="-8" y="-176" width="16" height="210" fill="#cf8a25"/>
        <path d="M-28 -176L0 -250L28 -176z" fill="${CREAM}"/><path d="M-10 -223L0 -250L10 -223z" fill="${NAVY}"/></g></g>
      <g id="m-steam"><path pathLength="1" d="M-96 -158c-20 24 20 44 0 70" fill="none" stroke="${AMBER}" stroke-width="26" stroke-linecap="round" stroke-dasharray="1 1"/>
        <path pathLength="1" d="M-26 -158c-20 24 20 44 0 70" fill="none" stroke="${AMBER}" stroke-width="26" stroke-linecap="round" stroke-dasharray="1 1"/></g>
      <path id="m-bowl" d="M-150 -40h300v56a150 150 0 0 1-300 0z" fill="${CREAM}"/>
      <path id="m-handle" pathLength="1" d="M150 -10h24a46 46 0 0 1 0 92h-42" fill="none" stroke="${CREAM}" stroke-width="30" stroke-dasharray="1 1"/>
      <path id="m-saucer" d="M-166 170h332" stroke="${CREAM}" stroke-width="30" stroke-linecap="round"/>
      <clipPath id="odclip"><rect x="-90" y="-22" width="180" height="116"/></clipPath>
      <g id="m-od" clip-path="url(#odclip)">
        <g id="od-l">${[0, 1].map((n, i) => `<text x="-34" y="${84 + i * 150}" text-anchor="middle" font-family="Source Serif 4" font-weight="700" font-size="150" fill="${NAVY}">${n}</text>`).join('')}</g>
        <g id="od-r">${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1].map((n, i) => `<text x="38" y="${84 + i * 150}" text-anchor="middle" font-family="Source Serif 4" font-weight="700" font-size="150" fill="${NAVY}">${n}</text>`).join('')}</g>
      </g>
      <path id="m-eleven" d="${ELEVEN}" fill="${NAVY}"/>
    </g></svg>
    <div id="lword">${[...'Elevenses'].map((c) => `<span>${c}</span>`).join('')}</div>
  </div>

  ${kt('s2a', 'big', '*Eleven* puzzles.')}${kt('s2b', 'big', 'Every day.')}${kt('s2c', 'big', 'All *free.*')}
  ${GAMES.map((g, i) => `<div class="rt" id="rt-${i}" style="--accent: var(--${g}); --tint: var(--${g}-tint)"><div class="card-icon">${icons[g]}</div></div>`).join('')}

  ${label('lab-ink', 'Inkling', 'One word. Six goes.')}
  ${label('lab-q', 'Quartets', 'Four groups of four.')}
  ${label('lab-sp', 'Spokes', 'How many words?')}
  ${label('lab-rb', 'Rebus', 'Picture puzzles.')}

  <div id="phonewrap"><div id="phone"><div id="screen">
    <div class="scale">${inkScreen()}${qScreen()}</div>
  </div></div></div>

  <div id="wheel">${spokesWheel()}</div>
  <div id="spw"></div><div id="spcount">0 words</div><div id="spfull">Full Circle!</div>

  <div id="rbcard"><div class="rbscene">RO<span>🐘</span>OM</div><div id="rbtick">✓</div></div>
  <div id="rbboxes">${rbBoxes()}</div>

  ${kt('mkick', 'kick center', 'And there’s more')}
  ${MONTAGE.map(([g, name], i) => `<div class="mc" id="mc-${i}"><img src="${shots[g]}"><div class="mtag">${name}</div></div>`).join('')}
  ${MONTAGE.map(([, , line], i) => kt('ml-' + i, 'mline', line)).join('')}

  <div id="clock"><svg viewBox="-300 -300 600 600">
    <circle r="270" fill="rgba(251,247,240,0.06)" stroke="${CREAM}" stroke-width="12"/>
    ${Array.from({ length: 12 }, (_, h) => { const a = h * 30 * Math.PI / 180, big = h === 11; return `<line x1="${(Math.sin(a) * 222).toFixed(1)}" y1="${(-Math.cos(a) * 222).toFixed(1)}" x2="${(Math.sin(a) * (big ? 172 : 196)).toFixed(1)}" y2="${(-Math.cos(a) * (big ? 172 : 196)).toFixed(1)}" stroke="${big ? AMBER : CREAM}" stroke-width="${big ? 18 : 10}" stroke-linecap="round" ${big ? 'id="tick11"' : ''}/>`; }).join('')}
    <line id="ch-h" x1="0" y1="20" x2="0" y2="-130" stroke="${CREAM}" stroke-width="24" stroke-linecap="round"/>
    <line id="ch-m" x1="0" y1="26" x2="0" y2="-205" stroke="${AMBER}" stroke-width="14" stroke-linecap="round"/>
    <circle r="22" fill="#d9483b"/></svg></div>
  ${kt('ck1', 'big', 'New puzzles at midnight.')}${kt('ck2', 'big', 'Ready by *elevenses.*')}

  ${kt('endtag', 'endtag', '11 free British puzzles, every day')}
  <div id="endpills"><span>Free</span><span>No sign-up</span><span>Plays in your browser</span></div>
  <div id="endurl">elevenses-puzzles.vercel.app</div>
</div>`;

const CSS = `
  html, body { margin: 0; width: 1080px; height: 1920px; overflow: hidden; background: ${NAVY}; }
  #stage { position: relative; width: 1080px; height: 1920px; overflow: hidden; font-family: Inter, sans-serif; color: ${CREAM}; }
  #stage > * { position: absolute; }
  #bg { inset: 0; }
  #floorwrap { left: 0; top: 1060px; width: 1080px; height: 860px; perspective: 520px; perspective-origin: 50% 0%;
    -webkit-mask-image: linear-gradient(to bottom, transparent 0%, #000 55%); mask-image: linear-gradient(to bottom, transparent 0%, #000 55%); }
  #floor { position: absolute; left: -1460px; bottom: 0; width: 4000px; height: 3200px; transform-origin: 50% 100%; transform: rotateX(80deg);
    background-image: linear-gradient(rgba(251,247,240,.11) 3px, transparent 3px), linear-gradient(90deg, rgba(251,247,240,.11) 3px, transparent 3px);
    background-size: 150px 150px; }
  .pt { left: 0; top: 0; width: 64px; height: 64px; border-radius: 12px; background: ${CREAM}; color: ${NAVY}; display: grid; place-items: center; font: 800 36px/1 Inter, sans-serif; }
  #glow { left: 90px; top: 520px; width: 900px; height: 900px; border-radius: 50%; background: radial-gradient(circle, rgba(232,163,61,.30), rgba(232,163,61,.08) 40%, transparent 68%); }
  #logo { left: 0; top: 0; width: 1080px; height: 1920px; transform-origin: 540px 900px; }
  #mark { position: absolute; left: 260px; top: 540px; width: 560px; height: 560px; overflow: visible; }
  #lword { position: absolute; left: 0; right: 0; top: 1110px; text-align: center; font: 700 150px/1 'Source Serif 4', serif; letter-spacing: -0.02em; color: ${CREAM}; }
  #lword span { display: inline-block; }
  .kw { display: inline-block; overflow: hidden; padding: 0.1em 0.03em 0.2em; margin: -0.1em -0.03em -0.2em; vertical-align: top; }
  .kw > span { display: inline-block; }
  .hi { color: ${AMBER}; }
  .big { left: 70px; right: 70px; text-align: center; font: 700 112px/1.05 'Source Serif 4', serif; letter-spacing: -0.02em; z-index: 1000; text-shadow: 0 6px 40px rgba(10,20,40,.45); }
  #s2a { top: 520px; } #s2b { top: 660px; } #s2c { top: 800px; }
  .rt { left: 0; top: 0; width: 176px; height: 176px; border-radius: 44px; background: var(--tint); display: grid; place-items: center; box-shadow: 0 20px 50px rgba(0,0,0,.35); }
  .rt .card-icon { width: 112px; height: 112px; }
  .label { left: 100px; right: 100px; top: 250px; }
  .kick { font: 800 34px/1 Inter, sans-serif; letter-spacing: .14em; text-transform: uppercase; color: ${AMBER}; }
  .kick.center { left: 0; right: 0; top: 260px; text-align: center; }
  .title { margin-top: 22px; font: 700 96px/1.04 'Source Serif 4', serif; letter-spacing: -0.02em; color: ${CREAM}; }
  #phonewrap { left: 0; top: 0; width: 1080px; height: 1920px; perspective: 2400px; perspective-origin: 50% 45%; }
  #phone { position: absolute; left: 254px; top: 560px; width: 572px; height: 1180px; border-radius: 86px; background: #0d1320; padding: 16px; box-sizing: border-box;
    box-shadow: 0 0 0 3px rgba(255,255,255,.14) inset, 0 60px 140px rgba(0,0,0,.55); transform-style: preserve-3d; }
  #screen { position: relative; width: 540px; height: 1148px; border-radius: 70px; overflow: hidden; background: #fbf7f0; }
  .scale { position: absolute; left: 0; top: 0; width: 390px; height: 848px; transform: scale(1.3846); transform-origin: 0 0; }
  .scr { position: absolute; inset: 0; background: #fbf7f0; color: #1c1f2a; font-family: Inter, sans-serif; overflow: hidden; }
  .scr > * { position: absolute; }
  .ahead { left: 0; right: 0; top: 40px; height: 52px; display: flex; align-items: center; gap: 10px; padding: 0 14px; border-bottom: 1px solid #e6dfd3; }
  .ahead .chev { position: static; font-size: 30px; line-height: 1; color: #1c1f2a; margin-top: -4px; }
  .ahead div { flex: 1; } .ahead b { display: block; font: 700 18px/1.1 'Source Serif 4', serif; } .ahead small { font-size: 11px; color: #6b707c; }
  .ahead .ico { position: static; width: 22px; height: 22px; border: 2px solid #1c1f2a; border-radius: 50%; display: grid; place-items: center; font: 700 12px/1 Inter; }
  .ik { width: 56px; height: 56px; box-sizing: border-box; border: 2px solid #ddd5c8; border-radius: 6px; background: #fff; display: grid; place-items: center; font: 800 30px/1 Inter, sans-serif; color: #1c1f2a; }
  .key { width: 33px; height: 48px; border-radius: 6px; background: #e6dfd3; display: grid; place-items: center; font: 700 15px/1 Inter, sans-serif; color: #1c1f2a; }
  .toast { left: 50%; top: 104px; transform: translateX(-50%); padding: 9px 16px; border-radius: 8px; background: #1c1f2a; color: #fff; font: 700 15px/1 Inter, sans-serif; }
  .qintro { left: 14px; top: 112px; font-size: 14px; color: #4a4f5c; }
  .qhint { right: 12px; top: 104px; padding: 6px 12px; border: 1.5px solid #d6cfc3; border-radius: 99px; font: 600 12px/1 Inter; }
  .qt { left: 0; top: 0; border-radius: 8px; background: #f4efe6; color: #1c1f2a; display: grid; place-items: center; text-align: center; font: 800 14px/1.1 Inter, sans-serif; box-sizing: border-box; padding: 3px; }
  .qt.xs { font-size: 10.5px; }
  .qbar { border-radius: 8px; background: #8fd6b6; color: #1c1f2a; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; text-align: center; }
  .qbar strong { font: 800 14px/1 Inter; text-transform: uppercase; letter-spacing: .02em; } .qbar span { font: 500 13px/1 Inter; text-transform: uppercase; }
  .qmist { left: 0; right: 0; top: 520px; text-align: center; font-size: 13px; color: #4a4f5c; }
  .qmist i { display: inline-block; width: 11px; height: 11px; border-radius: 50%; background: #4a4f5c; margin-left: 5px; vertical-align: -1px; }
  .qbtns { left: 0; right: 0; top: 552px; display: flex; justify-content: center; gap: 8px; }
  .qbtns span { padding: 11px 16px; border: 1.5px solid #1c1f2a; border-radius: 99px; font: 700 13px/1 Inter; }
  .qbtns .off { color: #b8b2a8; border-color: #d6cfc3; } .qbtns .sub { background: #b8b2a8; border-color: #b8b2a8; color: #fff; }
  #wheel { left: 150px; top: 620px; width: 780px; height: 780px; }
  #wheel svg { width: 100%; height: 100%; overflow: visible; }
  #spw { left: 0; right: 0; top: 1450px; text-align: center; font: 800 84px/1 Inter, sans-serif; letter-spacing: .06em; color: ${CREAM}; }
  #spcount { left: 0; right: 0; top: 1565px; text-align: center; font: 700 34px/1 Inter, sans-serif; color: #b9c3d1; }
  #spfull { left: 50%; top: 520px; padding: 22px 40px; border-radius: 99px; background: ${AMBER}; color: ${NAVY}; font: 800 44px/1 Inter, sans-serif; white-space: nowrap; }
  #rbcard { left: 110px; top: 640px; width: 860px; height: 400px; border-radius: 48px; background: #fff; display: grid; place-items: center; box-shadow: 0 40px 100px rgba(0,0,0,.45); }
  .rbscene { font: 700 190px/1 'Source Serif 4', serif; color: #1c1f2a; letter-spacing: .02em; }
  .rbscene span { font-size: 170px; vertical-align: -4px; }
  #rbtick { position: absolute; right: -26px; top: -26px; width: 104px; height: 104px; border-radius: 50%; background: #3e8e63; color: #fff; display: grid; place-items: center; font: 800 56px/1 Inter; box-shadow: 0 10px 30px rgba(0,0,0,.35); }
  #rbboxes { left: 0; right: 0; top: 1130px; display: grid; gap: 14px; justify-items: center; }
  .rbrow { display: flex; gap: 30px; } .rbw { display: flex; gap: 7px; }
  .rbb { width: 64px; height: 76px; border-radius: 10px; background: rgba(251,247,240,.1); border: 2px solid rgba(251,247,240,.35); box-sizing: border-box; display: grid; place-items: center; font: 800 40px/1 Inter, sans-serif; color: ${CREAM}; }
  .mc { left: 0; top: 0; width: 600px; height: 860px; border-radius: 48px; overflow: hidden; background: #fff; box-shadow: 0 40px 120px rgba(0,0,0,.5); }
  .mc img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 0; display: block; }
  .mtag { position: absolute; left: 24px; bottom: 24px; padding: 14px 22px; border-radius: 99px; background: ${NAVY}; color: ${CREAM}; font: 700 28px/1 Inter; }
  .mline { left: 100px; right: 60px; font: 700 62px/1 'Source Serif 4', serif; letter-spacing: -0.01em; z-index: 5000; text-shadow: 0 4px 30px rgba(10,20,40,.6); }
  ${[0, 1, 2, 3, 4, 5].map((i) => `#ml-${i} { top: ${340 + i * 76}px; }`).join(' ')}
  #mkick { z-index: 5000; left: 100px; right: auto; text-align: left; }
  #clock { left: 240px; top: 720px; width: 600px; height: 600px; }
  #clock svg { width: 100%; height: 100%; overflow: visible; }
  #ck1, #ck2 { top: 420px; font-size: 100px; }
  .endtag { left: 80px; right: 80px; top: 1090px; text-align: center; font: 600 62px/1.15 'Source Serif 4', serif; color: ${CREAM}; }
  #endpills { left: 0; right: 0; top: 1240px; display: flex; justify-content: center; gap: 16px; }
  #endpills span { padding: 18px 28px; border-radius: 99px; background: rgba(251,247,240,.1); border: 2px solid rgba(251,247,240,.25); font: 700 30px/1 Inter; color: ${CREAM}; }
  #endurl { left: 0; right: 0; top: 1355px; text-align: center; font: 800 40px/1 Inter; color: ${AMBER}; letter-spacing: .01em; }
`;

// Everything below runs in the page: it sets every element's state for time t (seconds).
function setup() {
  const D = window.DATA;
  const $ = (id) => document.getElementById(id);
  const C = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const P = (t, a, b) => C((t - a) / (b - a));
  const L = (a, b, p) => a + (b - a) * p;
  const eo = (p) => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p));
  const eio = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const eob = (p) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); };
  const op = (el, o) => { o = C(o); el.style.opacity = o.toFixed(3); el.style.visibility = o <= 0.002 ? 'hidden' : 'visible'; };
  const bl = (el, px) => { el.style.filter = px > 0.05 ? `blur(${px.toFixed(2)}px)` : 'none'; };
  const env = (t, a, b, fi = 0.35, fo = 0.35) => Math.min(P(t, a, a + fi), 1 - P(t, b - fo, b));

  // Kinetic text: words rise in from a mask, then lift out and blur.
  const reveal = (el, t, a, b, stag = 0.07, dur = 0.6) => {
    const ws = [...el.querySelectorAll('.kw > span')];
    const out = eio(P(t, b - 0.32, b));
    ws.forEach((w, i) => {
      const p = eo(P(t, a + i * stag, a + i * stag + dur));
      w.style.transform = `translateY(${((1 - p) * 105 - out * 60).toFixed(2)}%)`;
      w.style.opacity = (p * (1 - out)).toFixed(3);
      bl(w, (1 - p) * 14 + out * 16);
    });
    el.style.visibility = t < a - 0.02 || t > b + 0.02 ? 'hidden' : 'visible';
  };

  // ---------- background ----------
  const bg = $('bg'), floor = $('floor'), glow = $('glow');
  const parts = D.parts.map((q, i) => ({ ...q, el: $('pt-' + i) }));
  const renderBg = (t) => {
    bg.style.background = `radial-gradient(130% 80% at ${(50 + 9 * Math.sin(t * 0.23)).toFixed(2)}% ${(40 + 6 * Math.cos(t * 0.19)).toFixed(2)}%, #2e5689 0%, #1f3a5f 42%, #0d1b30 100%)`;
    floor.style.backgroundPosition = `0 ${((t * 90) % 150).toFixed(1)}px`;
    for (const q of parts) {
      const y = ((((q.y0 - t * q.v) % 2300) + 2300) % 2300) - 180;
      q.el.style.transform = `translate(${q.x}px, ${y.toFixed(1)}px) rotate(${(q.r0 + t * q.vr).toFixed(1)}deg) scale(${q.s.toFixed(2)})`;
    }
    const gy = t < 3 ? 470 : t < 13.5 ? 640 : 560;
    glow.style.transform = `translate(0, ${gy - 520}px) scale(${(1 + 0.05 * Math.sin(t * 1.7)).toFixed(3)})`;
    op(glow, Math.min(P(t, 0, 0.8), 1 - 0.4 * P(t, 28.0, 28.4)) * (0.85 + 0.15 * Math.sin(t * 1.3)));
  };

  // ---------- S1 logo build, S9 return ----------
  const logo = $('logo'), steam = [...$('m-steam').children], pin = $('m-pencil-in'), bowl = $('m-bowl'), handle = $('m-handle'), saucer = $('m-saucer');
  const odl = $('od-l'), odr = $('od-r'), od = $('m-od'), eleven = $('m-eleven'), letters = [...$('lword').children];
  const renderLogo = (t) => {
    const pb = eo(P(t, 0.1, 0.9));
    bowl.setAttribute('transform', `translate(0 60) scale(${L(0.55, 1, pb).toFixed(4)}) translate(0 -60)`); op(bowl, P(t, 0.1, 0.45));
    handle.style.strokeDashoffset = (1 - eo(P(t, 0.45, 1.0))).toFixed(4);
    saucer.setAttribute('transform', `scale(${eo(P(t, 0.3, 0.85)).toFixed(4)} 1)`); op(saucer, P(t, 0.3, 0.4));
    const pp = eob(P(t, 0.9, 1.45));
    pin.setAttribute('transform', `translate(0 ${L(-460, 0, pp).toFixed(2)})`); op(pin, P(t, 0.9, 1.05));
    steam.forEach((s, i) => { s.style.strokeDashoffset = (1 - eo(P(t, 1.25 + i * 0.12, 1.9 + i * 0.12))).toFixed(4); s.setAttribute('transform', `translate(0 ${(Math.sin(t * 2.2 + i) * 5).toFixed(2)})`); });
    const n = 11 * eio(P(t, 0.55, 1.75));
    odr.setAttribute('transform', `translate(0 ${(-n * 150).toFixed(2)})`);
    odl.setAttribute('transform', `translate(0 ${(-C(n - 9) * 150).toFixed(2)})`);
    op(od, P(t, 0.4, 0.6) * (1 - P(t, 1.75, 1.85))); op(eleven, P(t, 1.75, 1.85));
    letters.forEach((s, i) => { const p = eo(P(t, 1.45 + i * 0.05, 2.15 + i * 0.05)); s.style.transform = `translateY(${((1 - p) * 70).toFixed(1)}px)`; s.style.opacity = p.toFixed(3); bl(s, (1 - p) * 14); });
    // Container: assemble big, lift away, come back for the end card, fade for the loop.
    let o = 1, y = 0, sc = 1, b = 0;
    if (t < 24.9) { const x = eio(P(t, 2.55, 3.15)); y = -260 * x; sc = 1 - 0.25 * x; o = 1 - x; b = 18 * x; }
    else { const x = eo(P(t, 24.9, 25.7)); y = L(80, -150, x); sc = L(0.7, 0.82, x); o = x; b = 16 * (1 - x); }
    o *= 1 - P(t, 28.0, 28.35);
    logo.style.transform = `translateY(${y.toFixed(1)}px) scale(${sc.toFixed(4)})`; op(logo, o); bl(logo, b);
  };

  // ---------- S2 eleven ----------
  const rts = D.games.map((_, i) => $('rt-' + i));
  const renderS2 = (t) => {
    reveal($('s2a'), t, 3.05, 6.15); reveal($('s2b'), t, 3.55, 6.15); reveal($('s2c'), t, 4.05, 6.15);
    const f = 1500, cy = 1270, rot = t * 0.75, col = eio(P(t, 5.75, 6.25));
    rts.forEach((el, i) => {
      if (t < 3.0 || t > 6.3) { op(el, 0); return; }
      const R = 450 * (1 - col), th = rot + (i / 11) * Math.PI * 2;
      const x = R * Math.sin(th), z = R * Math.cos(th), s = f / (f - z);
      const ap = eob(P(t, 3.15 + i * 0.05, 3.7 + i * 0.05)) * (1 - col);
      const X = 540 + x * s - 88, Y = cy + z * 0.28 * s - 88 - col * 120;
      const front = (z + 450) / 900;
      el.style.transform = `translate(${X.toFixed(1)}px, ${Y.toFixed(1)}px) scale(${(s * Math.max(ap, 0)).toFixed(3)})`;
      el.style.zIndex = String(Math.round(1000 + z));
      op(el, (0.35 + 0.65 * front) * C(ap * 1.5)); bl(el, (1 - front) * 4);
    });
  };

  // ---------- S3/S4 phone: Inkling then Quartets ----------
  const phone = $('phone'), scInk = $('sc-ink'), scQ = $('sc-q');
  const STATE = { c: '#2b5ea7', p: '#d9761f', a: '#7c828d' };
  const renderPhone = (t) => {
    if (t < 6.1 || t > 13.8) { op(phone, 0); return; }
    const pin = eo(P(t, 6.15, 6.95)), pout = eio(P(t, 13.15, 13.7)), sw = eio(P(t, 10.2, 10.95));
    const ry = L(-30, -12, pin) + L(0, 22, sw) + 2.5 * Math.sin(t * 0.9) + 25 * pout;
    const rx = 7 + 1.5 * Math.cos(t * 0.7);
    const y = L(1500, 0, pin) + 1600 * pout + 10 * Math.sin(t * 1.1);
    phone.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg)`;
    op(phone, 1);
    // Inkling rows: type, flip, then a little bounce on the winning row.
    D.ink.rows.forEach(([word, states, t0], r) => {
      const tFlip = t0 + 0.34;
      for (let c = 0; c < 5; c++) {
        const el = $(`ik-${r}-${c}`), sp = el.firstChild;
        const typed = t >= t0 + c * 0.06, pop = P(t, t0 + c * 0.06, t0 + c * 0.06 + 0.13);
        const fs = tFlip + c * 0.1, fp = P(t, fs, fs + 0.36), shown = fp >= 0.5;
        let rx2 = fp < 0.5 ? fp * 180 : (fp - 1) * 180;
        let ty = 0;
        if (r === 2) { const bs = tFlip + 0.85 + c * 0.08, bp = P(t, bs, bs + 0.38); ty = -20 * Math.sin(Math.PI * bp); }
        const sc = 1 + 0.12 * Math.sin(Math.PI * pop) * (typed ? 1 : 0);
        el.style.transform = `translateY(${ty.toFixed(1)}px) rotateX(${rx2.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
        sp.textContent = typed ? word[c].toUpperCase() : '';
        if (shown) { el.style.background = STATE[states[c]]; el.style.borderColor = 'transparent'; el.style.color = '#fff'; }
        else { el.style.background = '#fff'; el.style.borderColor = typed ? '#8a8f9a' : '#ddd5c8'; el.style.color = '#1c1f2a'; }
      }
    });
    // Keyboard colours update once each row has finished flipping.
    const keyState = {};
    D.ink.rows.forEach(([word, states, t0]) => {
      if (t < t0 + 0.34 + 0.9) return;
      [...word].forEach((ch, c) => { const s = states[c], prev = keyState[ch]; if (prev === 'c' || (prev === 'p' && s === 'a')) return; keyState[ch] = s; });
    });
    for (const k of 'qwertyuiopasdfghjklzxcvbnm') {
      const el = $('kb-' + k), s = keyState[k];
      el.style.background = s ? STATE[s] : '#e6dfd3'; el.style.color = s ? '#fff' : '#1c1f2a';
    }
    op($('ik-toast'), env(t, 9.75, 10.25, 0.12, 0.2));
    scInk.style.transform = `translateX(${(-130 * sw).toFixed(1)}px)`;
    scQ.style.transform = `translateX(${(390 * (1 - sw)).toFixed(1)}px)`;
    scQ.style.boxShadow = sw > 0 && sw < 1 ? '-20px 0 40px rgba(0,0,0,.12)' : 'none';
    // Quartets: pick the four, submit, tiles slide into the top row, then the bar.
    const selT = { FATHOM: 11.0, LEAGUE: 11.18, HAND: 11.36, YARD: 11.54 };
    const mv = eio(P(t, 11.95, 12.45)), barP = eo(P(t, 12.5, 12.85));
    D.q.order.forEach((w, i) => {
      const el = $('qt-' + i), g = D.q.group.includes(w);
      const a = D.qPos(i), b = D.qPos(D.q.final.indexOf(w));
      const p = g ? mv : eio(P(t, 12.0, 12.5));
      const hop = g ? -12 * Math.sin(Math.PI * p) : 0;
      el.style.transform = `translate(${L(a[0], b[0], p).toFixed(2)}px, ${(L(a[1], b[1], p) + hop).toFixed(2)}px)`;
      const sel = g && t >= selT[w];
      const tint = g ? P(t, 12.3, 12.5) : 0;
      el.style.background = !sel ? '#f4efe6' : tint > 0 ? `color-mix(in srgb, #8fd6b6 ${Math.round(tint * 100)}%, #4a4f5c)` : '#4a4f5c';
      el.style.color = sel && tint < 0.5 ? '#fbf7f0' : '#1c1f2a';
      op(el, g ? 1 - P(t, 12.55, 12.62) : 1);
    });
    const bar = $('qbar');
    bar.style.transform = `scale(${L(0.96, 1, barP).toFixed(4)}, ${L(0.9, 1, barP).toFixed(4)})`; op(bar, P(t, 12.5, 12.6));
    [...bar.children].forEach((c) => { c.style.opacity = eo(P(t, 12.6, 12.9)).toFixed(3); c.style.transform = `translateY(${(6 * (1 - eo(P(t, 12.6, 12.9)))).toFixed(1)}px)`; });
    const sub = $('qsubmit'), ready = t >= 11.54 && t < 11.95, pressed = t >= 11.8 && t < 11.95;
    sub.style.background = ready ? '#1c1f2a' : '#b8b2a8'; sub.style.borderColor = ready ? '#1c1f2a' : '#b8b2a8';
    sub.style.transform = `scale(${pressed ? 0.94 : 1})`;
  };

  // ---------- S5 spokes ----------
  const wheel = $('wheel'), spw = $('spw'), spc = $('spcount'), spf = $('spfull');
  const renderS5 = (t) => {
    if (t < 13.4 || t > 17.0) { op(wheel, 0); op(spw, 0); op(spc, 0); op(spf, 0); return; }
    const pin = eo(P(t, 13.5, 14.2)), pout = eio(P(t, 16.45, 16.9)), spin = eio(P(t, 16.0, 16.55));
    wheel.style.transform = `scale(${(L(0.5, 1, pin) + 0.15 * pout).toFixed(4)}) rotate(${(L(-140, 0, pin) + 360 * spin).toFixed(2)}deg)`;
    op(wheel, P(t, 13.5, 13.8) * (1 - pout)); bl(wheel, (1 - pin) * 18 + pout * 20);
    // Which letter is being typed right now (it lights up amber on the wheel).
    let current = '', found = 0, flash = {}, accept = 0, lift = 0;
    D.spokes.forEach(([w, t0]) => {
      const tEnd = t0 + w.length * 0.07;
      if (t >= tEnd + 0.12) found++;
      if (t >= t0 && t < tEnd + 0.4) {
        const k = Math.min(w.length, Math.floor((t - t0) / 0.07) + 1);
        current = w.slice(0, k).toUpperCase(); accept = P(t, tEnd + 0.05, tEnd + 0.15); lift = eio(P(t, tEnd + 0.15, tEnd + 0.4));
      }
      [...w].forEach((ch, i) => { const ts = t0 + i * 0.07; if (t >= ts && t < ts + 0.22) flash[ch] = 1 - (t - ts) / 0.22; });
    });
    for (const ch of 'rntpeyo') {
      const el = $('sg-' + ch), f = flash[ch] || 0;
      el.style.fill = ch === 'o' ? (f > 0 ? `color-mix(in srgb, #e8a33d ${Math.round(f * 100)}%, #d9483b)` : '#d9483b') : f > 0 ? `color-mix(in srgb, #e8a33d ${Math.round(f * 100)}%, #fbf7f0)` : '#fbf7f0';
    }
    spw.textContent = current;
    spw.style.color = accept > 0.5 ? '#8fd6b6' : '#fbf7f0';
    spw.style.transform = `translateY(${(-90 * lift).toFixed(1)}px) scale(${(1 + 0.08 * Math.sin(Math.PI * accept)).toFixed(3)})`;
    op(spw, (1 - lift) * P(t, 14.2, 14.3) * (1 - pout));
    spc.textContent = `${found} word${found === 1 ? '' : 's'}`;
    op(spc, P(t, 14.1, 14.4) * (1 - pout));
    const fp = eob(P(t, 16.05, 16.45));
    spf.style.transform = `translate(-50%, 0) scale(${(0.4 + 0.6 * fp).toFixed(3)})`; op(spf, P(t, 16.05, 16.2) * (1 - pout));
  };

  // ---------- S6 rebus ----------
  const card = $('rbcard'), boxes = $('rbboxes'), tick = $('rbtick');
  const ANS = D.rebus.join('');
  const renderS6 = (t) => {
    if (t < 16.7 || t > 19.2) { op(card, 0); op(boxes, 0); return; }
    const pin = eo(P(t, 16.75, 17.4)), pout = eio(P(t, 18.75, 19.15));
    card.style.transform = `perspective(1600px) translateY(${(L(260, 0, pin) - 200 * pout).toFixed(1)}px) rotateX(${(L(38, 0, pin) - 20 * pout).toFixed(2)}deg) scale(${(1 + 0.04 * Math.sin(t * 1.5) * pin).toFixed(4)})`;
    op(card, P(t, 16.75, 17.0) * (1 - pout)); bl(card, (1 - pin) * 12 + pout * 16);
    boxes.style.transform = `translateY(${(L(120, 0, eo(P(t, 16.95, 17.5))) - 120 * pout).toFixed(1)}px)`;
    op(boxes, P(t, 16.95, 17.2) * (1 - pout));
    [...ANS].forEach((ch, k) => {
      const el = $('rbb-' + k), ts = 17.45 + k * 0.045, typed = t >= ts, ok = P(t, 18.3 + k * 0.012, 18.4 + k * 0.012);
      el.textContent = typed ? ch : '';
      const pop = P(t, ts, ts + 0.12);
      el.style.transform = `scale(${(1 + 0.14 * Math.sin(Math.PI * pop) * (typed ? 1 : 0)).toFixed(3)})`;
      el.style.background = ok > 0 ? '#3e8e63' : typed ? 'rgba(251,247,240,.18)' : 'rgba(251,247,240,.1)';
      el.style.borderColor = ok > 0 ? '#3e8e63' : typed ? 'rgba(251,247,240,.7)' : 'rgba(251,247,240,.35)';
    });
    const tp = eob(P(t, 18.4, 18.7));
    tick.style.transform = `scale(${tp.toFixed(3)}) rotate(${(L(-60, 0, tp)).toFixed(1)}deg)`; op(tick, P(t, 18.4, 18.5));
  };

  // ---------- S7 montage: cards fly out of the distance ----------
  const cards = D.montage.map((_, i) => $('mc-' + i));
  const XO = [-170, 170, -150, 160, -170, 0], YO = [-60, 40, -30, 50, -40, 0];
  const renderS7 = (t) => {
    reveal($('mkick'), t, 19.05, 22.2, 0.05, 0.5);
    cards.forEach((el, i) => {
      const s = 19.05 + i * 0.4, p = P(t, s, s + 1.25);
      reveal($('ml-' + i), t, s + 0.45, 22.2, 0.06, 0.45);
      if (p <= 0 || p >= 1) { op(el, 0); return; }
      const z = -2200 + 3100 * Math.pow(p, 1.6), f = 1300, sc = f / (f - z);
      const X = 540 + XO[i] * sc - 300, Y = 1340 + YO[i] * sc - 430;
      el.style.transform = `translate(${X.toFixed(1)}px, ${Y.toFixed(1)}px) scale(${sc.toFixed(4)}) rotateZ(${(XO[i] * 0.01 * (1 - p)).toFixed(2)}deg)`;
      el.style.zIndex = String(Math.round(3000 + z));
      op(el, P(t, s, s + 0.25) * (1 - P(z, 0, 330))); bl(el, z < -1500 ? (-1500 - z) / 220 : z > 300 ? (z - 300) / 40 : 0);
    });
  };

  // ---------- S8 clock: midnight to eleven ----------
  const clock = $('clock'), hh = $('ch-h'), mh = $('ch-m'), t11 = $('tick11');
  const renderS8 = (t) => {
    reveal($('ck1'), t, 22.4, 23.6); reveal($('ck2'), t, 23.55, 24.85);
    if (t < 22.1 || t > 25.1) { op(clock, 0); return; }
    const pin = eo(P(t, 22.2, 22.75)), pout = eio(P(t, 24.6, 25.0)), p = eio(P(t, 22.55, 23.85));
    const pulse = Math.sin(Math.PI * P(t, 23.85, 24.25));
    clock.style.transform = `scale(${(L(0.75, 1, pin) + 0.05 * pulse - 0.1 * pout).toFixed(4)})`;
    op(clock, P(t, 22.2, 22.45) * (1 - pout)); bl(clock, (1 - pin) * 14 + pout * 16);
    mh.setAttribute('transform', `rotate(${(360 * 11 * p).toFixed(2)})`);
    hh.setAttribute('transform', `rotate(${(330 * p).toFixed(2)})`);
    t11.setAttribute('stroke-width', String(18 + 10 * pulse));
  };

  // ---------- S9 end card ----------
  const renderS9 = (t) => {
    reveal($('endtag'), t, 25.25, 28.35, 0.05, 0.6);
    const pp = eo(P(t, 25.6, 26.2)), uu = eo(P(t, 25.85, 26.45)), fade = 1 - P(t, 28.0, 28.35);
    const pills = $('endpills'), url = $('endurl');
    pills.style.transform = `translateY(${(40 * (1 - pp)).toFixed(1)}px)`; op(pills, pp * fade); bl(pills, (1 - pp) * 10);
    url.style.transform = `translateY(${(30 * (1 - uu)).toFixed(1)}px)`; op(url, uu * fade); bl(url, (1 - uu) * 10);
  };

  // Labels for the game scenes.
  const renderLabels = (t) => {
    for (const [id, a, b] of [['lab-ink', 6.3, 10.45], ['lab-q', 10.35, 13.55], ['lab-sp', 13.55, 16.85], ['lab-rb', 16.85, 19.1]]) {
      reveal($(id + '-k'), t, a, b, 0.05, 0.5); reveal($(id + '-t'), t, a + 0.1, b, 0.07, 0.6);
    }
  };

  window.render = (t) => { renderBg(t); renderLogo(t); renderS2(t); renderLabels(t); renderPhone(t); renderS5(t); renderS6(t); renderS7(t); renderS8(t); renderS9(t); };
}

(async () => {
  const coverOnly = process.argv[2] === 'cover';
  const only = process.argv[2] && !coverOnly ? process.argv[2].split(',').map(Number) : null;
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1, colorScheme: 'light' });
  await p.goto('http://localhost:8790/elevenses/');
  await p.waitForTimeout(600);
  const icons = await p.evaluate(async () => (await import('./js/icons.js')).GAME_ICONS);
  const shots = Object.fromEntries(MONTAGE.map(([g]) => [g, shot(g === 'ramble' ? 'ramble' : g)]));
  await p.evaluate(([css, html, data]) => {
    document.head.insertAdjacentHTML('beforeend', `<link href="https://fonts.googleapis.com/css2?family=Source+Serif+4:opsz,wght@8..60,600;8..60,700&family=Inter:wght@500;600;700;800&display=block" rel="stylesheet"><style>${css}</style>`);
    document.body.className = '';
    document.body.innerHTML = html;
    window.DATA = data;
  }, [CSS, STAGE(icons, shots), { parts: PARTS, games: GAMES, ink: INK, q: Q, spokes: SPOKES, rebus: RB.words, montage: MONTAGE }]);
  await p.evaluate(`window.DATA.qPos = ${qPos.toString().replace('QW', QW).replace(/QW/g, QW).replace(/QH/g, QH)};`);
  await p.addScriptTag({ content: `(${setup.toString()})();` });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(1500);

  if (only) {
    fs.mkdirSync(path.join(DIR, 'stills'), { recursive: true });
    for (const t of only) { await p.evaluate((t) => window.render(t), t); await p.screenshot({ path: path.join(DIR, 'stills', `t${t.toFixed(2)}.jpg`), type: 'jpeg', quality: 85 }); console.log('still', t); }
    await b.close(); return;
  }
  fs.rmSync(FRAMES, { recursive: true, force: true }); fs.mkdirSync(FRAMES);
  const N = coverOnly ? 0 : Math.round(DUR * FPS);
  for (let i = 0; i < N; i++) {
    await p.evaluate((t) => window.render(t), i / FPS);
    await p.screenshot({ path: path.join(FRAMES, `f${String(i).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 94 });
    if (i % 60 === 0) console.log('frame', i, '/', N);
  }
  // Cover image: the end card, for the profile grid thumbnail.
  // Floating letter tiles that sit over the logo or text are hidden so the thumbnail reads cleanly.
  await p.evaluate((t) => {
    window.render(t);
    for (const el of document.querySelectorAll('.pt')) {
      const r = el.getBoundingClientRect();
      if (r.bottom > 480 && r.top < 1440 && r.right > 100 && r.left < 980) el.style.opacity = 0;
    }
  }, 27.0);
  await p.screenshot({ path: path.join(DIR, 'elevenses-demo-cover.png') });
  await b.close();
  if (coverOnly) { console.log('wrote elevenses-demo-cover.png'); return; }
  // The soundtrack (soundtrack.py) goes in when it has been made.
  const wav = path.join(DIR, 'soundtrack.wav'), audio = fs.existsSync(wav)
    ? ['-i', wav, '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '192k', '-shortest'] : [];
  if (!audio.length) console.log('no soundtrack.wav: run soundtrack.py first for sound');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(FRAMES, 'f%04d.jpg'), ...audio,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-movflags', '+faststart',
    path.join(DIR, 'elevenses-demo.mp4')]);
  console.log('wrote elevenses-demo.mp4', fs.statSync(path.join(DIR, 'elevenses-demo.mp4')).size, 'bytes');
})();
