// Pub Quiz: three quizzes of ten a day. Each quiz has one question from every round, four medium
// then six hard (easy questions are kept in the bank files but never used). No question comes back
// within REPEAT_GAP days, and days already published are kept as they were.
import fs from 'node:fs';
import path from 'node:path';
import { CONTENT, rng, hash, shuffle, freshPicker, publishedDays, readPublished } from './lib/util.mjs';

export const QUIZZES = 3;
export const MEDIUM = 4; // per quiz; the other six are hard
// Question ids are positions in these files (easy lines skipped), so new questions go at the end of
// the last file, or in a new file added to the end of this list.
const FILES = ['pubquiz.txt', 'pubquiz-more.txt', 'pubquiz-2027.txt'];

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
  const take = (cat, want, day, rand) => {
    const other = want === 2 ? 3 : 2;
    let id = picker.pick(pools[cat][want], day, rand) ?? picker.pick(pools[cat][other], day, rand);
    if (id == null) {
      late++; // nothing free in this round: fall back to its longest-unused question
      id = [...pools[cat][want], ...pools[cat][other]].sort((a, b) => picker.last.get(a) - picker.last.get(b))[0];
    }
    use(id, day);
    return id;
  };
  for (let day = days.length; day < N; day++) {
    const rand = rng(hash('quiz3-day') + day * 2654435761);
    const quizzes = [];
    for (let n = 0; n < QUIZZES; n++) {
      // The medium slots go to the rounds with the most medium questions free, so both levels in
      // every round are used at the rate they can sustain.
      const share = (cat) => {
        const m = picker.free(pools[cat][2], day).length;
        return m / (m + picker.free(pools[cat][3], day).length + 1) + rand() * 0.2;
      };
      const order = shuffle(rounds, rand);
      const byShare = order.map((cat) => [share(cat), cat]).sort((a, b) => b[0] - a[0]).map(([, cat]) => cat);
      const mediumRounds = new Set(byShare.slice(0, MEDIUM));
      const medium = order.filter((c) => mediumRounds.has(c)).map((cat) => take(cat, 2, day, rand));
      const hard = order.filter((c) => !mediumRounds.has(c)).map((cat) => take(cat, 3, day, rand));
      quizzes.push([...medium, ...hard]);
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
