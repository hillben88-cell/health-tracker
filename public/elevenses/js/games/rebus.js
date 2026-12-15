// Rebus — nine picture-word puzzles (dingbats) a day, easiest first. Each one is a phrase, title or
// word drawn with letters, positions, colours and pictures; type the answer into the boxes.
import { h, dayData, fetchJSON, toast, statRow, distribution, streaks, puzzleNo, confetti, ICON, onPhysicalKeys, fadeIn, keyboard } from '../core.js';
import { parseScene, renderScene, fitScene } from './rebus-scene.js';

const COUNT = 9;
const LEVELS = ['Easy', 'Medium', 'Hard'];
const TITLES = [[9, 'Seen It All'], [7, 'Lateral Thinker'], [5, 'Sharp-Eyed'], [3, 'Getting the Picture'], [0, 'Head Scratcher']];
const titleOf = (n) => TITLES.find(([min]) => n >= min)[1];
const PRAISE = ['Got it!', 'Spot on!', 'Nicely seen!', 'Lovely!', 'Clever!', 'Yes!', 'Brilliant!', 'Sharp!', 'Superb!'];

const lettersOf = (a) => a.replace(/[^a-z]/g, '');
/** Crossword-style word lengths, e.g. "mind over matter" → "4,4,6", "half-hearted" → "4-7". */
const enumeration = (a) => a.split(' ').map((w) => w.split('-').map((p) => p.length).join('-')).join(',');
const solvedCount = (r) => (r?.p || []).filter((x) => x.state === 'solved').length;
const cleanCount = (r) => (r?.p || []).filter((x) => x.state === 'solved' && !x.k?.length).length;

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

  async load(date) {
    const [day, bank] = await Promise.all([dayData('rebus', date), fetchJSON('data/rebus/bank.json')]);
    return day.map((id) => {
      const [cat, answer, scene, tier] = bank.q[id];
      return { id, cat: bank.c[cat], answer, scene, tier };
    });
  },

  summary(r) {
    if (!r) return 'Nine picture puzzles';
    if (r.done) return `${r.score}/9 · ${titleOf(r.score)}`;
    return `${solvedCount(r)} of 9 solved`;
  },
  statsSummary(records) {
    const all = Object.values(records).filter((r) => r.done);
    const s = streaks(records, (r) => r.done);
    return [[all.length, 'Played'], [all.length ? (all.reduce((n, r) => n + r.score, 0) / all.length).toFixed(1) : '–', 'Average'], [s.current, 'Streak']];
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
      distribution([9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map((n) => [n, all.filter((r) => r.score === n).length, today?.done && today.score === n])),
      h('p', { class: 'fine' }, 'Your streak counts the days you finish all nine on the day.'),
    );
  },
  help() {
    return [
      h('p', null, 'Nine dingbats a day: each picture hides a phrase, a saying, a title, a place or a word. Three easy, three medium, three hard.'),
      h('div', { class: 'rb-help-ex' }, h('div', { class: 'rb-card rb-help-card' }, sceneFor('MIND / --- / MATTER')), h('p', null, h('b', null, 'MIND OVER MATTER'), ' (4,4,6): ', 'the word ', h('i', null, 'mind'), ' sits over the word ', h('i', null, 'matter'), '.')),
      h('ul', null,
        h('li', null, 'Look at where the words sit, how big they are, their colours, which way round they are, and what’s missing.'),
        h('li', null, 'The numbers show the letters in each word of the answer. Type it in; it’s checked when every box is full.'),
        h('li', null, h('b', null, 'Letter'), ' fills in a letter for you. ', h('b', null, 'Give up'), ' shows the answer.'),
        h('li', null, 'Move between the nine with the numbers at the top, and come back any time.')),
      h('p', null, 'Solve all nine without help for a perfect day.'),
    ];
  },

  mount(ctx) {
    const list = ctx.data; // [{id, cat, answer, scene, tier}]
    const sig = list.map((x) => x.answer).join('|');
    // The puzzle bank can grow; a day saved against a different set keeps its score if finished.
    const stale = ctx.rec && ctx.rec.sig !== sig;
    const r = stale && ctx.rec.done ? ctx.rec : !stale && ctx.rec ? ctx.rec : { v: 1, sig, p: list.map((x) => ({ e: '.'.repeat(lettersOf(x.answer).length), k: [] })) };
    let cur = !r.done && !stale ? Math.max(0, r.p.findIndex((x) => !x.state)) : 0;
    let caret = 0; // which box the next letter goes in
    let confirmGiveUp = 0;

    const dots = h('div', { class: 'rb-dots', role: 'tablist', 'aria-label': 'Puzzles' });
    const prevBtn = h('button', { class: 'rb-nav', 'aria-label': 'Previous puzzle', html: chevron(-1), onclick: () => move((cur + COUNT - 1) % COUNT, -1) });
    const nextBtn = h('button', { class: 'rb-nav', 'aria-label': 'Next puzzle', html: chevron(1), onclick: () => move((cur + 1) % COUNT, 1) });
    const metaText = h('div', { class: 'rb-meta-text' });
    const meta = h('div', { class: 'rb-meta' }, prevBtn, metaText, nextBtn);
    const card = h('div', { class: 'rb-card rb-main' });
    const badge = h('div', { class: 'rb-badge' });
    const boxes = h('div', { class: 'rb-boxes', role: 'group', 'aria-label': 'Answer' });
    const hintBtn = h('button', { class: 'rb-pill', onclick: hint });
    const giveBtn = h('button', { class: 'rb-pill rb-give', onclick: giveUp });
    const tools = h('div', { class: 'rb-tools' }, hintBtn, giveBtn);
    const kb = keyboard(onKey, { enter: false });
    const play = h('div', { class: 'rb-play' }, meta, h('div', { class: 'rb-cardbox' }, card, badge), boxes, tools);
    const summaryEl = h('div', { class: 'rb-summary' });
    const wrap = h('div', { class: 'rb-wrap' }, dots, play, summaryEl);
    ctx.root.append(wrap, kb.el);

    const st = (k = cur) => r.p[k];
    const entry = (k = cur) => st(k).e.split('');
    const setEntry = (arr, k = cur) => (st(k).e = arr.join(''));
    const locked = (i, k = cur) => st(k).k.includes(i);
    const firstOpen = (k = cur) => {
      const e = entry(k);
      const i = e.findIndex((c, j) => c === '.' && !locked(j, k));
      return i < 0 ? Math.max(0, e.length - 1) : i;
    };
    const nextOpenPuzzle = (from) => {
      for (let d = 1; d <= COUNT; d++) if (!r.p[(from + d) % COUNT].state) return (from + d) % COUNT;
      return -1;
    };

    // ----- drawing
    let sceneEl = null;
    function drawCard() {
      sceneEl = renderScene(parseScene(list[cur].scene));
      card.replaceChildren(sceneEl);
      fit();
    }
    function fit() {
      if (sceneEl && card.isConnected) fitScene(sceneEl, card, { base: 0.15 });
      sizeBoxes();
    }
    function sizeBoxes() {
      const words = list[cur].answer.split(/[ -]/);
      const longest = Math.max(...words.map((w) => w.length));
      const W = boxes.clientWidth || 340;
      const size = Math.floor(Math.max(22, Math.min(40, (W - (longest - 1) * 4) / longest)));
      boxes.style.setProperty('--bs', `${size}px`);
    }
    function renderDots() {
      dots.replaceChildren(
        ...list.map((_, i) => {
          const s = r.p[i];
          const cls = s.state === 'solved' ? (s.k.length ? 'hinted' : 'solved') : s.state === 'revealed' ? 'revealed' : '';
          return h('button', {
            class: `rb-dot ${cls} ${i === cur ? 'cur' : ''} ${i % 3 === 0 && i ? 'gap' : ''}`,
            role: 'tab', 'aria-selected': i === cur ? 'true' : 'false', 'aria-label': `Puzzle ${i + 1}${s.state ? `, ${s.state}` : ''}`,
            onclick: () => i !== cur && move(i, i > cur ? 1 : -1),
          }, i + 1);
        }),
      );
    }
    function renderBoxes() {
      const s = st();
      const e = entry();
      const done = !!s.state;
      let n = 0;
      const groups = [];
      for (const word of list[cur].answer.split(' ')) {
        const g = h('div', { class: 'rb-word' });
        word.split('-').forEach((part, pi) => {
          if (pi) g.append(h('span', { class: 'rb-hyphen' }, '-'));
          for (let j = 0; j < part.length; j++) {
            const i = n++;
            g.append(h('button', {
              class: `rb-box ${e[i] !== '.' ? 'filled' : ''} ${locked(i) ? 'locked' : ''} ${!done && i === caret ? 'caret' : ''}`,
              'aria-label': `Letter ${i + 1}${e[i] !== '.' ? `: ${e[i]}` : ''}`,
              tabindex: -1,
              onclick: () => { if (!done && !locked(i)) { caret = i; renderBoxes(); } },
            }, e[i] === '.' ? '' : e[i].toUpperCase()));
          }
        });
        groups.push(g);
      }
      boxes.className = `rb-boxes ${s.state || ''} ${s.state === 'solved' && s.k.length ? 'hinted' : ''}`;
      boxes.replaceChildren(...groups);
    }
    function renderMeta() {
      const x = list[cur];
      metaText.replaceChildren(
        h('span', { class: 'rb-num' }, `${cur + 1} of ${COUNT}`),
        h('span', { class: `rb-level t${x.tier}` }, LEVELS[x.tier] || ''),
        h('span', { class: 'rb-cat' }, `${x.cat} (${enumeration(x.answer)})`),
      );
      const s = st();
      badge.className = `rb-badge ${s.state === 'solved' ? (s.k.length ? 'hinted' : 'solved') : s.state || ''}`;
      badge.innerHTML = s.state === 'solved' ? ICON.check || '✓' : s.state === 'revealed' ? '<span>Answer shown</span>' : '';
    }
    function renderTools() {
      const s = st();
      const open = !s.state && !r.done;
      hintBtn.innerHTML = `${ICON.bulb}<span>Letter${s.k.length ? ` · ${s.k.length}` : ''}</span>`;
      hintBtn.disabled = !open;
      giveBtn.textContent = confirmGiveUp ? 'Tap again to give up' : 'Give up';
      giveBtn.classList.toggle('armed', !!confirmGiveUp);
      giveBtn.disabled = !open;
      kb.el.classList.toggle('rb-kb-off', !open);
    }
    function render({ card: redrawCard = false } = {}) {
      renderDots();
      renderMeta();
      renderBoxes();
      renderTools();
      if (redrawCard) drawCard();
    }

    // ----- typing
    function onKey(k) {
      const s = st();
      if (r.done || s.state) return;
      const e = entry();
      if (k === 'back') {
        if (e[caret] !== '.' && !locked(caret)) e[caret] = '.';
        else {
          let i = caret - 1;
          while (i >= 0 && locked(i)) i--;
          if (i < 0) return;
          caret = i;
          e[i] = '.';
        }
        setEntry(e);
        ctx.save(r);
        return renderBoxes();
      }
      if (!/^[a-z]$/.test(k)) return;
      if (locked(caret)) caret = firstOpen();
      e[caret] = k;
      setEntry(e);
      // Next empty box after this one, else the next unlocked one, else stay put.
      let i = caret + 1;
      while (i < e.length && (locked(i) || e[i] !== '.')) i++;
      if (i >= e.length) {
        i = caret + 1;
        while (i < e.length && locked(i)) i++;
      }
      if (i < e.length) caret = i;
      ctx.save(r);
      renderBoxes();
      if (!e.includes('.')) check();
    }
    function check() {
      const s = st();
      if (s.e === lettersOf(list[cur].answer)) {
        s.state = 'solved';
        ctx.save(r);
        toast(s.k.length ? 'Solved!' : PRAISE[cur]);
        render();
        celebrate();
        return after();
      }
      s.tries = (s.tries || 0) + 1;
      ctx.save(r);
      boxes.classList.remove('shake');
      void boxes.offsetWidth;
      boxes.classList.add('shake');
      toast('Not quite');
    }
    function celebrate() {
      [...boxes.querySelectorAll('.rb-box')].forEach((b, i) => {
        b.style.animationDelay = `${i * 35}ms`;
        b.classList.add('pop');
      });
    }
    function hint() {
      const s = st();
      if (s.state || r.done) return;
      const ans = lettersOf(list[cur].answer);
      const e = entry();
      const i = e.findIndex((c, j) => c !== ans[j] && !locked(j));
      if (i < 0) return;
      e[i] = ans[i];
      s.k.push(i);
      setEntry(e);
      caret = firstOpen();
      ctx.save(r);
      render();
      const b = boxes.querySelectorAll('.rb-box')[i];
      b?.classList.add('pop');
      if (!e.includes('.')) check();
    }
    function giveUp() {
      const s = st();
      if (s.state || r.done) return;
      if (!confirmGiveUp) {
        confirmGiveUp = setTimeout(() => { confirmGiveUp = 0; renderTools(); }, 3000);
        return renderTools();
      }
      clearTimeout(confirmGiveUp);
      confirmGiveUp = 0;
      s.state = 'revealed';
      s.e = lettersOf(list[cur].answer);
      ctx.save(r);
      render();
      after();
    }
    // After a puzzle is settled: on to the next open one, or the end of the day.
    function after() {
      const k = cur;
      setTimeout(() => {
        if (!ctx.alive() || cur !== k) return;
        const n = nextOpenPuzzle(k);
        if (n >= 0) move(n, 1);
        else finish();
      }, 1300);
    }
    function move(k, dir) {
      if (k === cur || r.done) return;
      cur = k;
      caret = firstOpen();
      clearTimeout(confirmGiveUp);
      confirmGiveUp = 0;
      render({ card: true });
      fadeIn(card, { dx: dir * 30, dy: 0, duration: 320 });
      fadeIn(boxes, { dx: dir * 16, dy: 0, duration: 280 });
    }

    // ----- finishing
    function shareText() {
      const sq = r.p.map((x) => (x.state === 'solved' ? (x.k.length ? '🟨' : '🟩') : '⬛'));
      return `Rebus No. ${puzzleNo(ctx.date)}: ${r.score}/9\n${sq.slice(0, 3).join('')}\n${sq.slice(3, 6).join('')}\n${sq.slice(6).join('')}`;
    }
    function finish() {
      r.score = solvedCount(r);
      r.hintsUsed = r.p.reduce((a, x) => a + x.k.length, 0);
      r.clean = cleanCount(r);
      r.win = r.score > 0;
      if (r.score >= 8) confetti(['#B8336A', '#F3C14B', '#2A62D6', '#2E9A4B', '#FFFFFF']);
      ctx.finish(r, {
        headline: r.score === COUNT && !r.hintsUsed ? 'Perfect!' : titleOf(r.score),
        sub: `${r.score} of 9 solved${r.hintsUsed ? `, ${r.clean} without help` : ''}.`,
        shareText: shareText(),
        delay: 500,
      });
      renderSummary();
      fadeIn(summaryEl, { dy: 12, duration: 380 });
    }
    function renderSummary() {
      play.hidden = true;
      dots.hidden = true;
      kb.el.hidden = true;
      summaryEl.hidden = false;
      const head = h('div', { class: 'rb-final' }, h('div', { class: 'rb-big' }, r.score, h('small', null, '/9')), h('div', { class: 'rb-title' }, titleOf(r.score)));
      if (stale) return summaryEl.replaceChildren(head, h('p', { class: 'fine rb-legacy' }, 'This day’s puzzles have changed since you played it.'));
      const grid = h('div', { class: 'rb-review' });
      summaryEl.replaceChildren(head, h('p', { class: 'rb-review-note' }, 'Today’s nine'), grid);
      const cards = list.map((x, i) => {
        const s = r.p[i];
        const c = h('div', { class: 'rb-card rb-mini' });
        const sc = renderScene(parseScene(x.scene));
        c.append(sc);
        const state = s.state === 'solved' ? (s.k.length ? 'hinted' : 'solved') : 'revealed';
        grid.append(h('div', { class: `rb-review-item ${state}` }, c, h('div', { class: 'rb-ans' }, x.answer.toUpperCase())));
        return [sc, c];
      });
      requestAnimationFrame(() => cards.forEach(([sc, c]) => fitScene(sc, c, { base: 0.15, pad: 0.08 })));
    }

    const off = onPhysicalKeys((key) => {
      if (r.done) return false;
      if (key === 'ArrowRight') return move((cur + 1) % COUNT, 1);
      if (key === 'ArrowLeft') return move((cur + COUNT - 1) % COUNT, -1);
      if (key === 'back' || /^[a-z]$/.test(key)) return onKey(key);
      return false;
    }, ctx.alive);

    const ro = new ResizeObserver(() => fit());
    ro.observe(card);

    if (r.done) renderSummary();
    else {
      summaryEl.hidden = true;
      caret = firstOpen();
      render({ card: true });
      requestAnimationFrame(fit);
    }
    return () => {
      off();
      ro.disconnect();
      clearTimeout(confirmGiveUp);
    };
  },
};

function sceneFor(src) {
  const el = renderScene(parseScene(src));
  el.style.fontSize = '22px';
  return el;
}
function chevron(dir) {
  return `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg>`;
}
