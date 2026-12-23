// Skills: the "why" notes gathered by technique, with recipes to practise each one.
import { html, raw, state, plural } from '../core.js';
import { RECIPES, SKILLS, WHYS, recipe } from '../data.js';
import { card, icon, thumb } from '../ui.js';

const uses = (key) => RECIPES.filter((r) => r.skills?.has(key));
const cooked = (r) => (state.cooked[r.id]?.length ? 1 : 0);

const skillTile = (key) => {
  const s = SKILLS[key];
  const r = recipe(s.cover);
  const n = uses(key).filter(cooked).length;
  return html`<a class="tile" href="#/skills/${key}" style="--bg:${r.colour[1]}" data-tone="${r.dark ? 'dark' : 'light'}"><h3>${s.short}</h3>${n ? html`<span class="done">${icon('check')} ${n}</span>` : ''}<img src="${thumb(r.id)}" alt="" loading="lazy" width="400" height="500" /></a>`;
};
export const skillTiles = (keys = Object.keys(SKILLS)) => html`<div class="tiles">${keys.map(skillTile)}</div>`;

function all() {
  return {
    tab: 'home',
    title: 'Skills',
    back: true,
    body: html`<div class="skills under-nav"><h1 class="page-title">Skills</h1><p class="intro">Learn one of these and every recipe that uses it gets better.</p>${skillTiles()}</div>`,
  };
}

export default function skills(params, key) {
  if (!key) return all();
  const s = SKILLS[key];
  if (!s) return { title: 'Skills', go: '#/skills' };
  const r = recipe(s.cover);
  // Easiest first, with anything they've already cooked after the new ones.
  const list = uses(key).sort((a, b) => cooked(a) - cooked(b) || a.skill - b.skill || a.time - b.time);
  const done = list.filter(cooked).length;
  return {
    tab: 'home',
    title: s.name,
    back: true,
    tint: r.colour[0],
    body: html`<div class="skills">
      <header class="set-head" style="--bg:${r.colour[1]};--top:${r.colour[0]}" data-tone="${r.dark ? 'dark' : 'light'}"><img src="${thumb(r.id)}" alt="" /><div><h1>${s.name}</h1><p>${s.line}</p></div></header>
      <section class="tip how"><h2>How to get it right</h2><ol>${s.how.map((x) => html`<li>${x}</li>`)}</ol></section>
      <section class="science"><h2>Why it works</h2>${s.notes.map((w, i) => html`<details class="why"${i === 0 ? raw(' open') : ''}><summary>${WHYS[w][0]}</summary><p>${WHYS[w][1]}</p></details>`)}</section>
      <header class="row-head"><h2>Practise it</h2><span class="note">${done ? `${done} of ${list.length} cooked` : plural(list.length, 'recipe')}</span></header>
      <div class="grid">${list.map((x) => card(x, cooked(x) ? { meta: html`<b class="did">${icon('check')} Cooked</b>` } : {}))}</div></div>`,
  };
}
