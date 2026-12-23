// One running order for several dishes. Works out how long each step needs you and how long it then looks after
// itself, and places everything backwards from the time you want to eat, for one cook with one pair of hands.
import { plainStep } from './data.js';

const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const N = '\\d+(?:\\.\\d+)?|an?|one|two|three|four|five|six';
const HOURS = `(${N})(?: (?:to|or) (${N}))? hours?( and a half)?(?: (\\d+) minutes?)?(?: to (?:(${N}) hours?)?(?: ?(\\d+) minutes?)?)?`;
const SPAN = new RegExp(`\\b(?:(half an hour)|${HOURS}|(\\d+)(?:(?: to | or |–)(\\d+))?( more)? (minutes?|seconds?))\\b`, 'gi');
const num = (s) => (s ? Number(s) || NUM[s.toLowerCase()] || 0 : 0);

const OVEN = /\b(roast|bake|oven|grill)|°C fan/i;
const BUSY = /\b(stirring (?:often|all|constantly|continuously|the whole)|keep stirring|stir (?:constantly|continuously)|whisk|knead|beat|toss|basting|fry in batches|in batches|one at a time|a side|each side|per side)\b/i;

// Another way of doing the same step isn't extra time.
const OTHERWISE = /(?:^|(?<=[.!?] ))(?:A pressure cooker|You can also|Alternatively|Under a grill|If )[^.]*\.|,? or (?:in|under|on) [^.,]*(?:oven|grill|hob)[^.,]*/gi;
/** The minutes written in a step: [attended, left alone]. */
function spans(text, joint) {
  let hands = 0;
  let wait = 0;
  const t = text.replace(OTHERWISE, ' ').replace(/\([^)]*\)/g, ' ');
  const by = /(\d+) minutes per (\d+)\s?(k?g)/.exec(t);
  if (by && joint) wait += (Number(by[1]) * joint) / (Number(by[2]) * (by[3] === 'kg' ? 1000 : 1));
  const out = /out of the fridge (?:(an) hour|(\d+) hours|(\d+) minutes) before/i.exec(t);
  if (out) wait += out[1] ? 60 : out[2] ? Number(out[2]) * 60 : Number(out[3]);
  if (!/minute|hour/.test(t) && /\b(?:cook|boil) the (?:[\w{}.]+ ){0,3}(?:pasta|spaghetti|linguine|tagliatelle|macaroni|orecchiette|bucatini|trofie|noodles|ditalini)/i.test(t)) wait += 9;
  for (const m of t.matchAll(SPAN)) {
    const before = t.slice(Math.max(0, m.index - 24), m.index).toLowerCase();
    const after = t.slice(m.index + m[0].length, m.index + m[0].length + 16).toLowerCase();
    if (/(every|per|within|up to|lasts?|keeps?|last|another day|ahead|before|only|after|at|first|holds? heat for|the final|the) $/.test(before) || /^ (ahead|before|per|of the|earlier|later|or overnight)/.test(after)) continue;
    let min;
    if (m[1]) min = 30;
    else if (m[2]) {
      const low = Math.max(num(m[2]), num(m[3])) * 60 + (m[4] ? 30 : 0) + num(m[5]);
      const high = m[6] || m[7] ? num(m[6]) * 60 + num(m[7]) : 0;
      min = Math.max(low, high);
    } else min = Math.max(num(m[8]), num(m[9])) / (/^sec/i.test(m[11]) ? 60 : 1);
    if (min > 6 * 60) continue; // that's the kind of waiting `ahead` covers
    const near = t.slice(Math.max(0, m.index - 90), m.index + m[0].length + 60);
    if (/^ (a|each|per|on each|on the other) (side|batch)/.test(after)) min *= 2;
    const oven = OVEN.test(near) && min > 4;
    if (!oven && (min <= 5 || (BUSY.test(near) && min <= 25)) && !/\b(rest|leave|stand|cool|soak|chill|sit)\b/i.test(before)) hands += min;
    else wait += min;
  }
  return [hands, wait];
}

const AHEAD = { marinat: /marinat|leave|fridge|chill/i, chill: /chill|fridge|refrigerat|set/i, soak: /soak/i, rest: /rest|refrigerat|leave/i, prov: /prove|rise|doubled|puffy|refrigerat/i, freez: /freez/i, salt: /salt/i, dry: /dry|uncovered|fridge/i, cur: /cur|fridge|turn/i, cool: /cool/i, stand: /stand|leave|sit/i, ferment: /ferment|leave/i };
const aheadMinutes = (s) => { const m = /(\d+)(?: to (\d+)(½)?)? (min|h|day)/.exec(s); return /overnight/.test(s) ? 600 : m ? (Number(m[2] ?? m[1]) + (m[3] ? 0.5 : 0)) * (m[4] === 'min' ? 1 : m[4] === 'h' ? 60 : 1440) : 0; };
/** Which step the "start ahead" waiting belongs to. */
function aheadStep(r, steps) {
  if (!r.ahead) return -1;
  const want = Object.entries(AHEAD).find(([k]) => r.ahead.includes(k))?.[1];
  const n = /\d+/.exec(r.ahead)?.[0];
  const score = (s) => (/overnight|night before|day before/i.test(s) ? (/overnight/.test(r.ahead) ? 5 : 2) : 0) + (want?.test(s) ? 3 : 0) + (n && new RegExp(`\\b${n}\\b[^.]{0,12}(hour|minute|day)|an hour`).test(s) ? 3 : 0) + (/\bhours?\b/.test(s) && /hr|overnight|day/.test(r.ahead) ? 1 : 0);
  const best = steps.map(score);
  const top = Math.max(...best);
  return top >= 3 ? best.indexOf(top) : 0;
}

