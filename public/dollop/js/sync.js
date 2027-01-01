// Keeps your devices in step. Every save is compared with what was there before, and just the differences are
// sent; whatever the others changed comes back. With no signal the changes wait here until there is one.
//
// There can be two of these at once: this person's own kitchen, and the table they share with someone they plan with. The
// shopping list belongs to the table while there is one.
import { state, save, onSave, beforeSave, forget } from './core.js';
import { refreshMine } from './mine.js';
import { getPhoto, setPhoto, dropPhoto } from './photos.js';
import { sitDown, getUp, pass, settleIn, onTable, fromTable, others, me as myId } from './table.js';

const V = 4; // what this version of the app understands. Something newer than it was waits on the server until the app catches up
const same = JSON.stringify;

// ------------------------------------------------------------------ what's shared, as a flat list of small items
const MAPS = ['saved', 'cooked', 'notes', 'serves', 'plan', 'mine', 'stock', 'training', 'days', 'usual', 'avoid'];
const list = (out) => {
  for (const r of state.shop.recipes) out.set(`shop/r/${r.id}`, r.serves);
  for (const x of state.shop.extra) out.set(`shop/x/${x.id}`, { name: x.name, done: Boolean(x.done) });
  for (const k of Object.keys(state.shop.done)) out.set(`shop/d/${k}`, 1);
};
function flat() {
  const out = new Map();
  for (const m of MAPS) for (const [k, v] of Object.entries(state[m])) out.set(`${m}/${k}`, v);
  if (state.table) out.set('table', state.table); else list(out);
  if (state.pizza) out.set('pizza', state.pizza);
  if (state.fridge.length) out.set('fridge', state.fridge);
  if (state.together.dishes.length) out.set('together', state.together);
  return out;
}
const clear = (keep = () => false) => { const s = state.shop; s.recipes = s.recipes.filter((r) => keep(`shop/r/${r.id}`)); s.extra = s.extra.filter((x) => keep(`shop/x/${x.id}`)); s.done = Object.fromEntries(Object.entries(s.done).filter(([k]) => keep(`shop/d/${k}`))); };
/** Put one item from another device into what's saved here. Lists are changed in place: screens hold on to them. */
function put(key, v) {
  const [a, b, ...rest] = key.split('/');
  if (b === '__proto__' || rest.includes('__proto__')) return;
  if (MAPS.includes(a)) { const k = [b, ...rest].join('/'); if (v == null) delete state[a][k]; else state[a][k] = v; return; }
  if (a === 'table') { if (v?.code !== state.table?.code) { if (state.table) { getUp(); clear(); } if (v) Object.assign(state, { table: v, shared: {}, who: {} }); } else if (v) state.table = v; return; }
  if (a === 'pizza') { state.pizza = v ?? null; return; }
  if (a === 'fridge') { state.fridge.splice(0, Infinity, ...(v ?? [])); return; }
  if (a === 'together') { Object.assign(state.together, v ?? { dishes: [], done: {}, late: 0 }); return; }
  if (a === 'shop' && !state.table) putList(b, rest, v); // anything else is from a newer Dollop than this one
}
function putList(b, rest, v) {
  const k = rest.join('/');
  const s = state.shop;
  if (b === 'd') { if (v) s.done[k] = 1; else delete s.done[k]; return; }
  const list = b === 'r' ? s.recipes : s.extra;
  const at = list.findIndex((x) => String(x.id) === k);
  const item = v == null ? null : b === 'r' ? { id: k, serves: v } : { id: Number(k) || k, ...v };
  if (!item) { if (at >= 0) list.splice(at, 1); } else if (at >= 0) Object.assign(list[at], item); else list.push(item);
}
/** One kitchen to keep up with. `at` is { code, rev, v, wait: { item: when it changed }, sent: { photo id: version }, times: { plan item: when the server's copy changed } }, and with an account: email, key, told: the day it last said it's in use. */
function line(key, read, write) {
  let at = null;
  try { at = JSON.parse(localStorage.getItem(key)); } catch { /* start again */ }
  if (at && at.v !== V) Object.assign(at, { rev: 0, v: V }); // look at everything again, now that it can make sense of it all
  let seen = new Map(); // each item as it was at the last look
  const it = {
    get at() { return at; },
    set at(x) { at = x; it.keep(); },
    keep() { try { if (at) localStorage.setItem(key, same(at)); else localStorage.removeItem(key); } catch { /* full or private */ } },
    look() { seen = new Map([...read()].map(([k, v]) => [k, same(v)])); },
    /** Note what's changed since the last look. */
    notice(when = () => Date.now()) {
      const now = read();
      let changed = false;
      const mark = (k) => { at.wait[k] = Math.max(at.wait[k] ?? 0, when(k)); changed = true; };
      for (const [k, v] of now) { const s = same(v); if (seen.get(k) !== s) { mark(k); seen.set(k, s); } }
      for (const k of seen.keys()) if (!now.has(k)) { mark(k); seen.delete(k); }
      if (changed) it.keep();
      return changed;
    },
    begin(code, when, more = {}) { at = { code, rev: 0, v: V, wait: {}, sent: {}, times: {}, ...more }; it.look(); for (const k of seen.keys()) at.wait[k] = when; it.keep(); },
    /** Send what's waiting and fetch what's new. Returns what came back different. */
    async round(after) {
      const { code } = at;
      const came = new Set();
      let full = false;
      let more = true;
      while (more && at?.code === code) {
        it.notice();
        const now = read();
        const batch = Object.entries(at.wait).slice(0, 200);
        const changes = Object.fromEntries(batch.map(([k, t]) => [k, [t, now.get(k) ?? null]]));
        const day = new Date().toDateString();
        const key = at.key && at.told !== day ? at.key : undefined; // once a day, so the account's known to be in use
        const got = await ask({ op: 'sync', v: V, code, rev: at.rev, changes, key });
        if (at?.code !== code) return came;
        if (key) at.told = day;
        it.notice(); // anything tapped while that was on its way
        at.times ??= {};
        for (const [k, t] of batch) { if (k.startsWith('plan/')) at.times[k] = t; if (at.wait[k] === t) delete at.wait[k]; }
        const here = read();
        const now2 = [];
        for (const [k, [t, v]] of Object.entries(got.items).sort(([a], [b]) => (b === 'table') - (a === 'table'))) {
          if (k.startsWith('plan/')) at.times[k] = t;
          if (at.wait[k] > t || same(here.get(k) ?? null) === same(v)) continue;
          write(k, v);
          delete at.wait[k];
          now2.push(k);
          came.add(k);
        }
        if (now2.length) { const l = read(); for (const k of now2) if (l.has(k)) seen.set(k, same(l.get(k))); else seen.delete(k); }
        at.rev = got.rev;
        full = Boolean(got.full);
        after?.(now2);
        it.keep();
        if (now2.some((k) => k.startsWith('mine/'))) refreshMine();
        if (now2.length) { save(); document.dispatchEvent(new CustomEvent('dollop:fresh')); }
        more = Object.keys(at.wait).length > 0 && !full;
      }
      if (full) status.trouble = 'full';
      return came;
    },
  };
  return it;
}
const own = line('dollop:sync', flat, put);
const shared = line('dollop:table', () => { const out = new Map(); if (state.table) { list(out); onTable(out); } return out; }, (k, v) => {
  const [a, b, ...rest] = k.split('/');
  if (b === '__proto__' || rest.includes('__proto__')) return;
  if (a === 'shop') putList(b, rest, v); else fromTable(a, [b, ...rest].join('/'), v);
});
/** Shared meals have been put in this person's own plan. Dated just after the copy the server has, so it's passed on to their other devices and Triline without ever undoing something they've done themselves since. */
const quietly = () => { if (own.at) own.notice((k) => (k.startsWith('plan/') ? (own.at.times?.[k] ?? 0) + 1 : Date.now())); };

