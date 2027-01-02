// Crossings: a criss-cross grid of 13–16 closely interlocked words, all spelled from one wheel of
// eight letters. (Until 22 Dec 2026 it was 10–13 words and a final conundrum; those days are kept as
// published.) Some grid letters start revealed: exactly
// enough (plus a little help) that every entry has only ONE word in the dictionary that fits it;
// the rest appear as crossing words are solved.
import fs from 'node:fs';
import path from 'node:path';
import { lexicon, blocklist, rng, hash, shuffle, OUT, dateOf } from './lib/util.mjs';

const MAX_W = 10; // the grid must fit a phone above the wheel: at most 10 columns and 9 rows
const MAX_H = 9;
const MIN_WORDS = 13; // 13–16 words, closely interlocked
const MAX_WORDS = 16;
const KEEP_TO = '2026-12-22'; // days up to here stay exactly as published (the old 10–13 word grids)
const MAX_THREES = 1; // short words need the most letters shown to be unique, so keep them few
const MAX_FOURS = 5;
const ATTEMPTS = 40; // layouts tried per letter set; the most interlocked one wins
const HELP = 0.14; // reveal at least this share of the grid's squares (crossings reveal the rest)

const A = 97;
// Frequent enough to pass the filter, but not words everyone would know.
const AVOID = new Set(`renal neural rune lunar ulna ulnar tibia femur nasal anal genital uterus urinal enema hernia
  tenet tenor tern rota stoat ergo erst lest anon aloe agar ague alms amen ante apse arse
  ibis iota kiln lira lisle lode loin lore mien mire mote nave newt node ogre ores pate peat
  pert rial rile rime roan rota ruse sate seer shod sire sloe stye tare teat tine tome tryst
  vane veal vole wane wend whet wile wont yore yeti zeal enol ester ethyl amine imide oxide
  diode anode ohm erg ion ions isle niche naiad omen
  rape raped rapes raping rapist condom condoms corpse corpses lesbian gays naked nude urine vomit sexist sexism
  breast breasts lust virgin kill kills killed killer killers killing murder murders stab stabbed torture terror
  hostage execute shotgun gunfire guns bomb bombs bombed bomber bombers bombing hanged hanging drug drugs drunk
  drunken cancer cancers plague coffin death deaths dead deadly dying demon demons bloody slave slaves nazi nazis
  porn suicide violent violence weapon weapons slavery peter unto thee thou thy hath doth whom amid lest`.split(/\s+/));
const counts = (w) => {
  const c = new Uint8Array(26);
  for (let i = 0; i < w.length; i++) c[w.charCodeAt(i) - A]++;
  return c;
};
const within = (wc, bc) => {
  for (let i = 0; i < 26; i++) if (wc[i] > bc[i]) return false;
  return true;
};
function isPlural(w, lex) {
  return w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is') &&
    (lex.has(w.slice(0, -1)) || (w.endsWith('es') && lex.has(w.slice(0, -2))) || (w.endsWith('ies') && lex.has(w.slice(0, -3) + 'y')));
}

/** Answer words (familiar, 4–7 letters, no plurals) and the wider dictionary used to prove answers are unique. */
function vocab() {
  const lex = lexicon();
  const block = blocklist();
  const answers = [];
  const check = [];
  for (const [w, { level, zipf }] of lex) {
    if (!/^[a-z]+$/.test(w) || w.length < 3 || w.length > 8) continue;
    // Uniqueness is proved against every word, rude ones included; only answers avoid them.
    if (level <= 60) check.push({ w, c: counts(w) });
    // Answers must be words people know: common (zipf 3.5+), in SCOWL's everyday tiers, and not
    // on the list of technical, medical or old-fashioned words that are frequent but unfamiliar.
    if (block.has(w) || AVOID.has(w) || isPlural(w, lex)) continue;
    if ((w.length >= 4 && level <= 35 && zipf >= 3.5) || (w.length === 3 && level <= 20 && zipf >= 4.3)) answers.push({ w, c: counts(w), zipf, level });
  }
  return { answers, check };
}

/** Lay words out criss-cross, each new word crossing what's there, never touching side-on.
 *  Placements that cross two or more words score highly, so grids interlock rather than branch. */
