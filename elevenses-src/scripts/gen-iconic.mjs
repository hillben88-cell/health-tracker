// Iconic: one theme a day and eight emoji clues from it, gentlest first. The theme is one of the
// longest-rested, and never one seen in the last THEME_GAP days; its clues mix easy, medium and hard,
// and no clue comes back within REPEAT_GAP days. A theme pinned to dates ("@12-24,12-25") appears on
// those dates only. Days already published are kept as they were. Clue and theme ids follow file
// order, so new themes go at the end of iconic.txt.
import fs from 'node:fs';
import path from 'node:path';
import { CONTENT, rng, hash, dateOf, freshPicker, publishedDays, readPublished } from './lib/util.mjs';
import { parseScene } from '../../public/elevenses/js/games/rebus-scene.js';

export const PER_DAY = 8;
const THEME_GAP = 30; // a theme never returns within this many days (dated themes aside)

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

export function genIconic(N) {
  const themes = loadIconic();
  const q = [];
  const ids = themes.map((t, ti) => t.items.map((x) => q.push([ti, x.answer, x.scene, x.d]) - 1));
  const bank = { t: themes.map((t) => [t.name, t.note]), q };
  const diffOf = (id) => q[id][3];

  // Days already published stay as they were.
  const prev = readPublished('iconic/bank.json');
  const same = (id) => prev?.q[id] && q[id] && prev.q[id][1] === q[id][1] && prev.t[prev.q[id][0]][0] === bank.t[q[id][0]][0];
  const days = publishedDays('iconic', same, (d) => d[1]);
  const clues = freshPicker('iconic3');
  const themeLast = new Map();
  days.forEach(([ti, list], day) => {
    themeLast.set(ti, day);
    list.forEach((id) => clues.use(id, day));
  });

  // Eight clues that haven't been seen for REPEAT_GAP days, spread across easy, medium and hard the
  // way the theme's own free clues are, and the longest unused first within each level.
  const deal = (ti, day, rand) => {
    const byD = [1, 2, 3].map((d) => clues.ranked(ids[ti].filter((id) => diffOf(id) === d), day));
    const keyed = [];
    for (const group of byD) group.forEach((id, k) => keyed.push([(k + 0.25 + rand() * 0.5) / group.length, id]));
    return keyed.sort((a, b) => a[0] - b[0]).slice(0, PER_DAY).map(([, id]) => id);
  };
  const regular = themes.map((t, i) => i).filter((i) => !themes[i].dates);
  let late = 0;
  for (let day = days.length; day < N; day++) {
    const rand = rng(hash('iconic3-day') + day * 2654435761);
    const md = dateOf(day).slice(5);
    let ti = themes.findIndex((t) => t.dates?.includes(md));
    if (ti < 0) {
      // The longest-rested themes that are out of their THEME_GAP and have eight clues free.
      const ok = regular
        .filter((i) => !themeLast.has(i) || day - themeLast.get(i) >= THEME_GAP)
        .filter((i) => clues.free(ids[i], day).length >= PER_DAY)
        .sort((a, b) => (themeLast.get(a) ?? -1e9) - (themeLast.get(b) ?? -1e9) || hash(`ic-${a}-${day}`) - hash(`ic-${b}-${day}`));
      ti = ok.length ? ok[Math.floor(rand() * Math.min(3, ok.length))] : regular.sort((a, b) => themeLast.get(a) - themeLast.get(b))[0];
    }
    let list = deal(ti, day, rand);
    if (list.length < PER_DAY) {
      late += PER_DAY - list.length; // not enough free: top up with the theme's longest-unused clues
      const rest = ids[ti].filter((id) => !list.includes(id)).sort((a, b) => (clues.last.get(a) ?? -1e9) - (clues.last.get(b) ?? -1e9));
      list = [...list, ...rest.slice(0, PER_DAY - list.length)];
    }
    list.forEach((id) => clues.use(id, day));
    themeLast.set(ti, day);
    days.push([ti, list.sort((a, b) => diffOf(a) - diffOf(b) || a - b)]);
  }
  return { bank, days, themes, late };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { bank, days, themes, late } = genIconic(+process.argv[2] || 115);
  console.log(`${themes.length} themes, ${bank.q.length} clues, late repeats ${late}`);
  for (const t of themes) console.log(`  ${t.name.padEnd(26)} ${String(t.items.length).padStart(3)}  (${[1, 2, 3].map((d) => t.items.filter((x) => x.d === d).length).join('/')})${t.dates ? '  ' + t.dates.join(',') : ''}`);
  for (const [i, [ti, list]] of days.entries()) if (i >= days.length - 5) console.log(`${dateOf(i)} ${bank.t[ti][0]}: ${list.map((id) => bank.q[id][1]).join(' · ')}`);
}
