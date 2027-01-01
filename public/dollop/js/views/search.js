import { html, raw, plural } from '../core.js';
import { FILTERS, SORTS, ALLERGENS, MEALS, find, family, heading, avoided } from '../data.js';
import { sayFoods } from '../avoid.js';
import { COLLECTIONS, collection } from '../collections.js';
import { card, icon, sheet, dish, pinkHead, PINK_PAGE } from '../ui.js';
import { tiles, everyday, cuisines } from './home.js';

const PAGE = 24;
const readPicks = (params) => Object.fromEntries(FILTERS.map((g) => [g.key, params.get(g.key)?.split(',').filter((k) => g.options.some(([o]) => o === k)) ?? []]));
const count = (picks) => Object.values(picks).reduce((n, l) => n + l.length, 0);

/** ', without raw tomato, strawberries or pineapple', so nobody has to wonder whether the filter is still on. */
const without = (keys) => { const l = keys.map((k) => ALLERGENS[k][1]); return l.length ? `, without ${l.length > 1 ? `${l.slice(0, -1).join(', ')} or ${l.at(-1)}` : l[0]}` : ''; };

/** On a card, when they're leaving out onion: whether there's anything to do about it. */
const onionNote = (r) => { const l = r.contains?.onion?.split(', '); return l && html`<b class="did">${l.every((x) => /paste|kimchi/.test(x)) ? 'Check the label for onion' : 'Leave the onion out'}</b>`; };

/** On a card in Everyday meals: 'Lunch or midweek dinner'. */
const mealNote = (r) => r.everyday?.map((m, i) => (i ? MEALS[m].toLowerCase() : MEALS[m])).join(' or ');

/** A list of cards that adds more as you scroll. */
function endless(el, list, meta) {
  let shown = 0;
  const box = el.querySelector('[data-results]');
  const end = el.querySelector('[data-more]');
  const more = () => { box.insertAdjacentHTML('beforeend', list.slice(shown, shown + PAGE).map((r, i) => card(r, { eager: shown === 0 && i < 4, meta: meta?.(r), solo: list.length === 1 })).join('')); shown += PAGE; watch.disconnect(); if (shown < list.length) watch.observe(end); }; // watching afresh each time, so it carries on if the end is still in sight
  const watch = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) more(); }, { rootMargin: '900px' });
  box.innerHTML = '';
  more();
  return () => watch.disconnect();
}

function filterSheet(picks, sort, counter, done) {
  const p = structuredClone(picks);
  let s = sort;
  const label = () => { const n = counter(p); return n ? `Show ${plural(n, 'recipe')}` : 'Nothing matches'; };
  sheet(html`<div class="filters"><h2>Filter</h2>
    <fieldset><legend>Sort by</legend><div class="pills">${Object.entries(SORTS).map(([k, [name]]) => html`<button class="pill" data-sort="${k}" aria-pressed="${k === s ? 'true' : 'false'}">${name}</button>`)}</div></fieldset>
    ${FILTERS.map((g) => html`<fieldset><legend>${g.name}</legend>${g.note ? html`<p class="note">${g.note}</p>` : ''}${g.key === 'free' ? html`<p class="note">${avoided().length ? html`<b>Already leaving out ${sayFoods(avoided())}</b>, as you’ve asked in <a href="#/settings">Settings</a>.` : html`To leave something out every time, choose it in <a href="#/settings">Settings</a>.`}</p>` : ''}<div class="pills">${g.options.map(([k, name]) => html`<button class="pill" data-g="${g.key}" data-k="${k}" aria-pressed="${p[g.key].includes(k) ? 'true' : 'false'}">${name}</button>`)}</div></fieldset>`)}
    </div><div class="sheet-foot"><button class="btn ghost" data-clear>Clear</button><button class="btn butter grow" data-done>${label()}</button></div>`,
  (el, close) => {
    const sync = () => {
      for (const b of el.querySelectorAll('[data-g]')) b.setAttribute('aria-pressed', String(p[b.dataset.g].includes(b.dataset.k)));
      for (const b of el.querySelectorAll('[data-sort]')) b.setAttribute('aria-pressed', String(b.dataset.sort === s));
      el.querySelector('[data-done]').textContent = label();
    };
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.sort) s = b.dataset.sort;
      else if (b.dataset.g) {
        const g = FILTERS.find((x) => x.key === b.dataset.g);
        const on = p[g.key].includes(b.dataset.k);
        p[g.key] = on ? p[g.key].filter((k) => k !== b.dataset.k) : g.pick === 'one' ? [b.dataset.k] : [...p[g.key], b.dataset.k];
      } else if ('clear' in b.dataset) { for (const k in p) p[k] = []; s = 'best'; }
      else if ('done' in b.dataset) { close(); done(p, s); return; }
      sync();
    });
  }, { label: 'Filter recipes', tall: true });
}

