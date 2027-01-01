import { html, raw, state, plural, shortDate } from '../core.js';
import { recipe, RECIPES } from '../data.js';
import { card, grid, empty, icon, pinkHead, PINK_PAGE } from '../ui.js';
import { status } from '../sync.js';

const TABS = [['saved', 'Saved'], ['cooked', 'Cooked'], ['mine', 'Mine']];

export default function saved(params) {
  const tab = TABS.find(([k]) => k === params.get('show'))?.[0] ?? 'saved';
  const lists = {
    saved: Object.keys(state.saved).sort((a, b) => state.saved[b] - state.saved[a]).map(recipe).filter(Boolean),
    cooked: Object.keys(state.cooked).filter((id) => state.cooked[id].length && recipe(id)).sort((a, b) => (state.cooked[b].at(-1) > state.cooked[a].at(-1) ? 1 : -1)).map(recipe),
    mine: RECIPES.filter((r) => r.mine),
  };
  const link = ([k, name]) => html`<a class="${k === tab ? 'on' : ''}" href="#/saved${k === 'saved' ? '' : `?show=${k}`}" data-swap ${k === tab ? raw('aria-current="page"') : ''}>${name}${lists[k].length ? html` <small>${lists[k].length}</small>` : ''}</a>`;
  const show = {
    saved: () => (lists.saved.length ? grid(lists.saved) : empty('Nothing saved yet', 'Tap the heart on anything you like the look of.', '#/', 'Have a browse')),
    cooked: () => (lists.cooked.length ? html`<div class="grid">${lists.cooked.map((r) => card(r, { meta: `${plural(state.cooked[r.id].length, 'time')} · ${shortDate(state.cooked[r.id].at(-1))}` }))}</div>` : empty('Nothing cooked yet', 'Finish a recipe in cook mode and tap “I made this”. It’ll keep count for you.', '#/', 'Pick something')),
    mine: () => (lists.mine.length ? html`<a class="btn butter wide-btn first" href="#/add">${icon('plus')} Add a recipe</a>${grid(lists.mine)}` : empty('Bring your own', 'Family favourites, clippings, that one from the back of a packet. They’ll scale, plan, shop and cook like all the others.', '#/add', 'Add a recipe')),
  };
  return {
    tab: 'saved',
    title: 'Yours',
    ...PINK_PAGE,
    live: true,
    body: html`${pinkHead(html`<div class="week"><h1 class="page-title">Yours</h1><nav><a class="round quiet ${status.on ? 'on' : ''}" href="#/sync" aria-label="Your account">${icon('person')}</a><a class="round quiet" href="#/settings" aria-label="Settings">${icon('cog')}</a></nav></div><nav class="seg links">${TABS.map(link)}</nav>`)}<div class="saved">${status.on ? '' : html`<a class="nudge" href="#/sync">${icon('person')}<span><b>Sign in</b>See the same plan, list and saved recipes on your phone and tablet</span>${icon('next')}</a>`}${show[tab]()}</div>`,
  };
}
