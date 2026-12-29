// More puzzle posts (1080x1350), most with an answer slide to follow in a carousel: Rebus, Inkling and Pub Quiz,
// plus a Christmas set. Same look as tiles.cjs. Needs the app served at localhost:8790.
// The puzzles are written for social media and are not in the app's banks, so posting them spoils nothing.
// The Inkling boards were checked so that exactly one word in the app's word list fits each one.
// Writes social/tiles/NN-name.png and NNb-name-answer.png.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, 'tiles') + '/';
fs.mkdirSync(OUT, { recursive: true });
const iconSvg = fs.readFileSync(path.join(__dirname, '../../public/elevenses/icons/icon.svg'), 'utf8');
const MARK = iconSvg.replace(/<rect[^>]*\/>/, '').replace('<svg ', '<svg class="mark" ');
const foot = (dark) => `<div class="foot ${dark ? 'dark' : ''}">${MARK}<span>Elevenses</span><em>daily British puzzles</em></div>`;

// ---------- Inkling boards ----------
const COLOUR = { c: '#2b5ea7', p: '#d9761f', a: '#7c828d' };
const row = (word, pat) => `<div class="ik-row">${[...word].map((ch, i) => `<div class="ik ${pat ? '' : 'empty'}" style="${pat ? `background:${COLOUR[pat[i]]}` : ''}">${ch === '?' ? '<span class="q">?</span>' : ch.toUpperCase()}</div>`).join('')}</div>`;
const board = (rows, answer) => `<div class="ik-board">${rows.map(([w, p]) => row(w, p)).join('')}${answer ? row(answer, 'ccccc') : row('?????', null)}</div>`;
const legend = `<p class="legend"><i style="background:${COLOUR.c}"></i>Right spot <i style="background:${COLOUR.p}"></i>In the word <i style="background:${COLOUR.a}"></i>Not in it</p>`;
const PRAWN = [['crash', 'accaa'], ['women', 'paaac'], ['party', 'cppaa']];
const BLUFF = [['route', 'aacaa'], ['fault', 'pacpa'], ['brush', 'cacaa']];
const DUNKS = [['chord', 'aaaap'], ['lunch', 'accaa'], ['snake', 'ppaca']];
const ELVES = [['swamp', 'paaaa'], ['duvet', 'aacca'], ['alien', 'acaca']];

// ---------- Pub Quiz options ----------
const opts = (list, right) => `<div class="opts">${list.map((o, i) => `<div class="${right == null ? '' : i === right ? 'right' : 'dim'}"><b>${'ABCD'[i]}</b>${o}</div>`).join('')}</div>`;

// ---------- Christmas dressing: snowflakes, holly and a soft glow ----------
const flake = (x, y, s, o, r = 0) => `<svg class="flake" style="left:${x}px;top:${y}px;width:${s}px;height:${s}px;opacity:${o};transform:rotate(${r}deg)" viewBox="-50 -50 100 100"><g stroke="#fbf7f0" stroke-width="5" stroke-linecap="round" fill="none">${[0, 60, 120].map((a) => `<g transform="rotate(${a})"><path d="M0 -44V44"/><path d="M0 -26l-12 -12M0 -26l12 -12M0 26l-12 12M0 26l12 12"/></g>`).join('')}</g></svg>`;
// Kept to the margins (x < 90 or x > 1000) and the empty space near the bottom, so none of them sits on text.
const FLAKES = [[34, 34, 62, 0.22, 10], [250, 22, 38, 0.18], [520, 34, 32, 0.14, 20], [1012, 300, 52, 0.2, 5], [22, 470, 46, 0.16, 15], [1018, 640, 40, 0.18],
  [20, 860, 56, 0.2, 25], [1008, 900, 60, 0.2, 12], [560, 1296, 34, 0.14], [330, 1200, 30, 0.14], [880, 1170, 44, 0.18, 30], [720, 1250, 28, 0.12]];
const holly = (leaf, vein) => `<svg class="holly" viewBox="0 0 260 200"><g transform="translate(130 96)">
  <path d="M0 0 C-30 -18 -48 -8 -72 -34 C-74 -20 -88 -14 -98 -20 C-92 -6 -100 6 -112 8 C-96 16 -96 30 -104 40 C-86 36 -74 46 -66 58 C-58 40 -40 30 0 0Z" fill="${leaf}"/>
  <path d="M0 0 C-30 4 -60 20 -98 22" stroke="${vein}" stroke-width="4" fill="none"/>
  <path d="M0 0 C30 -18 48 -8 72 -34 C74 -20 88 -14 98 -20 C92 -6 100 6 112 8 C96 16 96 30 104 40 C86 36 74 46 66 58 C58 40 40 30 0 0Z" fill="${leaf}"/>
  <path d="M0 0 C30 4 60 20 98 22" stroke="${vein}" stroke-width="4" fill="none"/>
  <circle cx="-14" cy="-10" r="17" fill="#d8262f"/><circle cx="14" cy="-12" r="17" fill="#e0353c"/><circle cx="0" cy="12" r="17" fill="#c51f2a"/>
  <circle cx="-19" cy="-15" r="5" fill="#ffffff" opacity=".55"/><circle cx="9" cy="-17" r="5" fill="#ffffff" opacity=".55"/><circle cx="-5" cy="7" r="5" fill="#ffffff" opacity=".55"/></g></svg>`;
