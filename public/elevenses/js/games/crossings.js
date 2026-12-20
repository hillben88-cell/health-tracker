// Crossings — fill a criss-cross grid with words spelled from one wheel of eight letters,
// against a five-minute clock; then a seven-letter conundrum against thirty seconds.
// Stars for each part add up to a bronze, silver or gold medal.
import {
  h, dayData, wordSet, toast, statRow, distribution, streaks, puzzleNo, confetti, ICON, onPhysicalKeys, fmtClock,
  fadeIn, reduceMotion, EASE,
} from '../core.js';
import { anagramBoard } from './anagram.js';

const GRID_TIME = 300;
const CN_TIME = 30;
const CLUE_COST = 15;
const gridStars = (left) => (left >= 120 ? 3 : left >= 60 ? 2 : left > 0 ? 1 : 0);
const cnStars = (left) => (left >= 20 ? 3 : left >= 10 ? 2 : left > 0 ? 1 : 0);
const MEDALS = { gold: 'Gold', silver: 'Silver', bronze: 'Bronze', none: 'No medal' };
const medalOf = (stars) => (stars >= 5 ? 'gold' : stars >= 3 ? 'silver' : stars >= 1 ? 'bronze' : 'none');
const starText = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
const PRAISE = ['Nice!', 'Lovely!', 'Great!', 'Spot on!', 'Cracking!'];

