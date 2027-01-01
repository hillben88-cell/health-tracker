// Keeps your devices in step. Every save is compared with what was there before, and just the differences are
// sent; whatever the others changed comes back. With no signal the changes wait here until there is one.
import { state, save, onSave, forget } from './core.js';
import { refreshMine } from './mine.js';
import { getPhoto, setPhoto, dropPhoto } from './photos.js';

const KEY = 'dollop:sync';
const V = 2; // what this version of the app understands. Something newer than it was waits on the server until the app catches up
let me = null; // { code, rev, v, wait: { item: when it changed }, sent: { photo id: version }, and with an account: email, key, told: the day it last said it's in use }
try { me = JSON.parse(localStorage.getItem(KEY)); } catch { /* start again */ }
if (me && me.v !== V) Object.assign(me, { rev: 0, v: V }); // look at everything again, now that it can make sense of it all
const keepMe = () => { try { if (me) localStorage.setItem(KEY, JSON.stringify(me)); else localStorage.removeItem(KEY); } catch { /* full or private */ } };

// ------------------------------------------------------------------ what's shared, as a flat list of small items
const MAPS = ['saved', 'cooked', 'notes', 'serves', 'plan', 'mine', 'stock', 'training', 'days', 'usual'];
function flat() {
  const out = new Map();
  for (const m of MAPS) for (const [k, v] of Object.entries(state[m])) out.set(`${m}/${k}`, v);
  for (const r of state.shop.recipes) out.set(`shop/r/${r.id}`, r.serves);
  for (const x of state.shop.extra) out.set(`shop/x/${x.id}`, { name: x.name, done: Boolean(x.done) });
  for (const k of Object.keys(state.shop.done)) out.set(`shop/d/${k}`, 1);
  if (state.pizza) out.set('pizza', state.pizza);
  if (state.fridge.length) out.set('fridge', state.fridge);
  if (state.together.dishes.length) out.set('together', state.together);
  return out;
}
/** Put one item from another device into what's saved here. Lists are changed in place: screens hold on to them. */
function put(key, v) {
  const [a, b, ...rest] = key.split('/');
  if (b === '__proto__' || rest.includes('__proto__')) return;
  if (MAPS.includes(a)) { const k = [b, ...rest].join('/'); if (v == null) delete state[a][k]; else state[a][k] = v; return; }
  if (a === 'pizza') { state.pizza = v ?? null; return; }
  if (a === 'fridge') { state.fridge.splice(0, Infinity, ...(v ?? [])); return; }
  if (a === 'together') { Object.assign(state.together, v ?? { dishes: [], done: {}, late: 0 }); return; }
  if (a !== 'shop') return; // from a newer Dollop than this one
  const k = rest.join('/');
  const s = state.shop;
  if (b === 'd') { if (v) s.done[k] = 1; else delete s.done[k]; return; }
  const list = b === 'r' ? s.recipes : s.extra;
  const at = list.findIndex((x) => String(x.id) === k);
  const item = v == null ? null : b === 'r' ? { id: k, serves: v } : { id: Number(k) || k, ...v };
  if (!item) { if (at >= 0) list.splice(at, 1); } else if (at >= 0) Object.assign(list[at], item); else list.push(item);
}
const same = JSON.stringify;
let seen = new Map(); // each item as it was at the last look
const look = () => { seen = new Map([...flat()].map(([k, v]) => [k, same(v)])); };
/** Note what's changed since the last look. */
function notice() {
  const now = flat();
  let changed = false;
  const mark = (k) => { me.wait[k] = Date.now(); changed = true; };
  for (const [k, v] of now) { const s = same(v); if (seen.get(k) !== s) { mark(k); seen.set(k, s); } }
  for (const k of seen.keys()) if (!now.has(k)) { mark(k); seen.delete(k); }
  if (changed) keepMe();
  return changed;
}