const xmas = (leaf, vein) => FLAKES.map((f) => flake(...f)).join('') + holly(leaf, vein);
const XRED = 'radial-gradient(120% 80% at 50% 0%, #a8283a 0%, #861a2a 55%, #6e1422 100%)';
const XGREEN = 'radial-gradient(120% 80% at 50% 0%, #22573f 0%, #18432f 55%, #113424 100%)';

// Most people won't know the word "rebus", so the question slides say how these puzzles work.
const explain = (dark) => `<div class="explain ${dark ? 'dark' : ''}"><b>New to picture puzzles?</b>Each picture hides a word or phrase. Look at the letters, where they sit, and anything odd or missing.</div>`;

// ---------- New Year dressing: fireworks and sparkles, kept to the corners and margins ----------
const burst = (x, y, r, colour, o, rays = 12) => `<svg class="burst" style="left:${x - r}px;top:${y - r}px;width:${2 * r}px;height:${2 * r}px;opacity:${o}" viewBox="-100 -100 200 200"><g stroke="${colour}" stroke-width="6" stroke-linecap="round">${Array.from({ length: rays }, (_, i) => { const a = (i / rays) * Math.PI * 2; return `<line x1="${(Math.cos(a) * 32).toFixed(1)}" y1="${(Math.sin(a) * 32).toFixed(1)}" x2="${(Math.cos(a) * 76).toFixed(1)}" y2="${(Math.sin(a) * 76).toFixed(1)}"/>`; }).join('')}</g><g fill="${colour}">${Array.from({ length: rays }, (_, i) => { const a = ((i + 0.5) / rays) * Math.PI * 2; return `<circle cx="${(Math.cos(a) * 90).toFixed(1)}" cy="${(Math.sin(a) * 90).toFixed(1)}" r="5.5"/>`; }).join('')}</g></svg>`;
const sparkle = (x, y, s, o, c = '#f0c35a') => `<svg class="burst" style="left:${x}px;top:${y}px;width:${s}px;height:${s}px;opacity:${o}" viewBox="-50 -50 100 100"><path d="M0 -50C5 -12 12 -5 50 0C12 5 5 12 0 50C-5 12 -12 5 -50 0C-12 -5 -5 -12 0 -50Z" fill="${c}"/></svg>`;
const fireworks = () => [burst(962, 112, 104, '#f0c35a', 0.95), burst(1030, 300, 44, '#f28cb1', 0.8, 10), burst(58, 52, 40, '#7fd6c9', 0.7, 10),
  burst(985, 1225, 72, '#f28cb1', 0.55), burst(40, 1000, 34, '#f0c35a', 0.5, 10),
  sparkle(842, 40, 30, 0.9), sparkle(1022, 520, 26, 0.7), sparkle(22, 640, 30, 0.6, '#ffffff'), sparkle(1030, 860, 24, 0.6, '#ffffff'),
  sparkle(640, 1288, 22, 0.5), sparkle(250, 30, 20, 0.6, '#ffffff'), sparkle(30, 300, 22, 0.55), sparkle(880, 1120, 22, 0.5, '#ffffff')].join('');
const XNY = 'radial-gradient(120% 80% at 50% 0%, #2a3c70 0%, #172449 55%, #0d1530 100%)';
const TOAST = [['tiger', 'caaaa'], ['often', 'papaa'], ['court', 'acaac']];
const PASTY = [['sandy', 'pcaac'], ['poker', 'caaaa'], ['watch', 'acpaa']];
const tiles = (word, cls = '') => `<div class="cn-row ${cls}">${[...word].map((ch) => `<div class="cn">${ch.toUpperCase()}</div>`).join('')}</div>`;
const week = () => `<div class="week">${['Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'].map((d, i) => `<div class="${i ? '' : 'on'}"><small>${d}</small><b>${i ? i + 1 : '✓'}</b></div>`).join('')}</div>`;

