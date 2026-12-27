// Pub Quiz: two quizzes of ten a day. Each quiz has one question from every round: six gentle, three
// medium, then one hard, aiming for an average score of 7 to 8. No question comes back within REPEAT_GAP days, and days already published
// are kept as they were (those up to 25 Dec 2026 hold three quizzes of four medium and six hard).
import fs from 'node:fs';
import path from 'node:path';
import { CONTENT, rng, hash, shuffle, freshPicker, publishedDays, readPublished } from './lib/util.mjs';

export const QUIZZES = 2;
export const GENTLE = 6; // per quiz
export const MEDIUM = 3; // per quiz; the last one is hard
// Question ids are positions in these files (level 0 lines skipped), so new questions go at the end of
// the last file, or in a new file added to the end of this list.
const FILES = ['pubquiz.txt', 'pubquiz-more.txt', 'pubquiz-2027.txt', 'pubquiz-gentle.txt'];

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
      if (new Set([answer, ...wrong].map((s) => s.toLowerCase())).size !== 4 || !/^[0123]$/.test(d)) {
        problems.push(`${file}: duplicate options or bad difficulty: ${line}`);
        continue;
      }
      if (d === '0') continue; // too easy: not used any more
      q.push([cat, +d, text, answer, ...wrong]);
    }
  }
  if (problems.length) throw new Error('Pub Quiz bank problems:\n' + problems.join('\n'));
  return { cats, q };
}

export function genQuiz(N) {
  const bank = loadQuiz();
  const pools = {};
  bank.q.forEach(([cat, d], id) => ((pools[cat] ||= { 1: [], 2: [], 3: [] })[d].push(id)));
  const rounds = Object.keys(pools);

  const prev = readPublished('quiz/bank.json');
  const same = (id) => prev?.q[id] && bank.q[id] && prev.q[id][0] === bank.q[id][0] && prev.q[id][3] === bank.q[id][3];
  const days = publishedDays('quiz', same);
  const picker = freshPicker('quiz3');
  // A question that's in the bank twice counts as used whenever either copy is.
  const twins = new Map();
  bank.q.forEach(([, , text], id) => twins.set(text.toLowerCase(), [...(twins.get(text.toLowerCase()) || []), id]));
  const use = (id, day) => twins.get(bank.q[id][2].toLowerCase()).forEach((t) => picker.use(t, day));
  days.forEach((d, day) => d.flat().forEach((id) => use(id, day)));

  let late = 0;
  let answers = new Set(); // the day's answers so far, so that no answer comes up twice in a day
  const fresh = (ids) => ids.filter((id) => !answers.has(bank.q[id][3].toLowerCase()));
  const take = (cat, want, day, rand) => {
    const levels = { 1: [1, 2, 3], 2: [2, 3, 1], 3: [3, 2, 1] }[want]; // nearest level first
    let id = null;
    for (const d of levels) id ??= picker.pick(fresh(pools[cat][d]), day, rand);
    if (id == null) {
      late++; // nothing free in this round: fall back to its longest-unused question
      id = levels.flatMap((d) => pools[cat][d]).sort((a, b) => picker.last.get(a) - picker.last.get(b))[0];
    }
    use(id, day);
    answers.add(bank.q[id][3].toLowerCase());
    return id;
  };
  for (let day = days.length; day < N; day++) {
    const rand = rng(hash('quiz3-day') + day * 2654435761);
    const quizzes = [];
    answers = new Set();
    for (let n = 0; n < QUIZZES; n++) {
      // Each level's slots go to the rounds with the most questions of that level free, so every
      // level in every round is used at the rate it can sustain.
      const free = (cat, d) => picker.free(pools[cat][d], day).length;
      const top = (cats, score, k) => new Set(cats.map((cat) => [score(cat) + rand() * 0.2, cat]).sort((a, b) => b[0] - a[0]).slice(0, k).map(([, cat]) => cat));
      const order = shuffle(rounds, rand);
      const gentle = top(order, (cat) => free(cat, 1) / (pools[cat][1].length + 1), GENTLE);
      const rest = order.filter((c) => !gentle.has(c));
      const medium = top(rest, (cat) => free(cat, 2) / (free(cat, 2) + free(cat, 3) + 1), MEDIUM);
      quizzes.push([
        ...order.filter((c) => gentle.has(c)).map((cat) => take(cat, 1, day, rand)),
        ...rest.filter((c) => medium.has(c)).map((cat) => take(cat, 2, day, rand)),
        ...rest.filter((c) => !medium.has(c)).map((cat) => take(cat, 3, day, rand)),
      ]);
    }
    days.push(quizzes);
  }
  return { bank, days, late };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { bank, days, late } = genQuiz(+process.argv[2] || 2);
  const counts = {};
  bank.q.forEach(([c, d]) => (counts[`${c}${d}`] = (counts[`${c}${d}`] || 0) + 1));
  console.log('questions', bank.q.length, JSON.stringify(counts), 'late repeats', late);
  days[days.length - 1].forEach((quiz, n) => {
    console.log(`Quiz ${n + 1}`);
    for (const id of quiz) console.log(' ', bank.q[id][0].padEnd(6), bank.q[id][1], bank.q[id][2], '→', bank.q[id][3]);
  });
}
