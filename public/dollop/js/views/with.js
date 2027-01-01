// Plan together: two people, or more, sharing some meals and one shopping list. Everything else stays each person's own.
import { html, raw, state } from '../core.js';
import { icon, share, toast, sheet, greenHead, GREEN_PAGE } from '../ui.js';
import { status, pretty, startTable, joinTable, leaveTable, syncNow } from '../sync.js';
import { others, names, invited } from '../table.js';
import { WHY } from './sync.js';

const SAYS = { ...WHY, none: 'Nobody’s using that code. Check it against the one you were sent.', kitchen: 'That code’s for someone’s whole kitchen. Ask them to open Plan together and send you that one.', self: 'That’s your own kitchen’s code. Use the one you were sent.' };

const nameIn = () => html`<label class="line-in"><span>Your first name</span><input type="text" name="name" value="${state.settings.name ?? ''}" autocomplete="given-name" autocapitalize="words" spellcheck="false" maxlength="30" required /></label>`;
const codeIn = (v = '') => html`<label class="line-in code-in"><span>The code you were sent</span><input type="text" name="code" value="${pretty(v)}" placeholder="ABCD-EFGH-JKMN" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="16" required /></label>`;
const oops = raw('<p class="err" role="alert" data-err></p>');
const PARTS = [['plan', 'The meals you choose', 'Share a meal and it’s on both your plans. You each say how much you’ll eat.'], ['shop', 'One shopping list', 'Add to it and tick things off together, wherever you both are.'], ['person', 'The rest stays yours', 'Your other meals, saved recipes, notes, freezer and training are only for you. If you’ve listed allergies, they’ll be told, so the meals you share suit you both. You can change that in Settings.']];

/** Share it with whoever they're planning with? Remembered for each of the day's meals. */
export const both = (when) => Boolean(names() && state.settings.both[when]);
export const bothFlip = (when) => (names() ? html`<label class="flip both">${icon('people')}<span>Share it with ${names()}</span><input type="checkbox" role="switch" data-both ${both(when) ? 'checked' : ''} /></label>` : '');

