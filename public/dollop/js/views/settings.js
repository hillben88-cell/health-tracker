// Settings. They stay on this device, so two people sharing a kitchen can each have it their own way.
import { html, raw, state, save } from '../core.js';
import { icon, greenHead, GREEN_PAGE } from '../ui.js';
import { status } from '../sync.js';

const SWITCHES = [
  ['hideCalories', 'Hide calories', 'Takes them out of every recipe and anything you share. Protein, carbs, vitamins and the rest stay where they are.'],
];

export default function settings() {
  const flip = ([key, name, line]) => html`<label class="flip"><span>${name}<small>${line}</small></span><input type="checkbox" role="switch" data-set="${key}" ${state.settings[key] ? raw('checked') : ''} /></label>`;
  return {
    tab: 'saved',
    title: 'Settings',
    ...GREEN_PAGE,
    body: html`${greenHead('Settings', 'These stay on this device, so everyone can have it their own way.')}<div class="settings">${SWITCHES.map(flip)}
      <a class="flip" href="#/sync"><span>Keep in sync<small>${status.on ? 'On. This device shares your kitchen.' : 'Off. Share your recipes, plan and list between devices.'}</small></span>${icon('next')}</a></div>`,
    mount(el) {
      el.addEventListener('change', (e) => { const k = e.target.dataset.set; if (!k) return; state.settings[k] = e.target.checked; save(); });
    },
  };
}