// ------------------------------------------------------------------ talking to the server
export const status = { on: Boolean(me), busy: false, at: 0, trouble: '' };
export const code = () => me?.code ?? '';
/** The email they're signed in with, if there is one. */
export const email = () => me?.email ?? '';
export const pretty = (c) => c.replace(/(.{4})(?=.)/g, '$1-');
const tell = () => { status.on = Boolean(me); document.dispatchEvent(new CustomEvent('dollop:sync')); };
async function ask(body) {
  let res;
  try { res = await fetch('api/sync', { method: 'POST', headers: { 'content-type': 'application/json' }, body: same(body) }); } catch { throw Object.assign(new Error('signal'), { why: 'signal' }); }
  const got = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(got.why), { why: got.why ?? 'trouble' });
  return got;
}
let again = false;
/** Send what's waiting, fetch what's new. */
export async function syncNow() {
  if (!me || !me.code) return;
  if (status.busy) { again = true; return; }
  status.busy = true;
  const kitchen = me.code;
  try {
    let more = true;
    while (more && me?.code === kitchen) {
      notice();
      const now = flat();
      const batch = Object.entries(me.wait).slice(0, 200);
      const changes = Object.fromEntries(batch.map(([k, t]) => [k, [t, now.get(k) ?? null]]));
      const day = new Date().toDateString();
      const key = me.key && me.told !== day ? me.key : undefined; // once a day, so the account's known to be in use
      const got = await ask({ op: 'sync', v: V, code: kitchen, rev: me.rev, changes, key });
      if (me?.code !== kitchen) return;
      if (key) me.told = day;
      notice(); // anything tapped while that was on its way
      for (const [k, t] of batch) if (me.wait[k] === t) delete me.wait[k];
      let fresh = false;
      let mine = false;
      const here = flat();
      for (const [k, [t, v]] of Object.entries(got.items)) {
        if (me.wait[k] > t || same(here.get(k) ?? null) === same(v)) continue;
        put(k, v);
        delete me.wait[k];
        if (v == null) seen.delete(k); else seen.set(k, same(flat().get(k)));
        fresh = true;
        mine ||= k.startsWith('mine/');
      }
      me.rev = got.rev;
      status.trouble = got.full ? 'full' : '';
      keepMe();
      if (mine) refreshMine();
      if (fresh) { save(); document.dispatchEvent(new CustomEvent('dollop:fresh')); }
      more = Object.keys(me.wait).length > 0 && !got.full;
    }
    status.at = Date.now();
    await photos(kitchen);
  } catch (e) {
    status.trouble = e.why ?? 'trouble';
    if (e.why === 'none' && me?.code === kitchen) { const signed = me.email; me = null; keepMe(); document.dispatchEvent(new CustomEvent('dollop:toast', { detail: signed ? 'The shared kitchen has been deleted. Everything’s still on this device. Sign in again to start afresh.' : 'The shared copy has been deleted. Everything’s still on this device.' })); }
  } finally {
    status.busy = false;
    tell();
    if (again) { again = false; soon(); }
  }
}
/** Photos go separately, one at a time: the recipe says which version it wants. */
async function photos(kitchen) {
  for (const [id, m] of Object.entries(state.mine)) {
    if (me?.code !== kitchen) return;
    const have = state.photoAt[id] ?? 0;
    const want = m.photo ?? 0;
    if (want && have === want && me.sent[id] !== want) {
      const data = await getPhoto(id).catch(() => null);
      if (data) await ask({ op: 'photo-put', code: kitchen, id, at: want, data });
      me.sent[id] = want;
      keepMe();
    } else if (want && have !== want) {
      const got = await ask({ op: 'photo-get', code: kitchen, id });
      if (!got.data || got.at < want) continue; // the other device is still sending it
      try { await setPhoto(id, got.data, want); } catch { continue; }
      me.sent[id] = want;
      keepMe();
      document.dispatchEvent(new CustomEvent('dollop:fresh'));
    } else if (!want && have) await dropPhoto(id);
  }
}

