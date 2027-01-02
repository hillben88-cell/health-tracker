// A scrambled-word board shared by Conundrum and Crossings' final conundrum: tap tiles (or type)
// to move them from the scramble row into the answer row; it checks itself when the row is full.
import { h, flip, reduceMotion, EASE, ICON } from '../core.js';

const byKey = (el) => el.dataset.key;

/**
 * st is the caller's saved state for this word and is updated in place:
 *   { placed: [tile indices in answer order], order: [scramble layout], locked: hinted letters, state: '' | 'solved' | 'revealed' }
 */
export function anagramBoard({ scramble, answer, st, onChange = () => {}, onSolved = () => {}, onWrong = () => {} }) {
  const n = answer.length;
  st.placed ||= [];
  st.order ||= [...Array(n).keys()];
  st.locked ||= 0;
  st.state ||= '';
  let busy = false;
  let enabled = true;

  const scrambleRow = h('div', { class: 'cn-row cn-scramble', 'aria-label': 'Scrambled letters' });
  const answerRow = h('div', { class: 'cn-row cn-answer', 'aria-label': 'Your answer' });
  const el = h('div', { class: 'cn-board', style: { '--n': n } }, scrambleRow, h('div', { class: 'cn-arrow', html: ICON.chevR }), answerRow);

  const word = () => st.placed.map((ti) => scramble[ti]).join('');
  /** The scramble's tiles that spell the answer, in order. */
  function answerTiles() {
    const used = new Set();
    return [...answer].map((ch) => {
      const ti = [...scramble].findIndex((c, i) => c === ch && !used.has(i));
      used.add(ti);
      return ti;
    });
  }
  // A finished word always shows the current answer, even if the puzzle's word has been changed since.
  if (st.state) st.placed = answerTiles();
  const tile = (ti, cls = '') =>
    h('button', { class: `cn-tile ${cls}`, 'data-key': ti, onclick: () => tap(ti), 'aria-label': scramble[ti].toUpperCase() }, scramble[ti].toUpperCase());

  function render() {
    scrambleRow.replaceChildren(...st.order.map((ti) => (st.placed.includes(ti) ? h('span', { class: 'cn-spot' }) : tile(ti))));
    const done = st.state === 'solved' ? 'right' : st.state === 'revealed' ? 'shown' : '';
    answerRow.replaceChildren(
      ...Array.from({ length: n }, (_, j) => (st.placed[j] != null ? tile(st.placed[j], `${j < st.locked ? 'locked' : ''} ${done}`) : h('span', { class: 'cn-slot' }))),
    );
  }
  // Every change glides the tiles between the rows.
  const update = (mutate, duration = 240) => flip(el, '.cn-tile', () => { mutate?.(); render(); }, { key: byKey, duration });
  const open = () => enabled && !busy && !st.state;

  function tap(ti) {
    if (!open()) return;
    const at = st.placed.indexOf(ti);
    if (at >= 0) {
      if (at < st.locked) return; // hinted letters stay put
      update(() => st.placed.splice(at, 1));
    } else {
      if (st.placed.length >= n) return;
      update(() => st.placed.push(ti));
    }
    onChange();
    if (st.placed.length === n) check();
  }
  function type(ch) {
    if (!open()) return false;
    const ti = st.order.find((i) => scramble[i] === ch && !st.placed.includes(i));
    if (ti === undefined) return false;
    tap(ti);
    return true;
  }
  function back() {
    if (!open() || st.placed.length <= st.locked) return;
    update(() => st.placed.pop());
    onChange();
  }
  function clear() {
    if (!open()) return;
    update(() => st.placed.splice(st.locked));
    onChange();
  }
  function shuffle() {
    if (!open()) return;
    update(() => {
      const o = st.order;
      for (let i = o.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [o[i], o[j]] = [o[j], o[i]];
      }
    }, 380);
    onChange();
  }
  /** Lock in the next letter of the answer; anything else placed goes back. */
  function hint() {
    if (!open() || st.locked >= n - 1) return false;
    st.locked++;
    update(() => (st.placed = answerTiles().slice(0, st.locked)), 320);
    onChange();
    return true;
  }
  function reveal(state = 'revealed') {
    if (st.state) return;
    st.state = state;
    update(() => (st.placed = answerTiles()), 420);
    onChange();
  }
  function check() {
    if (word() !== answer) {
      busy = true;
      setTimeout(() => {
        answerRow.classList.remove('shake');
        void answerRow.offsetWidth;
        answerRow.classList.add('shake');
        busy = false;
        onWrong();
        onChange(); // buttons were greyed out while checking
      }, 260);
      return;
    }
    st.state = 'solved';
    busy = true;
    setTimeout(() => {
      busy = false;
      render();
      celebrate();
      onChange();
      onSolved();
    }, 260);
  }
  // The answer's tiles turn over one after another as they go green.
  function celebrate() {
    if (reduceMotion()) return;
    [...answerRow.querySelectorAll('.cn-tile')].forEach((t, j) =>
      t.animate?.([{ transform: 'perspective(400px) rotateX(0)' }, { transform: 'perspective(400px) rotateX(-180deg) scale(1.06)', offset: 0.5 }, { transform: 'perspective(400px) rotateX(-360deg)' }], { duration: 520, delay: j * 55, easing: EASE }),
    );
  }

  render();
  return {
    el, render, tap, type, back, clear, shuffle, hint, reveal,
    setEnabled(v) { enabled = v; },
    get canClear() { return open() && st.placed.length > st.locked; },
    get open() { return open(); },
  };
}
