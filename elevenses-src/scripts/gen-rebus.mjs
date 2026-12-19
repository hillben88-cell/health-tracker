// Rebus: nine picture-word puzzles (dingbats) a day, three from each of three tiers, easiest first.
// No puzzle comes back within REPEAT_GAP days, and days already published are kept as they were.
// Puzzle ids are line positions in rebus.txt, so new puzzles go at the end of the file.
import fs from 'node:fs';
import path from 'node:path';
import { CONTENT, rng, hash, freshPicker, publishedDays, readPublished } from './lib/util.mjs';
import { parseScene } from '../../public/elevenses/js/games/rebus-scene.js';

export const PER_TIER = 3;
const TIERS = 3;

/** Parse content/rebus.txt: "difficulty | category | answer | scene". Throws on any problem.
 *  A difficulty with an "x" in front (x2) retires the puzzle: it stays in the bank for days already
 *  published, and is never picked again. */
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
    if (!/^x?[123]$/.test(d)) problems.push(`bad difficulty: ${line}`);
    if (!/^[a-z]+([ -][a-z]+)*$/.test(answer)) problems.push(`answer must be lower-case words: ${line}`);
    if (seen.has(answer)) problems.push(`duplicate answer: ${answer}`);
    seen.add(answer);
    try {
      parseScene(scene);
    } catch (e) {
      problems.push(`${e.message}: ${line}`);
    }
    items.push({ d: +d.replace('x', ''), retired: d.startsWith('x'), cat, answer, scene });
  }
  if (problems.length) throw new Error('Rebus bank problems:\n' + problems.join('\n'));
  return items;
}

export function genRebus(N) {
  const items = loadRebus();
  const cats = [...new Set(items.map((x) => x.cat))].sort();
  // Tiers: puzzles already published keep theirs; new ones go by their difficulty. (With nothing
  // published, rank everything by difficulty, ties broken by a fixed hash, and cut into thirds.)
  const prev = readPublished('rebus/bank.json');
  const same = (id) => prev?.q[id] && items[id] && prev.q[id][1] === items[id].answer;
  const tierOf = new Map();
  if (prev) items.forEach((x, id) => tierOf.set(id, same(id) ? prev.q[id][3] : x.d - 1));
  else {
    const ranked = items.map((x, id) => ({ ...x, id })).sort((a, b) => a.d - b.d || hash(`rb-${a.answer}`) - hash(`rb-${b.answer}`));
    ranked.forEach((x, k) => tierOf.set(x.id, Math.min(TIERS - 1, Math.floor((k * TIERS) / ranked.length))));
  }
  const tiers = Array.from({ length: TIERS }, (_, t) => items.map((x, id) => id).filter((id) => tierOf.get(id) === t && !items[id].retired));
  const bank = { c: cats, q: items.map((x, id) => [cats.indexOf(x.cat), x.answer, x.scene, tierOf.get(id)]) };

  // Days already published stay as they were; after that, nothing comes back within REPEAT_GAP days.
  const days = publishedDays('rebus', same);
  const picker = freshPicker('rebus3');
  days.forEach((d, day) => d.forEach((id) => picker.use(id, day)));
  let late = 0;
  for (let day = days.length; day < N; day++) {
    const rand = rng(hash('rebus3-day') + day * 2654435761);
    const today = [];
    for (let t = 0; t < TIERS; t++)
      for (let k = 0; k < PER_TIER; k++) {
        let id = picker.pick(tiers[t], day, rand);
        if (id == null) {
          late++; // the tier has nothing free: use its longest-unused puzzle not already in today's set
          id = tiers[t].filter((x) => !today.includes(x)).sort((a, b) => picker.last.get(a) - picker.last.get(b))[0];
          picker.use(id, day);
        }
        today.push(id);
      }
    days.push(today);
  }
  return { bank, days, sizes: tiers.map((t) => t.length), late };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { bank, days, sizes, late } = genRebus(+process.argv[2] || 113);
  console.log(`puzzles ${bank.q.length} | in play by tier ${sizes.join('/')} | late repeats ${late}`);
  for (const d of days.slice(-3)) console.log(d.map((id) => bank.q[id][1]).join(' · '));
}
