// Rebus — nine picture-word puzzles (dingbats) a day, easiest first. Each one is a phrase, title or
// word drawn with letters, positions, colours and pictures; type the answer into the boxes.
// Each puzzle has a category (a theme such as Film, Animal or Saying), shown in a band above the picture.
import { h, dayData, fetchJSON, statRow, distribution, streaks, fmtClock, bandIndex } from '../core.js';
import { mountPicturePuzzles, enumeration, solvedCount, sceneFor, milestones } from './picture-play.js';

const COUNT = 9;
const LEVELS = ['Easy', 'Medium', 'Hard'];
const TITLES = [[9, 'Seen It All'], [7, 'Lateral Thinker'], [5, 'Sharp-Eyed'], [3, 'Getting the Picture'], [0, 'Head Scratcher']];
const titleOf = (n) => TITLES.find(([min]) => n >= min)[1];
const PRAISE = ['Got it!', 'Spot on!', 'Nicely seen!', 'Lovely!', 'Clever!', 'Yes!', 'Brilliant!', 'Sharp!', 'Superb!'];

export default {
  id: 'rebus',
  name: 'Rebus',
  short: 'Rebus',
  blurb: 'Nine picture-word puzzles: work out the phrase.',
  tagline: 'Nine dingbats a day: phrases, titles and places hidden in letters and pictures.',
  color: 'var(--rebus)',
  tint: 'var(--rebus-tint)',
  perfectLabel: 'All nine, no hints',
  perfect: (r) => r.score === COUNT && !r.hintsUsed,
  /** What keeps this game's own streak going (the overall daily streak counts any finished puzzle). */
  streakRule: (r) => r.done,
  milestones,
  outcome: (r) => [`s${r.score || 0}`, ...(r.elapsed != null && !r.untimed ? [`t${bandIndex(r.elapsed, [120, 240, 360, 600, 900, 1200])}`] : [])],

  async load(date) {
    const [day, bank] = await Promise.all([dayData('rebus', date), fetchJSON('data/rebus/bank.json')]);
    return day.map((id) => {
      const [cat, answer, scene, tier] = bank.q[id];
      return { id, cat: bank.c[cat], answer, scene, tier };
    });
  },

  summary(r) {
    if (!r) return 'Nine picture puzzles';
    if (r.done) return `${r.score}/9 · ${titleOf(r.score)}${r.elapsed != null && !r.untimed ? ` · ${fmtClock(r.elapsed)}` : ''}`;
    return `${solvedCount(r)} of 9 solved`;
  },
  statsSummary(records) {
    const all = Object.values(records).filter((r) => r.done);
    const s = streaks(records, (r) => r.done);
    return [[all.length, 'Played'], [all.length ? (all.reduce((n, r) => n + r.score, 0) / all.length).toFixed(1) : '–', 'Average'], [s.current, 'Streak'], [s.max, 'Best streak']];
  },
  stats(records, date) {
    const all = Object.values(records).filter((r) => r.done);
    const s = streaks(records, (r) => r.done);
    const today = date && records[date];
    const perfect = all.filter((r) => r.score === COUNT && !r.hintsUsed).length;
    const times = all.filter((r) => r.score === COUNT && r.elapsed != null && !r.untimed).map((r) => r.elapsed);
    return h(
      'div',
      null,
      statRow([[all.length, 'Played'], [all.length ? (all.reduce((n, r) => n + r.score, 0) / all.length).toFixed(1) : '–', 'Average solved'], [perfect, 'Perfect days']]),
      statRow([[s.current, 'Current streak'], [s.max, 'Max streak'], [all.length ? Math.max(...all.map((r) => r.score)) : '–', 'Best']]),
      h('h3', { class: 'sub-head' }, 'Solved per day'),
      distribution([9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map((n) => [n, all.filter((r) => r.score === n).length, today?.done && today.score === n])),
      times.length ? h('p', { class: 'fine' }, `Fastest time with all nine solved: ${fmtClock(Math.min(...times))}. Average: ${fmtClock(times.reduce((a, b) => a + b, 0) / times.length)}.`) : null,
      h('p', { class: 'fine' }, 'Your streak counts the days you finish all nine on the day.'),
    );
  },
  help() {
    return [
      h('p', null, 'Nine dingbats a day: each picture hides an answer from the category shown above it, such as a phrase, a film, a song, a place or an animal. Three easy, three medium, three hard.'),
      h('div', { class: 'rb-help-ex' }, h('div', { class: 'rb-card rb-help-card' }, sceneFor('MIND / --- / MATTER')), h('p', null, h('b', null, 'MIND OVER MATTER'), ' (4,4,6): ', 'the word ', h('i', null, 'mind'), ' sits over the word ', h('i', null, 'matter'), '.')),
      h('ul', null,
        h('li', null, 'Look at where the words sit, how big they are, their colours, which way round they are, and what’s missing.'),
        h('li', null, 'The numbers show the letters in each word of the answer. Type it in; it’s checked when every box is full.'),
        h('li', null, h('b', null, 'Letter'), ' fills in a letter for you. ', h('b', null, 'Give up'), ' shows the answer.'),
        h('li', null, 'Move between the nine with the numbers at the top, and come back any time.'),
        h('li', null, 'A clock times you, with no time limit. It pauses whenever you leave.')),
      h('p', null, 'Solve all nine without help for a perfect day.'),
    ];
  },

  mount(ctx) {
    return mountPicturePuzzles(ctx, {
      name: 'Rebus',
      list: ctx.data, // [{id, cat, answer, scene, tier}]
      group: 3,
      levels: LEVELS,
      praise: PRAISE,
      titleOf,
      metaFor: (x) => h('span', { class: 'rb-cat' }, `(${enumeration(x.answer)})`),
      bandFor: (x) => [h('span', { class: 'rb-band-label' }, 'Category'), h('span', { class: 'rb-band-name' }, x.cat)],
      confetti: ['#B8336A', '#F3C14B', '#2A62D6', '#2E9A4B', '#FFFFFF'],
      shareRows: 3,
      reviewNote: 'Today’s nine',
      reviewCols: 3,
      timer: true,
    });
  },
};
