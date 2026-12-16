// Iconic: one theme a day and eight emoji clues from it, gentlest first. Themes run in a shuffled
// cycle (a theme doesn't come back until the others have had a turn); within a theme, clues are
// dealt in an order that spreads the easy, medium and hard ones evenly, so every day gets a mix and
// nothing repeats until the theme has used up all its clues. A theme pinned to dates ("@12-24,12-25")
// appears on those dates only.
import fs from 'node:fs';
import path from 'node:path';
import { CONTENT, rng, hash, shuffle, dateOf } from './lib/util.mjs';
import { parseScene } from '../../public/elevenses/js/games/rebus-scene.js';

export const PER_DAY = 8;
const MIN_GAP = 10; // a theme never returns within this many days

// Emoji added in Unicode 15 and later, which older phones show as empty boxes.
const TOO_NEW = new Set([
  0x1fae8, 0x1fa77, 0x1fa75, 0x1fa76, 0x1faf7, 0x1faf8, 0x1face, 0x1facf, 0x1fabd, 0x1fabf, 0x1fabc, 0x1fabb, 0x1fada, 0x1fadb,
  0x1faad, 0x1faae, 0x1fa87, 0x1fa88, 0x1faaf, 0x1f6dc, 0x1fae9, 0x1fac6, 0x1fabe, 0x1fadc, 0x1fa89, 0x1fa8f, 0x1fadf,
]);
const NEW_ZWJ = [/\u{1F426}\u200D[\u2B1B\u{1F525}]/u, /\u{1F34B}\u200D\u{1F7E9}/u, /\u{1F344}\u200D\u{1F7EB}/u, /\u26D3\uFE0F?\u200D\u{1F4A5}/u, /\u200D\u2194/u];

/** Parse content/iconic.txt. Throws on any problem. */
export function loadIconic() {
  const problems = [];
  const themes = [];
  const seen = new Set();
  let cur = null;
  for (const raw of fs.readFileSync(path.join(CONTENT, 'iconic.txt'), 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || (line.startsWith('#') && !line.startsWith('#️⃣'))) continue;
    if (line.startsWith('== ')) {
      let rest = line.slice(3).trim();
      let dates = null;
      const m = rest.match(/\s@([0-9,-]+)$/);
      if (m) {
        dates = m[1].split(',');
        for (const d of dates) if (!/^\d\d-\d\d$/.test(d)) problems.push(`bad date "${d}" in ${line}`);
        rest = rest.slice(0, m.index).trim();
      }
      const [name, note = ''] = rest.split(' | ').map((s) => s.trim());
      cur = { name, note, dates, items: [] };
      themes.push(cur);
      continue;
    }
    if (!cur) {
      problems.push(`clue before any theme: ${line}`);
      continue;
    }
    const parts = line.split(' | ');
    if (parts.length !== 3) {
      problems.push(`bad line: ${line}`);
      continue;
    }
    const [d, answer, scene] = parts.map((s) => s.trim());
    if (!/^[123]$/.test(d)) problems.push(`bad difficulty: ${line}`);
    if (!/^[a-z]+([ -][a-z]+)*$/.test(answer)) problems.push(`answer must be lower-case words: ${line}`);
    if (seen.has(answer)) problems.push(`duplicate answer: ${answer}`);
    seen.add(answer);
    try {
      parseScene(scene);
    } catch (e) {
      problems.push(`${e.message}: ${line}`);
    }
    for (const ch of scene) if (TOO_NEW.has(ch.codePointAt(0))) problems.push(`emoji too new (U+${ch.codePointAt(0).toString(16).toUpperCase()}): ${line}`);
    for (const re of NEW_ZWJ) if (re.test(scene)) problems.push(`emoji too new: ${line}`);
    cur.items.push({ d: +d, answer, scene });
  }
  for (const t of themes) if (t.items.length < PER_DAY + 2) problems.push(`theme "${t.name}" has only ${t.items.length} clues`);
  if (problems.length) throw new Error('Iconic bank problems:\n' + problems.join('\n'));
  return themes;
}

/** One pass through a theme's clues: each difficulty shuffled, then interleaved evenly. */
function dealOrder(ids, diffOf, rand) {
  const byD = [1, 2, 3].map((d) => shuffle(ids.filter((id) => diffOf(id) === d), rand));
  const keyed = [];
  for (const group of byD) group.forEach((id, k) => keyed.push([(k + 0.25 + rand() * 0.5) / group.length, id]));
  return keyed.sort((a, b) => a[0] - b[0]).map(([, id]) => id);
}

export function genIconic(N) {
  const themes = loadIconic();
  const q = [];
  const ids = themes.map((t, ti) => t.items.map((x) => q.push([ti, x.answer, x.scene, x.d]) - 1));
  const bank = { t: themes.map((t) => [t.name, t.note]), q };
  const diffOf = (id) => q[id][3];

  const regular = themes.map((t, i) => i).filter((i) => !themes[i].dates);
  let cycle = [];
  let cycles = 0;
  const recent = [];
  const nextTheme = () => {
    if (!cycle.length) {
      const rand = rng(hash('iconic-themes') + ++cycles * 104729);
      cycle = shuffle(regular, rand);
      // Anything from the end of the last cycle moves past the first MIN_GAP slots of this one.
      const blocked = new Set(recent.slice(-MIN_GAP));
      for (let i = 0; i < MIN_GAP; i++) {
        if (!blocked.has(cycle[i])) continue;
        const free = cycle.map((t, j) => j).filter((j) => j >= MIN_GAP && !blocked.has(cycle[j]));
        const j = free[Math.floor(rand() * free.length)];
        [cycle[i], cycle[j]] = [cycle[j], cycle[i]];
      }
    }
    return cycle.shift();
  };
  const queues = themes.map(() => []);
  const deals = themes.map(() => 0);
  const lastTime = themes.map(() => []);
  const take = (ti) => {
    const today = [];
    while (today.length < PER_DAY) {
      if (!queues[ti].length) {
        // A fresh pass: clues shown last time (or already today) wait until the end of it.
        const fresh = dealOrder(ids[ti], diffOf, rng(hash(`iconic-${themes[ti].name}`) + ++deals[ti] * 7919));
        const hold = new Set([...lastTime[ti], ...today]);
        queues[ti] = [...fresh.filter((id) => !hold.has(id)), ...fresh.filter((id) => hold.has(id))];
      }
      const id = queues[ti].shift();
      if (!today.includes(id)) today.push(id);
    }
    lastTime[ti] = today.slice();
    return today.sort((a, b) => diffOf(a) - diffOf(b) || a - b);
  };

  const days = [];
  for (let day = 0; day < N; day++) {
    const md = dateOf(day).slice(5);
    let ti = themes.findIndex((t) => t.dates?.includes(md));
    if (ti < 0) {
      ti = nextTheme();
      recent.push(ti);
    }
    days.push([ti, take(ti)]);
  }
  return { bank, days, themes };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { bank, days, themes } = genIconic(+process.argv[2] || 5);
  console.log(`${themes.length} themes, ${bank.q.length} clues`);
  for (const t of themes) console.log(`  ${t.name.padEnd(26)} ${String(t.items.length).padStart(3)}  (${[1, 2, 3].map((d) => t.items.filter((x) => x.d === d).length).join('/')})${t.dates ? '  ' + t.dates.join(',') : ''}`);
  for (const [i, [ti, list]] of days.slice(0, 5).entries()) console.log(`${dateOf(i)} ${bank.t[ti][0]}: ${list.map((id) => bank.q[id][1]).join(' · ')}`);
}
