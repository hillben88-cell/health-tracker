// Pub Quiz: two quizzes of ten a day (three before 22 Dec 2026). Each quiz has one question from every round,
// getting harder as it goes: two gentle, four medium, four hard (four medium, six hard before 26 Dec 2026).
import { h, dayData, fetchJSON, hash, seeded, toast, clearToasts, statRow, distribution, streaks, puzzleNo, confetti, ICON, fadeIn } from '../core.js';

const VERSION = 2; // v1 was a single 20-question quiz
// Days before TWO_FROM had three quizzes, and a record keeps the number it was started with.
// The data holds three a day up to 25 Dec 2026; from TWO_FROM only the first two are played.
const TWO_FROM = '2026-12-22';
const quizzesFor = (date) => (date < TWO_FROM ? 3 : 2);
const countOf = (r) => r?.q?.length || 2;
const PER = 10;
// Titles for a quiz of ten, lowest first: [minimum score, title].
const RANKS = [
  [0, 'Wooden Spoon'],
  [3, 'Propping Up the Bar'],
  [5, 'Respectable Effort'],
  [7, 'Quiz Regular'],
  [8, 'Table of Champions'],
  [9, 'Brainbox'],
  [10, 'Perfect Pint'],
];
const rankOf = (score) => RANKS.filter(([min]) => score >= min).at(-1)[1];
const dayTotal = (r) => r.q.reduce((n, x) => n + (x.score || 0), 0);
/** A finished day's share of questions right, either version (v1 days were out of 20). */
const pctOf = (r) => (r.v === VERSION ? dayTotal(r) / (countOf(r) * PER) : (r.score || 0) / 20);
const BANDS = [[0, '0–29%'], [0.3, '30–49%'], [0.5, '50–69%'], [0.7, '70–89%'], [0.9, '90%+']];
const bandOf = (p) => BANDS.filter(([min]) => p >= min - 1e-9).length - 1;

function shuffledOptions(date, id, q) {
  const opts = [q.answer, ...q.wrong];
  const rand = seeded(hash(`${date}#${id}`));
  for (let i = opts.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [opts[i], opts[j]] = [opts[j], opts[i]];
  }
  return opts;
}

