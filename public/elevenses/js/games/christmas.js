// The 12 Questions of Christmas: a one-off quiz, playable on Christmas Day 2026 only.
// It isn't one of the eleven daily games, so it has no archive or streak of its own, but finishing
// it does keep the daily streak going (see `special` in achievements.js).
import { h, hash, seeded, toast, clearToasts, confetti, ICON, fadeIn } from '../core.js';

// question, answer, three wrong answers, and a line shown once it's answered. Gentlest first.
const QUESTIONS = [
  ['Which song plays as the boy and the Snowman fly through the night sky in ‘The Snowman’?', 'Walking in the Air', ['Winter Wonderland', 'Let It Snow', 'Silent Night'], 'The film’s singer was choirboy Peter Auty. Aled Jones had the hit single three years later.'],
  ['In the 1996 Christmas special of ‘Only Fools and Horses’, what do Del Boy and Rodney dress up as?', 'Batman and Robin', ['Santa and an elf', 'Laurel and Hardy', 'Two of the Three Wise Men'], 'They were off to a fancy dress party. It turned out to be a wake.'],
  ['Good King Wenceslas looked out on the Feast of Stephen. Which day is that?', 'Boxing Day', ['Christmas Eve', 'New Year’s Day', 'Twelfth Night'], 'St Stephen’s Day is 26 December, and it’s still a public holiday by that name in Ireland.'],
  ['In ‘Love Actually’, Karen is expecting a necklace for Christmas. What does she unwrap instead?', 'A Joni Mitchell CD', ['A cookery book', 'A pair of slippers', 'A bottle of perfume'], 'Emma Thompson then has a quiet cry to ‘Both Sides Now’, and so does everyone watching.'],
  ['Which band had the UK Christmas No. 1 in 1973 with ‘Merry Xmas Everybody’?', 'Slade', ['Wizzard', 'Mud', 'T. Rex'], 'It kept Wizzard’s ‘I Wish It Could Be Christmas Everyday’ off the top spot.'],
  ['Who was crowned King of England in Westminster Abbey on Christmas Day 1066?', 'William the Conqueror', ['Harold Godwinson', 'Edward the Confessor', 'Henry I'], 'His guards mistook the cheering inside for a riot, and set fire to the houses nearby.'],
  ['Which country gives London the Christmas tree in Trafalgar Square every year?', 'Norway', ['Sweden', 'Finland', 'Canada'], 'There’s been one every year since 1947, as thanks for Britain’s support in the Second World War.'],
  ['What do most male reindeer lose before Christmas, while the females keep theirs until spring?', 'Their antlers', ['Their winter coats', 'Their front teeth', 'Their sense of smell'], 'So if Santa’s reindeer all have antlers, the team is probably female.'],
  ['What is the traditional day for making your Christmas pudding, the last Sunday before Advent?', 'Stir-up Sunday', ['Plum Sunday', 'Pudding Sunday', 'Mothering Sunday'], 'The name comes from the prayer read in church that day: ‘Stir up, we beseech thee’.'],
  ['Tom Smith, a Victorian confectioner, is credited with inventing which part of Christmas dinner?', 'The cracker', ['The mince pie', 'The Yule log', 'The selection box'], 'He began with sweets in a twist of paper. The bang is said to have been inspired by a crackling log fire.'],
  ['At which racecourse is the King George VI Chase run on Boxing Day?', 'Kempton Park', ['Cheltenham', 'Aintree', 'Ascot'], 'Kauto Star won it a record five times.'],
  ['In which ocean is Christmas Island, the Australian territory famous for its red crabs?', 'Indian Ocean', ['Pacific Ocean', 'Southern Ocean', 'Atlantic Ocean'], 'Captain William Mynors named it as he sailed past on Christmas Day 1643.'],
].map(([text, answer, wrong, fact], i) => {
  const options = [answer, ...wrong];
  const rand = seeded(hash(`christmas#${i}`));
  for (let k = options.length - 1; k > 0; k--) {
    const j = Math.floor(rand() * (k + 1));
    [options[k], options[j]] = [options[j], options[k]];
  }
  return { text, answer, options, fact };
});
const N = QUESTIONS.length;
const RANKS = [[0, 'Lump of Coal'], [3, 'Soggy Sprout'], [5, 'Santa’s Little Helper'], [7, 'Pick of the Selection Box'], [9, 'Star on the Tree'], [12, 'Absolute Cracker']];
const rankOf = (score) => RANKS.filter(([min]) => score >= min).at(-1)[1];
const CHEERS = ['Ho ho ho!', 'Cracking!', 'Top of the tree!', 'Sleighed it!'];
const scoreOf = (r) => r.answers.filter((a, i) => a === QUESTIONS[i].answer).length;

