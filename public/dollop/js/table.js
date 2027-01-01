// Planning with someone else: the meals they've both got, kept in step with each person's own plan.
//
// Everyone keeps their own kitchen. The table is a second, shared one, which holds only the shopping list, the shared meals and
// who's there. Each shared meal is also in everyone's own plan, as `sh: <its key>`, with how much of it they'll eat themselves.
//
//   state.table   { code, me: this person's id there, name, since: the day they joined } or null
//   state.shared  { key: { d, id, serves, meal, frozen, out, from: whose freezer, got: it's been put on the list, by: who shared it } }
//                 or { off: [who keeps it as their own] } once it isn't shared any more
//   state.who     { id: { name, avoid: what they can't eat, if they've said } }
import { state, iso } from './core.js';

const DATE = /^\d{4}-\d\d-\d\d$/;
const FACTS = ['id', 'serves', 'meal', 'frozen', 'out', 'from', 'got', 'by'];
const same = JSON.stringify;
export const me = () => state.table?.me ?? '';
export const newKey = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
/** Everyone else who's joined. */
export const others = () => (state.table ? Object.entries(state.who).filter(([id, w]) => id !== me() && w?.name).map(([id, w]) => ({ id, name: w.name })) : []);
const join = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] ?? '');
/** 'Sam', or 'Sam and Alex'. Empty when nobody else has joined. */
export const names = () => join(others().map((w) => w.name));
export const nameOf = (id) => state.who[id]?.name ?? 'someone';
/** Is this meal shared with anyone who's still here? */
export const isShared = (p) => Boolean(p.sh && others().length);
/** Does it come out of this person's own freezer? */
export const ours = (p) => !p.from || p.from === me();

const facts = (d, p) => ({ d, ...Object.fromEntries(FACTS.filter((k) => p[k] != null).map((k) => [k, p[k]])) });
function* planned() { for (const [d, l] of Object.entries(state.plan)) for (const p of l) yield [d, p]; }
const drop = (d, p) => { const l = state.plan[d]; l.splice(l.indexOf(p), 1); if (!l.length) delete state.plan[d]; };
/** It's just theirs now. `was` is how to find it again if that's undone. */
const loosen = (p, k = p.sh) => { if (p.from === me()) delete p.from; delete p.sh; delete p.by; if (k) p.was = k; };

/** Share a meal that's on the plan. */
export function shareMeal(p) {
  p.sh = newKey();
  p.by = me();
  delete p.was;
  const all = others().length + 1;
  if (p.frozen) { p.from = me(); if (p.out) p.out = Math.max(p.out, all); }
  if (p.serves > 0) p.serves = Math.max(p.serves, all);
  return p;
}
/** Stop sharing one. If they'd added it, it goes from everyone else's plan. If someone else did, everybody keeps it. */
export function keepToMyself(p) {
  state.shared[p.sh] = { off: p.by === me() || !p.by ? [me()] : Object.keys(state.who) };
  loosen(p);
}
/** They won't be there for this one, but the others still will. It still needs taking off their own plan. */
export function leaveItToThem(p) { state.shared[p.sh] = { off: others().map((w) => w.id) }; }

/** Go back to an earlier plan, without losing anything someone else has added since. */
export function backTo(plan) {
  const had = new Set(Object.values(plan).flat().map((p) => p.sh));
  const since = [...planned()].filter(([, p]) => p.sh && p.by !== me() && !had.has(p.sh));
  state.plan = plan;
  for (const [d, p] of since) (state.plan[d] ??= []).push(p);
}

