// Send a week's plan to someone, or to Claude. One is a friendly list; the other has the figures to go with it.
import { html, raw, state, fromIso, DAYS, MONTHS, eats, halves } from '../core.js';
import { recipe } from '../data.js';
import { meals as plannedFor, slot, WHEN } from '../week.js';
import { facts } from '../nutrition.js';
import { icon, sheet, share, toast } from '../ui.js';

const meals = (d) => plannedFor(d).map((p) => ({ ...p, r: recipe(p.id) }));
/** '(lunch, from the freezer)'. Dinner goes without saying. */
const named = (p) => { const l = [slot(p) === 'dinner' ? '' : slot(p), p.frozen ? 'from the freezer' : ''].filter(Boolean); return `${p.r.title}${l.length ? ` (${l.join(', ')})` : ''}`; };
const full = (d) => { const x = fromIso(d); return `${DAYS[x.getDay()]} ${x.getDate()} ${MONTHS[x.getMonth()]}`; };
const span = (days) => { const [a, b] = [fromIso(days[0]), fromIso(days.at(-1))]; return `${a.getDate()}${a.getMonth() === b.getMonth() ? '' : ` ${MONTHS[a.getMonth()]}`} to ${b.getDate()} ${MONTHS[b.getMonth()]}`; };
const address = (r) => `${location.origin}${location.pathname}#/r/${r.id}`;

/** The week as a message. bold: WhatsApp turns *this* into bold. */
export function forSomeone(days, { links = false, bold = false } = {}) {
  const strong = (s) => (bold ? `*${s}*` : s);
  const lines = [strong(`What we’re eating, ${span(days)}`), ''];
  for (const d of days) {
    const list = meals(d);
    if (!list.length) continue;
    const day = strong(DAYS[fromIso(d).getDay()]);
    if (links) lines.push(day, ...list.flatMap((p) => (p.r.mine ? [named(p)] : [named(p), address(p.r)])), '');
    else lines.push(`${day}: ${list.map(named).join(', ')}`);
  }
  return lines.join('\n').trim();
}

/** The week with what's in a portion of everything, laid out so Claude can follow and add up. */
export function forClaude(days, { energy = false } = {}) {
  const year = fromIso(days[0]).getFullYear();
  const lines = [
    `My meal plan for ${full(days[0])} to ${full(days.at(-1))} ${year}, from Dollop, my recipe app.`, '',
    'Please keep this in mind when we talk about what I’m eating this week, and use it to keep track of my macros and nutrients.', '',
    '- The figures are for what I’ll eat myself, not everything I cook. I’ve said how much of each meal I’m having.',
    '- They’re estimates worked out from the ingredients. Salt added to taste isn’t counted.',
    '- Only the meals I’ve planned are here. Anything else I eat or drink isn’t, so ask me if it matters.',
    ...(energy ? [] : ['- I’d rather not focus on calories, so please leave them out unless I ask.']), '',
  ];
  const week = [0, 0, 0, 0, 0];
  let counted = 0;
  for (const d of days) {
    const list = meals(d).filter((p) => eats(p) > 0);
    if (!list.length) continue;
    lines.push(full(d).toUpperCase());
    const day = [0, 0, 0, 0, 0];
    let known = 0;
    const some = list.some((p) => slot(p) !== 'dinner');
    for (const p of list) {
      const { r } = p;
      const n = eats(p);
      lines.push(`${some ? `${WHEN[slot(p)]}: ` : ''}${r.title} (${n === .5 ? 'half a portion' : `${halves(n)} portion${n === 1 ? '' : 's'}`}${p.frozen ? ', from the freezer' : p.serves ? '' : ', leftovers'})`);
      if (!r.n) { lines.push('  No nutrition figures for this one. It’s made with: ' + r.ingredients.map((i) => i[2].split(',')[0]).slice(0, 12).join(', ')); continue; }
      const { main, micro } = facts(r, n);
      const say = ([name, v]) => `${name.replace('of which ', '').toLowerCase()} ${v}`;
      lines.push(`  Macros: ${main.map(say).join(', ')}${energy && r.n[0] ? `, energy ${Math.round(r.n[0] * n)} kcal` : ''}`);
      if (micro.length) lines.push(`  Micros: ${micro.map(([name, v]) => `${name.replace(/^Vitamin/, 'vitamin').replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())} ${v}`).join(', ')}`);
      r.n.forEach((v, i) => { day[i] += v * n; week[i] += v * n; });
      known += 1;
    }
    const total = (t) => `protein ${Math.round(t[1])}g, carbohydrate ${Math.round(t[2])}g, fat ${Math.round(t[3])}g, fibre ${Math.round(t[4])}g${energy ? `, energy ${Math.round(t[0])} kcal` : ''}`;
    if (known) counted += 1;
    if (known > 1) lines.push(`Total: ${total(day)}`);
    lines.push('');
  }
  if (counted > 1) lines.push(`AVERAGE FOR A PLANNED DAY (${counted} days)`, `Protein ${Math.round(week[1] / counted)}g, carbohydrate ${Math.round(week[2] / counted)}g, fat ${Math.round(week[3] / counted)}g, fibre ${Math.round(week[4] / counted)}g${energy ? `, energy ${Math.round(week[0] / counted)} kcal` : ''}`);
  return lines.join('\n').trim();
}