// ------------------------------------------------------------------ talking to the server
export const status = { on: Boolean(own.at), busy: false, at: 0, trouble: '' };
export const code = () => own.at?.code ?? '';
/** The email they're signed in with, if there is one. */
export const email = () => own.at?.email ?? '';
export const pretty = (c) => c.replace(/(.{4})(?=.)/g, '$1-');
const tell = () => { status.on = Boolean(own.at); document.dispatchEvent(new CustomEvent('dollop:sync')); };
async function ask(body) {
  let res;
  try { res = await fetch('api/sync', { method: 'POST', headers: { 'content-type': 'application/json' }, body: same(body) }); } catch { throw Object.assign(new Error('signal'), { why: 'signal' }); }
  const got = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(got.why), { why: got.why ?? 'trouble' });
  return got;
}
let again = false;
const say = (detail) => document.dispatchEvent(new CustomEvent('dollop:toast', { detail }));
let unsent = {}; // changes to the shopping list that hadn't left this device when it last looked
/** They've started or stopped planning with someone on another of their devices, so this one should too. */
function follow() {
  const t = state.table;
  if (!t) { if (shared.at) shared.at = null; return; }
  if (shared.at?.code === t.code) return;
  // That device took the shopping list along with it. All there is to add is what this one hadn't sent yet, unless it's only just signed in.
  if (!own.at?.joined) clear((k) => k in unsent);
  shared.begin(t.code, 1);
  if (!own.at?.joined) Object.assign(shared.at.wait, unsent);
}
async function atTable() {
  follow();
  if (!shared.at) return;
  const { code: c } = shared.at;
  try {
    await shared.round((came) => { if (came.length) { settleIn(); quietly(); } });
    const was = same(state.plan);
    settleIn();
    if (same(state.plan) !== was) { quietly(); save(); document.dispatchEvent(new CustomEvent('dollop:fresh')); }
  } catch (e) {
    if (e.why !== 'none' || shared.at?.code !== c) throw e;
    getUp();
    shared.at = null;
    save();
    say('You’re planning on your own again. You’ve kept the meals and the list.');
  }
}
/** Send what's waiting, fetch what's new. */
export async function syncNow() {
  if (!own.at && !shared.at) return;
  if (status.busy) { again = true; return; }
  status.busy = true;
  const kitchen = own.at?.code;
  if (own.at) { own.notice(); if (!state.table) unsent = Object.fromEntries(Object.entries(own.at.wait).filter(([k]) => k.startsWith('shop/'))); }
  let trouble = '';
  const attempt = async (fn) => { try { return await fn(); } catch (e) { trouble ||= e.why ?? 'trouble'; if (!e.why) console.error(e); return e; } };
  status.trouble = '';
  // The table goes first, so a shared meal is always there before anyone's own plan mentions it.
  await attempt(atTable);
  if (own.at) {
    const came = await attempt(() => own.round(() => { settleIn({ gently: true }); quietly(); }));
    if (came instanceof Error) {
      if (came.why === 'none' && own.at?.code === kitchen) { const signed = own.at.email; own.at = null; say(signed ? 'The shared kitchen has been deleted. Everything’s still on this device. Sign in again to start afresh.' : 'The shared copy has been deleted. Everything’s still on this device.'); }
    } else {
      if ([...came].some((k) => k === 'table' || k.startsWith('plan/'))) await attempt(atTable);
      if (own.at?.joined) { delete own.at.joined; own.keep(); }
      if (own.at && Object.keys(own.at.wait).length && status.trouble !== 'full') again = true;
      await attempt(() => photos(kitchen));
    }
  }
  if (trouble) status.trouble = trouble; else status.at = Date.now();
  status.busy = false;
  tell();
  if (again) { again = false; if (!trouble) soon(); }
}
/** Photos go separately, one at a time: the recipe says which version it wants. */
async function photos(kitchen) {
  for (const [id, m] of Object.entries(state.mine)) {
    if (own.at?.code !== kitchen) return;
    const have = state.photoAt[id] ?? 0;
    const want = m.photo ?? 0;
    if (want && have === want && own.at.sent[id] !== want) {
      const data = await getPhoto(id).catch(() => null);
      if (data) await ask({ op: 'photo-put', code: kitchen, id, at: want, data });
      own.at.sent[id] = want;
      own.keep();
    } else if (want && have !== want) {
      const got = await ask({ op: 'photo-get', code: kitchen, id });
      if (!got.data || got.at < want) continue; // the other device is still sending it
      try { await setPhoto(id, got.data, want); } catch { continue; }
      own.at.sent[id] = want;
      own.keep();
      document.dispatchEvent(new CustomEvent('dollop:fresh'));
    } else if (!want && have) await dropPhoto(id);
  }
}