export const CHOP = /\b(chopped|sliced|diced|grated|crushed|peeled|cut|shredded|picked|trimmed|halved|quartered|minced|zest|deseeded|florets)\b/i;
const ALONG = /^(meanwhile|while|in the meantime|as (?:it|they|the)\b)/i;

const PLAIN = /^(oil|salt|water|pepper|butter|sugar|flour|garlic|lemon|lime|juice|stock|sauce|vinegar|olive|sliced|chopped|fine|fresh|dried|large|small|ground|light|dark|white|black|brown|green|sweet|powder|paste|optional|cold|warm|plus)$/;
const wordsOf = (s) => s.toLowerCase().split(/[^a-zà-ÿ]+/).filter((w) => w.length > 2).map((w) => w.replace(/(ies)$/, 'y').replace(/oes$/, 'o').replace(/([^s])s$/, '$1'));
const STARTS = /^(?:soak|toss|salt|marinate|rinse|roast|toast|dissolve|mix|wrap|press|boil|rest|rub|drain|cook the \S+ ?\S* ?rice|simmer the \S+ ?\S* ?\S* ?(?:lentils|rice|beans))\b/i;
/** Steps like "soak the onion" or "put the rice on" can sit there while you get on with something else. */
function aside(r, out) {
  const foods = new Set(r.ingredients.flatMap((i) => wordsOf(i[2].split(',')[0])).filter((w) => !PLAIN.test(w)));
  const has = out.map((j) => new Set(wordsOf(j.text).filter((w) => foods.has(w))));
  out.forEach((j, i) => {
    const next = out[i + 1];
    if (j.wait < 8 || !next || next.along || !STARTS.test(j.text) || /\b(?:it|them|they|same|pan|pot|tin|tray|sauce|base|mixture|dough|broth|liquid)\b/i.test(next.text.split(/[.,]/)[0])) return;
    const needs = (k) => [...has[i]].some((w) => has[k].has(w));
    if (needs(i + 1)) return;
    const k = out.findIndex((_, n) => n > i && needs(n));
    j.by = k < 0 ? out.length - 1 : k;
  });
}
/** How long it takes from start to finish, done as fast as the waiting allows. */
function length(out) {
  const free = out.map(() => 0);
  let t = 0;
  let end = 0;
  out.forEach((j, i) => {
    t = Math.max(t, free[i]) + j.hands;
    const done = t + (j.ahead ? 0 : j.wait);
    if (j.by < out.length) free[j.by] = Math.max(free[j.by], done);
    end = Math.max(end, done);
  });
  return end;
}

/** Every job in a recipe, in order: { step (-1 is chopping), hands, wait, by } in minutes; `by` is the job that needs its waiting to be over. */
export function jobs(r) {
  const steps = r.method.map((s) => plainStep(s));
  const soak = aheadStep(r, steps);
  const joint = Math.max(0, ...r.ingredients.filter((i) => i[3] === 'Meat & fish' && /^k?g$/.test(i[1])).map((i) => i[0] * (i[1] === 'kg' ? 1000 : 1)));
  const out = steps.map((s, i) => {
    let [hands, wait] = spans(s, joint);
    if (i === soak) wait = aheadMinutes(r.ahead); // not counted in prep or cook, so it isn't part of the sum below
    return { step: i, text: s, hands, wait, along: i > 0 && ALONG.test(s), ahead: i === soak };
  });
  out.forEach((j, i) => { const k = out.findIndex((x, n) => n > i && !x.along); j.by = k < 0 ? out.length : k; });
  const total = r.prep + r.cook;
  const chop = Math.min(r.prep * 0.75, r.ingredients.filter((i) => CHOP.test(i[2])).length * 2);
  // prep + cook is the whole thing start to finish. If the written times add up to more, some of it overlaps.
  if (length(out) + chop > total * 1.08) aside(r, out);
  // Rolling, stuffing and wrapping take longer than they read.
  for (const j of out) if (/\b(?:roll (?:each|out|it|them)|shape|stuff|wrap|pleat|thread|form into|into (?:\d+|eight|six|twelve) balls)\b/i.test(j.text)) j.hands = Math.max(j.hands, 5);
  const slow = out.find((j) => !j.ahead && /one at a time|in batches/i.test(j.text));
  if (slow) slow.hands = Math.max(slow.hands, r.cook * 0.6 - slow.wait);
  // Whatever the written times don't explain is shared out as hands-on time.
  let spare = total - chop - length(out);
  const weight = (j) => Math.min(3, Math.max(0.5, j.text.length / 110));
  const all = out.reduce((n, j) => n + weight(j), 0);
  const most = Math.max(r.prep - chop, 0) + out.length;
  const share = Math.max(out.length * 0.8, Math.max(r.prep - chop, 0) * 0.6, Math.min(spare, most));
  for (const j of out) j.hands += (share * weight(j)) / all;
  spare -= share;
  if (spare > 4) {
    // A simmer or a roast with no time given: what isn't spelled out goes there.
    const longest = out.filter((j) => !j.ahead).sort((a, b) => b.wait - a.wait)[0];
    if (longest) longest.wait += spare;
  }
  if (chop >= 3) { out.unshift({ step: -1, text: '', hands: chop, wait: 0, by: 0 }); for (const j of out) j.by += 1; }
  for (const j of out) { j.hands = Math.max(1, Math.round(j.hands)); j.wait = Math.round(j.wait); }
  return out;
}