let last = 'someone'; // the side they used last, while the app is open
export function sendSheet(days, when) {
  const on = { links: false, energy: false };
  const SIDES = {
    someone: { line: 'A simple list of what you’re having.', flip: ['links', 'Add links to the recipes'], text: (o) => forSomeone(days, { links: on.links, ...o }) },
    claude: { line: 'The same week with the macros, vitamins and minerals in what you’ll eat. Copy it, then paste it into a chat with Claude.', flip: !state.settings.hideCalories && ['energy', 'Include calories'], text: () => forClaude(days, { energy: on.energy }) },
  };
  const body = () => {
    const s = SIDES[last];
    return html`<p class="note">${s.line}</p><pre class="letter" tabindex="0" aria-label="What will be sent">${s.text()}</pre>
      ${s.flip ? html`<label class="flip"><span>${s.flip[1]}</span><input type="checkbox" role="switch" data-flip="${s.flip[0]}" ${on[s.flip[0]] ? raw('checked') : ''} /></label>` : ''}
      <div class="sends">${last === 'someone' ? html`<a class="btn butter big" data-whatsapp target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(s.text({ bold: true }))}">Send on WhatsApp</a><div class="two"><button class="btn line" data-copy>Copy it</button><button class="btn line" data-other>${icon('share')} Another app</button></div>${state.table ? '' : html`<a class="text-btn" href="#/with">Or share the meals themselves, and one shopping list</a>`}` : html`<button class="btn butter big" data-copy>Copy for Claude</button><button class="btn line" data-other>${icon('share')} Share it instead</button>`}</div>`;
  };
  const tab = (k, name) => html`<button role="tab" data-side="${k}" aria-selected="${k === last ? 'true' : 'false'}">${name}</button>`;
  sheet(html`<h2>Share ${when}</h2><div class="seg links" role="tablist" aria-label="Who’s it for?">${tab('someone', 'With someone')}${tab('claude', 'With Claude')}</div><div class="send" data-body>${body()}</div>`, (el, close) => {
    const draw = () => { el.querySelector('[data-body]').innerHTML = String(body()); };
    el.addEventListener('change', (e) => {
      const k = e.target.dataset.flip;
      if (!k) return;
      on[k] = e.target.checked;
      const s = SIDES[last];
      el.querySelector('.letter').textContent = s.text();
      el.querySelector('[data-whatsapp]')?.setAttribute('href', `https://wa.me/?text=${encodeURIComponent(s.text({ bold: true }))}`);
    });
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('button, a');
      if (!b) return;
      if (b.dataset.side) {
        last = b.dataset.side;
        el.querySelectorAll('[data-side]').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.side === last)));
        draw();
      } else if ('copy' in b.dataset) {
        try { await navigator.clipboard.writeText(SIDES[last].text()); close(); toast(last === 'claude' ? 'Copied. Now paste it into a chat with Claude.' : 'Copied'); } catch { toast('Couldn’t copy that. Try sharing it instead.'); }
      } else if ('other' in b.dataset) share({ title: 'Meal plan', text: SIDES[last].text() });
      else if ('whatsapp' in b.dataset) close();
    });
  }, { label: `Share ${when}`, tall: true });
}