// ------------------------------------------------------------------ keeping the two in step
/** Shared meals that came from this person's other device, before the table itself has been heard from. */
const unsure = new Set();
/** What they avoid, as it goes on the table for shared meals. They can keep it to themselves. */
const tells = () => (state.table.quiet ? [] : Object.keys(state.avoid).sort());
const person = (name, avoid) => ({ name, ...(avoid?.length ? { avoid } : {}) });
let told = ''; // only passed on when it's changed on this device, so one that's behind never undoes it
/** The plan's been changed here, so note what's different about the shared meals. Called before every save. */
export function pass() {
  if (!state.table) return;
  const now = tells();
  if (same(now) !== told) { told = same(now); if (state.who[me()]) state.who[me()] = person(state.who[me()].name, now); }
  const here = new Set();
  for (const [d, p] of planned()) {
    if (!p.sh) continue;
    if (here.has(p.sh)) { loosen(p, null); continue; } // a copy of one
    here.add(p.sh);
    if (unsure.has(p.sh)) continue;
    const now = facts(d, p);
    if (same(now) !== same(state.shared[p.sh])) state.shared[p.sh] = now;
  }
  for (const [k, v] of Object.entries(state.shared)) if (!here.has(k) && v.d >= state.table.since && !unsure.has(k)) delete state.shared[k]; // taken off the plan
}
/** Make this person's plan match the shared meals. Anything that's only theirs, such as how much they'll eat, is left alone. */
export function settleIn({ gently = false } = {}) {
  if (!state.table) return;
  told ||= same(tells());
  const at = new Map();
  for (const [d, p] of planned()) if (p.sh || p.was) at.set(p.sh ?? p.was, [d, p]);
  for (const [k, v] of Object.entries(state.shared)) {
    const [d, p] = at.get(k) ?? [];
    if (v.off) { if (p?.sh) { if (v.off.includes(me())) loosen(p); else drop(d, p); } continue; }
    if (!(v.d >= state.table.since)) continue;
    if (!p) { (state.plan[v.d] ??= []).push({ ...Object.fromEntries(FACTS.filter((f) => v[f] != null).map((f) => [f, v[f]])), sh: k }); continue; }
    if (p.sh && d === v.d && same(facts(d, p)) === same(facts(d, v))) continue;
    if (gently) { unsure.add(k); continue; }
    for (const f of FACTS) if (v[f] == null) delete p[f]; else p[f] = v[f];
    p.sh = k;
    delete p.was;
    if (d !== v.d) { drop(d, p); (state.plan[v.d] ??= []).push(p); }
  }
  for (const [d, p] of [...planned()]) if (p.sh && !state.shared[p.sh]) { if (gently) unsure.add(p.sh); else drop(d, p); }
  if (!gently) unsure.clear();
}
/** What's on the table, as small items to send. An own recipe goes along with any meal or shopping that needs it, without its photo. */
export function onTable(out) {
  for (const [id, w] of Object.entries(state.who)) out.set(`who/${id}`, w);
  for (const [k, v] of Object.entries(state.shared)) out.set(`meal/${k}`, v);
  for (const id of new Set([...Object.values(state.shared).map((v) => v.id), ...state.shop.recipes.map((r) => r.id)])) {
    const m = state.mine[id];
    if (m && !m.via) { const { photo, ...rest } = m; void photo; out.set(`mine/${id}`, rest); }
  }
}
/** Put one item from the table into what's saved here. */
export function fromTable(kind, k, v) {
  if (kind === 'who') { if (typeof v?.name === 'string') state.who[k] = person(v.name.slice(0, 30), Array.isArray(v.avoid) ? v.avoid.filter((x) => typeof x === 'string').slice(0, 40) : []); else delete state.who[k]; }
  if (kind === 'meal') {
    if (v && (Array.isArray(v.off) || (DATE.test(v.d) && typeof v.id === 'string'))) { state.shared[k] = v; return; }
    delete state.shared[k];
    for (const [d, p] of [...planned()]) if (p.sh === k) drop(d, p);
  }
  // Someone else's own recipe. They get a copy of their own, which follows the original until they change it.
  if (kind === 'mine' && v && (!state.mine[k] || state.mine[k].via)) state.mine[k] = { ...v, photo: 0, via: 1 };
}
export function sitDown(code, name) { state.table = { code, me: newKey(), name, since: iso() }; state.shared = {}; state.who = { [me()]: person(name, tells()) }; told = same(tells()); }
/** On their own again, with a copy of everything that was shared. */
export function getUp() {
  for (const [, p] of planned()) { if (p.sh) loosen(p, null); delete p.was; }
  Object.assign(state, { table: null, shared: {}, who: {} });
  unsure.clear();
}
/** An invitation that's waiting for them to sign in. */
export const invited = { get code() { try { return sessionStorage.dollopInvite ?? ''; } catch { return ''; } }, set code(c) { try { if (c) sessionStorage.dollopInvite = c; else delete sessionStorage.dollopInvite; } catch { /* private */ } } };
