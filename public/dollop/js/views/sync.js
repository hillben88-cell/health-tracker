// Your account: sign in, and your kitchen is the same on every device. Or share one with just a code.
import { html, raw, plural } from '../core.js';
import { icon, share, toast, sheet, greenHead, GREEN_PAGE } from '../ui.js';
import { names, invited } from '../table.js';
import { status, code, email, pretty, start, join, stop, wipe, syncNow, signUp, signIn, newPassword, moveTo, signOut, closeAccount } from '../sync.js';

export const WHY = {
  invite: 'That code’s for planning together, not for a whole kitchen. Open Plan together to use it.',
  off: 'Accounts aren’t working just now. Everything still works and saves on this device.',
  signal: 'No signal just now. Try again when you’re back online.',
  none: 'No kitchen has that code. Check it against the other device.',
  busy: 'Too many new kitchens today. Try again tomorrow.',
  later: 'Lots of sharing today, so the rest will go tomorrow. It’s all safe on this device.',
  full: 'Your kitchen is full, so new things aren’t being shared. Deleting a few of your own recipes will make room.',
  trouble: 'Something went wrong at our end. Try again in a minute.',
  email: 'That email address doesn’t look right.',
  short: 'Use at least 8 characters for your password.',
  taken: 'There’s already an account with that email. Try signing in instead.',
  wrong: 'That email and password don’t match.',
  match: 'That code doesn’t go with that email.',
  tries: 'Too many tries. Wait 15 minutes, then try again.',
};
const ago = (t) => { const s = Math.round((Date.now() - t) / 1000); return !t ? '' : s < 60 ? 'just now' : s < 3600 ? `${plural(Math.round(s / 60), 'minute')} ago` : 'a while ago'; };

const mail = (v = '') => html`<label class="line-in"><span>Email</span><input type="email" name="email" value="${v}" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" inputmode="email" maxlength="200" required /></label>`;
const secret = (label, isNew) => html`<div class="line-in secret"><label><span>${label}</span><input type="password" name="password" autocomplete="${isNew ? 'new-password' : 'current-password'}" maxlength="200" required ${isNew ? raw('minlength="8"') : ''} /></label><button type="button" class="peek" data-peek aria-pressed="false">Show</button></div>`;
const codeIn = (label, v = '', must = true) => html`<label class="line-in code-in"><span>${label}</span><input type="text" name="code" value="${pretty(v)}" placeholder="ABCD-EFGH-JKMN" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="16" ${must ? 'required' : ''} /></label>`;
const oops = raw('<p class="err" role="alert" data-err></p>');

