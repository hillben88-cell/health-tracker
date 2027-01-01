// Settings. What they avoid goes wherever their account does. The rest stays on this device, so two people sharing a kitchen can each have it their own way.
import { html, raw, state, save } from '../core.js';
import { icon, greenHead, GREEN_PAGE } from '../ui.js';
import { ALLERGENS, avoided, matching, RECIPES } from '../data.js';
import { sayFoods, theirs } from '../avoid.js';
import { names } from '../table.js';
import { status, email } from '../sync.js';
import { on } from '../training.js';

const SWITCHES = [
  ['hideCalories', 'Hide calories', 'Takes them out of every recipe and anything you share. Protein, carbs, vitamins and the rest stay where they are.'],
  ['training', 'Plan around training', 'Mark days as rest, easy or big, and “Fill the gaps” chooses meals to suit. If you use Triline, switch on sharing there and your week appears by itself.'],
];

export default function settings() {
  const flip = ([key, name, line, is]) => html`<label class="flip"><span>${name}<small>${line}</small></span><input type="checkbox" role="switch" data-set="${key}" ${is ? raw('checked') : ''} /></label>`;
  const left = () => (avoided().length ? html`<b>${matching((r) => !r.mine).length} of ${RECIPES.filter((r) => !r.mine).length} recipes</b> suit you.${RECIPES.some((r) => r.mine) ? ' Dollop can’t check the ones you’ve added yourself.' : ''}` : 'Nothing chosen, so you’ll see everything.');
  const two = () => (names() ? html`${theirs().map((w) => html`<p class="note">${w.name} avoids ${sayFoods(w.keys)}, so Dollop won’t suggest that for meals you share.</p>`)}${flip(['tell', `Tell ${names()} what you avoid`, 'So that the meals you share suit everyone.', !state.table.quiet])}` : '');
  return {
    tab: 'saved',
    title: 'Settings',
    ...GREEN_PAGE,
    live: true,
    body: html`${greenHead('Settings', 'Make Dollop suit the way you eat.')}<div class="settings">
      <section class="avoids"><h2>Allergies and foods to avoid</h2><p class="note">Choose anything you, or someone you cook for, can’t have. Dollop leaves those recipes out, and warns you about any you’ve already saved or planned.</p>
        <div class="pills" role="group" aria-label="Foods to avoid">${Object.entries(ALLERGENS).map(([k, [name]]) => html`<button class="pill" data-avoid="${k}" aria-pressed="${state.avoid[k] ? 'true' : 'false'}">${name}</button>`)}</div>
        <p class="note" role="status" data-left>${left()}</p><div data-two>${two()}</div>
        <details class="how-to small"><summary>What these cover</summary><p><b>Raw tomato</b> includes tomato that’s only lightly cooked.</p><p><b>Onion</b> includes shallots, leeks, chives and spring onions. You’ll still see recipes that work without it, and they’ll say how.</p><p><b>Lactose</b> still allows hard cheeses like Parmesan and Cheddar, as they have next to none. For a milk allergy, choose Milk.</p><p><b>Lupin</b> isn’t in any recipe, so it isn’t here.</p></details>
        <p class="note">This goes by what’s usually in the supermarket version. Brands change, so always check the label.${status.on ? '' : ' Sign in to have the same choices on all your devices.'}</p></section>
      <h2>On this device</h2>${SWITCHES.map(([k, ...l]) => flip([k, ...l, k === 'training' ? on() : state.settings[k]]))}
      <a class="flip" href="#/sync"><span>Your account<small>${email() ? `Signed in as ${email()}` : status.on ? 'This device shares a kitchen with a code.' : 'Sign in to have the same plan, list and recipes on all your devices.'}</small></span>${icon('next')}</a></div>`,
    mount(el) {
      el.addEventListener('change', (e) => {
        const k = e.target.dataset.set;
        if (!k) return;
        if (k === 'tell') state.table = { ...state.table, quiet: !e.target.checked }; else state.settings[k] = e.target.checked;
        save();
      });
      el.addEventListener('click', (e) => {
        const k = e.target.closest('[data-avoid]')?.dataset.avoid;
        if (!k) return;
        if (state.avoid[k]) delete state.avoid[k]; else state.avoid[k] = 1;
        save();
        e.target.closest('[data-avoid]').setAttribute('aria-pressed', String(Boolean(state.avoid[k])));
        el.querySelector('[data-left]').innerHTML = String(html`${left()}`);
      });
    },
  };
}
