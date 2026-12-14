// Pub Quiz: three quizzes of ten a day. Each quiz has one question from every round, four medium
// then six hard (easy questions are kept in the bank files but never used).
import fs from 'node:fs';
import path from 'node:path';
import { CONTENT, rng, hash, shuffle } from './lib/util.mjs';

export const QUIZZES = 3;
export const MEDIUM = 4; // per quiz; the other six are hard
const FILES = ['pubquiz.txt', 'pubquiz-more.txt'];

/** Parse the bank files: "## code | Category name" headers, then "difficulty | question | answer | wrong | wrong | wrong". */
export function loadQuiz() {
  const cats = {};
  const q = [];
  const problems = [];
  for (const file of FILES) {
    let cat = null;
    for (const raw of fs.readFileSync(path.join(CONTENT, file), 'utf8').split('\n')) {
      const line = raw.trim();
      const head = line.match(/^##\s*([a-z]+)\s*\|\s*(.+)$/);
      if (!line || (line.startsWith('#') && !head)) continue;
      if (head) {
        cat = head[1];
        cats[cat] = head[2].trim();
        continue;
      }
      const parts = line.split('|').map((s) => s.trim());
      if (!cat || parts.length !== 6) {
        problems.push(`${file}: bad line: ${line}`);
        continue;
      }
      const [d, text, answer, ...wrong] = parts;
      if (new Set([answer, ...wrong].map((s) => s.toLowerCase())).size !== 4 || !/^[123]$/.test(d)) {
        problems.push(`${file}: duplicate options or bad difficulty: ${line}`);
        continue;
      }
      if (d === '1') continue; // too easy: not used any more
      q.push([cat, +d, text, answer, ...wrong]);
    }
  }
  if (problems.length) throw new Error('Pub Quiz bank problems:\n' + problems.join('\n'));
  return { cats, q };
}

export function genQuiz(N) {
  const bank = loadQuiz();
  const pools = {};
  bank.q.forEach(([cat, d], id) => ((pools[cat] ||= { 2: [], 3: [] })[d].push(id)));
  const queues = {};
  const cycles = {};
  // Each round and level works through its own shuffled cycle, so nothing repeats until it's used up.
  const take = (cat, d) => {
    const k = `${cat}-${d}`;
    if (!queues[k]?.length) queues[k] = shuffle(pools[cat][d], rng(hash(`quiz2-${k}`) + (cycles[k] = (cycles[k] || 0) + 1)));
    return queues[k].shift();
  };
  const days = [];
  for (let day = 0; day < N; day++) {
    const rand = rng(hash('quiz2-day') + day * 2654435761);
    const quizzes = [];
    for (let n = 0; n < QUIZZES; n++) {
      const order = shuffle(Object.keys(pools), rand);
      const medium = order.slice(0, MEDIUM).map((cat) => take(cat, 2));
      const hard = order.slice(MEDIUM).map((cat) => take(cat, 3));
      quizzes.push([...medium, ...hard]);
    }
    days.push(quizzes);
  }
  return { bank, days };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { bank, days } = genQuiz(+process.argv[2] || 2);
  const counts = {};
  bank.q.forEach(([c, d]) => (counts[`${c}${d}`] = (counts[`${c}${d}`] || 0) + 1));
  console.log('questions', bank.q.length, JSON.stringify(counts));
  days[0].forEach((quiz, n) => {
    console.log(`Quiz ${n + 1}`);
    for (const id of quiz) console.log(' ', bank.q[id][0].padEnd(6), bank.q[id][1], bank.q[id][2], '→', bank.q[id][3]);
  });
}