export default function withView(params) {
  const given = (params.get('code') ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  if (given && !state.table) invited.code = given;
  let side = given || invited.code ? 'join' : 'start';

  const what = () => html`<ul class="parts">${PARTS.map(([i, t, x]) => html`<li>${icon(i)}<span><b>${t}</b>${x}</span></li>`)}</ul>`;
  const first = () => html`${invited.code ? html`<p class="lead-in">You’ve been asked to plan together. Make an account or sign in, and you’ll come straight back here.</p>` : ''}${what()}
    <a class="btn butter big wide-btn" href="#/sync?new">Create an account</a><a class="btn line wide-btn" href="#/sync">I’ve already got one</a>`;
  const open = () => html`${what()}
    <div class="seg links" role="tablist" aria-label="Who’s starting?"><button role="tab" data-side="start" aria-selected="${side === 'start' ? 'true' : 'false'}">Invite someone</button><button role="tab" data-side="join" aria-selected="${side === 'join' ? 'true' : 'false'}">I’ve got a code</button></div>
    ${side === 'start' ? html`<form class="join account" data-do="start">${nameIn()}${oops}<button class="btn butter big wide-btn">Make an invitation</button></form>`
    : html`<form class="join account" data-do="join">${codeIn(given || invited.code)}${nameIn()}${oops}<button class="btn butter big wide-btn">Plan together</button></form><p class="note under">Your two shopping lists become one. Your own plan stays as it is.</p>`}`;
  const card = (title) => html`<div class="code-card"><p>${title}</p><b data-code>${pretty(state.table.code)}</b><div class="two"><button class="btn" data-copy>Copy</button><button class="btn" data-send>${icon('share')} Send</button></div></div>`;
  const how = html`<h2 class="or">What they need to do</h2><ol class="how"><li><span>Open the link you send them.</span></li><li><span>Make their own account, or sign in.</span></li><li><span>Type their name and tap <b>Plan together</b>.</span></li></ol>`;
  const end = (text) => html`<div class="ends"><button class="btn line wide-btn" data-leave>${text}</button></div>`;
  const sharing = () => html`<div class="who"><p>You’re planning with <b data-names>${names()}</b></p><p class="note">You’re ${others().length > 1 ? 'all' : 'both'} using one shopping list.</p></div>
    <h2 class="or">Sharing a meal</h2><ol class="how"><li><span>Open ${icon('plan', 'inline')} <b>Plan</b> and find the meal, or add one.</span></li><li><span>Tap <b>Share with ${names()}</b>.</span></li><li><span>It’s on both plans now. If either of you changes how much you’re cooking, it changes for everyone.</span></li></ol>
    <div class="two"><a class="btn butter" href="#/plan">${icon('plan')} See the plan</a><a class="btn line" href="#/shop">${icon('shop')} See the list</a></div>
    <details class="how-to small"><summary>Add someone else</summary><div class="inside">${card('Send them this code')}</div></details>${end('Stop planning together')}`;
  const waiting = () => html`${card('Your invitation')}<p class="note under">This page changes as soon as they’ve joined.</p>${how}${end('Cancel the invitation')}`;
  const body = () => (state.table ? (others().length ? sharing() : waiting()) : status.on ? open() : first());

  return {
    tab: 'plan',
    title: 'Plan together',
    ...GREEN_PAGE,
    body: html`${greenHead('Plan together', 'For anyone you eat with. Choose the meals you’re sharing, and do the shopping from one list.')}<div class="sync mates"><div data-body>${body()}</div></div>`,
    mount(el, go) {
      const box = el.querySelector('[data-body]');
      const draw = () => { box.innerHTML = String(body()); };
      const kind = () => `${state.table?.code}${names()}${status.on}`;
      let was = kind();
      const heard = () => { if (kind() === was) return; const joined = state.table && names(); was = kind(); draw(); if (joined) toast(`You’re planning with ${joined}`); };
      document.addEventListener('dollop:sync', heard);
      document.addEventListener('dollop:fresh', heard);
      el.addEventListener('input', (e) => { if (e.target.name !== 'code') return; const v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12); if (!e.inputType?.startsWith('delete')) e.target.value = pretty(v); });
      el.addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = e.target.elements;
        const err = e.target.querySelector('[data-err]');
        const name = f.name.value.trim();
        if (!name) { err.textContent = 'Type your name, so they know it’s you.'; return; }
        if (f.code && f.code.value.replace(/[^A-Za-z0-9]/g, '').length !== 12) { err.textContent = 'The code has 12 letters and numbers.'; return; }
        const b = e.target.querySelector('.btn');
        const old = b.textContent;
        document.activeElement?.blur();
        b.disabled = true;
        b.textContent = f.code ? 'Joining…' : 'Making it…';
        err.textContent = '';
        try {
          if (f.code) await joinTable(f.code.value, name); else await startTable(name);
          state.settings.name = name;
          invited.code = '';
          if (params.has('code')) go.replace('#/with');
          was = kind();
          draw();
          scrollTo({ top: 0 });
          if (f.code) toast(names() ? `You’re planning with ${names()}` : 'You’ve joined');
        } catch (x) { err.textContent = SAYS[x.why] ?? SAYS.trouble; } finally { if (b.isConnected) { b.disabled = false; b.textContent = old; } }
      });
      el.addEventListener('click', async (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        const d = b.dataset;
        if (d.side) { side = d.side; const typed = box.querySelector('[name=name]')?.value; draw(); if (typed) box.querySelector('[name=name]').value = typed; box.querySelector(`[data-side="${side}"]`).focus({ preventScroll: true }); }
        else if ('copy' in d) { try { await navigator.clipboard.writeText(pretty(state.table.code)); toast('Copied'); } catch { toast('Couldn’t copy that. You can type it in instead.'); } }
        else if ('send' in d) share({ title: 'Plan meals with me on Dollop', text: `Let’s plan our meals together on Dollop. We’ll each have our own account, and share one shopping list and the meals we’re eating together.\n\nOpen this to join: ${location.origin}${location.pathname}#/with?code=${state.table.code}\n\nIf it asks for a code, it’s ${pretty(state.table.code)}` });
        else if ('leave' in d) {
          const alone = !names();
          const go_ = async () => { try { await leaveTable(); was = kind(); draw(); scrollTo({ top: 0 }); toast(alone ? 'Invitation cancelled' : 'You’re planning on your own again'); } catch (x) { toast(SAYS[x.why] ?? SAYS.trouble); } };
          if (alone) { go_(); return; }
          sheet(html`<h2>Stop planning with ${names()}?</h2><p class="note">The meals you’ve shared stay on both plans, and you each keep a copy of the shopping list. After that, changes are only yours.</p><div class="sheet-foot"><button class="btn line grow" data-no>Carry on sharing</button><button class="btn grow" data-yes>Stop</button></div>`, (s, close) => s.addEventListener('click', (ev) => { if (ev.target.closest('[data-no]')) close(); if (ev.target.closest('[data-yes]')) { close(); go_(); } }), { label: 'Stop planning together?' });
        }
      });
      if (status.on) syncNow();
      return () => { document.removeEventListener('dollop:sync', heard); document.removeEventListener('dollop:fresh', heard); };
    },
  };
}