// [file name, background, html]
const POSTS = [
  // 10: Rebus
  ['10-rebus-tea-break', 'var(--rebus-tint)', `
    <p class="kicker" style="color:var(--rebus)">Picture puzzle · Rebus</p>
    <h1>What phrase is&nbsp;this?</h1>
    <div class="scene-card" data-scene="{tiltr}TE _ {tilt,low}A"></div>
    <p class="hint">Two words</p>
    ${explain(false)}
    <p class="swipe">Answer on the next slide →</p>${foot(false)}`],
  ['10b-rebus-tea-break-answer', 'var(--rebus-tint)', `
    <p class="kicker" style="color:var(--rebus)">Rebus · The answer</p>
    <h1>Tea break</h1>
    <div class="scene-card" data-scene="{tiltr}TE _ {tilt,low}A"></div>
    <p class="note">TEA, broken in two. Which is exactly what Elevenses is for: nine new picture puzzles every&nbsp;day.</p>${foot(false)}`],

  // 11: Inkling, PRAWN
  ['11-inkling-prawn', 'var(--inkling-tint)', `
    <p class="kicker" style="color:var(--inkling)">Inkling · Can you crack it?</p>
    <h1>Only one word fits. What is&nbsp;it?</h1>
    ${board(PRAWN)}${legend}
    <p class="swipe">Answer on the next slide →</p>${foot(false)}`],
  ['11b-inkling-prawn-answer', 'var(--inkling-tint)', `
    <p class="kicker" style="color:var(--inkling)">Inkling · The answer</p>
    <h1>PRAWN</h1>
    ${board(PRAWN, 'prawn')}
    <p class="note">R and A in the middle, N at the end, a P at the front and a W somewhere. Only PRAWN fits. A new word every&nbsp;day.</p>${foot(false)}`],

  // 12: Pub Quiz
  ['12-pub-quiz-county', 'var(--brand)', `
    <p class="kicker amber-t">Pub Quiz · Geography</p>
    <h1 class="light">Which English county borders only one other&nbsp;county?</h1>
    ${opts(['Kent', 'Cornwall', 'Norfolk', 'Cumbria'])}
    <p class="swipe light">No phones under the table →</p>${foot(true)}`],
  ['12b-pub-quiz-county-answer', 'var(--brand)', `
    <p class="kicker amber-t">Pub Quiz · The answer</p>
    <h1 class="light">B. Cornwall</h1>
    ${opts(['Kent', 'Cornwall', 'Norfolk', 'Cumbria'], 1)}
    <p class="note light">Its only neighbour is Devon, with the River Tamar marking most of the border. Two quizzes of ten every&nbsp;day.</p>${foot(true)}`],

  // 13: Inkling, BLUFF
  ['13-inkling-bluff', 'var(--inkling-tint)', `
    <p class="kicker" style="color:var(--inkling)">Inkling · Can you crack it?</p>
    <h1>Three goes in. What's the&nbsp;word?</h1>
    ${board(BLUFF)}${legend}
    <p class="swipe">Answer on the next slide →</p>${foot(false)}`],
  ['13b-inkling-bluff-answer', 'var(--inkling-tint)', `
    <p class="kicker" style="color:var(--inkling)">Inkling · The answer</p>
    <h1>BLUFF</h1>
    ${board(BLUFF, 'bluff')}
    <p class="note">B first, U in the middle, and an F and an L to place. The double F is the trap. Did you call our&nbsp;bluff?</p>${foot(false)}`],

  // 14: Christmas Pub Quiz
  ['14-christmas-pub-quiz', XGREEN, `${xmas('#3f9a62', '#2b7a4b')}
    <p class="kicker gold">Christmas Pub Quiz</p>
    <h1 class="light narrow">Which country gives London its Trafalgar Square Christmas tree each&nbsp;year?</h1>
    ${opts(['Sweden', 'Denmark', 'Norway', 'Finland'])}
    <p class="swipe light">Answer on the next slide →</p>${foot(true)}`],
  ['14b-christmas-pub-quiz-answer', XGREEN, `${xmas('#3f9a62', '#2b7a4b')}
    <p class="kicker gold">Christmas Pub Quiz · The answer</p>
    <h1 class="light narrow">C. Norway</h1>
    ${opts(['Sweden', 'Denmark', 'Norway', 'Finland'], 2)}
    <p class="note light">The city of Oslo has sent a tree every year since 1947, as thanks for Britain's support during the Second World&nbsp;War.</p>${foot(true)}`],

  // 15: Christmas Rebus
  ['15-christmas-rebus', XRED, `${xmas('#2f8a55', '#1f6b3f')}
    <p class="kicker gold">Christmas picture puzzle</p>
    <h1 class="light narrow">What festive word is&nbsp;this?</h1>
    <div class="scene-card" style="margin-top:60px" data-scene="ABCDEFGHIJKM / NOPQRSTUVWXYZ"></div>
    <p class="hint light">One word, four letters</p>
    ${explain(true)}
    <p class="swipe light">Answer on the next slide →</p>${foot(true)}`],
  ['15b-christmas-rebus-answer', XRED, `${xmas('#2f8a55', '#1f6b3f')}
    <p class="kicker gold">Picture puzzle · The answer</p>
    <h1 class="light narrow">Noel</h1>
    <div class="scene-card" data-scene="ABCDEFGHIJK^{red,strike}L^M / NOPQRSTUVWXYZ"></div>
    <p class="note light">It's the whole alphabet with No L, so: Noel. Merry Christmas from all of us at&nbsp;Elevenses!</p>${foot(true)}`],

  // ---------- Second batch (22 Dec): 16-18 everyday, 19-23 Christmas ----------
  // 16: Rebus
  ['16-rebus-upside-down-cake', 'var(--rebus-tint)', `
    <p class="kicker" style="color:var(--rebus)">Picture puzzle · Rebus</p>
    <h1>Fancy a slice of&nbsp;this?</h1>
    <div class="scene-card" data-scene="{xl,up}CAKE"></div>
    <p class="hint">A classic bake</p>
    ${explain(false)}
    <p class="swipe">Answer on the next slide →</p>${foot(false)}`],
  ['16b-rebus-upside-down-cake-answer', 'var(--rebus-tint)', `
    <p class="kicker" style="color:var(--rebus)">Rebus · The answer</p>
    <h1>Upside-down cake</h1>
    <div class="scene-card" data-scene="{xl,up}CAKE"></div>
    <p class="note">CAKE, the wrong way up. Pineapple, ideally. Nine new picture puzzles every day on&nbsp;Elevenses.</p>${foot(false)}`],

  // 17: Inkling, DUNKS
  ['17-inkling-dunks', 'var(--inkling-tint)', `
    <p class="kicker" style="color:var(--inkling)">Inkling · Can you crack it?</p>
    <h1>Only one word fits. Got&nbsp;it?</h1>
    ${board(DUNKS)}${legend}
    <p class="swipe">Answer on the next slide →</p>${foot(false)}`],
  ['17b-inkling-dunks-answer', 'var(--inkling-tint)', `
    <p class="kicker" style="color:var(--inkling)">Inkling · The answer</p>
    <h1>DUNKS</h1>
    ${board(DUNKS, 'dunks')}
    <p class="note">U and N from LUNCH, K fourth from SNAKE, and the S and D still to place. The perfect word for elevenses. How many dunks does your biscuit&nbsp;survive?</p>${foot(false)}`],

  // 18: Pub Quiz
  ['18-pub-quiz-scotland', 'var(--brand)', `
    <p class="kicker amber-t">Pub Quiz · Britain</p>
    <h1 class="light">What is the national animal of&nbsp;Scotland?</h1>
    ${opts(['The stag', 'The unicorn', 'The golden eagle', 'The red squirrel'])}
    <p class="swipe light">No phones under the table →</p>${foot(true)}`],
  ['18b-pub-quiz-scotland-answer', 'var(--brand)', `
    <p class="kicker amber-t">Pub Quiz · The answer</p>
    <h1 class="light">B. The unicorn</h1>
    ${opts(['The stag', 'The unicorn', 'The golden eagle', 'The red squirrel'], 1)}
    <p class="note light">It has been a symbol of Scotland since the 1300s, and it still holds up one side of the royal coat of arms. Two quizzes of ten every&nbsp;day.</p>${foot(true)}`],

  // 19: Christmas Inkling, ELVES
  ['19-christmas-inkling-elves', XGREEN, `${xmas('#3f9a62', '#2b7a4b')}
    <p class="kicker gold">Christmas Inkling</p>
    <h1 class="light narrow">Santa's little helpers. Can you spell&nbsp;them?</h1>
    ${board(ELVES)}${legend.replace('class="legend"', 'class="legend light"')}
    <p class="swipe light">Answer on the next slide →</p>${foot(true)}`],
  ['19b-christmas-inkling-elves-answer', XGREEN, `${xmas('#3f9a62', '#2b7a4b')}
    <p class="kicker gold">Christmas Inkling · The answer</p>
    <h1 class="light narrow">ELVES</h1>
    ${board(ELVES, 'elves')}
    <p class="note light">The V and E from DUVET, the L from ALIEN and an S from SWAMP. They're busy this week, so we've left the puzzles to&nbsp;you.</p>${foot(true)}`],

  // 20: Christmas Pub Quiz, the Twelve Days
  ['20-christmas-pub-quiz-twelve-days', XRED, `${xmas('#2f8a55', '#1f6b3f')}
    <p class="kicker gold">Christmas Pub Quiz</p>
    <h1 class="light narrow">Add up every gift in The Twelve Days of Christmas. How many&nbsp;are&nbsp;there?</h1>
    ${opts(['78', '144', '364', '365'])}
    <p class="swipe light">Answer on the next slide →</p>${foot(true)}`],
  ['20b-christmas-pub-quiz-twelve-days-answer', XRED, `${xmas('#2f8a55', '#1f6b3f')}
    <p class="kicker gold">Christmas Pub Quiz · The answer</p>
    <h1 class="light narrow">C. 364</h1>
    ${opts(['78', '144', '364', '365'], 2)}
    <p class="note light">The gifts repeat each day, so the partridge arrives twelve times. That's 364 presents: one for nearly every day of the&nbsp;year.</p>${foot(true)}`],

  // 21: Christmas Rebus, mistletoe
  ['21-christmas-rebus-mistletoe', XGREEN, `${xmas('#3f9a62', '#2b7a4b')}
    <p class="kicker gold">Christmas picture puzzle</p>
    <h1 class="light narrow">What festive phrase is&nbsp;this?</h1>
    <div class="scene-card" style="margin-top:60px" data-scene="{green}MISTLETOE / --- / {red}KISS"></div>
    <p class="hint light">Four words</p>
    ${explain(true)}
    <p class="swipe light">Answer on the next slide →</p>${foot(true)}`],
  ['21b-christmas-rebus-mistletoe-answer', XGREEN, `${xmas('#3f9a62', '#2b7a4b')}
    <p class="kicker gold">Picture puzzle · The answer</p>
    <h1 class="light narrow">Kiss under the mistletoe</h1>
    <div class="scene-card" data-scene="{green}MISTLETOE / --- / {red}KISS"></div>
    <p class="note light">KISS sits under MISTLETOE. Tag the person you'd stand under it&nbsp;with.</p>${foot(true)}`],

  // 22: Christmas Pub Quiz, the royal broadcast
  ['22-christmas-pub-quiz-broadcast', XRED, `${xmas('#2f8a55', '#1f6b3f')}
    <p class="kicker gold">Christmas Pub Quiz</p>
    <h1 class="light narrow">Which monarch gave the first royal Christmas broadcast, in&nbsp;1932?</h1>
    ${opts(['Edward VII', 'George V', 'Edward VIII', 'George VI'])}
    <p class="swipe light">Answer on the next slide →</p>${foot(true)}`],
  ['22b-christmas-pub-quiz-broadcast-answer', XRED, `${xmas('#2f8a55', '#1f6b3f')}
    <p class="kicker gold">Christmas Pub Quiz · The answer</p>
    <h1 class="light narrow">B. George V</h1>
    ${opts(['Edward VII', 'George V', 'Edward VIII', 'George VI'], 1)}
    <p class="note light">He spoke live on the radio from Sandringham, in words written by Rudyard Kipling. It went on to become the King's Christmas&nbsp;message.</p>${foot(true)}`],

  // 23: Christmas opening hours (a single slide)
  ['23-christmas-every-day', XRED, `${xmas('#2f8a55', '#1f6b3f')}
    <p class="kicker gold">Open all Christmas</p>
    <h1 class="light narrow">Eleven puzzles every day, Christmas Day&nbsp;included.</h1>
    <div class="days">
      <div><b>24</b><span>Christmas Eve</span></div>
      <div><b>25</b><span>Christmas Day</span></div>
      <div><b>26</b><span>Boxing Day</span></div>
      <div><b>1</b><span>New Year's Day</span></div>
    </div>
    <p class="note light">For the lull between lunch and the film. New puzzles at midnight, free as always. Link in&nbsp;bio.</p>${foot(true)}`],
  // 24: New Year Pub Quiz
  ['24-new-year-pub-quiz', XNY, `${fireworks()}
    <p class="kicker gold">New Year Pub Quiz</p>
    <h1 class="light narrow compact">In Scottish tradition, who should be the first to cross your doorstep after midnight?</h1>
    ${opts(['A tall, dark-haired man', 'A red-haired woman', 'A fair-haired child', 'Your oldest neighbour'])}
    <p class="swipe light">Answer on the next slide →</p>${foot(true)}`],
  ['24b-new-year-pub-quiz-answer', XNY, `${fireworks()}
    <p class="kicker gold">New Year Pub Quiz · The answer</p>
    <h1 class="light narrow">A. A tall, dark-haired man</h1>
    ${opts(['A tall, dark-haired man', 'A red-haired woman', 'A fair-haired child', 'Your oldest neighbour'], 0)}
    <p class="note light">It's called first-footing. A tall, dark stranger brings luck, ideally carrying coal, shortbread, salt or a dram of&nbsp;whisky.</p>${foot(true)}`],

  // 25: New Year picture puzzle
  ['25-new-year-picture-puzzle', XNY, `${fireworks()}
    <p class="kicker gold">New Year picture puzzle</p>
    <h1 class="light narrow">What New Year saying is&nbsp;this?</h1>
    <div class="scene-card" style="margin-top:60px" data-scene="OLD __ {box}NEW"></div>
    <p class="hint light">Eight words</p>
    ${explain(true)}
    <p class="swipe light">Answer on the next slide →</p>${foot(true)}`],
  ['25b-new-year-picture-puzzle-answer', XNY, `${fireworks()}
    <p class="kicker gold">Picture puzzle · The answer</p>
    <h1 class="light narrow">Out with the old, in with the&nbsp;new</h1>
    <div class="scene-card" style="margin-top:60px" data-scene="OLD __ {box}NEW"></div>
    <p class="note light">OLD is out of the box and NEW is in it. Happy New Year from all of us at&nbsp;Elevenses!</p>${foot(true)}`],

  // 26: New Year Inkling, TOAST
  ['26-new-year-inkling', XNY, `${fireworks()}
    <p class="kicker gold">New Year Inkling</p>
    <h1 class="light narrow">You'll raise one at midnight. What's the&nbsp;word?</h1>
    ${board(TOAST)}${legend.replace('class="legend"', 'class="legend light"')}
    <p class="swipe light">Answer on the next slide →</p>${foot(true)}`],
  ['26b-new-year-inkling-answer', XNY, `${fireworks()}
    <p class="kicker gold">New Year Inkling · The answer</p>
    <h1 class="light narrow">TOAST</h1>
    ${board(TOAST, 'toast')}
    <p class="note light">T at both ends, O second, and no E, R, N, U or C. Only TOAST fits. Here's to&nbsp;2027!</p>${foot(true)}`],

  // 27: New Year greeting
  ['27-new-year-greeting', XNY, `${fireworks()}
    <p class="kicker gold">Happy New Year</p>
    <h1 class="light narrow">New year, new&nbsp;streak.</h1>
    <p class="year">2027</p>
    ${week()}
    <p class="note light center" style="margin-top:54px">Day one is Friday 1 January. Solve one puzzle a day and see how long you can keep it&nbsp;going.</p>
    <p class="url">elevenses-puzzles.vercel.app</p>${foot(true)}`],

  // 28: Pub Quiz, pub names
  ['28-pub-quiz-pub-name', 'var(--brand)', `
    <p class="kicker amber-t">Pub Quiz · On the house</p>
    <h1 class="light">What is said to be the most common pub name in&nbsp;Britain?</h1>
    ${opts(['The Crown', 'The Red Lion', 'The Royal Oak', 'The White Hart'])}
    <p class="swipe light">No phones under the table →</p>${foot(true)}`],
  ['28b-pub-quiz-pub-name-answer', 'var(--brand)', `
    <p class="kicker amber-t">Pub Quiz · The answer</p>
    <h1 class="light">B. The Red Lion</h1>
    ${opts(['The Crown', 'The Red Lion', 'The Royal Oak', 'The White Hart'], 1)}
    <p class="note light">There are hundreds of them. The name is often traced to James VI of Scotland, who had his red lion displayed when he became King of England in&nbsp;1603.</p>${foot(true)}`],

  // 29: Picture puzzle, Big Ben
  ['29-picture-puzzle-big-ben', 'var(--rebus-tint)', `
    <p class="kicker" style="color:var(--rebus)">Picture puzzle · Rebus</p>
    <h1>Which London landmark is&nbsp;this?</h1>
    <div class="scene-card" style="margin-top:70px" data-scene="{xxl}BEN"></div>
    <p class="hint">Two words</p>
    ${explain(false)}
    <p class="swipe">Answer on the next slide →</p>${foot(false)}`],
  ['29b-picture-puzzle-big-ben-answer', 'var(--rebus-tint)', `
    <p class="kicker" style="color:var(--rebus)">Rebus · The answer</p>
    <h1>Big Ben</h1>
    <div class="scene-card" data-scene="{xxl}BEN"></div>
    <p class="note">A BIG BEN. Strictly speaking, Big Ben is the great bell inside the tower, not the tower itself. Nine new picture puzzles every&nbsp;day.</p>${foot(false)}`],

  // 30: Inkling, PASTY
  ['30-inkling-pasty', 'var(--inkling-tint)', `
    <p class="kicker" style="color:var(--inkling)">Inkling · Can you crack it?</p>
    <h1>Three goes in. Only one word&nbsp;fits.</h1>
    ${board(PASTY)}${legend}
    <p class="swipe">Answer on the next slide →</p>${foot(false)}`],
  ['30b-inkling-pasty-answer', 'var(--inkling-tint)', `
    <p class="kicker" style="color:var(--inkling)">Inkling · The answer</p>
    <h1>PASTY</h1>
    ${board(PASTY, 'pasty')}
    <p class="note">P first, A second, Y at the end, with an S and a T to place. The T can't go in the middle, so it's PASTY. Crimped, of&nbsp;course.</p>${foot(false)}`],

  // 31: Conundrum, CRUMPET
  ['31-conundrum-crumpet', 'var(--conundrum-tint)', `
    <p class="kicker" style="color:var(--conundrum)">Conundrum · Seven letters</p>
    <h1>Unscramble the&nbsp;word.</h1>
    ${tiles('prumcet')}
    <p class="hint">Hint: a teatime treat</p>
    <p class="clock">You've got 30 seconds. Go!</p>
    <div class="explain"><b style="color:var(--conundrum)">How it works</b>Use all seven letters to make one word. There are five new ones in Elevenses every&nbsp;day.</div>
    <p class="swipe">Answer on the next slide →</p>${foot(false)}`],
  ['31b-conundrum-crumpet-answer', 'var(--conundrum-tint)', `
    <p class="kicker" style="color:var(--conundrum)">Conundrum · The answer</p>
    <h1>CRUMPET</h1>
    ${tiles('crumpet', 'solved')}
    <p class="note">Best served hot, with far too much butter. Five new seven-letter conundrums every&nbsp;day.</p>${foot(false)}`],
];

