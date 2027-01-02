// Takes unwanted words (content/blocklist.txt and content/derogatory.txt) out of the puzzles already
// published, changing nothing else: run it after adding a word to either list.
//   node elevenses-src/scripts/clean-words.mjs
//   Dictionary, Spokes    the word is no longer accepted (a wheel left with no Full Circle word is replaced)
//   Conundrum             the word is swapped for another of the same difficulty
//   Crossings             the day gets a new grid
//   Inkling               edit content/inkling-answers.txt in place (same line), then run this
// Clues, Quartets, Ramble, Rebus, Iconic and Pub Quiz are written by hand; tests/words.test.mjs checks them.
import fs from 'node:fs';
import path from 'node:path';
import { OUT, EPOCH, blocklist, dateOf, dayCount, hash, rng, shuffle, writeJSON } from './lib/util.mjs';
import { buildDictionary, fixWheels, genInkling } from './gen-words.mjs';
import { PER_DAY, conundrumWords, scramble } from './gen-conundrum.mjs';
import { replacementGrid } from './gen-crossings.mjs';
import { stamp } from './stamp-sw.mjs';

const block = blocklist();
const sig = (w) => [...w].sort().join('');
// Fine as words, but not ones to slip in as somebody's replacement.
const PLAIN = (w) => !['lesbian', 'gentile', 'yeshiva'].includes(w);
const NEAR = 120; // a replacement isn't used this many days either side

/** Every day of a game in order; save() writes back only if something changed. */
function open(game) {
  const dir = path.join(OUT, game);
  const files = fs.readdirSync(dir).filter((f) => /^\d{4}\.json$/.test(f)).sort();
  const years = files.map((f) => ({ f, data: JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) }));
  const days = years.flatMap((y) => y.data.days);
  return {
    days,
    save() {
      for (const { f, data } of years) {
        const start = dayCount(EPOCH, data.first) - 1;
        writeJSON(`${game}/${f}`, { ...data, days: days.slice(start, start + data.days.length) });
      }
    },
  };
}

const words = buildDictionary();
fs.writeFileSync(path.join(OUT, 'words.txt'), words.filter((w) => w.length <= 10).join('\n'));
fs.writeFileSync(path.join(OUT, 'words5.txt'), words.filter((w) => w.length === 5).join('\n'));

const spokes = open('spokes');
const gone = new Set();
for (const d of spokes.days) for (const k of ['w', 'x', 'n']) if (d[k]) d[k] = d[k].filter((w) => !block.has(w) || !gone.add(w));
for (const i of fixWheels(spokes.days)) console.log(`  spokes ${dateOf(i)}: new wheel ${spokes.days[i].c}+${spokes.days[i].o} (${spokes.days[i].n.join(', ')})`);
spokes.save();
console.log(`  spokes: ${gone.size} words no longer accepted`);

const inkling = open('inkling');
genInkling(inkling.days.length).forEach((w, i) => {
  if (w === inkling.days[i]) return;
  console.log(`  inkling ${dateOf(i)}: ${inkling.days[i]} -> ${w}`);
  inkling.days[i] = w;
});
inkling.save();

const conundrum = open('conundrum');
const pool = conundrumWords().map((x) => x.w);
const all = new Set(pool);
const ending = (w) => (w.endsWith('ing') ? 'ing' : w.endsWith('ed') ? 'ed' : '');
conundrum.days.forEach((d, i) => d.w.forEach((old, b) => {
  if (!block.has(old)) return;
  const rand = rng(hash('conundrum-replace') + i * 7919 + b);
  const near = new Set(conundrum.days.slice(Math.max(0, i - NEAR), i + NEAR + 1).flatMap((x) => x.w));
  const band = pool.slice(Math.floor((b * pool.length) / PER_DAY), Math.floor(((b + 1) * pool.length) / PER_DAY));
  const w = shuffle(band, rand).find((x) => !near.has(x) && PLAIN(x) && (!ending(x) || !d.w.some((y, k) => k !== b && ending(y) === ending(x))));
  if (!w) throw new Error(`Conundrum: no replacement for ${old} on ${dateOf(i)}`);
  d.w[b] = w;
  d.s[b] = scramble(w, rand, all);
  console.log(`  conundrum ${dateOf(i)}: ${old} -> ${w}`);
}));
conundrum.save();

const crossings = open('crossings');
crossings.days.forEach((d, i) => {
  const bad = d.g.map((x) => x[0]).filter((w) => block.has(w));
  if (!bad.length) return;
  const avoid = new Set(crossings.days.slice(Math.max(0, i - NEAR), i + NEAR + 1).map((x) => sig(x.l)));
  crossings.days[i] = replacementGrid(i, avoid);
  console.log(`  crossings ${dateOf(i)}: ${bad.join(', ')} -> ${crossings.days[i].g.map((x) => x[0]).join(' ')}`);
});
crossings.save();

stamp();