function layout(base, subs, rand, target) {
  const cells = new Map(); // "r,c" -> { ch, dirs: Set }
  const key = (r, c) => `${r},${c}`;
  const words = [];
  let box = { r0: 0, r1: 0, c0: 0, c1: base.length - 1 };
  const put = (w, r, c, d) => {
    const [dr, dc] = d === 'a' ? [0, 1] : [1, 0];
    for (let i = 0; i < w.length; i++) {
      const k = key(r + dr * i, c + dc * i);
      const cell = cells.get(k) || { ch: w[i], dirs: new Set() };
      cell.dirs.add(d);
      cells.set(k, cell);
    }
    words.push({ w, r, c, d });
    box = { r0: Math.min(box.r0, r), r1: Math.max(box.r1, r + dr * (w.length - 1)), c0: Math.min(box.c0, c), c1: Math.max(box.c1, c + dc * (w.length - 1)) };
  };
  const check = (w, r, c, d) => {
    const [dr, dc] = d === 'a' ? [0, 1] : [1, 0];
    if (cells.has(key(r - dr, c - dc)) || cells.has(key(r + dr * w.length, c + dc * w.length))) return null;
    let crossings = 0;
    for (let i = 0; i < w.length; i++) {
      const rr = r + dr * i, cc = c + dc * i;
      const cell = cells.get(key(rr, cc));
      if (cell) {
        if (cell.ch !== w[i] || cell.dirs.has(d)) return null;
        crossings++;
      } else if (cells.has(key(rr + dc, cc + dr)) || cells.has(key(rr - dc, cc - dr))) return null;
    }
    if (!crossings || crossings === w.length) return null;
    const nb = { r0: Math.min(box.r0, r), r1: Math.max(box.r1, r + dr * (w.length - 1)), c0: Math.min(box.c0, c), c1: Math.max(box.c1, c + dc * (w.length - 1)) };
    if (nb.r1 - nb.r0 + 1 > MAX_H || nb.c1 - nb.c0 + 1 > MAX_W) return null;
    const area = (nb.r1 - nb.r0 + 1) * (nb.c1 - nb.c0 + 1);
    return { crossings, s: crossings * 40 - area / 4 + w.length * 3 + rand() * 8 };
  };
  const best = (w, need) => {
    let top = null;
    for (const [k, cell] of cells) {
      const [rr, cc] = k.split(',').map(Number);
      for (let i = 0; i < w.length; i++) {
        if (w[i] !== cell.ch) continue;
        for (const d of ['a', 'd']) {
          if (cell.dirs.has(d)) continue;
          const [dr, dc] = d === 'a' ? [0, 1] : [1, 0];
          const r = rr - dr * i, c = cc - dc * i;
          const x = check(w, r, c, d);
          if (x && x.crossings >= need && (!top || x.s > top.s)) top = { ...x, r, c, d };
        }
      }
    }
    return top;
  };
  put(base, 0, 0, 'a');
  const pool = shuffle(subs.filter((x) => x !== base), rand).sort((a, b) => b.length - a.length + (rand() - 0.5) * 3);
  const short = (n) => words.filter((x) => x.w.length === n).length;
  // First passes only accept words that cross two or more others; later passes fill in.
  for (const need of [2, 2, 1, 2, 1]) {
    for (const w of pool) {
      if (words.length >= target) break;
      if (words.some((x) => x.w === w) || (w.length === 3 && short(3) >= MAX_THREES) || (w.length === 4 && short(4) >= MAX_FOURS)) continue;
      const p = best(w, need);
      if (p) put(w, p.r, p.c, p.d);
    }
  }
  const shared = [...cells.values()].filter((c) => c.dirs.size > 1).length;
  return { words, box, cells, shared };
}

/** Reveal squares until every entry has exactly one dictionary word that fits it. */
function reveal(words, W, cand, rand) {
  const slots = words.map((x) => {
    const [dr, dc] = x.d === 'a' ? [0, 1] : [1, 0];
    const cells = [...x.w].map((_, i) => (x.r + dr * i) * W + (x.c + dc * i));
    return { ...x, cells, cand: cand[x.w.length] };
  });
  const letterAt = new Map();
  for (const s of slots) s.cells.forEach((cell, i) => letterAt.set(cell, s.w[i]));
  const shown = new Set();
  const fitting = (s, extra) =>
    s.cand.filter((c) => s.cells.every((cell, i) => (!shown.has(cell) && cell !== extra) || c[i] === letterAt.get(cell))).length;
  const ambiguity = (extra) => slots.reduce((n, s) => n + fitting(s, extra) - 1, 0);
  for (let guard = 0; guard < 60; guard++) {
    const open = slots.filter((s) => fitting(s) > 1);
    if (!open.length) break;
    let best = null;
    for (const s of open) {
      s.cells.forEach((cell, i) => {
        if (shown.has(cell)) return;
        const score = ambiguity(cell) + (i === 0 ? 0.4 : 0) + rand() * 0.3; // prefer not giving away first letters
        if (!best || score < best.score) best = { cell, score };
      });
    }
    shown.add(best.cell);
  }
  if (slots.some((s) => fitting(s) !== 1)) return null;
  // A little extra help so five minutes is fair: reveal more squares that don't sit on a crossing.
  const crossing = new Set([...letterAt.keys()].filter((cell) => slots.filter((s) => s.cells.includes(cell)).length > 1));
  const spare = shuffle([...letterAt.keys()].filter((cell) => !shown.has(cell) && !crossing.has(cell)), rand);
  while (shown.size < Math.ceil(letterAt.size * HELP) && spare.length) shown.add(spare.pop());
  // Every word keeps squares to find: two or more, or at least one for words of three or four letters.
  if (slots.some((s) => s.cells.filter((cell) => !shown.has(cell)).length < (s.w.length <= 4 ? 1 : 2))) return null;
  return [...shown].sort((a, b) => a - b);
}