let timer;
const soon = (ms = 700) => { clearTimeout(timer); timer = setTimeout(syncNow, ms); };
const pace = () => (/^#\/shop/.test(location.hash) ? 5000 : 30000); // two people in different aisles need to see each other's ticks

const begin = (c, rev, when) => { me = { code: c, rev, v: V, wait: {}, sent: {} }; look(); for (const k of seen.keys()) me.wait[k] = when; keepMe(); tell(); };
/** Start a kitchen with what's on this device. */
export async function start() { const got = await ask({ op: 'create' }); begin(got.code, 0, Date.now()); await syncNow(); }
/** Join one. What's already in it wins; anything only on this device is added. */
export async function join(typed) {
  const c = typed.toUpperCase().replace(/[^A-Z0-9]/g, '');
  await ask({ op: 'sync', code: c, rev: 0, changes: {} });
  begin(c, 0, 1);
  await syncNow();
  if (status.trouble) throw Object.assign(new Error(status.trouble), { why: status.trouble });
}
export function stop() { me = null; keepMe(); clearTimeout(timer); tell(); }
export async function wipe() { await ask({ op: 'delete', code: me.code }); stop(); }

// ------------------------------------------------------------------ an account: the same kitchen wherever they sign in
const tidy = (c) => (c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const signed = (mail, got) => { Object.assign(me, { email: mail.trim().toLowerCase(), key: got.key, told: new Date().toDateString() }); keepMe(); tell(); };
const must = () => { if (status.trouble && status.trouble !== 'full') throw Object.assign(new Error(status.trouble), { why: status.trouble }); };
/** Use this kitchen from now on. What's already in it wins; anything only on this device is added. */
const into = (c) => { if (me?.code !== c) begin(c, 0, 1); };
/** Make an account, for the kitchen on this device or for one they've been given the code to. */
export async function signUp(mail, password, theirs) {
  const given = tidy(theirs) || me?.code;
  const got = await ask({ op: 'signup', email: mail, password, code: given || undefined });
  if (given) into(got.code); else begin(got.code, 0, Date.now());
  signed(mail, got);
  await syncNow();
}
export async function signIn(mail, password) {
  const got = await ask({ op: 'signin', email: mail, password });
  into(got.code);
  signed(mail, got);
  await syncNow();
  must();
}
/** A new password, from a device that's signed in or with the kitchen's code. */
export async function newPassword(mail, password, theirs) {
  const got = await ask({ op: 'password', email: mail, password, code: tidy(theirs) || me?.code });
  into(got.code);
  signed(mail, got);
  await syncNow();
}
export async function moveTo(theirs, password) {
  const mail = me.email;
  const got = await ask({ op: 'move', email: mail, password, code: tidy(theirs) });
  into(got.code);
  signed(mail, got);
  await syncNow();
}
/** Take everything of theirs off this device. It's all in the account, so first make sure of that: false if something's still waiting to go. */
export async function signOut({ sure = false } = {}) {
  await syncNow();
  if (!sure && me && (status.trouble || Object.keys(me.wait).length)) return false;
  stop();
  for (const id of Object.keys(state.mine)) await dropPhoto(id).catch(() => {});
  forget();
  refreshMine();
  return true;
}
export async function closeAccount(password) { await ask({ op: 'leave', email: me.email, password }); stop(); }

export function initSync() {
  look();
  onSave(() => { if (me && notice()) soon(); });
  document.addEventListener('visibilitychange', () => { if (me && document.visibilityState === 'visible') syncNow(); else if (me && Object.keys(me.wait).length) syncNow(); });
  addEventListener('online', () => me && syncNow());
  let last = Date.now();
  let at = location.hash;
  // Every so often while the app is open, and sooner when they move to another screen.
  setInterval(() => {
    if (!me || document.visibilityState !== 'visible') return;
    const gone = Date.now() - last;
    if (gone < (at === location.hash ? pace() : 3000)) return;
    last = Date.now();
    at = location.hash;
    syncNow();
  }, 1000);
  if (me) syncNow();
}