export default {
  id: 'crossings',
  name: 'Crossings',
  short: 'Crossings',
  blurb: 'Fill the word grid, then crack the conundrum.',
  tagline: 'Every word comes from one wheel of letters. Five minutes for the grid, thirty seconds for the final conundrum.',
  color: 'var(--crossings)',
  tint: 'var(--crossings-tint)',
  perfectLabel: 'Gold medal',
  perfect: (r) => r.medal === 'gold',
  /** What keeps this game's own streak going (the overall daily streak counts any finished puzzle). */
  streakRule: (r) => r.done,
  outcome: (r) => (r.medal ? [r.medal, `g${r.gridStars || 0}`, `c${r.cnStars || 0}`, ...(r.clues?.length ? ['clue'] : [])] : []),

  async load(date) {
    const [p, dict] = await Promise.all([dayData('crossings', date), wordSet('words.txt')]);
    return { ...p, dict };
  },

  summary(r, date) {
    if (!r) return 'A word grid, then a final conundrum';
    if (r.done) return `${MEDALS[r.medal]} · ${r.stars} of 6 stars`;
    if (r.stage === 'grid') return `${r.found?.length || 0} words found`;
    return 'The final conundrum awaits';
  },
  statsSummary(records) {
    const all = Object.values(records).filter((r) => r.done);
    const s = streaks(records, (r) => r.done);
    return [[all.length, 'Played'], [all.filter((r) => r.medal === 'gold').length, 'Golds'], [s.current, 'Streak'], [s.max, 'Best streak']];
  },
  stats(records, date) {
    const all = Object.values(records).filter((r) => r.done);
    const s = streaks(records, (r) => r.done);
    const today = date && records[date];
    const n = (m) => all.filter((r) => r.medal === m).length;
    return h(
      'div',
      null,
      statRow([[all.length, 'Played'], [n('gold'), 'Gold'], [n('silver'), 'Silver'], [n('bronze'), 'Bronze']]),
      statRow([[s.current, 'Current streak'], [s.max, 'Max streak'], [all.length ? (all.reduce((t, r) => t + r.stars, 0) / all.length).toFixed(1) : '–', 'Average stars']]),
      h('h3', { class: 'sub-head' }, 'Medals'),
      distribution(['gold', 'silver', 'bronze', 'none'].map((m) => [MEDALS[m], n(m), today?.done && today.medal === m])),
    );
  },
  help() {
    return [
      h('p', null, 'Every word in the grid is spelled from the letters on the wheel, using each letter once at most. Some squares start filled in, so each word has only one answer.'),
      h('ul', null,
        h('li', null, 'Drag across the letters, or tap them one by one and press ', h('b', null, 'Enter'), '. You can type too.'),
        h('li', null, 'A word that fits goes into the grid, and its letters help you with the words that cross it. Words completed by crossing letters fill themselves in.'),
        h('li', null, h('b', null, 'Clue'), ' fills in a square, but costs 15 seconds.'),
        h('li', null, 'Then one seven-letter conundrum, with 30 seconds on the clock.')),
      h('p', null, h('b', null, 'Stars: '), 'grid finished with 2:00 left ★★★, 1:00 left ★★, in time ★. Conundrum with 20 seconds left ★★★, 10 seconds ★★, in time ★.'),
      h('p', null, h('b', null, 'Medals: '), '5–6 stars gold, 3–4 silver, 1–2 bronze.'),
      h('p', null, 'The clock pauses if you leave the app.'),
    ];
  },

  mount(ctx) {
    const p = ctx.data; // {l: wheel letters, W, H, g: [[word, r, c, 'a'|'d']], v: revealed cells, n: conundrum, s: its scramble, dict}
    // Grids were refreshed with more familiar words: a game saved against an older grid keeps its
    // medal if it was finished, and otherwise starts again on the new one.
    const sig = p.g.map((x) => x[0]).join(',');
    const fresh = () => ({ v: 1, sig, stage: 'grid', found: [], clues: [], left: GRID_TIME, cn: {}, cnLeft: CN_TIME });
    const stale = !!ctx.rec && ctx.rec.sig !== sig;
    const legacy = stale && !!ctx.rec.done;
    const r = !ctx.rec ? fresh() : stale ? (legacy ? ctx.rec : fresh()) : ctx.rec;
    const entries = p.g.map(([w, row, col, d]) => ({ w, cells: [...w].map((_, i) => (row + (d === 'd' ? i : 0)) * p.W + col + (d === 'a' ? i : 0)) }));
    const letterAt = new Map();
    entries.forEach((e) => e.cells.forEach((cell, i) => letterAt.set(cell, e.w[i])));
    const given = new Set(p.v);
    const wheel = p.l.split('');
    let sel = []; // wheel indices in order
    let confirmGiveUp = 0;

    // ----- shell
    // A quiet status line (words found and stars, time on the right) over a thin countdown bar.
    const timeText = h('span', { class: 'cx-time' });
    const trackFill = h('i');
    const starsEl = h('span', { class: 'cx-stars', 'aria-label': 'Stars' });
    const stageLabel = h('span', { class: 'cx-stage' });
    const giveUpBtn = h('button', { class: 'cx-giveup', onclick: giveUpGrid }, 'Give up');
    const bar = h('div', { class: 'cx-bar' },
      h('div', { class: 'cx-bar-row' }, h('div', { class: 'cx-bar-left' }, stageLabel, starsEl), h('div', { class: 'cx-bar-right' }, giveUpBtn, timeText)),
      h('div', { class: 'cx-track' }, trackFill));
    const body = h('div', { class: 'cx-body' });
    const wrap = h('div', { class: 'cx-wrap' }, bar, body);
    ctx.root.append(wrap);

    // ----- grid stage
    const gridEl = h('div', { class: 'cx-grid', style: { '--w': p.W, '--h': p.H } });
    const cellEls = new Map();
    for (const cell of letterAt.keys()) {
      const el = h('div', { class: 'cx-cell', style: { gridColumn: (cell % p.W) + 1, gridRow: Math.floor(cell / p.W) + 1 } }, h('span'));
      cellEls.set(cell, el);
      gridEl.append(el);
    }
    const gridBox = h('div', { class: 'cx-gridbox' }, gridEl);
    const wordEl = h('div', { class: 'cx-word', 'aria-live': 'polite' });
    const lines = svgEl('svg', { class: 'cx-lines', viewBox: '0 0 200 200' });
    const lineEl = svgEl('polyline', { class: 'cx-line' });
    lines.append(lineEl);
    const keys = wheel.map((ch, k) => {
      const a = (-90 + (k * 360) / wheel.length) * (Math.PI / 180);
      return h('button', { class: 'cx-key', 'data-k': k, style: { left: `${50 + 37 * Math.cos(a)}%`, top: `${50 + 37 * Math.sin(a)}%` }, 'aria-label': ch.toUpperCase() }, ch.toUpperCase());
    });
    const wheelEl = h('div', { class: 'cx-wheel' }, lines, ...keys);
    // One slim row of controls under the wheel, in the style of the best daily word games:
    // text buttons at the ends, small icon buttons in the middle.
    const pill = (cls, label, onclick) => h('button', { class: `cx-pill ${cls}`, onclick }, label);
    const iconBtnSm = (label, html, onclick) => h('button', { class: 'cx-icon', 'aria-label': label, title: label, html, onclick });
    const delBtn = pill('', 'Delete', () => { sel.pop(); renderSel(); });
    const shuffleBtn = iconBtnSm('Shuffle the letters', ICON.shuffle, shuffleWheel);
    const clueBtn = iconBtnSm('Clue: fill in a square (costs 15 seconds)', ICON.bulb, clue);
    const enterBtn = pill('cx-enter', 'Enter', () => submit());
    const controls = h('div', { class: 'cx-controls' }, wheelEl, h('div', { class: 'cx-buttons' }, delBtn, shuffleBtn, clueBtn, enterBtn));
    const gridStage = h('div', { class: 'cx-stage-grid' }, gridBox, wordEl, controls);

    // ----- conundrum stage
    const board = anagramBoard({
      scramble: p.s,
      answer: p.n,
      st: r.cn,
      onChange: () => { ctx.save(r); renderCnTools(); },
      onWrong: () => toast('Not quite'),
      onSolved: () => endConundrum(true),
    });
    const cnShuffle = h('button', { class: 'btn ghost sm', onclick: () => board.shuffle() }, 'Shuffle');
    const cnClear = h('button', { class: 'btn ghost sm', onclick: () => board.clear() }, 'Clear');
    const cnGiveUp = h('button', { class: 'btn ghost sm cn-reveal', onclick: giveUpCn }, 'Give up');
    const cnStage = h('div', { class: 'cx-stage-cn' }, board.el, h('div', { class: 'cn-tools' }, cnShuffle, cnClear, cnGiveUp));

    // ----- helpers
    const known = (cell) => given.has(cell) || r.clues.includes(cell) || r.found.some((i) => entries[i].cells.includes(cell));
    const isFound = (cell) => r.found.some((i) => entries[i].cells.includes(cell));
    function renderGrid(fresh = []) {
      const done = r.stage !== 'grid';
      for (const [cell, el] of cellEls) {
        const show = known(cell) || done;
        el.firstChild.textContent = show ? letterAt.get(cell).toUpperCase() : '';
        el.classList.toggle('given', (given.has(cell) || r.clues.includes(cell)) && !isFound(cell));
        el.classList.toggle('found', isFound(cell));
        el.classList.toggle('missed', done && !known(cell));
      }
      // Newly found words fill in one square after another.
      fresh.forEach((cell, k) => {
        const el = cellEls.get(cell);
        if (reduceMotion() || !el.animate) return;
        el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 360, delay: k * 50, easing: EASE });
      });
    }
    function renderBar() {
      const grid = r.stage === 'grid';
      const left = grid ? r.left : r.cnLeft;
      const total = grid ? GRID_TIME : CN_TIME;
      timeText.textContent = grid ? fmtClock(left) : `0:${String(Math.ceil(left)).padStart(2, '0')}`;
      trackFill.style.transform = `scaleX(${Math.max(0, left / total)})`;
      bar.classList.toggle('low', left <= (grid ? 30 : 10));
      bar.hidden = r.stage === 'done' || r.stage === 'break';
      stageLabel.textContent = grid ? `${r.found.length} of ${entries.length} words` : 'Final conundrum: 30 seconds';
      const n = grid ? gridStars(Math.max(1, r.left)) : cnStars(Math.max(1, r.cnLeft));
      starsEl.replaceChildren(...[0, 1, 2].map((i) => h('i', { class: i < n ? 'on' : '' }, '★')));
    }
    function renderSel() {
      keys.forEach((el, k) => el.classList.toggle('on', sel.includes(k)));
      // The word builds above the wheel, each new letter popping in.
      const before = wordEl.querySelectorAll('span').length;
      wordEl.replaceChildren(...sel.map((k) => h('span', null, wheel[k].toUpperCase())));
      if (sel.length > before && !reduceMotion()) wordEl.lastChild?.animate?.([{ transform: 'translateY(6px) scale(0.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: EASE });
      wordEl.classList.toggle('empty', !sel.length);
      // a line through the chosen letters
      const pts = sel.map((k) => {
        const a = (-90 + (k * 360) / wheel.length) * (Math.PI / 180);
        return `${100 + 74 * Math.cos(a)},${100 + 74 * Math.sin(a)}`;
      });
      lineEl.setAttribute('points', pts.join(' '));
      delBtn.disabled = !sel.length;
      enterBtn.disabled = sel.length < 2;
      clueBtn.disabled = r.stage !== 'grid';
      giveUpBtn.hidden = r.stage !== 'grid';
      giveUpBtn.textContent = confirmGiveUp ? 'Sure?' : 'Give up';
      giveUpBtn.classList.toggle('armed', !!confirmGiveUp);
    }

    // ----- grid input: tap, drag across the wheel, or type
    let dragging = false;
    let moved = false;
    // While dragging, a letter only counts when the finger passes near its centre, so sweeping
    // from one letter to another doesn't pick up the letter in between.
    const keyAt = (x, y, strict) => {
      const el = document.elementFromPoint(x, y)?.closest?.('.cx-key');
      if (!el || !wheelEl.contains(el)) return -1;
      if (strict) {
        const b = el.getBoundingClientRect();
        if (Math.hypot(x - (b.left + b.width / 2), y - (b.top + b.height / 2)) > b.width * 0.34) return -1;
      }
      return +el.dataset.k;
    };
    wheelEl.addEventListener('pointerdown', (e) => {
      const k = keyAt(e.clientX, e.clientY);
      if (k < 0 || r.stage !== 'grid') return;
      e.preventDefault();
      wheelEl.setPointerCapture?.(e.pointerId);
      dragging = true;
      moved = false;
      if (sel.at(-1) === k) sel.pop(); // tap the last letter again to take it back
      else if (!sel.includes(k)) sel.push(k);
      renderSel();
    });
    wheelEl.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const k = keyAt(e.clientX, e.clientY, true);
      if (k < 0 || k === sel.at(-1)) return;
      if (k === sel.at(-2)) sel.pop();
      else if (!sel.includes(k)) sel.push(k);
      else return;
      moved = true;
      renderSel();
    });
    const lift = () => {
      if (!dragging) return;
      dragging = false;
      if (moved && sel.length > 1) submit(); // drag-and-release submits, like the real thing
    };
    wheelEl.addEventListener('pointerup', lift);
    wheelEl.addEventListener('pointercancel', lift);

    function shuffleWheel() {
      if (r.stage !== 'grid') return;
      for (let i = wheel.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [wheel[i], wheel[j]] = [wheel[j], wheel[i]];
      }
      sel = [];
      keys.forEach((el, k) => (el.textContent = wheel[k].toUpperCase()));
      if (!reduceMotion()) wheelEl.animate?.([{ transform: 'rotate(-50deg)', opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: EASE });
      renderSel();
    }
    function submit() {
      if (r.stage !== 'grid') return;
      const word = sel.map((k) => wheel[k]).join('');
      sel = [];
      renderSel();
      if (word.length < 3) return toast('Too short');
      const i = entries.findIndex((e) => e.w === word);
      if (i >= 0 && r.found.includes(i)) return toast('Already found');
      if (i >= 0) {
        const fresh = entries[i].cells.filter((cell) => !isFound(cell));
        r.found.push(i);
        autoComplete();
        toast(PRAISE[r.found.length % PRAISE.length]);
        renderGrid(fresh);
        ctx.save(r);
        if (r.found.length === entries.length) setTimeout(() => endGrid(true), 700);
        renderBar();
        return;
      }
      wordEl.textContent = word.toUpperCase();
      wordEl.classList.remove('empty', 'shake');
      void wordEl.offsetWidth;
      wordEl.classList.add('shake');
      toast(p.dict.has(word) ? 'Good word, but it’s not in this grid' : 'Not in our word list');
    }
    // Words whose every square is now filled count as found.
    function autoComplete() {
      let more = true;
      while (more) {
        more = false;
        entries.forEach((e, i) => {
          if (!r.found.includes(i) && e.cells.every(known)) {
            r.found.push(i);
            more = true;
          }
        });
      }
    }
    function clue() {
      if (r.stage !== 'grid') return;
      const open = entries.map((e, i) => ({ e, i, unknown: e.cells.filter((c) => !known(c)) })).filter((x) => !r.found.includes(x.i) && x.unknown.length);
      if (!open.length) return;
      open.sort((a, b) => a.unknown.length - b.unknown.length);
      const cell = open[0].unknown[0];
      r.clues.push(cell);
      r.left = Math.max(0, r.left - CLUE_COST);
      autoComplete();
      renderGrid([cell]);
      renderBar();
      ctx.save(r);
      toast('Clue: 15 seconds off the clock');
      if (r.found.length === entries.length) setTimeout(() => endGrid(true), 600);
      else if (r.left <= 0) endGrid(false);
    }
    function giveUpGrid() {
      if (r.stage !== 'grid') return;
      if (!confirmGiveUp) {
        confirmGiveUp = setTimeout(() => { confirmGiveUp = 0; renderSel(); }, 3000);
        return renderSel();
      }
      clearTimeout(confirmGiveUp);
      confirmGiveUp = 0;
      endGrid(false);
    }
    function endGrid(complete) {
      if (r.stage !== 'grid') return;
      stopClock();
      r.gridStars = complete ? gridStars(r.left) : 0;
      r.gridComplete = complete;
      r.stage = 'break';
      ctx.save(r);
      renderGrid();
      if (complete && r.gridStars === 3) confetti(['#3D55B8', '#F3C14B', '#FFFFFF']);
      setTimeout(() => ctx.alive() && show(), complete ? 500 : 900);
    }

    // ----- between the stages
    function breakCard() {
      const msg = r.gridComplete ? `Grid done with ${fmtClock(r.left)} to spare.` : 'Out of time on the grid; the answers are shown.';
      return h('div', { class: 'cx-break' },
        h('div', { class: 'cx-break-stars' }, starText(r.gridStars)),
        h('p', { class: 'cx-break-msg' }, msg),
        h('div', { class: 'cx-break-next' }, h('strong', null, 'Final conundrum'), h('span', null, 'Seven letters, thirty seconds. ★★★ if you solve it with 20 seconds left.')),
        h('button', { class: 'btn primary big', onclick: startCn }, 'Start the clock'),
        h('details', { class: 'cx-peek' }, h('summary', null, 'See the grid'), gridBox));
    }
    function startCn() {
      r.stage = 'cn';
      r.cnLeft = CN_TIME;
      ctx.save(r);
      show();
    }
    function giveUpCn() {
      if (r.stage !== 'cn') return;
      if (!confirmGiveUp) {
        confirmGiveUp = setTimeout(() => { confirmGiveUp = 0; renderCnTools(); }, 3000);
        return renderCnTools();
      }
      clearTimeout(confirmGiveUp);
      confirmGiveUp = 0;
      endConundrum(false);
    }
    function renderCnTools() {
      const open = board.open;
      cnShuffle.disabled = !open;
      cnClear.disabled = !board.canClear;
      cnGiveUp.disabled = !open;
      cnGiveUp.textContent = confirmGiveUp ? 'Sure?' : 'Give up';
      cnGiveUp.classList.toggle('armed', !!confirmGiveUp);
    }
    function endConundrum(solved) {
      if (r.stage !== 'cn') return;
      stopClock();
      if (!solved) board.reveal();
      r.cnStars = solved ? cnStars(r.cnLeft) : 0;
      r.stage = 'done';
      r.stars = (r.gridStars || 0) + r.cnStars;
      r.medal = medalOf(r.stars);
      r.win = r.medal !== 'none';
      if (solved) toast(r.cnStars === 3 ? 'Lightning!' : 'Got it!');
      if (r.medal === 'gold') setTimeout(() => confetti(['#E6B422', '#F3D27A', '#3D55B8', '#FFFFFF']), 400);
      ctx.finish(r, {
        headline: r.medal === 'none' ? 'No medal this time' : `${MEDALS[r.medal]}!`,
        sub: `Grid ${starText(r.gridStars)} · Conundrum ${starText(r.cnStars)}`,
        shareText: shareText(),
        delay: 1200,
      });
      setTimeout(() => ctx.alive() && show(), 900);
    }
    function shareText() {
      const icon = { gold: '🥇', silver: '🥈', bronze: '🥉', none: '🧩' }[r.medal];
      return `Crossings No. ${puzzleNo(ctx.date)} ${icon} ${MEDALS[r.medal]}\nGrid ${starText(r.gridStars)} · Conundrum ${starText(r.cnStars)}`;
    }
    function doneView() {
      if (legacy) {
        return h('div', { class: 'cx-done' },
          h('div', { class: `cx-medal ${r.medal}` }, h('span', null, MEDALS[r.medal])),
          h('div', { class: 'cx-done-stars' }, h('span', null, 'Grid ', h('b', null, starText(r.gridStars || 0))), h('span', null, 'Conundrum ', h('b', null, starText(r.cnStars || 0)))),
          h('p', { class: 'fine' }, 'You played an earlier version of this grid. It has since been redesigned with more words to find.'));
      }
      return h('div', { class: 'cx-done' },
        h('div', { class: `cx-medal ${r.medal}` }, h('span', null, MEDALS[r.medal])),
        h('div', { class: 'cx-done-stars' }, h('span', null, 'Grid ', h('b', null, starText(r.gridStars || 0))), h('span', null, 'Conundrum ', h('b', null, starText(r.cnStars || 0)))),
        gridBox,
        h('div', { class: 'cx-done-cn' }, h('small', null, 'Final conundrum'), board.el));
    }

    // ----- clocks: run only while the app is in view
    let timer = null;
    function tick() {
      if (r.stage === 'grid') {
        r.left = Math.max(0, r.left - 1);
        if (r.left <= 0) endGrid(false);
      } else if (r.stage === 'cn') {
        r.cnLeft = Math.max(0, r.cnLeft - 1);
        if (r.cnLeft <= 0) {
          toast('Time’s up!');
          endConundrum(false);
        }
      }
      renderBar();
      ctx.save(r);
    }
    const startClock = () => { if (!timer && (r.stage === 'grid' || r.stage === 'cn') && !document.hidden) timer = setInterval(tick, 1000); };
    const stopClock = () => { clearInterval(timer); timer = null; };
    const vis = () => (document.hidden ? stopClock() : startClock());
    document.addEventListener('visibilitychange', vis);

    // ----- sizing: the grid takes whatever room the wheel leaves
    function fit() {
      if (!gridBox.isConnected || !gridBox.clientWidth) return;
      const w = gridBox.clientWidth;
      const hgt = r.stage === 'grid' ? gridBox.clientHeight : w;
      const size = Math.floor(Math.max(18, Math.min(46, (w - (p.W - 1) * 2) / p.W, (hgt - (p.H - 1) * 2) / p.H)));
      gridEl.style.setProperty('--cs', `${size}px`);
    }
    const ro = new ResizeObserver(fit);
    ro.observe(ctx.root);

    // ----- which stage is showing
    function show() {
      bar.hidden = false;
      if (r.stage === 'grid') {
        body.replaceChildren(gridStage);
        if (gridBox.parentNode !== gridStage) gridStage.prepend(gridBox);
        gridStage.classList.remove('static');
      } else if (r.stage === 'break') body.replaceChildren(breakCard());
      else if (r.stage === 'cn') body.replaceChildren(cnStage);
      else body.replaceChildren(doneView());
      renderGrid();
      renderSel();
      renderBar();
      renderCnTools();
      requestAnimationFrame(fit);
      fit();
      if (r.stage !== 'grid') fadeIn(body.firstChild, { dy: 14, duration: 360 });
      startClock();
    }

    const off = onPhysicalKeys((k) => {
      if (r.stage === 'cn') {
        if (k === 'back') return board.back();
        if (/^[a-z]$/.test(k)) return board.type(k);
        return false;
      }
      if (r.stage !== 'grid') return false;
      if (k === 'enter') return submit();
      if (k === 'back') {
        sel.pop();
        return renderSel();
      }
      if (/^[a-z]$/.test(k)) {
        const i = wheel.findIndex((ch, idx) => ch === k && !sel.includes(idx));
        if (i < 0) return false;
        sel.push(i);
        return renderSel();
      }
      return false;
    }, ctx.alive);

    show();
    return () => {
      stopClock();
      off();
      ro.disconnect();
      document.removeEventListener('visibilitychange', vis);
    };
  },
};

function svgEl(tag, attrs = {}, ...kids) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids);
  return el;
}