/** Search, and also each collection (the same list, starting from that set). */
/** The collections in three groups, the middle one on a colour. Any that aren't named here join the last. */
const groups = () => {
  const dinners = ['quick', 'noodles', 'curry', 'protein', 'carbs', 'onepan'], green = ['veg', 'light', 'plants', 'fish'];
  const rest = Object.keys(COLLECTIONS).filter((k) => k !== 'everyday' && !dinners.includes(k) && !green.includes(k));
  return [['Dinner tonight', dinners], ['Meat-free, fish and lighter', green, 'band soft mint'], ['Weekends and treats', rest]].map(([name, keys, cls = '']) => html`<section class="${cls}"><header class="row-head"><h2>${name}</h2></header>${tiles(keys)}</section>`);
};

export default function search(params, key) {
  const set = key && collection(key);
  let q = params.get('q') ?? '';
  let picks = readPicks(params);
  let sort = SORTS[params.get('sort')] ? params.get('sort') : 'best';
  const order = set && new Map(set.list().map((r, i) => [family(r), i]));
  const all = params.has('all');
  let every = false; // showing what they avoid as well
  const list = () => {
    const l = find({ q, picks, sort, only: set?.has, every });
    const at = (r) => order.get(family(r)) ?? 1e4;
    return set && sort === 'best' && !q ? l.sort((a, b) => at(a) - at(b)) : l;
  };
  const browsing = () => !set && !all && !q.trim() && !count(picks) && sort === 'best';
  const quick = [...(key === 'everyday' ? [...Object.entries(MEALS).map(([k, name]) => ['meal', k, name]), ['ahead', 'freeze', 'Freezes well']] : []), ['time', '30', '30 min'], ['diet', 'plant', 'Plant-based'], ['diet', 'vegetarian', 'Vegetarian'], ['macros', 'p40', '40g+ protein'], ['diet', 'fish', 'Fish'], ['diet', 'chicken', 'Chicken'], ['macros', 'c60', '60g+ carbs'], ['course', 'sweet', 'Sweet']]
    // In a collection, only the ones that would change something: no Chicken in Something sweet.
    .filter(([g, k]) => { if (!set || picks[g].includes(k)) return true; const n = find({ picks: { [g]: [k] }, only: set.has }).length; return n > 0 && n < order.size; });
  const cover = set && heading(set);

  return {
    tab: set ? 'home' : 'search',
    title: set ? set.name : 'Search',
    back: Boolean(set),
    ...(set ? { tint: cover.colour[0] } : PINK_PAGE),
    body: html`<div class="search">
      ${set ? html`<header class="set-head" style="--bg:${cover.colour[1]};--top:${cover.colour[0]}" data-tone="${cover.dark ? 'dark' : 'light'}"><img src="${dish(cover.id)}" alt="" /><div><h1>${set.name}</h1><p>${set.line}</p></div></header>` : pinkHead(html`<h1 class="page-title">Search</h1>`)}
      <div class="bar ${set ? 'in-set' : ''}">
        ${set ? '' : html`<label class="field">${icon('search')}<input type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Salmon, pad thai, chickpeas…" aria-label="Search recipes" value="${q}" /><button class="x" data-wipe aria-label="Clear search" ${q ? '' : raw('hidden')}>${icon('close')}</button></label>`}
        <div class="quick"><button class="pill solid" data-filter>${icon('filter')}<span data-filter-label>Filter</span></button>${quick.map(([g, k, name]) => html`<button class="pill" data-g="${g}" data-k="${k}">${name}</button>`)}</div>
      </div>
      ${set ? '' : html`<div data-browse>${everyday()}<a class="use-up mint" href="#/fridge">${icon('fridge')}<span><b>Use it up</b>Say what’s in the fridge, see what it could be</span>${icon('next')}</a><a class="use-up ice" href="#/freezer">${icon('snow')}<span><b>Fill the freezer</b>Soups and sauces to make now and eat later</span>${icon('next')}</a><section class="band soft ice"><header class="row-head"><h2>Places</h2></header>${cuisines(2)}</section>${groups()}</div>`}
      <section data-found><p class="found" role="status" data-count></p><div class="grid" data-results></div><div data-more></div></section>
    </div>`,
    mount(el, go) {
      let stop = () => {};
      const input = el.querySelector('input');
      const draw = (first) => {
        const b = browsing();
        const l = b ? [] : list();
        el.querySelector('[data-browse]')?.toggleAttribute('hidden', !b);
        el.querySelector('[data-found]').hidden = b;
        for (const p of el.querySelectorAll('.quick [data-g]')) p.setAttribute('aria-pressed', String(picks[p.dataset.g].includes(p.dataset.k)));
        const n = count(picks) + (sort === 'best' ? 0 : 1);
        el.querySelector('[data-filter-label]').textContent = n ? `Filter (${n})` : 'Filter';
        el.querySelector('[data-wipe]')?.toggleAttribute('hidden', !q);
        stop();
        if (!b) {
          // What's been left out because of Settings, so nobody's left wondering where a recipe went.
          const more = avoided().length ? (every ? l : find({ q, picks, only: set?.has, every: true })).length - (every ? find({ q, picks, only: set?.has }) : l).length : 0;
          const left = more > 0 ? html`<span class="left-out">${more}${every || !l.length ? '' : ' more'} ${more === 1 ? 'has' : 'have'} something you avoid. <button data-every>${every ? 'Hide' : 'Show'} ${more === 1 ? 'it' : 'them'}</button></span>` : '';
          stop = endless(el, l, picks.free.includes('onion') || avoided().includes('onion') ? onionNote : key === 'everyday' ? mealNote : null);
          el.querySelector('[data-count]').innerHTML = l.length ? String(html`${plural(l.length, 'recipe')}${without(picks.free)}${sort === 'best' ? '' : html`, ${SORTS[sort][0].toLowerCase()} first`}${left}`) : String(html`<b>Nothing for that${more ? '' : ' yet'}.</b> ${more ? left : 'Try one ingredient, or take a filter off.'}<button class="btn small" data-reset>Clear everything</button>`);
        }
        if (!first) {
          const u = new URLSearchParams();
          if (q) u.set('q', q);
          for (const [k, v] of Object.entries(picks)) if (v.length) u.set(k, v.join(','));
          if (sort !== 'best') u.set('sort', sort);
          if (all) u.set('all', 1);
          go.replace(`#/${set ? `c/${key}` : 'search'}${u.size ? `?${u}` : ''}`);
        }
      };
      let wait;
      input?.addEventListener('input', () => { q = input.value; clearTimeout(wait); wait = setTimeout(() => draw(), 90); });
      input?.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });
      el.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if ('filter' in b.dataset) filterSheet(picks, sort, (p) => { const old = picks; picks = p; const n = list().length; picks = old; return n; }, (p, s) => { picks = p; sort = s; draw(); scrollTo({ top: Math.min(scrollY, el.querySelector('.bar').offsetTop) }); });
        else if ('every' in b.dataset) { every = !every; draw(true); el.querySelector('[data-every]')?.focus({ preventScroll: true }); }
        else if ('wipe' in b.dataset) { q = input.value = ''; draw(); input.focus(); }
        else if ('reset' in b.dataset) { q = ''; if (input) input.value = ''; picks = readPicks(new URLSearchParams()); sort = 'best'; draw(); }
        else if (b.closest('.quick') && b.dataset.g) {
          const { g, k } = b.dataset;
          const one = FILTERS.find((x) => x.key === g).pick === 'one';
          picks[g] = picks[g].includes(k) ? picks[g].filter((x) => x !== k) : one ? [k] : [...picks[g], k];
          draw();
        }
      });
      draw(true);
      return () => stop();
    },
  };
}