export default {
  id: 'christmas',
  special: true, // a one-off, outside the eleven daily games
  name: '12 Questions of Christmas',
  short: 'Christmas',
  blurb: 'A festive quiz for one day only.',
  tagline: 'Twelve festive questions, for one day only. Good for shouting across the sofa.',
  color: 'var(--xmas)',
  tint: 'var(--xmas-tint)',
  perfect: (r) => r.done && r.score === N,
  load: async () => ({}),
  summary: (r) => (!r ? 'Ready to unwrap' : r.done ? `${r.score}/${N} · ${rankOf(r.score)}` : `${r.answers.filter((a) => a != null).length} of ${N} answered`),
  help: () => [
    h('p', null, 'Twelve Christmas questions, starting gently and getting trickier.'),
    h('ul', null,
      h('li', null, 'Tap the answer you think is right. You can’t change it once it’s in.'),
      h('li', null, 'You have one ', h('b', null, '50:50'), ', which removes two wrong answers.'),
      h('li', null, 'It’s only here on Christmas Day, so finish before midnight.')),
  ],

  mount(ctx) {
    const r = ctx.rec || { answers: Array(N).fill(null), fifty: null };
    let cur = Math.max(0, r.answers.findIndex((a) => a == null));

    const progress = h('div', { class: 'xm-progress', role: 'list', 'aria-label': 'Progress' });
    const meta = h('div', { class: 'qz-meta' });
    const card = h('div', { class: 'qz-card' });
    const opts = h('div', { class: 'qz-options' });
    const fact = h('p', { class: 'xm-fact', 'aria-live': 'polite' });
    const fiftyBtn = h('button', { class: 'btn ghost sm qz-fifty', onclick: useFifty });
    const nextBtn = h('button', { class: 'btn primary qz-next', onclick: next });
    const play = h('div', { class: 'qz-play' }, meta, card, opts, fact, h('div', { class: 'qz-tools' }, fiftyBtn, nextBtn));
    const summaryEl = h('div', { class: 'qz-summary' });
    ctx.root.append(h('div', { class: 'qz-wrap xm-quiz' }, progress, play, summaryEl));

    function renderProgress() {
      progress.replaceChildren(...QUESTIONS.map((q, i) => {
        const a = r.answers[i];
        const cls = a == null ? (i === cur && !r.done ? 'cur' : '') : a === q.answer ? 'right' : 'wrong';
        return h('i', { class: cls, role: 'listitem', 'aria-label': `Question ${i + 1}${a == null ? '' : a === q.answer ? ', right' : ', wrong'}` });
      }));
    }
    function renderQuestion() {
      const q = QUESTIONS[cur];
      const a = r.answers[cur];
      const revealed = a != null;
      meta.replaceChildren(h('span', { class: 'qz-num' }, `Question ${cur + 1} of ${N}`), h('span', { class: 'qz-score' }, `Score ${scoreOf(r)}`));
      card.replaceChildren(h('p', { class: 'qz-q' }, q.text));
      const hidden = r.fifty === cur ? new Set(q.options.filter((o) => o !== q.answer).slice(0, 2)) : new Set();
      opts.replaceChildren(...q.options.map((o, k) => {
        let cls = 'qz-opt';
        if (revealed) cls += o === q.answer ? ' right' : o === a ? ' wrong' : ' dim';
        else if (hidden.has(o)) cls += ' gone';
        return h('button', { class: cls, disabled: revealed || hidden.has(o) || null, onclick: () => answer(o) }, h('b', null, 'ABCD'[k]), h('span', null, o));
      }));
      fact.hidden = !revealed;
      fact.textContent = revealed ? q.fact : '';
      fiftyBtn.disabled = revealed || r.fifty != null;
      fiftyBtn.textContent = r.fifty != null ? '50:50 used' : '50:50';
      nextBtn.hidden = !revealed;
      nextBtn.textContent = r.answers.every((x) => x != null) ? 'See your score' : 'Next question';
      renderProgress();
    }
    function answer(o) {
      if (r.done || r.answers[cur] != null) return;
      r.answers[cur] = o;
      ctx.save(r);
      toast(o === QUESTIONS[cur].answer ? CHEERS[cur % CHEERS.length] : 'Not quite');
      renderQuestion();
      fadeIn(fact, { dy: 6 });
      nextBtn.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    }
    function useFifty() {
      if (r.fifty != null || r.answers[cur] != null) return;
      r.fifty = cur;
      ctx.save(r);
      renderQuestion();
    }
    function next() {
      const open = r.answers.findIndex((a) => a == null);
      if (open < 0) return finish();
      cur = open;
      renderQuestion();
      play.scrollIntoView?.({ block: 'start' });
      fadeIn(card, { dx: 22, dy: 0, duration: 320 });
      [...opts.children].forEach((o, k) => fadeIn(o, { dx: 22, dy: 0, duration: 320, delay: 50 + k * 40 }));
    }
    function finish() {
      if (r.done) return;
      clearToasts();
      r.score = scoreOf(r);
      r.win = true;
      if (r.score >= 9) confetti(['#d0312d', '#1f6b4a', '#f4c542', '#ffffff']);
      ctx.finish(r, {
        headline: rankOf(r.score),
        sub: `${r.score} out of ${N}. Happy Christmas from Elevenses!`,
        shareText: `12 Questions of Christmas: ${r.score}/${N}\n${r.answers.map((a, i) => (a === QUESTIONS[i].answer ? '🎄' : '❄️')).join('')}`,
        delay: 700,
      });
      show();
      fadeIn(summaryEl, { dx: 22, dy: 0, duration: 340 });
    }
    function show() {
      play.hidden = !!r.done;
      summaryEl.hidden = !r.done;
      if (!r.done) return renderQuestion();
      renderProgress();
      summaryEl.replaceChildren(
        h('div', { class: 'qz-final' }, h('div', { class: 'qz-big' }, r.score, h('small', null, `/${N}`)), h('div', { class: 'qz-rank' }, rankOf(r.score))),
        h('h3', { class: 'sub-head' }, 'Your answers'),
        h('ol', { class: 'qz-review' }, QUESTIONS.map((q, i) => {
          const a = r.answers[i];
          const right = a === q.answer;
          return h('li', { class: right ? 'right' : 'wrong' },
            h('span', { class: 'qz-mark', html: right ? ICON.check : ICON.close }),
            h('div', null, h('p', null, q.text), h('p', { class: 'qz-ans' }, right ? h('b', null, q.answer) : [h('s', null, a), ' ', h('b', null, q.answer)])));
        })),
      );
    }
    // Left between the last answer and "See your score": pick up at the last question.
    if (!r.done && r.answers.every((a) => a != null)) cur = N - 1;
    show();
    return () => {};
  },
};
