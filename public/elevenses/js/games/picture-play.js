// The play screen shared by the picture-puzzle games (Rebus and Iconic): a run of picture cards,
// each answered by typing into letter boxes, with a letter hint, give up, and a review at the end.
import { h, toast, puzzleNo, confetti, ICON, onPhysicalKeys, fadeIn, keyboard, fmtClock, flush } from '../core.js';
import { parseScene, renderScene, fitScene } from './rebus-scene.js';

export const lettersOf = (a) => a.replace(/[^a-z]/g, '');
/** Crossword-style word lengths, e.g. "mind over matter" → "4,4,6", "half-hearted" → "4-7". */
export const enumeration = (a) => a.split(' ').map((w) => w.split('-').map((p) => p.length).join('-')).join(',');
export const solvedCount = (r) => (r?.p || []).filter((x) => x.state === 'solved').length;
export const cleanCount = (r) => (r?.p || []).filter((x) => x.state === 'solved' && !x.k?.length).length;
/** For the anonymous counts: started (st), any help used (help), and how each clue ended:
 *  c3 = clue 3 solved without help, h3 = solved after a Letter, g3 = gave up. */
export function milestones(r) {
  if (!r?.p) return [];
  const out = ['st'];
  if (r.p.some((x) => x.k?.length || x.state === 'revealed')) out.push('help');
  r.p.forEach((x, i) => x.state && out.push(`${x.state === 'revealed' ? 'g' : x.k?.length ? 'h' : 'c'}${i + 1}`));
  return out;
}

/** A scene drawn at a fixed size, for help text. */
export function sceneFor(src, size = 22) {
  const el = renderScene(parseScene(src));
  el.style.fontSize = `${size}px`;
  return el;
}

/**
 * Mount the game.
 * cfg: {
 *   name, list: [{answer, scene, tier}], group (dots per cluster), levels (tier labels), praise[],
 *   titleOf(score), metaFor(item) → extra meta nodes, header (node above the dots, optional),
 *   bandFor(item) → nodes shown large in a tinted band between the arrows, above the meta line (optional; Rebus's category),
 *   confetti (colours), shareRows (squares per line), shareHead(r) → first line, reviewNote, reviewCols,
 *   recExtra (fields stored on a new day's record), cardBase / miniBase (picture size as a share of card width),
 *   timer (true: a clock in the header counts up while playing, with no time limit)
 * }
 */