let timer;
const soon = (ms = 700) => { clearTimeout(timer); timer = setTimeout(syncNow, ms); };
// Two people in different aisles need to see each other's ticks.
const pace = () => (/^#\/shop/.test(location.hash) ? 5000 : /^#\/(?:plan|with)/.test(location.hash) && state.table ? 10000 : 30000);

/** Wait for the syncing that's already going on. */
const quiet = async () => { while (status.busy) await new Promise((ok) => { setTimeout(ok, 60); }); };
const fail = (why) => { throw Object.assign(new Error(why), { why }); };
const tidy = (c) => (c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
/** Is there a kitchen with this code, and is it the sort they need? An invitation to plan together isn't a kitchen to move into. */
async function look(c, table = false) {
  const got = await ask({ op: 'sync', v: V, code: c, rev: 0, changes: {} });
  const invite = Object.entries(got.items).some(([k, [, v]]) => k.startsWith('who/') && v);
  if (invite !== table) fail(table ? 'kitchen' : 'invite');
}
/** Start a kitchen with what's on this device. */
export async function start() { const got = await ask({ op: 'create' }); own.begin(got.code, Date.now()); tell(); await syncNow(); }
/** Join one. What's already in it wins; anything only on this device is added. */
export async function join(typed) {
  const c = tidy(typed);
  await look(c);
  await into(c);
  await syncNow();
  must();
}
export function stop() { own.at = null; shared.at = null; if (state.table) { getUp(); save(); } clearTimeout(timer); tell(); }
export async function wipe() { await leaveTable().catch(() => {}); await ask({ op: 'delete', code: own.at.code }); stop(); }

// ------------------------------------------------------------------ planning with someone
/** Set the table, and bring the shopping list to it. */
export async function startTable(name) {
  const got = await ask({ op: 'create' });
  sitDown(got.code, name);
  shared.begin(got.code, Date.now());
  save();
  await quiet();
  await syncNow();
}
/** Join someone else's. Both shopping lists become one, with nothing ticked off that someone else might still need. */
export async function joinTable(typed, name) {
  const c = tidy(typed);
  if (c === own.at?.code) fail('self');
  if (c === state.table?.code) return;
  await look(c, true);
  await leaveTable();
  state.shop.done = {};
  sitDown(c, name);
  shared.begin(c, 1);
  shared.at.wait[`who/${myId()}`] = Date.now();
  save();
  await quiet();
  await syncNow();
  must();
}
/** Everyone keeps the meals that were shared, and a copy of the list. The last one out clears it away. */
export async function leaveTable() {
  if (!state.table) return;
  const c = state.table.code;
  const mine = state.who[myId()];
  await quiet();
  try {
    if (others().length) { delete state.who[myId()]; await shared.round(() => settleIn()); } else await ask({ op: 'delete', code: c });
  } catch (e) { if (e.why !== 'none') { if (mine) state.who[myId()] = mine; throw e; } }
  getUp();
  shared.at = null;
  save();
  await syncNow();
}

// ------------------------------------------------------------------ an account: the same kitchen wherever they sign in
const signed = (mail, got) => { Object.assign(own.at, { email: mail.trim().toLowerCase(), key: got.key, told: new Date().toDateString() }); own.keep(); tell(); };
const must = () => { if (status.trouble && status.trouble !== 'full') throw Object.assign(new Error(status.trouble), { why: status.trouble }); };
/** Use this kitchen from now on. What's already in it wins; anything only on this device is added. */
const into = async (c) => {
  if (own.at?.code === c) return;
  await leaveTable().catch(() => { getUp(); shared.at = null; });
  own.begin(c, 1, { joined: true });
  tell();
};
/** Make an account, for the kitchen on this device or for one they've been given the code to. */
export async function signUp(mail, password, theirs) {
  if (theirs) await look(tidy(theirs));
  const given = tidy(theirs) || own.at?.code;
  const got = await ask({ op: 'signup', email: mail, password, code: given || undefined });
  if (given) await into(got.code); else own.begin(got.code, Date.now());
  signed(mail, got);
  await syncNow();
}
export async function signIn(mail, password) {
  const got = await ask({ op: 'signin', email: mail, password });
  await into(got.code);
  signed(mail, got);
  await syncNow();
  must();
}
/** A new password, from a device that's signed in or with the kitchen's code. */
export async function newPassword(mail, password, theirs) {
  const got = await ask({ op: 'password', email: mail, password, code: tidy(theirs) || own.at?.code });
  await into(got.code);
  signed(mail, got);
  await syncNow();
}
export async function moveTo(theirs, password) {
  const mail = own.at.email;
  await look(tidy(theirs));
  const got = await ask({ op: 'move', email: mail, password, code: tidy(theirs) });
  await into(got.code);
  signed(mail, got);
  await syncNow();
}
/** Take everything of theirs off this device. It's all in the account, so first make sure of that: false if something's still waiting to go. */
export async function signOut({ sure = false } = {}) {
  await syncNow();
  if (!sure && own.at && (status.trouble || Object.keys({ ...own.at.wait, ...shared.at?.wait }).length)) return false;
  stop();
  for (const id of Object.keys(state.mine)) await dropPhoto(id).catch(() => {});
  forget();
  refreshMine();
  return true;
}
export async function closeAccount(password) { await ask({ op: 'leave', email: own.at.email, password }); await leaveTable().catch(() => {}); stop(); }

export function initSync() {
  beforeSave(pass);
  settleIn({ gently: true });
  own.look();
  shared.look();
  const on = () => Boolean(own.at || shared.at);
  onSave(() => { const a = own.at && own.notice(); const b = shared.at && shared.notice(); if (a || b) soon(); });
  const waiting = () => [own, shared].some((l) => l.at && Object.keys(l.at.wait).length);
  document.addEventListener('visibilitychange', () => { if (on() && (document.visibilityState === 'visible' || waiting())) syncNow(); });
  addEventListener('online', () => on() && syncNow());
  let last = Date.now();
  let at = location.hash;
  // Every so often while the app is open, and sooner when they move to another screen.
  setInterval(() => {
    if (!on() || document.visibilityState !== 'visible') return;
    const gone = Date.now() - last;
    if (gone < (at === location.hash ? pace() : 3000)) return;
    last = Date.now();
    at = location.hash;
    syncNow();
  }, 1000);
  if (on()) syncNow();
}
