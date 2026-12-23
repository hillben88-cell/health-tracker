import { html, raw, state, plural, shortDate } from '../core.js';
import { recipe } from '../data.js';
import { card, grid, empty } from '../ui.js';

export default function saved(params) {
  const tab = params.get('show') === 'cooked' ? 'cooked' : 'saved';
  const lists = {
    saved: Object.keys(state.saved).sort((a, b) => state.saved[b] - state.saved[a]).map(recipe).filter(Boolean),
    cooked: Object.keys(state.cooked).filter((id) => state.cooked[id].length && recipe(id)).sort((a, b) => (state.cooked[b].at(-1) > state.cooked[a].at(-1) ? 1 : -1)).map(recipe),
  };
  const link = (k, name) => html`<a class="${k === tab ? 'on' : ''}" href="#/saved${k === 'cooked' ? '?show=cooked' : ''}" data-swap ${k === tab ? raw('aria-current="page"') : ''}>${name}${lists[k].length ? html` <small>${lists[k].length}</small>` : ''}</a>`;
  return {
    tab: 'saved',
    title: 'Saved',
    body: html`<div class="saved"><h1 class="page-title">Yours</h1><nav class="seg links">${link('saved', 'Saved')}${link('cooked', 'Cooked')}</nav>
      ${tab === 'saved'
        ? lists.saved.length ? grid(lists.saved) : empty('Nothing saved yet', 'Tap the heart on anything you like the look of.', '#/', 'Have a browse')
        : lists.cooked.length ? html`<div class="grid">${lists.cooked.map((r) => card(r, { meta: `${plural(state.cooked[r.id].length, 'time')} · ${shortDate(state.cooked[r.id].at(-1))}` }))}</div>` : empty('Nothing cooked yet', 'Finish a recipe in cook mode and tap “I made this”. It’ll keep count for you.', '#/', 'Pick something')}</div>`,
  };
}