export function mountPicturePuzzles(ctx, cfg) {
  const list = cfg.list;
  const COUNT = list.length;
  const sig = list.map((x) => x.answer).join('|');
  // The puzzle bank can grow; a day saved against a different set keeps its score if finished.
  const stale = ctx.rec && ctx.rec.sig !== sig;
  const r = stale && ctx.rec.done ? ctx.rec : !stale && ctx.rec ? ctx.rec : { v: 1, sig, ...cfg.recExtra, p: list.map((x) => ({ e: '.'.repeat(lettersOf(x.answer).length), k: [] })) };
  let cur = !r.done && !stale ? Math.max(0, r.p.findIndex((x) => !x.state)) : 0;
  let caret = 0; // which box the next letter goes in
  let confirmGiveUp = 0;
  // A day started before the timer existed has no honest time, so it isn't shown.
  if (cfg.timer && ctx.rec && !ctx.rec.done && ctx.rec.elapsed == null && r === ctx.rec) r.untimed = true;
  const timed = (x = r) => cfg.timer && !x.untimed && x.elapsed != null;

  const dots = h('div', { class: 'rb-dots', role: 'tablist', 'aria-label': 'Puzzles' });
  const prevBtn = h('button', { class: 'rb-nav', 'aria-label': 'Previous puzzle', html: chevron(-1), onclick: () => move((cur + COUNT - 1) % COUNT, -1) });
  const nextBtn = h('button', { class: 'rb-nav', 'aria-label': 'Next puzzle', html: chevron(1), onclick: () => move((cur + 1) % COUNT, 1) });
  const metaText = h('div', { class: 'rb-meta-text' });
  const bandTop = cfg.bandFor ? h('div', { class: 'rb-band-top' }) : null;
  const band = bandTop ? h('div', { class: 'rb-band' }, bandTop, metaText) : null;
  const meta = h('div', { class: 'rb-meta' }, prevBtn, band || metaText, nextBtn);
  const card = h('div', { class: 'rb-card rb-main' });
  const badge = h('div', { class: 'rb-badge' });
  const boxes = h('div', { class: 'rb-boxes', role: 'group', 'aria-label': 'Answer' });
  const hintBtn = h('button', { class: 'rb-pill', onclick: hint });
  const giveBtn = h('button', { class: 'rb-pill rb-give', onclick: giveUp });
  const tools = h('div', { class: 'rb-tools' }, hintBtn, giveBtn);
  const kb = keyboard(onKey, { enter: false });
  const play = h('div', { class: 'rb-play' }, meta, h('div', { class: 'rb-cardbox' }, card, badge), boxes, tools);
  const summaryEl = h('div', { class: 'rb-summary' });
  const wrap = h('div', { class: `rb-wrap ${cfg.cls || ''}` }, cfg.header || null, dots, play, summaryEl);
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
    if (sceneEl && card.isConnected) fitScene(sceneEl, card, { base: cfg.cardBase || 0.15 });
    sizeBoxes();
  }
  // Answer boxes: as big as fits (up to 40px), but small enough that a long answer wraps onto few
  // rows and leaves room for the picture and keyboard on a small phone.
  function sizeBoxes() {
    const words = list[cur].answer.split(' ').map((w) => ({ n: w.replace(/-/g, '').length, hy: (w.match(/-/g) || []).length }));
    const W = boxes.clientWidth || 340;
    const budget = Math.max(80, Math.min(150, innerHeight * 0.2 - 15)); // px of height for all the rows
    const widthOf = (w, s) => w.n * s + (w.n - 1 + w.hy * 2) * 3 + w.hy * 8;
    const rowsAt = (s) => {
      let rows = 1, x = 0;
      for (const w of words) {
        const ww = widthOf(w, s);
        if (ww > W) return Infinity;
        if (x && x + 14 + ww > W) { rows++; x = ww; } else x += (x ? 14 : 0) + ww;
      }
      return rows;
    };
    const longest = Math.max(...words.map((w) => w.n));
    let size = Math.max(16, Math.min(22, Math.floor((W - (longest - 1) * 3) / longest)));
    for (let s = 40; s > size; s--) {
      const rows = rowsAt(s);
      if (rows * s * 1.12 + (rows - 1) * 8 <= budget) { size = s; break; }
    }
    boxes.style.setProperty('--bs', `${size}px`);
  }
  function renderDots() {
    dots.replaceChildren(
      ...list.map((_, i) => {
        const s = r.p[i];
        const cls = s.state === 'solved' ? (s.k.length ? 'hinted' : 'solved') : s.state === 'revealed' ? 'revealed' : '';
        return h('button', {
          class: `rb-dot ${cls} ${i === cur ? 'cur' : ''} ${i % cfg.group === 0 && i ? 'gap' : ''}`,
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
      h('span', { class: `rb-level t${x.tier}` }, cfg.levels[x.tier] || ''),
      ...[].concat(cfg.metaFor(x)),
    );
    if (bandTop && bandTop.dataset.for !== String(cur)) {
      bandTop.dataset.for = cur;
      bandTop.replaceChildren(...[].concat(cfg.bandFor(x)));
    }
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
      toast(s.k.length ? 'Solved!' : cfg.praise[cur % cfg.praise.length]);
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
    if (allSettled()) stopTimer();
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
    if (band) fadeIn(band, { dx: dir * 16, dy: 0, duration: 280 });
    fadeIn(card, { dx: dir * 30, dy: 0, duration: 320 });
    fadeIn(boxes, { dx: dir * 16, dy: 0, duration: 280 });
  }

  // ----- timer: counts up while the puzzles are on screen, pauses when the app is hidden or left.
  const clockEl = cfg.timer ? h('div', { class: 'rb-clock', role: 'timer', 'aria-label': 'Time' }) : null;
  if (clockEl) ctx.extraSlot?.replaceChildren(clockEl);
  if (cfg.timer && !r.untimed && !r.done) r.elapsed ||= 0;
  let timer = null;
  let lastTick = 0;
  const allSettled = () => r.p.every((x) => x.state);
  function drawClock() {
    if (!clockEl) return;
    clockEl.hidden = !timed();
    clockEl.innerHTML = `${ICON.time}<span>${fmtClock(r.elapsed || 0)}</span>`;
    clockEl.classList.toggle('done', !!r.done || allSettled());
  }
  // Only save once the day has really begun (something typed), so just looking doesn't count as playing.
  const keep = () => ctx.rec && ctx.save(r);
  function tick() {
    const now = performance.now();
    r.elapsed += (now - lastTick) / 1000;
    lastTick = now;
    if (Math.floor(r.elapsed) % 5 === 0) keep();
    drawClock();
  }
  function startTimer() {
    if (!timed() || r.done || timer || allSettled() || document.hidden) return;
    lastTick = performance.now();
    timer = setInterval(tick, 1000);
  }
  function stopTimer() {
    if (!timer) return;
    clearInterval(timer);
    timer = null;
    r.elapsed = Math.round(r.elapsed + (performance.now() - lastTick) / 1000);
    keep();
    drawClock();
  }
  const onVisibility = () => (document.hidden ? stopTimer() : startTimer());
  document.addEventListener('visibilitychange', onVisibility);
  // The app being closed or reloaded: keep the time so far.
  const onPageHide = () => {
    stopTimer();
    flush();
  };
  addEventListener('pagehide', onPageHide);

  // ----- finishing
  function shareText() {
    const sq = r.p.map((x) => (x.state === 'solved' ? (x.k.length ? '🟨' : '🟩') : '⬛'));
    const rows = [];
    for (let i = 0; i < sq.length; i += cfg.shareRows) rows.push(sq.slice(i, i + cfg.shareRows).join(''));
    return [`${cfg.shareHead ? cfg.shareHead(r) : `${cfg.name} No. ${puzzleNo(ctx.date)}`}: ${r.score}/${COUNT}${timed() ? ` in ${fmtClock(r.elapsed)} ⏱️` : ''}`, ...rows].join('\n');
  }
  function finish() {
    stopTimer();
    r.score = solvedCount(r);
    r.hintsUsed = r.p.reduce((a, x) => a + x.k.length, 0);
    r.clean = cleanCount(r);
    r.win = r.score > 0;
    if (r.score >= COUNT - 1) confetti(cfg.confetti);
    ctx.finish(r, {
      headline: r.score === COUNT && !r.hintsUsed ? 'Perfect!' : cfg.titleOf(r.score),
      sub: `${r.score} of ${COUNT} solved${timed() ? ` in ${fmtClock(r.elapsed)}` : ''}${r.hintsUsed ? `, ${r.clean} without help` : ''}.`,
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
    const head = h('div', { class: 'rb-final' }, h('div', { class: 'rb-big' }, r.score, h('small', null, `/${COUNT}`)), h('div', { class: 'rb-title' }, cfg.titleOf(r.score)),
      timed() ? h('div', { class: 'rb-time', html: `${ICON.time}<span>Time taken: <b>${fmtClock(r.elapsed)}</b></span>` }) : null);
    if (stale) return summaryEl.replaceChildren(head, h('p', { class: 'fine rb-legacy' }, 'This day’s puzzles have changed since you played it.'));
    const grid = h('div', { class: 'rb-review', style: { gridTemplateColumns: `repeat(${cfg.reviewCols || 3}, 1fr)` } });
    summaryEl.replaceChildren(head, h('p', { class: 'rb-review-note' }, cfg.reviewNote), grid);
    const cards = list.map((x, i) => {
      const s = r.p[i];
      const c = h('div', { class: 'rb-card rb-mini' });
      const sc = renderScene(parseScene(x.scene));
      c.append(sc);
      const state = s.state === 'solved' ? (s.k.length ? 'hinted' : 'solved') : 'revealed';
      grid.append(h('div', { class: `rb-review-item ${state}` }, c, h('div', { class: 'rb-ans' }, x.answer.toUpperCase())));
      return [sc, c];
    });
    requestAnimationFrame(() => cards.forEach(([sc, c]) => fitScene(sc, c, { base: cfg.miniBase || 0.15, pad: 0.08 })));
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
  drawClock();
  startTimer();
  return () => {
    stopTimer();
    document.removeEventListener('visibilitychange', onVisibility);
    removeEventListener('pagehide', onPageHide);
    off();
    ro.disconnect();
    clearTimeout(confirmGiveUp);
  };
}

function chevron(dir) {
  return `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg>`;
}