export default function syncView(params) {
  const given = (params.get('code') ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  let side = params.has('new') || (status.on && !email()) ? 'new' : 'in';

  const says = () => (status.trouble && WHY[status.trouble] && status.trouble !== 'none' ? WHY[status.trouble] : status.busy && !status.at ? 'Sending everything…' : status.at ? `Up to date, ${ago(status.at)}` : 'Checking…');
  const kitchen = () => html`<div class="code-card"><p>Your kitchen’s code</p><b data-code>${pretty(code())}</b><div class="two"><button class="btn" data-copy>Copy</button><button class="btn" data-send>${icon('share')} Send</button></div></div>`;

  const forms = () => html`<div class="seg links" role="tablist" aria-label="Your account">${[['in', 'Sign in'], ['new', 'Create account']].map(([k, name]) => html`<button role="tab" data-side="${k}" aria-selected="${k === side ? 'true' : 'false'}">${name}</button>`)}</div>
    ${invited.code && !status.on ? html`<p class="note under first">Then you’ll go back to planning together.</p>` : ''}${side === 'new' ? html`<form class="join account" data-do="up">${mail()}${secret('Choose a password', true)}${oops}<button class="btn butter big wide-btn">Create account</button></form>
      <p class="note under">${status.on ? 'Your kitchen stays as it is, and so does its code.' : 'Everything on this device goes into it. If your phone and tablet have different plans, start with the one you want to keep.'}</p>`
    : html`<form class="join account" data-do="in">${mail()}${secret('Password')}${oops}<button class="btn butter big wide-btn">Sign in</button></form>
      <button class="text-btn" data-forgot>Forgotten your password?</button>`}
    <details class="how-to small"><summary>How your details are kept</summary><p>Dollop keeps what you save, plan and shop for, so it can show it on your other devices. Your email and password are scrambled before they’re stored, so nobody can read them, and there are no adverts or tracking. You can delete your account, and everything in it, from this page at any time. It’s stored by Upstash and runs on Vercel.</p></details>`;

  const off = () => html`${given ? '' : forms()}
    ${given ? html`<form class="join" data-do="code">${codeIn('Code from the other device', given)}${oops}<button class="btn butter big wide-btn">Join</button></form><p class="note under">Whatever’s saved on this device is kept and added to the rest.</p>`
    : html`<h2 class="or">Just sharing with someone?</h2><p class="note under first">You don’t need an account to share a kitchen. One of you gets a code and the other types it in.</p><div class="two"><button class="btn line" data-start>Get a code</button><button class="btn line" data-enter>I’ve got a code</button></div>`}`;

  const withSomeone = () => html`<a class="nudge with-nudge" href="#/with">${icon('people')}<span><b>${names() ? `Planning with ${names()}` : 'Plan together'}</b>${names() ? 'You’re sharing meals and one shopping list' : 'Share some meals and one shopping list with someone you eat with'}</span>${icon('next')}</a>`;
  const shared = () => html`${withSomeone()}<h2 class="or">Share your kitchen</h2><p class="note under first">This code opens everything: your whole plan, saved recipes, notes and training. Triline uses it to read your plan. To share just some meals with someone, use Plan together instead.</p>${kitchen()}`;
  const coded = () => html`<p class="note under first" data-says role="status">${says()}</p>${shared()}
    <h2 class="or">Sign in instead of typing codes</h2><p class="note under first">Add an email and password, and you can sign in on any device.</p>${forms()}
    <div class="ends"><button class="btn line wide-btn" data-stop>Stop syncing this device</button><button class="btn line wide-btn" data-wipe>Delete the shared copy</button></div>`;
  const on = () => html`<div class="who"><p>Signed in as <b data-email>${email()}</b></p><p class="note" data-says role="status">${says()}</p></div>
    <h2 class="or">On your other device</h2><ol class="how"><li><span>Open Dollop and tap <b>Yours</b>.</span></li><li><span>Tap ${icon('person', 'inline')} at the top.</span></li><li><span>Sign in with the same email and password.</span></li></ol>
    ${shared()}
    <div class="ends"><button class="btn line wide-btn" data-move>Join someone else’s kitchen</button><button class="btn line wide-btn" data-change>Change your password</button><button class="btn line wide-btn" data-out>Sign out</button><button class="text-btn" data-close>Delete your account</button></div>`;
  const body = () => (!status.on ? off() : email() ? on() : coded());

  return {
    tab: 'saved',
    title: 'Your account',
    ...GREEN_PAGE,
    body: html`${greenHead('Your account', 'Sign in on your phone and your tablet, and you’ll have the same plan, saved recipes, shopping list and freezer on both.')}<div class="sync"><div data-body>${body()}</div></div>`,
    mount(el, go) {
      const box = el.querySelector('[data-body]');
      const draw = () => { box.innerHTML = String(body()); };
      const kind = () => `${status.on}${email()}`;
      let was = kind();
      const heard = () => { if (kind() !== was) { was = kind(); draw(); } for (const s of box.querySelectorAll('[data-says]')) s.textContent = says(); };
      document.addEventListener('dollop:sync', heard);
      const tick = setInterval(heard, 5000);

      /** Show what's happening on the button, and what went wrong next to it. */
      const busy = async (b, text, fn, near = box) => {
        const old = b.innerHTML;
        b.disabled = true;
        b.textContent = text;
        const e = near.querySelector('[data-err]');
        if (e) e.textContent = '';
        try { await fn(); return true; } catch (x) { const m = WHY[x.why] ?? WHY.trouble; if (e?.isConnected) e.textContent = m; else toast(m); return false; } finally { if (b.isConnected) { b.disabled = false; b.innerHTML = old; } }
      };
      const typing = (near) => {
        near.addEventListener('input', (e) => { if (e.target.name !== 'code') return; const v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12); if (!e.inputType?.startsWith('delete')) e.target.value = pretty(v); });
        near.addEventListener('click', (e) => { const b = e.target.closest('[data-peek]'); if (!b) return; const i = b.closest('.secret').querySelector('input'); const show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.textContent = show ? 'Hide' : 'Show'; b.setAttribute('aria-pressed', String(show)); i.focus(); });
      };
      typing(el);
      const DO = {
        up: (f) => [`Creating it…`, () => signUp(f.email.value, f.password.value), invited.code ? 'Account made' : 'Account made. Now sign in on your other device.'],
        in: (f) => ['Signing in…', () => signIn(f.email.value, f.password.value), 'You’re signed in. This device is up to date.'],
        code: (f) => ['Joining…', () => join(f.code.value), 'You’re in sync'],
        forgot: (f) => ['Changing it…', () => newPassword(f.email.value, f.password.value, f.code.value), 'New password saved. You’re signed in.'],
        change: (f) => ['Changing it…', () => newPassword(email(), f.password.value), 'New password saved'],
        move: (f) => ['Joining…', () => moveTo(f.code.value, f.password.value), 'You’re sharing that kitchen now'],
        close: (f) => ['Deleting it…', () => closeAccount(f.password.value), 'Your account’s deleted. This device still has its own copy.'],
      };
      const submit = (near, close) => near.addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = e.target.elements;
        if (f.code && f.code.value.replace(/[^A-Za-z0-9]/g, '').length !== 12) { near.querySelector('[data-err]').textContent = 'The code has 12 letters and numbers.'; return; }
        const [text, fn, done] = DO[e.target.dataset.do](f);
        document.activeElement?.blur();
        if (!(await busy(e.target.querySelector('button:not([data-peek])'), text, fn, e.target))) return;
        close?.();
        if (given) go.replace('#/sync');
        if (invited.code && ['up', 'in', 'forgot'].includes(e.target.dataset.do)) { go.to(`#/with?code=${invited.code}`); return; }
        draw();
        toast(done);
        scrollTo({ top: 0 });
      });
      submit(el);
      const ask = (title, line, form) => sheet(html`<h2>${title}</h2><p class="note">${line}</p>${form}`, (s, close) => { typing(s); submit(s, close); }, { label: title });

      el.addEventListener('click', async (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        const d = b.dataset;
        if (d.side) { side = d.side; const typed = box.querySelector('[name=email]')?.value; draw(); if (typed) box.querySelector('[name=email]').value = typed; box.querySelector(`[data-side="${side}"]`).focus({ preventScroll: true }); }
        else if ('start' in d) { if (await busy(b, 'Setting up…', start)) { draw(); scrollTo({ top: 0 }); } }
        else if ('enter' in d) ask('Join a kitchen', 'Whatever’s saved on this device is kept and added to the rest.', html`<form class="join" data-do="code">${codeIn('Code from the other device')}${oops}<button class="btn butter big wide-btn">Join</button></form>`);
        else if ('forgot' in d) ask('Choose a new password', 'Still signed in on another device? Open this page there and tap “Change your password”. Otherwise, you can use your kitchen’s code.', html`<form class="join account" data-do="forgot">${mail(box.querySelector('[name=email]')?.value)}${codeIn('Your kitchen’s code')}${secret('New password', true)}${oops}<button class="btn butter big wide-btn">Save it and sign in</button></form>`);
        else if ('change' in d) ask('Change your password', 'Your other devices stay signed in.', html`<form class="join account" data-do="change"><input type="hidden" name="email" autocomplete="username" value="${email()}" />${secret('New password', true)}${oops}<button class="btn butter big wide-btn">Save it</button></form>`);
        else if ('move' in d) ask('Join someone else’s kitchen', 'You’ll share theirs from now on, and what’s on this device is added to it. Your other devices need to sign in again afterwards.', html`<form class="join account" data-do="move">${codeIn('Their kitchen’s code')}${secret('Your password')}${oops}<button class="btn butter big wide-btn">Join</button></form>`);
        else if ('close' in d) ask('Delete your account?', 'Your email, password and kitchen are deleted straight away. If someone else has an account in this kitchen, they keep it. This device keeps its own copy.', html`<form class="join account" data-do="close">${secret('Your password')}${oops}<button class="btn big wide-btn">Delete it</button></form>`);
        else if ('copy' in d) { try { await navigator.clipboard.writeText(pretty(code())); toast('Copied'); } catch { toast('Couldn’t copy that. You can type it in instead.'); } }
        else if ('send' in d) share({ title: 'Join my kitchen on Dollop', text: `Let’s share recipes, a plan and a shopping list on Dollop. Open ${location.origin}${location.pathname}#/sync?code=${code()} or add Dollop to your Home Screen, tap Yours, then the person at the top, and type this code: ${pretty(code())}` });
        else if ('stop' in d) { stop(); toast('This device is on its own now. Nothing’s been deleted.'); }
        else if ('out' in d) {
          const off_ = async (sure) => { const ok = await signOut({ sure }); if (ok) toast('You’re signed out. Everything’s safe in your account.'); return ok; };
          let done = false;
          if (!(await busy(b, 'Saving everything first…', async () => { done = await off_(false); })) || done) return;
          sheet(html`<h2>Sign out anyway?</h2><p class="note">There’s no signal, so your latest changes haven’t reached your account. If you sign out now you’ll lose them.</p><div class="sheet-foot"><button class="btn line grow" data-no>Stay signed in</button><button class="btn grow" data-yes>Sign out</button></div>`, (s, close) => s.addEventListener('click', (x) => {
            if (x.target.closest('[data-no]')) close();
            if (x.target.closest('[data-yes]')) { close(); off_(true); }
          }), { label: 'Sign out anyway?' });
        } else if ('wipe' in d) {
          sheet(html`<h2>Delete the shared copy?</h2><p class="note">Every device stops syncing. Each one keeps what it has now.</p><div class="sheet-foot"><button class="btn line grow" data-no>Keep it</button><button class="btn grow" data-yes>Delete it</button></div>`, (s, close) => s.addEventListener('click', (x) => {
            if (x.target.closest('[data-no]')) close();
            if (x.target.closest('[data-yes]')) { close(); wipe().then(() => toast('Deleted'), (w) => toast(WHY[w.why] ?? WHY.trouble)); }
          }), { label: 'Delete the shared copy?' });
        }
      });
      if (status.on) syncNow();
      return () => { document.removeEventListener('dollop:sync', heard); clearInterval(tick); };
    },
  };
}
