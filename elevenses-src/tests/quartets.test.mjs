// Checks the published Quartets puzzles: node --test elevenses-src/tests/quartets.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { OUT, dateOf, dayCount } from '../scripts/lib/util.mjs';
import { loadCategories } from '../scripts/gen-quartets.mjs';

const dir = path.join(OUT, 'quartets');
const days = fs.readdirSync(dir).filter((f) => /^\d{4}\.json$/.test(f)).sort().flatMap((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).days);
// Seven groups had already come back before repeats were stopped on this day.
const NO_REPEATS_FROM = '2026-12-29';

test('there is a puzzle for every day', () => assert.equal(days.length, dayCount()));

test('the same four words never make a group twice', () => {
  const seen = new Map();
  days.forEach((d, i) => d.g.forEach((g) => {
    const key = [...g.m].sort().join(', ');
    if (dateOf(i) >= NO_REPEATS_FROM) assert.ok(!seen.has(key), `${dateOf(i)} repeats ${seen.get(key)}: ${g.t} (${key})`);
    seen.set(key, dateOf(i));
  }));
});

test('every puzzle has sixteen words and no word that fits two of its groups', () => {
  const members = new Map(loadCategories().map((c) => [c.title, c.members]));
  days.forEach((d, i) => {
    const words = d.g.flatMap((g) => g.m);
    assert.equal(new Set(words).size, 16, dateOf(i));
    assert.deepEqual([...d.o].sort(), [...words].sort(), dateOf(i));
    if (dateOf(i) < NO_REPEATS_FROM) return;
    for (const g of d.g) {
      for (const w of g.m) assert.ok(members.get(g.t).includes(w), `${dateOf(i)}: ${w} isn't in ${g.t}`);
      for (const other of d.g) if (other !== g) for (const w of g.m) assert.ok(!members.get(other.t).includes(w), `${dateOf(i)}: ${w} also fits ${other.t}`);
    }
  });
});