/** The best grid found for one eight-letter word, or null. */
function gridFrom(base, answers, check, rand) {
  const subs = answers.filter((a) => within(a.c, base.c)).map((a) => a.w);
  if (subs.length < 16) return null;
  const cand = {};
  for (const x of check) if (within(x.c, base.c)) (cand[x.w.length] ||= []).push(x.w);
  // Try many layouts; keep the ones with enough words, most interlocked first.
  const layouts = [];
  for (let k = 0; k < ATTEMPTS; k++) {
    const L = layout(base.w, subs, rand, MAX_WORDS);
    if (L.words.length >= MIN_WORDS) layouts.push(L);
  }
  layouts.sort((x, y) => y.shared - x.shared + (y.words.length - x.words.length) * 0.6);
  // Of the most interlocked layouts, keep the one that needs the fewest letters shown at the
  // start, so more of the grid is revealed by solving crossing words.
  let pick = null;
  for (const { words, box, shared } of layouts.slice(0, 8)) {
    const W = box.c1 - box.c0 + 1;
    const H = box.r1 - box.r0 + 1;
    const placed = words.map((x) => ({ ...x, r: x.r - box.r0, c: x.c - box.c0 }));
    const shown = reveal(placed, W, cand, rand);
    if (!shown) continue;
    const squares = new Set(placed.flatMap((x) => [...x.w].map((_, i) => (x.r + (x.d === 'd' ? i : 0)) * W + x.c + (x.d === 'a' ? i : 0)))).size;
    const score = shown.length / squares - shared * 0.004 - words.length * 0.015;
    if (!pick || score < pick.score) pick = { score, W, H, placed, shown };
  }
  if (!pick) return null;
  return { l: shuffle([...base.w], rand).join(''), W: pick.W, H: pick.H, g: pick.placed.map((x) => [x.w, x.r, x.c, x.d]), v: pick.shown };
}

/** Already-published days up to KEEP_TO, read back from data/crossings, by day index. */
function keptDays() {
  const dir = path.join(OUT, 'crossings');
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir).filter((x) => /^\d{4}\.json$/.test(x))) {
    const { first, days } = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    days.forEach((d, i) => {
      const date = new Date(Date.parse(first) + i * 864e5).toISOString().slice(0, 10);
      if (date <= KEEP_TO) out.push([date, d]);
    });
  }
  return new Map(out);
}

const basesOf = (answers) => answers.filter((a) => a.w.length === 8 && a.zipf >= 3.0 && a.level <= 35);

/** A fresh grid for one day, for when a published one has to go. avoid: letter sets (sorted) used close by. */
export function replacementGrid(day, avoid) {
  const { answers, check } = vocab();
  const rand = rng(hash('crossings-replace') + day * 104729);
  for (const base of shuffle(basesOf(answers), rand)) {
    if (avoid.has([...base.w].sort().join(''))) continue;
    const puzzle = gridFrom(base, answers, check, rand);
    if (puzzle) return puzzle;
  }
  throw new Error(`Crossings: no replacement grid for day ${day}`);
}

export function genCrossings(N) {
  const kept = keptDays();
  const { answers, check } = vocab();
  const bases = basesOf(answers);
  const days = [];
  let order = [];
  let cycle = 0;
  for (let day = 0; day < N; day++) {
    if (kept.has(dateOf(day))) {
      days.push(kept.get(dateOf(day)));
      continue;
    }
    const rand = rng(hash('crossings-day') + day * 104729);
    let puzzle = null;
    for (let tries = 0; tries < 400 && !puzzle; tries++) {
      if (!order.length) order = shuffle(bases, rng(hash('crossings-bases') + cycle++));
      const base = order.pop();
      puzzle = gridFrom(base, answers, check, rand);
    }
    if (!puzzle) throw new Error(`Crossings: no grid for day ${day}`);
    days.push(puzzle);
  }
  return days;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const days = genCrossings(+process.argv[2] || 3);
  for (const p of days.slice(-3)) {
    const grid = Array.from({ length: p.H }, () => Array(p.W).fill(' '));
    for (const [w, r, c, d] of p.g) for (let i = 0; i < w.length; i++) grid[r + (d === 'd' ? i : 0)][c + (d === 'a' ? i : 0)] = w[i];
    const shown = new Set(p.v);
    console.log(`letters ${p.l.toUpperCase()}  ${p.W}x${p.H}  ${p.g.length} words: ${p.g.map((x) => x[0]).join(' ')}  `);
    console.log(grid.map((row, r) => row.map((ch, c) => (ch === ' ' ? ' .' : shown.has(r * p.W + c) ? ' ' + ch.toUpperCase() : ' ' + ch)).join('')).join('\n'));
  }
}
