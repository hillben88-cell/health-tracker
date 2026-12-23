// Keep in sync: the same recipes, plan and list on every device.
import { html, plural } from '../core.js';
import { icon, share, toast, sheet, greenHead, GREEN_PAGE } from '../ui.js';
import { status, code, pretty, start, join, stop, wipe, syncNow } from '../sync.js';

const WHY = {
  off: 'Syncing isn’t working just now. Everything still works and saves on this device.',
  signal: 'No signal just now. Try again when you’re back online.',
  none: 'No kitchen has that code. Check it against the other device.',
  busy: 'Too many new codes today. Try again tomorrow.',
  later: 'Lots of sharing today, so the rest will go tomorrow. It’s all safe on this device.',
  full: 'Your kitchen is full, so new things aren’t being shared. Deleting a few of your own recipes will make room.',
  trouble: 'Something went wrong at our end. Try again in a minute.',
};
const ago = (t) => { const s = Math.round((Date.now() - t) / 1000); return !t ? '' : s < 60 ? 'just now' : s < 3600 ? `${plural(Math.round(s / 60), 'minute')} ago` : 'a while ago'; };

export default function syncView(params) {
  const given = (params.get('code') ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  const off = () => html`${given ? '' : html`<button class="btn butter big wide-btn" data-start>Start syncing</button><p class="note under">You’ll get a code to type into your other devices.</p><h2 class="or">Already have a code?</h2>`}
    <form class="join"><label class="line-in"><span>Code from the other device</span><input type="text" name="code" value="${pretty(given)}" placeholder="ABCD-EFGH-JKMN" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="16" /></label><button class="btn ${given ? 'butter' : ''} big wide-btn">Join</button></form><p class="err" role="alert" data-err></p>
    <p class="note under">Whatever’s saved on this device is kept and added to the rest.</p>`;
  const says = () => (status.trouble && WHY[status.trouble] && status.trouble !== 'none' ? WHY[status.trouble] : status.busy && !status.at ? 'Sending everything…' : `Up to date, ${ago(status.at)}`);
  const on = () => html`<div class="code-card"><p>Your kitchen’s code</p><b data-code>${pretty(code())}</b><div class="two"><button class="btn" data-copy>Copy</button><button class="btn" data-send>${icon('share')} Send</button></div></div>
    <p class="note under" data-says role="status">${says()}</p>
    <h2 class="or">On your other device</h2><ol class="how"><li><span>Open Dollop and tap <b>Yours</b>.</span></li><li><span>Tap ${icon('sync', 'inline')} at the top.</span></li><li><span>Type in the code and tap <b>Join</b>.</span></li></ol>
    <p class="note under">Anyone with the code can see and change what you share, so only give it to people you cook with. Timers and where you’re up to in a recipe stay on each device.</p>
    <div class="ends"><button class="btn line wide-btn" data-stop>Stop syncing this device</button><button class="btn line wide-btn" data-wipe>Delete the shared copy</button></div>`;
  return {
    tab: 'saved',
    title: 'Keep in sync',
    ...GREEN_PAGE,
    body: html`${greenHead('Keep in sync', 'The same saved recipes, plan, shopping list and own recipes on your phone and your tablet. Share it with someone at home and you’ll see each other’s ticks as you shop.')}<div class="sync"><div data-body>${status.on ? on() : off()}</div></div>`,
    mount(el, go) {
      const box = el.querySelector('[data-body]');
      const draw = () => { box.innerHTML = String(status.on ? on() : off()); };
      let was = status.on;
      const heard = () => { if (status.on !== was) { was = status.on; draw(); } const s = box.querySelector('[data-says]'); if (s) s.textContent = says(); };
      document.addEventListener('dollop:sync', heard);
      const tick = setInterval(heard, 5000);
      const busy = async (b, text, fn) => {
        const old = b.innerHTML;
        b.disabled = true;
        b.textContent = text;
        const e = box.querySelector('[data-err]');
        if (e) e.textContent = '';
        try { await fn(); } catch (x) { const m = WHY[x.why] ?? WHY.trouble; const now = box.querySelector('[data-err]'); if (now) now.textContent = m; else toast(m); }
        if (b.isConnected) { b.disabled = false; b.innerHTML = old; }
      };
      el.addEventListener('input', (e) => { if (e.target.name !== 'code') return; const v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12); if (!e.inputType?.startsWith('delete')) e.target.value = pretty(v); });
      el.addEventListener('submit', (e) => {
        e.preventDefault();
        const v = e.target.elements.code.value;
        if (v.replace(/[^A-Za-z0-9]/g, '').length !== 12) { box.querySelector('[data-err]').textContent = 'The code has 12 letters and numbers.'; return; }
        busy(e.target.querySelector('button'), 'Joining…', async () => { await join(v); go.replace('#/sync'); toast('You’re in sync'); });
      });
      el.addEventListener('click', async (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        const d = b.dataset;
        if ('start' in d) busy(b, 'Setting up…', async () => { await start(); scrollTo({ top: 0 }); });
        else if ('copy' in d) { try { await navigator.clipboard.writeText(pretty(code())); toast('Copied'); } catch { toast('Couldn’t copy that. You can type it in instead.'); } }
        else if ('send' in d) share({ title: 'Join my kitchen on Dollop', text: `Let’s share recipes, a plan and a shopping list on Dollop. Open ${location.origin}${location.pathname}, add it to your Home Screen, then tap Yours and the sync button and type this code: ${pretty(code())}` });
        else if ('stop' in d) { stop(); toast('This device is on its own now. Nothing’s been deleted.'); }
        else if ('wipe' in d) {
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
