// Iconic — one theme a day (Tube stations, countries, biscuits…) and eight emoji clues to it, gentlest
// first. The pictures work like cryptic clues: sound-alikes, double meanings and bits of words.
import { h, dayData, fetchJSON, statRow, distribution, streaks, puzzleNo } from '../core.js';
import { mountPicturePuzzles, enumeration, solvedCount, sceneFor, milestones } from './picture-play.js';

const COUNT = 8;
const LEVELS = ['Easy', 'Medium', 'Hard'];
const TITLES = [[8, 'Iconic'], [6, 'Fluent in Emoji'], [4, 'Reading the Signs'], [2, 'Lost in Translation'], [0, 'Totally Baffled']];
const titleOf = (n) => TITLES.find(([min]) => n >= min)[1];
const PRAISE = ['Got it!', 'Spot on!', 'Nicely read!', 'Lovely!', 'Clever!', 'Yes!', 'Brilliant!', 'Superb!'];

export default {
  id: 'iconic',
  name: 'Iconic',
  short: 'Iconic',
  blurb: 'A daily theme and eight emoji clues to crack.',
  tagline: 'A new theme every day and eight emoji clues to it: puns, sound-alikes and pictures.',
  color: 'var(--iconic)',
  tint: 'var(--iconic-tint)',
  perfectLabel: 'All eight, no hints',
  perfect: (r) => r.score === COUNT && !r.hintsUsed,
  /** What keeps this game's own streak going (the overall daily streak counts any finished puzzle). */
  streakRule: (r) => r.done,
  milestones,
  outcome: (r) => [`s${r.score || 0}`],

  async load(date) {
    const [[t, ids], bank] = await Promise.all([dayData('iconic', date), fetchJSON('data/iconic/bank.json')]);
    const [theme, note] = bank.t[t];
    return {
      theme,
      note,
      list: ids.map((id) => {
        const [, answer, scene, d] = bank.q[id];
        return { id, answer, scene, tier: d - 1 };
      }),
    };
  },

  summary(r) {
    if (!r) return 'Eight emoji clues';
    if (r.done) return `${r.score}/8 · ${titleOf(r.score)}`;
    return `${r.theme ? `${r.theme} · ` : ''}${solvedCount(r)} of 8`;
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
    return h(
      'div',
      null,
      statRow([[all.length, 'Played'], [all.length ? (all.reduce((n, r) => n + r.score, 0) / all.length).toFixed(1) : '–', 'Average solved'], [perfect, 'Perfect days']]),
      statRow([[s.current, 'Current streak'], [s.max, 'Max streak'], [all.length ? Math.max(...all.map((r) => r.score)) : '–', 'Best']]),
      h('h3', { class: 'sub-head' }, 'Solved per day'),
      distribution([8, 7, 6, 5, 4, 3, 2, 1, 0].map((n) => [n, all.filter((r) => r.score === n).length, today?.done && today.score === n])),
      h('p', { class: 'fine' }, 'Your streak counts the days you finish all eight on the day.'),
    );
  },
  help() {
    return [
      h('p', null, 'Every day has a theme, and eight answers on it are hidden in emoji. The pictures are clues rather than the thing itself: think sound-alikes, double meanings and words built from parts.'),
      h('div', { class: 'rb-help-ex' }, h('div', { class: 'rb-card rb-help-card' }, sceneFor('💧 🚽', 26)), h('p', null, 'Theme ', h('i', null, 'Tube stations'), ': ', h('b', null, 'WATERLOO'), ' (8), water + loo.')),
      h('div', { class: 'rb-help-ex' }, h('div', { class: 'rb-card rb-help-card' }, sceneFor('👔 🛬', 26)), h('p', null, 'Theme ', h('i', null, 'Countries'), ': ', h('b', null, 'THAILAND'), ' (8), tie + land.')),
      h('ul', null,
        h('li', null, 'The numbers show the letters in each word of the answer. Type it in; it’s checked when every box is full.'),
        h('li', null, 'They run from easy to hard. ', h('b', null, 'Letter'), ' fills in a letter for you; ', h('b', null, 'Give up'), ' shows the answer.'),
        h('li', null, 'Move between the eight with the numbers at the top, and come back any time.')),
      h('p', null, 'Solve all eight without help for a perfect day.'),
    ];
  },

  mount(ctx) {
    const { theme, note, list } = ctx.data;
    const header = h('div', { class: 'ic-theme' },
      h('span', { class: 'ic-label' }, ctx.isToday ? 'Today’s theme' : 'Theme'),
      h('div', { class: 'ic-name' }, theme),
      note ? h('div', { class: 'ic-note' }, note) : null);
    return mountPicturePuzzles(ctx, {
      name: 'Iconic',
      cls: 'ic-wrap',
      header,
      list,
      group: 4,
      levels: LEVELS,
      praise: PRAISE,
      titleOf,
      metaFor: (x) => h('span', { class: 'rb-cat' }, `(${enumeration(x.answer)})`),
      confetti: ['#E07116', '#F3C14B', '#2A62D6', '#2E9A4B', '#FFFFFF'],
      shareRows: 4,
      shareHead: () => `Iconic No. ${puzzleNo(ctx.date)} · ${theme}`,
      reviewNote: 'Today’s eight',
      reviewCols: 4,
      cardBase: 0.21,
      miniBase: 0.3,
      recExtra: { theme },
    });
  },
};
