// The folded nutrition table on a recipe. The macros sit at the top of the page; everything else, and the energy most of
// all, waits here until someone goes looking for it. Settings can hide the energy altogether.
import { html, state } from './core.js';
import { MICROS, plentyOf } from './data.js';

const round = (v, unit) => (unit === 'g' ? (v < 10 ? Number(v.toFixed(1)) : Math.round(v)) : v < 10 ? Number(v.toFixed(1)) : Math.round(v));
/** [name, '12g', share of a day or null] for everything that's known about a portion, or about however many portions. */
export function facts(r, portions = 1) {
  const times = (v) => (v == null ? v : v * portions);
  const [, protein, carbs, fat, fibre] = r.n.map(times);
  const m = r.m?.map(times);
  const [saturates, sugars, salt] = m ?? [];
  const g = (v) => (v == null ? null : `${round(v, 'g')}g`);
  const main = [['Protein', g(protein)], ['Carbohydrate', g(carbs)], ['of which sugars', g(sugars)], ['Fat', g(fat)], ['of which saturates', g(saturates)], ['Fibre', g(fibre)], ['Salt', g(salt)]].filter(([, v]) => v != null);
  const micro = m ? MICROS.map(([name, unit, day], i) => [name, `${round(m[i], unit)}${unit}`, day && m[i] / day]).filter(([, , share]) => share != null) : [];
  return { main, micro };
}
export function nutritionHtml(r) {
  if (!r.n) return '';
  const { main, micro } = facts(r);
  const best = plentyOf(r);
  return html`<details class="nutrition"><summary><h2>Nutrition</h2>${best ? html`<span>Plenty of ${best}</span>` : html`<span>What’s in a portion</span>`}</summary>
    <div class="tables"><table><caption>In one portion</caption><tbody>${main.map(([name, v]) => html`<tr class="${name.startsWith('of') ? 'sub' : ''}"><th scope="row">${name}</th><td>${v}</td></tr>`)}</tbody></table>
    ${micro.length ? html`<table><caption>Vitamins and minerals <small>and how much of a day’s worth that is</small></caption><tbody>${micro.map(([name, v, share]) => html`<tr><th scope="row">${name}</th><td>${v}</td><td>${Math.round(share * 100)}%</td></tr>`)}</tbody></table>` : ''}</div>
    <p class="note">${r.mine ? 'These are the figures you put in.' : r.label ? `These are ${r.label} own figures. They change a little with the flavour.` : 'Worked out from the ingredients, with the optional ones in, so take it as a good estimate. It leaves out salt you add to taste, and cooking takes away a little vitamin C and folate.'}${r.n[0] && !state.settings.hideCalories ? ` Energy: about ${r.n[0]} kcal.` : ''}</p></details>`;
}