export default {
  id: 'quiz',
  name: 'Pub Quiz',
  short: 'Quiz',
  blurb: 'Two quizzes of ten, every round covered.',
  tagline: 'Two quizzes of ten a day, getting harder as you go. No phones under the table.',
  color: 'var(--quiz)',
  tint: 'var(--quiz-tint)',
  perfectLabel: '90% or more',
  perfect: (r) => pctOf(r) >= 0.9,
  /** What keeps this game's own streak going (the overall daily streak counts any finished puzzle). */
  streakRule: (r) => r.done,
  milestones: (r) => (r?.v === VERSION ? r.q.flatMap((x, i) => (x.done ? [`q${i + 1}s${x.score}`, ...(x.fifty != null ? [`q${i + 1}f`] : [])] : [])) : []),
  outcome: (r) => (r.v === VERSION ? [`t${dayTotal(r)}`] : []),

  async load(date) {
    const [day, bank] = await Promise.all([dayData('quiz', date), fetchJSON('data/quiz/bank.json')]);
    return {
      quizzes: day.map((ids) =>
        ids.map((id) => {
          const [cat, diff, text, answer, ...wrong] = bank.q[id];
          const q = { id, cat: bank.cats[cat] || cat, diff, text, answer, wrong };
          q.options = shuffledOptions(date, id, q);
          return q;
        }),
      ),
    };
  },

  summary(r) {
    if (!r) return 'Two quizzes of ten, ready when you are';
    if (r.v !== VERSION) return r.done ? `${r.score}/20 · the old 20-question quiz` : 'Two quizzes of ten, ready when you are';
    if (r.done) return `${dayTotal(r)}/${countOf(r) * PER} · ${rankOf(Math.round(dayTotal(r) / countOf(r)))}`;
    const done = r.q.filter((x) => x.done).length;
    return done ? `${done} of ${countOf(r)} quizzes · ${dayTotal(r)} so far` : `Quiz 1 under way`;
  },
  statsSummary(records) {
    const all = Object.values(records).filter((r) => r.done);
    const s = streaks(records, (r) => r.done);
    return [[all.length, 'Played'], [all.length ? `${Math.round((all.reduce((n, r) => n + pctOf(r), 0) / all.length) * 100)}%` : '–', 'Average'], [s.current, 'Streak'], [s.max, 'Best streak']];
  },
  stats(records, date) {
    const all = Object.values(records).filter((r) => r.done);
    const s = streaks(records, (r) => r.done);
    const today = date && records[date];
    const avg = all.length ? `${Math.round((all.reduce((n, r) => n + pctOf(r), 0) / all.length) * 100)}%` : '–';
    const best = all.length ? `${Math.round(Math.max(...all.map(pctOf)) * 100)}%` : '–';
    return h(
      'div',
      null,
      statRow([[all.length, 'Days played'], [avg, 'Average'], [best, 'Best day']]),
      statRow([[s.current, 'Current streak'], [s.max, 'Max streak']]),
      h('h3', { class: 'sub-head' }, 'Your days'),
      distribution(BANDS.map(([, label], i) => [label, all.filter((r) => bandOf(pctOf(r)) === i).length, today?.done && bandOf(pctOf(today)) === i])),
      h('p', { class: 'fine' }, 'Your streak counts the days you finish both quizzes on the day.'),
    );
  },
  help() {
    return [
      h('p', null, 'Two quizzes of ten every day. Each quiz has one question from every round: general knowledge, history, geography, science, music, TV and film, sport, books, food and drink, and Britain. Each starts gently, with a couple of easier questions, and finishes with the hard ones.'),
      h('ul', null,
        h('li', null, 'Tap the answer you think is right. You can’t change it once it’s in.'),
        h('li', null, 'You have one ', h('b', null, '50:50'), ' per quiz, which removes two wrong answers.'),
        h('li', null, 'Play both in one go or come back later.')),
      h('p', null, h('b', null, 'Each quiz: '), RANKS.map(([min, name], i) => `${name} ${min}${i < RANKS.length - 1 && RANKS[i + 1][0] - 1 > min ? `–${RANKS[i + 1][0] - 1}` : ''}`).join(' · '), '.'),
    ];
  },

  mount(ctx) {
    const count = ctx.rec?.v === VERSION && ctx.rec.q?.length ? ctx.rec.q.length : quizzesFor(ctx.date);
    const all = ctx.data.quizzes.slice(0, count);
    // Days finished in the old 20-question format keep their score; anything else starts afresh.
    const legacy = ctx.rec && ctx.rec.v !== VERSION;
    const r = legacy && ctx.rec.done ? ctx.rec : !legacy && ctx.rec ? ctx.rec : { v: VERSION, q: all.map(() => ({ answers: Array(PER).fill(null), fifty: null })) };
    let n = r.v === VERSION ? Math.max(0, r.q.findIndex((x) => !x.done)) : 0; // which quiz
    if (r.v === VERSION && r.done) n = count - 1;
    let cur = 0; // which question
    let revealed = false;

    const tabs = h('div', { class: 'qz-tabs', role: 'tablist' });
    const progress = h('div', { class: 'qz-progress', role: 'list', 'aria-label': 'Progress' });
    const meta = h('div', { class: 'qz-meta' });
    const card = h('div', { class: 'qz-card' });
    const opts = h('div', { class: 'qz-options' });
    const fiftyBtn = h('button', { class: 'btn ghost sm qz-fifty', onclick: useFifty }, '50:50');
    const nextBtn = h('button', { class: 'btn primary qz-next', onclick: next });
    const play = h('div', { class: 'qz-play' }, meta, card, opts, h('div', { class: 'qz-tools' }, fiftyBtn, nextBtn));
    const summaryEl = h('div', { class: 'qz-summary' });
    ctx.root.append(h('div', { class: 'qz-wrap' }, tabs, progress, play, summaryEl));

    const quiz = () => r.q[n];
    const qs = () => all[n];
    const scoreOf = (k) => r.q[k].answers.filter((a, i) => a != null && a === all[k][i].answer).length;

    function renderTabs() {
      tabs.hidden = r.v !== VERSION;
      if (tabs.hidden) return;
      tabs.replaceChildren(
        ...all.map((_, k) => {
          const x = r.q[k];
          const open = k === 0 || r.q[k - 1].done || x.answers.some((a) => a != null);
          return h('button', {
            class: `qz-tab ${k === n ? 'on' : ''} ${x.done ? 'done' : ''}`, role: 'tab', 'aria-selected': k === n ? 'true' : 'false', disabled: !open || null,
            onclick: () => k !== n && switchTo(k),
          }, h('span', null, `Quiz ${k + 1}`), h('small', null, x.done ? `${x.score}/10` : x.answers.some((a) => a != null) ? 'Under way' : open ? 'Ready' : 'Locked'));
        }),
      );
    }
    function renderProgress() {
      progress.hidden = r.v !== VERSION;
      if (progress.hidden) return;
      const q = quiz();
      progress.replaceChildren(
        ...qs().map((item, i) => {
          const a = q.answers[i];
          const cls = a == null ? (i === cur && !q.done ? 'cur' : '') : a === item.answer ? 'right' : 'wrong';
          return h('i', { class: cls, role: 'listitem', 'aria-label': `Question ${i + 1}${a == null ? '' : a === item.answer ? ', right' : ', wrong'}` });
        }),
      );
    }
    function renderQuestion() {
      const q = quiz();
      const item = qs()[cur];
      const a = q.answers[cur];
      revealed = a != null;
      meta.replaceChildren(h('span', { class: 'qz-num' }, `Quiz ${n + 1} · Question ${cur + 1} of ${PER}`), h('span', { class: 'qz-cat' }, item.cat), h('span', { class: 'qz-score' }, `Score ${scoreOf(n)}`));
      card.replaceChildren(h('p', { class: 'qz-q' }, item.text));
      const hidden = q.fifty === cur ? new Set(item.options.filter((o) => o !== item.answer).slice(0, 2)) : new Set();
      opts.replaceChildren(
        ...item.options.map((o, k) => {
          let cls = 'qz-opt';
          if (revealed) cls += o === item.answer ? ' right' : o === a ? ' wrong' : ' dim';
          if (hidden.has(o) && !revealed) cls += ' gone';
          return h('button', { class: cls, disabled: revealed || hidden.has(o) || null, onclick: () => answer(o) }, h('b', null, 'ABCD'[k]), h('span', null, o));
        }),
      );
      fiftyBtn.disabled = revealed || q.fifty != null;
      fiftyBtn.textContent = q.fifty != null ? '50:50 used' : '50:50';
      nextBtn.hidden = !revealed;
      nextBtn.textContent = cur === PER - 1 ? (n === count - 1 ? 'See your day' : 'See your score') : 'Next question';
      renderProgress();
      renderTabs();
    }
    function answer(o) {
      const q = quiz();
      if (revealed || q.done) return;
      q.answers[cur] = o;
      ctx.save(r);
      toast(o === qs()[cur].answer ? ['Correct!', 'Spot on!', 'Nailed it!', 'Get in!'][cur % 4] : 'Not quite');
      renderQuestion();
    }
    function useFifty() {
      const q = quiz();
      if (revealed || q.fifty != null) return;
      q.fifty = cur;
      ctx.save(r);
      renderQuestion();
    }
    function next() {
      if (cur < PER - 1) {
        cur++;
        renderQuestion();
        play.scrollIntoView?.({ block: 'start' });
        fadeIn(card, { dx: 22, dy: 0, duration: 320 });
        [...opts.children].forEach((o, k) => fadeIn(o, { dx: 22, dy: 0, duration: 320, delay: 50 + k * 40 }));
        return;
      }
      finishQuiz();
    }
    function switchTo(k) {
      const dir = k > n ? 1 : -1;
      n = k;
      const q = quiz();
      cur = q.done ? 0 : Math.max(0, q.answers.findIndex((a) => a == null));
      show(dir);
    }

    // ----- end of a quiz, and of the day
    function finishQuiz() {
      clearToasts();
      const q = quiz();
      q.done = true;
      q.score = scoreOf(n);
      ctx.save(r);
      if (q.score === PER) confetti();
      if (r.q.every((x) => x.done)) return finishDay();
      show(1);
    }
    function shareText() {
      const rows = all.map((list, k) => list.map((item, i) => (r.q[k].answers[i] === item.answer ? '🟩' : '🟥')).join('')).join('\n');
      return `Pub Quiz No. ${puzzleNo(ctx.date)}: ${dayTotal(r)}/${count * PER}\n${rows}`;
    }
    function finishDay() {
      r.score = dayTotal(r);
      r.win = true;
      if (r.score >= count * PER * 0.9) confetti();
      ctx.finish(r, {
        headline: rankOf(Math.round(r.score / count)),
        sub: `${r.score} out of ${count * PER} today: ${r.q.map((x) => x.score).join(', ')}.`,
        shareText: shareText(),
        delay: 700,
      });
      show(1);
    }
    function quizSummary() {
      const q = quiz();
      const nextOpen = r.q.findIndex((x) => !x.done);
      return [
        h('div', { class: 'qz-final' },
          h('div', { class: 'qz-big' }, q.score, h('small', null, '/10')),
          h('div', { class: 'qz-rank' }, rankOf(q.score)),
          r.done ? h('p', { class: 'qz-day' }, `Today: ${dayTotal(r)} out of ${count * PER}`) : null,
          !r.done && nextOpen >= 0 ? h('button', { class: 'btn primary big qz-go', onclick: () => switchTo(nextOpen) }, `Start Quiz ${nextOpen + 1}`) : null),
        h('h3', { class: 'sub-head' }, `Quiz ${n + 1} answers`),
        h('ol', { class: 'qz-review' },
          qs().map((item, i) => {
            const a = q.answers[i];
            const right = a === item.answer;
            return h('li', { class: right ? 'right' : 'wrong' },
              h('span', { class: 'qz-mark', html: right ? ICON.check : ICON.close }),
              h('div', null, h('small', null, item.cat), h('p', null, item.text), h('p', { class: 'qz-ans' }, right ? h('b', null, item.answer) : [h('s', null, a ?? 'No answer'), ' ', h('b', null, item.answer)])));
          })),
      ];
    }
    function show(dir = 0) {
      if (r.v !== VERSION) {
        // A day played in the old single-quiz format: just its score.
        play.hidden = true;
        tabs.hidden = progress.hidden = true;
        summaryEl.hidden = false;
        return summaryEl.replaceChildren(
          h('div', { class: 'qz-final' }, h('div', { class: 'qz-big' }, r.score, h('small', null, '/20')), h('p', { class: 'fine' }, 'You played this day as a single 20-question quiz. Pub Quiz is now two quizzes of ten.')),
        );
      }
      const q = quiz();
      if (q.done) {
        play.hidden = true;
        summaryEl.hidden = false;
        summaryEl.replaceChildren(...quizSummary());
        renderTabs();
        renderProgress();
        if (dir) fadeIn(summaryEl, { dx: dir * 22, dy: 0, duration: 340 });
      } else {
        play.hidden = false;
        summaryEl.hidden = true;
        renderQuestion();
        if (dir) fadeIn(play, { dx: dir * 22, dy: 0, duration: 340 });
      }
    }
    if (r.v === VERSION && !r.done) cur = Math.max(0, quiz().answers.findIndex((a) => a == null));
    show();
    return () => {};
  },
};
