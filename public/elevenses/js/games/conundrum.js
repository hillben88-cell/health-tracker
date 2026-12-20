// Conundrum — five seven-letter anagrams a day, easiest first. Tap the scrambled tiles into
// the answer row (or type); the word is checked once every letter is in.
import { h, dayData, toast, statRow, distribution, streaks, puzzleNo, confetti, ICON, onPhysicalKeys, fmtClock, fadeIn, bandIndex } from '../core.js';
import { anagramBoard } from './anagram.js';

const COUNT = 5;
const VERSION = 2; // v1 used nine-letter words and kept its state in parallel arrays
const MAX_HINTS = 4;
const LEVELS = ['Warm-up', 'Steady', 'Tricky', 'Tough', 'Fiendish'];
const HEADLINES = ['Fiendish today!', 'One cracked', 'Getting there', 'Nicely done', 'Sharp as a tack', 'All five!'];

/** Solved words in a record, either version. */
const solvedCount = (r) => (r?.v === VERSION ? r.p.filter((x) => x.state === 'solved').length : (r?.st || []).filter((s) => s === 'solved').length);

export default {
  id: 'conundrum',
  name: 'Conundrum',
  short: 'Conundrum',
  blurb: 'Five seven-letter anagrams to unscramble.',
  tagline: 'Five seven-letter words, scrambled. Each one has only one answer.',
  color: 'var(--conundrum)',
  tint: 'var(--conundrum-tint)',
  perfectLabel: 'All five, no hints',
  perfect: (r) => r.score === COUNT && !r.hintsUsed,
  /** What keeps this game's own streak going (the overall daily streak counts any finished puzzle). */
  streakRule: (r) => r.done,
  outcome: (r) => (r.v === VERSION ? [`s${r.score}`, ...(r.hintsUsed ? ['hint'] : []), `t${bandIndex(r.time || 0, [60, 120, 180, 300, 600])}`] : []),

  load: (date) => dayData('conundrum', date),

  summary(r) {
    if (!r) return 'Five seven-letter anagrams';
    if (r.done) return `${r.score}/5 solved${r.time ? ` · ${fmtClock(r.time)}` : ''}`;
    return `${solvedCount(r)} of 5 solved`;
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
    const perfect = all.filter((r) => r.score === COUNT && !r.hintsUsed);
    const fastest = perfect.length ? fmtClock(Math.min(...perfect.map((r) => r.time || 0))) : '–';
    return h(
      'div',
      null,
      statRow([[all.length, 'Played'], [all.length ? (all.reduce((n, r) => n + r.score, 0) / all.length).toFixed(1) : '–', 'Average solved'], [perfect.length, 'Perfect days']]),
      statRow([[s.current, 'Current streak'], [s.max, 'Max streak'], [fastest, 'Fastest perfect']]),
      h('h3', { class: 'sub-head' }, 'Solved per day'),
      distribution([0, 1, 2, 3, 4, 5].map((n) => [n, all.filter((r) => r.score === n).length, today?.done && today.score === n])),
      h('p', { class: 'fine' }, 'Your streak counts the days you finish all five on the day.'),
    );
  },
  help() {
    return [
      h('p', null, 'Five seven-letter words a day, each with its letters scrambled. They start gentle and get harder.'),
      h('ul', null,
        h('li', null, 'Tap the letters (or type) to spell the word in the answer row. Tap a placed letter to send it back.'),
        h('li', null, 'Once every letter is in, your answer is checked.'),
        h('li', null, 'Each conundrum has exactly one answer.'),
        h('li', null, h('b', null, 'Hint'), ' locks in the next letter of the answer (up to four per word). ', h('b', null, 'Reveal'), ' gives up on a word.'),
        h('li', null, 'Skip between the five with the numbers at the top. You can come back later; the clock pauses while you’re away.')),
      h('p', null, 'Solve all five without hints for a perfect day.'),
    ];
  },

  mount(ctx) {
    const p = ctx.data; // {w: [answers], s: [scrambles]}
    // Days finished in the nine-letter version keep their score; unfinished ones start afresh.
    const legacy = ctx.rec && ctx.rec.v !== VERSION;
    const r = legacy && ctx.rec.done ? ctx.rec : !legacy && ctx.rec ? ctx.rec : { v: VERSION, p: p.w.map(() => ({})), time: 0 };
    let cur = r.v === VERSION && !r.done ? Math.max(0, r.p.findIndex((x) => !x.state)) : 0;
    let confirmReveal = 0;

    const dots = h('div', { class: 'cn-dots', role: 'tablist', 'aria-label': 'Conundrums' });
    const meta = h('div', { class: 'cn-meta' });
    const clock = h('span', { class: `cn-clock ${ctx.settings.showTimer ? '' : 'hide'}` });
    const boardHost = h('div', { class: 'cn-host' });
    const shuffleBtn = h('button', { class: 'btn ghost sm', onclick: () => board().shuffle() }, 'Shuffle');
    const clearBtn = h('button', { class: 'btn ghost sm', onclick: () => board().clear() }, 'Clear');
    const hintBtn = h('button', { class: 'btn ghost sm cn-hint', onclick: hint });
    const skipBtn = h('button', { class: 'btn ghost sm', onclick: () => move(nextOpen(cur), 1) }, 'Skip');
    const revealBtn = h('button', { class: 'btn ghost sm cn-reveal', onclick: reveal }, 'Reveal');
    const play = h('div', { class: 'cn-play' }, meta, boardHost, h('div', { class: 'cn-tools' }, shuffleBtn, clearBtn, hintBtn), h('div', { class: 'cn-tools' }, skipBtn, revealBtn));
    const summaryEl = h('div', { class: 'cn-summary' });
    ctx.root.append(h('div', { class: 'cn-wrap' }, dots, play, summaryEl));

    // One board per word, made when first shown.
    const boards = [];
    const board = (k = cur) =>
      (boards[k] ||= anagramBoard({
        scramble: p.s[k],
        answer: p.w[k],
        st: r.p[k],
        onChange: () => { ctx.save(r); render(); },
        onWrong: () => toast('Not quite'),
        onSolved: () => {
          toast(r.p[k].locked ? 'Solved!' : ['Splendid!', 'Bravo!', 'Cracked it!', 'Superb!', 'Brilliant!'][k]);
          after(k);
        },
      }));
    const nextOpen = (from) => {
      for (let d = 1; d <= COUNT; d++) if (!r.p[(from + d) % COUNT].state) return (from + d) % COUNT;
      return from;
    };

    function render() {
      if (r.v !== VERSION) return;
      const k = cur;
      const st = r.p[k];
      dots.replaceChildren(
        ...p.w.map((_, i) => {
          const s = r.p[i].state;
          return h('button', {
            class: `cn-dot ${s === 'solved' ? (r.p[i].locked ? 'hinted' : 'solved') : s} ${i === k && !r.done ? 'cur' : ''}`,
            role: 'tab', 'aria-selected': i === k ? 'true' : 'false', 'aria-label': `Conundrum ${i + 1}${s ? `, ${s}` : ''}`, disabled: r.done || null,
            onclick: () => i !== cur && move(i, i > cur ? 1 : -1),
          }, i + 1);
        }),
      );
      clock.textContent = fmtClock(r.time);
      meta.replaceChildren(h('span', { class: 'cn-num' }, `Conundrum ${k + 1} of ${COUNT}`), h('span', { class: 'cn-level' }, LEVELS[k]), clock);
      if (boardHost.firstChild !== board(k).el) boardHost.replaceChildren(board(k).el);
      const open = !st.state && !r.done;
      shuffleBtn.disabled = !open;
      clearBtn.disabled = !board(k).canClear;
      hintBtn.innerHTML = `${ICON.bulb}<span>Hint${st.locked ? ` (${st.locked})` : ''}</span>`;
      hintBtn.disabled = !open || (st.locked || 0) >= MAX_HINTS;
      skipBtn.disabled = !open || nextOpen(k) === k;
      revealBtn.disabled = !open;
      revealBtn.textContent = confirmReveal ? 'Tap again to reveal' : 'Reveal';
      revealBtn.classList.toggle('armed', !!confirmReveal);
    }
    function hint() {
      const k = cur;
      if ((r.p[k].locked || 0) >= MAX_HINTS) return;
      if (board(k).hint()) toast(`Starts ${p.w[k].slice(0, r.p[k].locked).toUpperCase()}…`);
    }
    function reveal() {
      if (r.p[cur].state) return;
      if (!confirmReveal) {
        confirmReveal = setTimeout(() => { confirmReveal = 0; render(); }, 3000);
        return render();
      }
      clearTimeout(confirmReveal);
      confirmReveal = 0;
      board().reveal();
      after(cur);
    }
    // After a word is settled: on to the next open one, or the end of the game.
    function after(k) {
      const open = r.p.some((x) => !x.state);
      setTimeout(() => {
        if (!ctx.alive()) return;
        if (open) move(nextOpen(k), 1);
        else finish();
      }, 1300);
    }
    function move(k, dir) {
      if (k === cur) return;
      cur = k;
      clearTimeout(confirmReveal);
      confirmReveal = 0;
      render();
      fadeIn(boardHost, { dx: dir * 28, dy: 0, duration: 320 });
      fadeIn(meta, { dx: dir * 14, dy: 0, duration: 260 });
    }

    // ----- clock: runs while you're playing and the app is in view
    let timer = null;
    const tick = () => {
      r.time++;
      clock.textContent = fmtClock(r.time);
      if (r.time % 5 === 0) ctx.save(r);
    };
    const startClock = () => { if (!timer && !r.done && !document.hidden) timer = setInterval(tick, 1000); };
    const stopClock = () => { clearInterval(timer); timer = null; };
    const vis = () => (document.hidden ? stopClock() : startClock());
    document.addEventListener('visibilitychange', vis);

    // ----- finishing
    function shareText() {
      const sq = r.p.map((x) => (x.state === 'solved' ? (x.locked ? '🟨' : '🟩') : '⬛')).join('');
      return `Conundrum No. ${puzzleNo(ctx.date)}: ${r.score}/5${r.time ? ` · ${fmtClock(r.time)}` : ''}\n${sq}`;
    }
    function finish() {
      stopClock();
      r.score = solvedCount(r);
      r.hintsUsed = r.p.reduce((a, x) => a + (x.locked || 0), 0);
      r.win = r.score > 0;
      if (r.score === COUNT) confetti(['#C98A12', '#F3C14B', '#2F7A8C', '#FFFFFF']);
      ctx.finish(r, {
        headline: r.score === COUNT && !r.hintsUsed ? 'Perfect!' : HEADLINES[r.score],
        sub: `${r.score} of 5 solved${r.hintsUsed ? ` with ${r.hintsUsed} hint${r.hintsUsed === 1 ? '' : 's'}` : ''} in ${fmtClock(r.time)}.`,
        shareText: shareText(),
        delay: 500,
      });
      renderSummary();
      fadeIn(summaryEl, { dy: 12, duration: 380 });
    }
    function renderSummary() {
      play.hidden = true;
      summaryEl.hidden = false;
      const final = h('div', { class: 'cn-final' }, h('div', { class: 'cn-big' }, r.score, h('small', null, '/5')), h('div', { class: 'cn-time' }, fmtClock(r.time || 0)));
      if (r.v !== VERSION) {
        // Finished in the nine-letter version: the score stands, the words have since changed.
        dots.hidden = true;
        return summaryEl.replaceChildren(final, h('p', { class: 'fine cn-legacy' }, 'You played this day’s nine-letter conundrums. The archive now has seven-letter ones.'));
      }
      render();
      summaryEl.replaceChildren(
        final,
        h('ol', { class: 'cn-list' },
          p.w.map((w, i) => {
            const x = r.p[i];
            return h('li', { class: x.state === 'solved' ? (x.locked ? 'hinted' : 'solved') : 'revealed' },
              h('span', { class: 'cn-scr' }, p.s[i].toUpperCase()),
              h('span', { class: 'cn-ans' }, w.toUpperCase()),
              h('small', null, x.state === 'solved' ? (x.locked ? `Solved with ${x.locked} hint${x.locked === 1 ? '' : 's'}` : 'Solved') : 'Revealed'));
          }),
        ),
      );
    }

    const off = onPhysicalKeys((key) => {
      if (r.done) return false;
      if (key === 'back') return board().back();
      if (key === 'ArrowRight') return move((cur + 1) % COUNT, 1);
      if (key === 'ArrowLeft') return move((cur + COUNT - 1) % COUNT, -1);
      if (/^[a-z]$/.test(key)) return board().type(key);
      return false;
    }, ctx.alive);

    if (r.done) renderSummary();
    else {
      summaryEl.hidden = true;
      render();
      startClock();
    }
    return () => {
      stopClock();
      off();
      document.removeEventListener('visibilitychange', vis);
    };
  },
};
