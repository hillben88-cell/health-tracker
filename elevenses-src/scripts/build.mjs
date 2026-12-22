// Build every Elevenses puzzle from EPOCH to END into public/elevenses/data.
//   node elevenses-src/scripts/build.mjs            (everything)
//   node elevenses-src/scripts/build.mjs quartets   (just one game: inkling|spokes|quartets|ramble|quiz|conundrum|crossings|rebus|iconic|crossword|dict)
import fs from 'node:fs';
import path from 'node:path';
import { EPOCH, END, OUT, REPEAT_GAP, dayCount, dateOf, writeJSON } from './lib/util.mjs';
import { genInkling, genSpokes, buildDictionary } from './gen-words.mjs';
import { genQuartets } from './gen-quartets.mjs';
import { genRamble } from './gen-ramble.mjs';
import { genCrosswords } from './gen-crossword.mjs';
import { genQuiz } from './gen-quiz.mjs';
import { genConundrum } from './gen-conundrum.mjs';
import { genCrossings } from './gen-crossings.mjs';
import { genRebus } from './gen-rebus.mjs';
import { genIconic } from './gen-iconic.mjs';
import { stamp } from './stamp-sw.mjs';

const N = dayCount();
const only = process.argv[2];
const want = (g) => !only || only === g;

/** Split a per-day array into data/<game>/<year>.json files of {first, days}. */
function writeByYear(game, days, extra = {}) {
  const dir = path.join(OUT, game);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const years = new Map();
  days.forEach((d, i) => {
    const date = dateOf(i);
    const y = date.slice(0, 4);
    if (!years.has(y)) years.set(y, { first: date, days: [] });
    years.get(y).days.push(d);
  });
  let total = 0;
  for (const [y, obj] of years) total += writeJSON(`${game}/${y}.json`, { ...obj, ...extra });
  console.log(`  ${game}: ${days.length} days, ${(total / 1024).toFixed(0)} KB in ${years.size} files`);
}

console.log(`Elevenses build: ${EPOCH} → ${END} (${N} days)`);
fs.mkdirSync(OUT, { recursive: true });
writeJSON('meta.json', { epoch: EPOCH, end: END, built: new Date().toISOString().slice(0, 10) });

if (want('dict')) {
  const words = buildDictionary();
  fs.writeFileSync(path.join(OUT, 'words.txt'), words.filter((w) => w.length <= 10).join('\n'));
  fs.writeFileSync(path.join(OUT, 'words5.txt'), words.filter((w) => w.length === 5).join('\n'));
  console.log(`  dictionary: ${words.length} words`);
}
if (want('inkling')) writeByYear('inkling', genInkling(N));
if (want('spokes')) writeByYear('spokes', genSpokes(N));
if (want('quartets')) writeByYear('quartets', genQuartets(N));
if (want('ramble')) {
  const { themes, days } = genRamble(N);
  // Days up to 22 Dec 2026 stay as published; later ones are built so every word has exactly one trail.
  const kept = new Map();
  const rdir = path.join(OUT, 'ramble');
  if (fs.existsSync(rdir)) for (const f of fs.readdirSync(rdir).filter((x) => /^\d{4}\.json$/.test(x))) {
    const { first, days: list } = JSON.parse(fs.readFileSync(path.join(rdir, f), 'utf8'));
    list.forEach((d, i) => { const date = new Date(Date.parse(first) + i * 864e5).toISOString().slice(0, 10); if (date <= '2026-12-22') kept.set(date, d); });
  }
  writeByYear('ramble', days.map((d, i) => kept.get(dateOf(i)) || { n: themes[d.t].n, c: themes[d.t].c, g: d.g, w: d.w, p: d.p }));
}
if (want('quiz')) {
  const { bank, days, late } = genQuiz(N);
  writeByYear('quiz', days); // clears data/quiz first, so the bank is written after
  console.log(`  quiz bank: ${bank.q.length} questions, ${(writeJSON('quiz/bank.json', bank) / 1024).toFixed(0)} KB, repeats within ${REPEAT_GAP} days: ${late}`);
}
if (want('conundrum')) {
  const { days, pool } = genConundrum(N);
  writeByYear('conundrum', days);
  console.log(`  conundrum words: ${pool}`);
}
if (want('crossings')) writeByYear('crossings', genCrossings(N));
if (want('rebus')) {
  const { bank, days, sizes, late } = genRebus(N);
  writeByYear('rebus', days); // clears data/rebus first, so the bank is written after
  console.log(`  rebus bank: ${bank.q.length} puzzles (tiers ${sizes.join('/')}), ${(writeJSON('rebus/bank.json', bank) / 1024).toFixed(0)} KB, repeats within ${REPEAT_GAP} days: ${late}`);
}
if (want('iconic')) {
  const { bank, days, themes, late } = genIconic(N);
  writeByYear('iconic', days); // clears data/iconic first, so the bank is written after
  console.log(`  iconic bank: ${themes.length} themes, ${bank.q.length} clues, ${(writeJSON('iconic/bank.json', bank) / 1024).toFixed(0)} KB, repeats within ${REPEAT_GAP} days: ${late}`);
}
if (want('crossword')) {
  const { mini, midi, clues, cluesMini } = genCrosswords(N, { log: console.log });
  writeByYear('mini', mini);
  writeByYear('midi', midi);
  console.log(`  clues: ${Object.keys(clues).length} words, ${(writeJSON('clues.json', clues) / 1024).toFixed(0)} KB`);
  console.log(`  mini clues: ${Object.keys(cluesMini).length} words, ${(writeJSON('clues-mini.json', cluesMini) / 1024).toFixed(0)} KB`);
}
if (only === 'clues') {
  // Re-export clue text for the existing grids (edit clues without changing any puzzle).
  const { loadClues, loadMiniClues, slotsOf } = await import('./lib/crossword.mjs');
  const bank = loadClues();
  const miniBank = loadMiniClues();
  const used = new Set();
  const usedMini = new Set();
  for (const [game, size] of [['mini', 5], ['midi', 9]]) {
    for (const f of fs.readdirSync(path.join(OUT, game))) {
      for (const flat of JSON.parse(fs.readFileSync(path.join(OUT, game, f), 'utf8')).days) {
        const rows = Array.from({ length: size }, (_, r) => flat.slice(r * size, r * size + size));
        for (const s of slotsOf(rows)) {
          const w = s.cells.map((i) => flat[i]).join('');
          used.add(w);
          if (game === 'mini') usedMini.add(w);
        }
      }
    }
  }
  const cluesMini = {};
  for (const w of [...usedMini].sort()) if (miniBank.has(w)) cluesMini[w] = miniBank.get(w);
  console.log(`  mini clues: ${Object.keys(cluesMini).length} words, ${(writeJSON('clues-mini.json', cluesMini) / 1024).toFixed(0)} KB`);
  const clues = {};
  for (const w of [...used].sort()) {
    if (!bank.has(w)) throw new Error(`No clue for "${w}" — it is used in a grid, so keep at least one clue for it.`);
    clues[w] = bank.get(w);
  }
  console.log(`  clues: ${used.size} words, ${(writeJSON('clues.json', clues) / 1024).toFixed(0)} KB`);
}
console.log('Done.');

// Phones download only what changed: fingerprint the files the build just wrote.
stamp();