const CSS = `
  html, body { margin: 0; width: 1080px; height: 1350px; overflow: hidden; }
  .t { position: relative; box-sizing: border-box; width: 1080px; height: 1350px; padding: 110px 96px 0; overflow: hidden; font-family: Inter, sans-serif; color: var(--ink); }
  .kicker { position: relative; margin: 0 0 22px; font: 700 30px/1 Inter, sans-serif; letter-spacing: .08em; text-transform: uppercase; color: var(--brand-2); }
  .amber-t { color: #e8a33d; } .gold { color: #f0c35a; }
  h1 { position: relative; margin: 0; font: 700 84px/1.05 'Source Serif 4', serif; letter-spacing: -0.02em; color: var(--brand); }
  h1.light, .light { color: #fbf7f0; }
  h1.narrow { max-width: 760px; }
  .swipe { position: absolute; left: 96px; right: 96px; bottom: 150px; margin: 0; font: 600 32px/1.3 Inter, sans-serif; color: var(--ink-2); }
  .swipe.light { color: #e3dcd2; }
  .hint { position: relative; margin: 34px 0 0; text-align: center; font: 600 36px/1 Inter, sans-serif; color: var(--ink-2); letter-spacing: .04em; }
  .hint.light { color: #efe6da; }
  .note { position: relative; margin: 40px 0 0; font: 600 34px/1.35 Inter, sans-serif; color: var(--ink-2); }
  .note.light { color: #e3dcd2; }
  .foot { position: absolute; left: 96px; bottom: 64px; display: flex; align-items: center; gap: 14px; font: 700 30px/1 'Source Serif 4', serif; color: var(--brand); }
  .foot .mark { width: 52px; height: 52px; background: var(--brand); border-radius: 12px; }
  .foot em { font: 500 24px/1 Inter, sans-serif; font-style: normal; color: var(--ink-2); margin-left: 6px; }
  .foot.dark { color: #fbf7f0; } .foot.dark em { color: #d6cfc5; } .foot.dark .mark { background: #fbf7f0; }
  .foot.dark .mark path[fill="#fbf7f0"] { fill: var(--brand); } .foot.dark .mark path[stroke="#fbf7f0"] { stroke: var(--brand); } .foot.dark .mark path[fill="#1f3a5f"] { fill: #fbf7f0; }
  .scene-card { position: relative; margin: 110px auto 0; width: 860px; height: 400px; border-radius: 40px; background: #fff; display: grid; place-items: center; box-shadow: 0 10px 40px rgba(0,0,0,.12); overflow: hidden; }
  .scene-card .rbx-scene { font-family: 'Source Serif 4', serif; font-weight: 700; --rbx-ink: #1c1f2a; }
  .ik-board { margin: 70px auto 0; display: grid; gap: 12px; width: max-content; }
  .ik-row { display: grid; grid-template-columns: repeat(5, 112px); gap: 12px; }
  .ik { height: 112px; border-radius: 10px; display: grid; place-items: center; font: 800 56px/1 Inter, sans-serif; color: #fff; }
  .ik.empty { background: #fff; border: 3px solid #cfd6e3; box-sizing: border-box; color: #b7c0cf; }
  .ik .q { font-weight: 700; }
  .legend { margin: 34px 0 0; display: flex; justify-content: center; align-items: center; gap: 12px; font: 600 26px/1 Inter, sans-serif; color: var(--ink-2); }
  .legend i { width: 26px; height: 26px; border-radius: 6px; display: inline-block; margin-left: 16px; }
  .legend i:first-child { margin-left: 0; }
  .opts { position: relative; margin-top: 56px; display: grid; gap: 22px; }
  .opts div { display: flex; align-items: center; gap: 24px; padding: 28px 30px; border-radius: 24px; background: rgba(255,255,255,.1); border: 2px solid rgba(255,255,255,.18); font: 600 38px/1.2 Inter, sans-serif; color: #fbf7f0; }
  .opts b { flex: none; width: 56px; height: 56px; border-radius: 50%; background: #fbf7f0; color: var(--brand); display: grid; place-items: center; font: 700 28px/1 Inter, sans-serif; }
  .opts .right { background: #e8a33d; border-color: #e8a33d; color: #1f3a5f; }
  .opts .right b { background: #1f3a5f; color: #fbf7f0; }
  .opts .dim { opacity: .45; }
  .flake { position: absolute; pointer-events: none; }
  .burst { position: absolute; pointer-events: none; }
  h1.compact { font-size: 76px; }
  .cn-row { margin: 110px auto 0; display: grid; grid-template-columns: repeat(7, 112px); gap: 12px; width: max-content; }
  .cn { height: 132px; border-radius: 14px; display: grid; place-items: center; background: #fff; color: var(--ink); font: 800 66px/1 Inter, sans-serif; box-shadow: 0 5px 0 #e0cfae, 0 8px 24px rgba(0,0,0,.08); }
  .cn-row.solved .cn { background: var(--conundrum); color: #fff; box-shadow: 0 5px 0 #8f5d14; }
  .clock { margin: 26px 0 0; text-align: center; font: 700 30px/1 Inter, sans-serif; color: var(--conundrum); }
  .year { position: relative; margin: 56px 0 0; font: 700 250px/1 'Source Serif 4', serif; letter-spacing: -0.03em; color: #f0c35a; }
  .week { position: relative; margin-top: 64px; display: grid; grid-template-columns: repeat(7, 1fr); gap: 14px; }
  .week div { display: grid; justify-items: center; gap: 10px; padding: 18px 0 20px; border-radius: 22px; border: 2px solid rgba(255,255,255,.22); color: #e3dcd2; }
  .week small { font: 700 22px/1 Inter, sans-serif; text-transform: uppercase; letter-spacing: .06em; }
  .week b { font: 800 44px/1 Inter, sans-serif; color: #fbf7f0; }
  .week .on { background: #f0c35a; border-color: #f0c35a; color: #1f3a5f; }
  .week .on b { color: #1f3a5f; }
  .note.center { text-align: center; }
  .url { position: relative; margin: 48px auto 0; width: max-content; padding: 16px 30px; border-radius: 999px; background: rgba(255,255,255,.12); font: 700 30px/1 Inter, sans-serif; color: #fbf7f0; letter-spacing: .01em; }
  .explain { position: relative; margin: 40px auto 0; max-width: 860px; padding: 26px 40px; border-radius: 28px; background: rgba(255,255,255,.6); text-align: center; font: 500 30px/1.4 Inter, sans-serif; color: var(--ink-2); }
  .explain b { display: block; margin-bottom: 8px; font: 700 26px/1 Inter, sans-serif; letter-spacing: .06em; text-transform: uppercase; color: var(--rebus); }
  .explain.dark { background: rgba(255,255,255,.1); color: #efe6da; }
  .explain.dark b { color: #f0c35a; }
  .legend.light { color: #efe6da; }
  .days { position: relative; margin-top: 70px; display: grid; grid-template-columns: 1fr 1fr; gap: 22px; }
  .days div { padding: 30px 34px; border-radius: 28px; background: rgba(255,255,255,.1); border: 2px solid rgba(255,255,255,.18); display: flex; align-items: center; gap: 26px; }
  .days b { flex: none; width: 96px; height: 96px; border-radius: 22px; background: #fbf7f0; color: #861a2a; display: grid; place-items: center; font: 700 52px/1 'Source Serif 4', serif; }
  .days span { font: 600 34px/1.2 Inter, sans-serif; color: #fbf7f0; }
  .holly { position: absolute; right: 26px; top: 40px; width: 230px; transform: rotate(-14deg); }
`;

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1, colorScheme: 'light' });
  await p.goto('http://localhost:8790/elevenses/');
  await p.waitForTimeout(600);
  await p.evaluate((css) => {
    document.head.insertAdjacentHTML('beforeend', `<link href="https://fonts.googleapis.com/css2?family=Source+Serif+4:opsz,wght@8..60,600;8..60,700&family=Inter:wght@500;600;700;800&display=block" rel="stylesheet"><style>${css}</style>`);
  }, CSS);
  await p.evaluate(() => document.fonts.ready);
  const only = process.argv[2] ? process.argv[2].split(',') : null;
  for (const [name, bg, html] of POSTS) {
    if (only && !only.some((o) => name.startsWith(o))) continue;
    await p.evaluate(async ([bg, html]) => {
      document.body.className = '';
      document.body.innerHTML = `<div class="t" style="background:${bg}">${html}</div>`;
      const { parseScene, renderScene, fitScene } = await import('./js/games/rebus-scene.js');
      for (const card of document.querySelectorAll('.scene-card')) {
        const el = renderScene(parseScene(card.dataset.scene));
        card.append(el);
        fitScene(el, card, { base: 0.13, pad: 0.1 });
      }
    }, [bg, html]);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(500);
    await p.screenshot({ path: OUT + name + '.png' });
    console.log('post', name);
  }
  await b.close();
})();
