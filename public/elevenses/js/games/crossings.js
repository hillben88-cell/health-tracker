// Crossings — fill a criss-cross grid with words spelled from one set of eight letters,
// against a five-minute clock, for up to three stars. (Days played before 22 Dec 2026 also had a
// seven-letter conundrum and a medal; those records still show their grid stars.)
import {
  h, dayData, wordSet, toast, statRow, distribution, streaks, puzzleNo, confetti, ICON, onPhysicalKeys, fmtClock,
  fadeIn, reduceMotion, EASE,
} from '../core.js';

const GRID_TIME = 300;
const CLUE_COST = 15;
const gridStars = (left) => (left >= 120 ? 3 : left >= 60 ? 2 : left > 0 ? 1 : 0);
const starsOf = (r) => r.gridStars || 0;
const HEADLINES = ['Out of time', 'Done in time!', 'Great work!', 'Perfect!'];
const starText = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
const PRAISE = ['Nice!', 'Lovely!', 'Great!', 'Spot on!', 'Cracking!'];

export default {
  id: 'crossings',
  name: 'Crossings',
  short: 'Crossings',
  blurb: 'Fill the word grid from one set of eight letters.',
  tagline: 'Every word comes from one set of eight letters. Fill the grid in five minutes for three stars.',
  color: 'var(--crossings)',
  tint: 'var(--crossings-tint)',
  perfectLabel: 'Three stars',
  perfect: (r) => starsOf(r) === 3,
  /** What keeps this game's own streak going (the overall daily streak counts any finished puzzle). */
  streakRule: (r) => r.done,
  outcome: (r) => (r.done ? [`g${starsOf(r)}`, ...(r.clues?.length ? ['clue'] : [])] : []),

  async load(date) {
    const [p, dict] = await Promise.all([dayData('crossings', date), wordSet('words.txt')]);
    return { ...p, dict };
  },

  summary(r, date) {
    if (!r) return 'Eight letters, one word grid';
    if (r.done) return `${starText(starsOf(r))} · ${starsOf(r)} of 3 stars`;
    return `${r.found?.length || 0} words found`;
  },
  statsSummary(records) {
    const all = Object.values(records).filter((r) => r.done);
    const s = streaks(records, (r) => r.done);
    return [[all.length, 'Played'], [all.filter((r) => starsOf(r) === 3).length, 'Three stars'], [s.current, 'Streak'], [s.max, 'Best streak']];
  },
  stats(records, date) {
    const all = Object.values(records).filter((r) => r.done);
    const s = streaks(records, (r) => r.done);
    const today = date && records[date];
    const n = (k) => all.filter((r) => starsOf(r) === k).length;
    return h(
      'div',
      null,
      statRow([[all.length, 'Played'], [n(3), 'Three stars'], [all.length ? (all.reduce((t, r) => t + starsOf(r), 0) / all.length).toFixed(1) : '–', 'Average stars']]),
      statRow([[s.current, 'Current streak'], [s.max, 'Max streak']]),
      h('h3', { class: 'sub-head' }, 'Stars'),
      distribution([3, 2, 1, 0].map((k) => [starText(k), n(k), today?.done && starsOf(today) === k])),
    );
  },
  help() {
    return [
      h('p', null, 'Every word in the grid is spelled from the eight letters, using each letter once at most. Some squares start filled in, so each word has only one answer.'),
      h('ul', null,
        h('li', null, 'Tap the letters one by one and press ', h('b', null, 'Enter'), '. You can type too.'),
        h('li', null, 'A word that fits goes into the grid, and its letters help you with the words that cross it. Words completed by crossing letters fill themselves in.'),
        h('li', null, h('b', null, 'Clue'), ' fills in a square, but costs 15 seconds.'),
      ),
      h('p', null, h('b', null, 'Stars: '), 'finish the grid with 2:00 left for ★★★, 1:00 left for ★★, or in time for ★.'),
      h('p', null, 'The clock pauses if you leave the app.'),
    ];
  },

  mount(ctx) {
    const p = ctx.data; // {l: wheel letters, W, H, g: [[word, r, c, 'a'|'d']], v: revealed cells, dict}
    // A game saved against an older grid keeps its stars if it was finished, and otherwise starts
    // again on the new one.
    const sig = p.g.map((x) => x[0]).join(',');
    const fresh = () => ({ v: 2, sig, stage: 'grid', found: [], clues: [], left: GRID_TIME });
    const stale = !!ctx.rec && ctx.rec.sig !== sig;
    const legacy = stale && !!ctx.rec.done;
    const r = !ctx.rec ? fresh() : stale ? (legacy ? ctx.rec : fresh()) : ctx.rec;
    // A game left between the old grid and conundrum stages is finished on its grid stars.
    if (!r.done && (r.stage === 'break' || r.stage === 'cn')) queueMicrotask(() => finishGame());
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
    // A low keypad of two rows of four letters, so the grid gets the height. Delete and Enter sit
    // small either side of the word being built; shuffle and clue are quiet links underneath.
    const keys = wheel.map((ch, k) => h('button', { class: 'cx-key', 'data-k': k, 'aria-label': ch.toUpperCase() }, ch.toUpperCase()));
    const wheelEl = h('div', { class: 'cx-pad' }, ...keys);
    const delBtn = h('button', { class: 'cx-icon', 'aria-label': 'Delete', title: 'Delete', html: ICON.backspace, onclick: () => { sel.pop(); renderSel(); } });
    const enterBtn = h('button', { class: 'cx-pill cx-enter', onclick: () => submit() }, 'Enter');
    const link = (label, html, onclick) => h('button', { class: 'cx-link', onclick, html: `${html}<span>${label}</span>` });
    const shuffleBtn = link('Shuffle', ICON.shuffle, shuffleWheel);
    const clueBtn = link('Clue (+15s)', ICON.bulb, clue);
    const wordRow = h('div', { class: 'cx-wordrow' }, delBtn, wordEl, enterBtn);
    const controls = h('div', { class: 'cx-controls' }, wordRow, wheelEl, h('div', { class: 'cx-links' }, shuffleBtn, clueBtn));
    const gridStage = h('div', { class: 'cx-stage-grid' }, gridBox, controls);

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
      const left = r.left;
      timeText.textContent = fmtClock(left);
      trackFill.style.transform = `scaleX(${Math.max(0, left / GRID_TIME)})`;
      bar.classList.toggle('low', left <= 30);
      bar.hidden = r.stage !== 'grid';
      stageLabel.textContent = `${r.found.length} of ${entries.length} words`;
      const n = gridStars(Math.max(1, r.left));
      starsEl.replaceChildren(...[0, 1, 2].map((i) => h('i', { class: i < n ? 'on' : '' }, '★')));
    }
    function renderSel() {
      keys.forEach((el, k) => el.classList.toggle('on', sel.includes(k)));
      // The word builds above the wheel, each new letter popping in.
      const before = wordEl.querySelectorAll('span').length;
      wordEl.replaceChildren(...sel.map((k) => h('span', null, wheel[k].toUpperCase())));
      if (sel.length > before && !reduceMotion()) wordEl.lastChild?.animate?.([{ transform: 'translateY(6px) scale(0.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: EASE });
      wordEl.classList.toggle('empty', !sel.length);
      delBtn.disabled = !sel.length;
      enterBtn.disabled = sel.length < 2;
      clueBtn.disabled = r.stage !== 'grid';
      giveUpBtn.hidden = r.stage !== 'grid';
      giveUpBtn.textContent = confirmGiveUp ? 'Sure?' : 'Give up';
      giveUpBtn.classList.toggle('armed', !!confirmGiveUp);
    }

    // ----- grid input: tap the keys (tap the last letter again to take it back), or type
    wheelEl.addEventListener('pointerdown', (e) => {
      const el = e.target.closest?.('.cx-key');
      if (!el || r.stage !== 'grid') return;
      e.preventDefault();
      const k = +el.dataset.k;
      if (sel.at(-1) === k) sel.pop();
      else if (!sel.includes(k)) {
        sel.push(k);
        try { navigator.vibrate?.(6); } catch { /* iPhones ignore it */ }
      } else return;
      renderSel();
    });

    function shuffleWheel() {
      if (r.stage !== 'grid') return;
      for (let i = wheel.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [wheel[i], wheel[j]] = [wheel[j], wheel[i]];
      }
      sel = [];
      keys.forEach((el, k) => (el.textContent = wheel[k].toUpperCase()));
      if (!reduceMotion()) keys.forEach((el, k) => el.animate?.([{ transform: 'scale(0.6)', opacity: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 260, delay: k * 25, easing: EASE }));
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
      if (complete && r.gridStars === 3) confetti(['#3D55B8', '#F3C14B', '#FFFFFF']);
      finishGame(complete ? 500 : 900);
    }
    function finishGame(delay = 0) {
      r.stage = 'done';
      r.stars = starsOf(r);
      r.win = r.stars > 0;
      renderGrid();
      ctx.finish(r, {
        headline: HEADLINES[r.stars],
        sub: r.gridComplete ? `Grid done with ${fmtClock(r.left)} to spare · ${starText(r.stars)}` : 'Out of time on the grid. The answers are shown.',
        shareText: shareText(),
        delay: delay + 700,
      });
      setTimeout(() => ctx.alive() && show(), delay);
    }
    function shareText() {
      return `Crossings No. ${puzzleNo(ctx.date)} ${starText(starsOf(r))}\n${r.found.length} of ${entries.length} words${r.gridComplete ? ` · ${fmtClock(r.left)} to spare` : ''}`;
    }
    function doneView() {
      const n = starsOf(r);
      return h('div', { class: 'cx-done' },
        h('div', { class: 'cx-result', 'aria-label': `${n} of 3 stars` }, [0, 1, 2].map((i) => h('i', { class: i < n ? 'on' : '', style: { '--d': `${i * 120}ms` } }, '★'))),
        h('p', { class: 'cx-result-msg' }, HEADLINES[n]),
        legacy ? h('p', { class: 'fine' }, 'You played an earlier version of this grid. It has since been redesigned with more words to find.') : gridBox);
    }

    // ----- clocks: run only while the app is in view
    let timer = null;
    function tick() {
      if (r.stage === 'grid') {
        r.left = Math.max(0, r.left - 1);
        if (r.left <= 0) endGrid(false);
      }
      renderBar();
      ctx.save(r);
    }
    const startClock = () => { if (!timer && r.stage === 'grid' && !document.hidden) timer = setInterval(tick, 1000); };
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
      } else body.replaceChildren(doneView());
      renderGrid();
      renderSel();
      renderBar();
      requestAnimationFrame(fit);
      fit();
      if (r.stage !== 'grid') fadeIn(body.firstChild, { dy: 14, duration: 360 });
      startClock();
    }

    const off = onPhysicalKeys((k) => {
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
