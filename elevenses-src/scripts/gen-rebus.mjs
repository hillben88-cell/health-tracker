// Rebus: nine picture-word puzzles (dingbats) a day. The bank is split into three equal tiers by
// difficulty; each day takes three from each, easiest first, working through every tier in a
// shuffled cycle so nothing repeats until its tier is used up.
import fs from 'node:fs';
import path from 'node:path';
import { CONTENT, rng, hash, shuffle } from './lib/util.mjs';
import { parseScene } from '../../public/elevenses/js/games/rebus-scene.js';

export const PER_TIER = 3;
const TIERS = 3;

/** Parse content/rebus.txt: "difficulty | category | answer | scene". Throws on any problem. */
export function loadRebus() {
  const problems = [];
  const items = [];
  const seen = new Set();
  for (const raw of fs.readFileSync(path.join(CONTENT, 'rebus.txt'), 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const parts = line.split(' | ');
    if (parts.length !== 4) {
      problems.push(`bad line: ${line}`);
      continue;
    }
    const [d, cat, answer, scene] = parts.map((s) => s.trim());
    if (!/^[123]$/.test(d)) problems.push(`bad difficulty: ${line}`);
    if (!/^[a-z]+([ -][a-z]+)*$/.test(answer)) problems.push(`answer must be lower-case words: ${line}`);
    if (seen.has(answer)) problems.push(`duplicate answer: ${answer}`);
    seen.add(answer);
    try {
      parseScene(scene);
    } catch (e) {
      problems.push(`${e.message}: ${line}`);
    }
    items.push({ d: +d, cat, answer, scene });
  }
  if (problems.length) throw new Error('Rebus bank problems:\n' + problems.join('\n'));
  return items;
}

export function genRebus(N) {
  const items = loadRebus();
  const cats = [...new Set(items.map((x) => x.cat))].sort();
  // Rank by difficulty (ties broken by a fixed hash), then cut into three equal tiers.
  const ranked = items.map((x, id) => ({ ...x, id })).sort((a, b) => a.d - b.d || hash(`rb-${a.answer}`) - hash(`rb-${b.answer}`));
  const tierOf = new Map();
  const tiers = Array.from({ length: TIERS }, () => []);
  ranked.forEach((x, k) => {
    const t = Math.min(TIERS - 1, Math.floor((k * TIERS) / ranked.length));
    tiers[t].push(x.id);
    tierOf.set(x.id, t);
  });
  const bank = { c: cats, q: items.map((x, id) => [cats.indexOf(x.cat), x.answer, x.scene, tierOf.get(id)]) };

  const queues = tiers.map(() => []);
  const cycles = tiers.map(() => 0);
  const take = (t, today) => {
    for (let guard = 0; guard < 4; guard++) {
      if (!queues[t].length) queues[t] = shuffle(tiers[t], rng(hash(`rebus-tier-${t}`) + ++cycles[t] * 7919));
      const id = queues[t].shift();
      if (!today.includes(id)) return id;
      queues[t].push(id); // came round again within the day: save it for later
    }
    throw new Error('rebus: tier too small');
  };
  const days = [];
  for (let day = 0; day < N; day++) {
    const today = [];
    for (let t = 0; t < TIERS; t++) for (let k = 0; k < PER_TIER; k++) today.push(take(t, today));
    days.push(today);
  }
  return { bank, days, sizes: tiers.map((t) => t.length) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { bank, days, sizes } = genRebus(+process.argv[2] || 3);
  console.log(`puzzles ${bank.q.length} | tiers ${sizes.join('/')} | a repeat about every ${Math.floor(Math.min(...sizes) / PER_TIER)} days`);
  for (const d of days.slice(0, 3)) console.log(d.map((id) => bank.q[id][1]).join(' · '));
}
