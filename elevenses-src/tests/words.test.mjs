// No rude or derogatory words in the published puzzles: node --test elevenses-src/tests/words.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { OUT, CONTENT, blocklist, derogatory, dateOf } from '../scripts/lib/util.mjs';

const days = (game) => fs.readdirSync(path.join(OUT, game)).filter((f) => /^\d{4}\.json$/.test(f)).sort()
  .flatMap((f) => JSON.parse(fs.readFileSync(path.join(OUT, game, f), 'utf8')).days);
const block = blocklist();
const clean = (game, wordsOf) => test(`${game}: no blocked word is an answer or accepted`, () => {
  const bad = days(game).flatMap((d, i) => wordsOf(d).filter((w) => block.has(w.toLowerCase())).map((w) => `${dateOf(i)} ${w}`));
  assert.deepEqual(bad, []);
});

clean('spokes', (d) => [...d.w, ...(d.x || []), ...d.n]);
clean('inkling', (d) => [d]);
clean('conundrum', (d) => d.w);
clean('crossings', (d) => [...d.g.map((g) => g[0]), ...(d.n ? [d.n] : [])]);
for (const game of ['mini', 'midi']) clean(game, (d) => {
  const size = Math.sqrt(d.length);
  const rows = Array.from({ length: size }, (_, r) => d.slice(r * size, r * size + size));
  const cols = rows.map((_, c) => rows.map((r) => r[c]).join(''));
  // Slag (mining waste) and the like have ordinary clues, so crosswords are held to the derogatory list only.
  return [...rows, ...cols].flatMap((l) => l.split('#')).filter((w) => w.length > 2 && derogatory().has(w));
});

test('"lame" stays out of crosswords from 3 January 2027', () => {
  for (const [game, size] of [['mini', 5], ['midi', 9]]) days(game).forEach((flat, i) => {
    const rows = Array.from({ length: size }, (_, r) => flat.slice(r * size, r * size + size));
    const cols = rows.map((_, c) => rows.map((r) => r[c]).join(''));
    if (dateOf(i) >= '2027-01-03') assert.ok(![...rows, ...cols].flatMap((l) => l.split('#')).includes('lame'), `${game} ${dateOf(i)}`);
  });
});

test('every Spokes wheel has a Full Circle word', () => days('spokes').forEach((d, i) => assert.ok(d.n.length, dateOf(i))));

test('the dictionary accepts no blocked word', () => {
  for (const f of ['words.txt', 'words5.txt']) assert.deepEqual(fs.readFileSync(path.join(OUT, f), 'utf8').split('\n').filter((w) => block.has(w)), []);
});

// Names and titles that are right as they stand.
const FINE = [/Mick (Jagger|McGahey|Taylor|Fleetwood)/, /welsh/i, /Florence Welch/, /Mongol leader/];
test('no derogatory word in clues, quiz questions, themes or picture puzzles', () => {
  const bad = new Set(derogatory());
  const found = [];
  for (const f of fs.readdirSync(CONTENT).filter((x) => x.endsWith('.txt') && !/^(blocklist|derogatory)/.test(x)))
    fs.readFileSync(path.join(CONTENT, f), 'utf8').split('\n').forEach((line, n) => {
      const text = FINE.reduce((t, re) => t.replace(new RegExp(re, 'gi'), ''), line);
      for (const w of text.toLowerCase().match(/[a-z]+/g) || []) if (bad.has(w)) found.push(`${f}:${n + 1} ${w}`);
    });
  assert.deepEqual(found, []);
});