/** 0: eat it the moment it's done. 1: happy for a few minutes. 2: happy to wait. */
function patience(r) {
  const end = r.method.slice(-3).join(' ');
  if (r.course === 'sweet' || !r.cook || /\bchill|salad\b/i.test(end)) return 2;
  if (/\b(fry|sear|grill|griddle|crisp|straight away|immediately|char|toss)/i.test(end)) return 0;
  return 1;
}
const heat = (s) => { const m = [...s.matchAll(/(\d{3})\s?°C(?: fan)?/g)].map((x) => Number(x[1])); return m.length && OVEN.test(s) ? m : []; };

/** dishes: [{ r, f }]. eat: a Date. Returns { jobs: [{ r, step, at, hands, wait, until }], start, hands, clash }. */
export function runningOrder(dishes, eat) {
  const T = eat.getTime() / 6e4;
  const busy = []; // [start, end] of everything that needs hands, latest first
  const slot = (end, len) => {
    for (const [a, b] of busy) { if (b <= end - len) break; if (a < end) end = Math.min(end, a); }
    return end;
  };
  const queue = dishes.map(({ r }, i) => ({ r, i, left: jobs(r), next: T, starts: [], wait: patience(r) }));
  const placed = [];
  // The latest it can stop needing you: in time for its waiting to be over when it's needed, and before the next job.
  const latest = (d) => { const j = d.left.at(-1); return Math.min((d.starts[j.by] ?? T) - j.wait, d.next); };
  while (queue.some((d) => d.left.length)) {
    const d = queue.filter((x) => x.left.length).sort((a, b) => latest(b) - latest(a) || a.wait - b.wait || b.i - a.i)[0];
    const j = d.left.at(-1);
    let end = latest(d);
    if (j.wait >= 480) end = Math.min(end, evening(end));
    end = slot(end, j.hands);
    const at = end - j.hands;
    busy.push([at, end]);
    busy.sort((a, b) => b[1] - a[1]);
    placed.push({ r: d.r, step: j.step, at, hands: j.hands, wait: j.wait, ready: end + j.wait, ahead: Boolean(j.ahead) });
    d.left.pop();
    d.next = at;
    d.starts[d.left.length] = at;
  }
  // The oven needs a good 15 minutes to heat up, and two dishes may want it at different temperatures.
  const ovens = [];
  for (const { r } of dishes) {
    let temp = null;
    for (const p of placed.filter((x) => x.r === r && x.step >= 0).sort((a, b) => a.step - b.step)) {
      const text = plainStep(r.method[p.step]);
      const h = heat(text);
      if (h.length) temp = h[0];
      if (temp && p.wait >= 5 && !p.ahead && /\b(roast|bake|oven|tray|tin)/i.test(text)) ovens.push({ r, temp, from: p.at + p.hands, to: p.ready });
      if (h.length) temp = h.at(-1);
    }
  }
  const first = ovens.sort((a, b) => a.from - b.from)[0];
  if (first) placed.push({ r: first.r, step: -2, at: first.from - 20, hands: 0, wait: 0, ready: first.from, temp: first.temp });
  const clash = ovens.flatMap((a, i) => ovens.slice(i + 1).filter((b) => b.r !== a.r && b.from < a.to && a.from < b.to && Math.abs(a.temp - b.temp) >= 15).map((b) => [a, b]))[0];
  const day = (m) => new Date(m * 6e4);
  const list = placed.sort((a, b) => a.at - b.at || a.step - b.step).map((p) => ({ ...p, at: day(p.at), ready: day(p.ready) }));
  return { jobs: list, start: list[0]?.at, hands: placed.reduce((n, p) => n + p.hands, 0), clash: clash && { at: day(Math.max(clash[0].from, clash[1].from)), dishes: clash } };
}
/** A soak or a marinade can go on longer, so start it in the evening and not at four in the morning. */
function evening(end) {
  const d = new Date(end * 6e4);
  const h = d.getHours() + d.getMinutes() / 60;
  if (h >= 8 && h < 21.5) return end;
  if (h < 8) d.setDate(d.getDate() - 1);
  d.setHours(21, 0, 0, 0);
  return d.getTime() / 6e4;
}
