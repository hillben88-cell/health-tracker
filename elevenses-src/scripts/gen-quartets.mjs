// Quartets: sixteen tiles, four hidden groups of four. The same four words never make a group twice.
import { readLines, rng, hash, shuffle, dateOf, publishedDays } from './lib/util.mjs';

// Days up to and including this one stay exactly as published. Before rebuilding, move it forward to
// the last day players may already have seen (a day ahead of the UK, for players further east).
const KEEP_TO = '2026-12-28';
const THEME_GAP = 55; // days before a theme can come back
const NEAR_GAP = 365; // days before a group can come back with three of its four words the same

export function loadCategories() {
  return readLines('quartets.txt').map((line, id) => {
    const [level, tags, title, members] = line.split('|').map((s) => s.trim());
    return {
      id,
      level: +level,
      tags: tags.split(',').map((t) => t.trim()).filter((t) => t && t !== '-'),
      title,
      members: [...new Set(members.split(',').map((m) => m.trim().toUpperCase()).filter(Boolean))],
    };
  });
}

/** Every way to choose four of n words, each as a bitmask of their positions. */
function foursOf(n) {
  const out = [];
  for (let a = 0; a < n - 3; a++) for (let b = a + 1; b < n - 2; b++) for (let c = b + 1; c < n - 1; c++) for (let d = c + 1; d < n; d++) out.push((1 << a) | (1 << b) | (1 << c) | (1 << d));
  return out;
}
const bits = (x) => { let n = 0; for (; x; x &= x - 1) n++; return n; };
const maskOf = (c, words) => c.members.reduce((m, w, i) => (words.includes(w) ? m | (1 << i) : m), 0);

export function genQuartets(N) {
  const cats = loadCategories();
  const bad = cats.filter((c) => c.members.length < 4);
  if (bad.length) throw new Error('Quartets: too few members in ' + bad.map((c) => c.title).join(', '));
  const memberOf = new Map(); // member -> Set(cat ids)
  for (const c of cats) for (const m of c.members) {
    if (!memberOf.has(m)) memberOf.set(m, new Set());
    memberOf.get(m).add(c.id);
  }
  const byLevel = { 1: [], 2: [], 3: [], 4: [] };
  for (const c of cats) byLevel[c.level].push(c);

  // Every possible four per category: whether it's been used, how many earlier groups it shares three
  // words with (near), and the day of the latest of those (nearDay).
  const state = new Map();
  for (const c of cats) {
    if (state.has(c.title)) throw new Error('Quartets: two categories are called ' + c.title);
    state.set(c.title, { c, lastDay: -Infinity, lastMask: 0, fours: foursOf(c.members.length).map((mask) => ({ mask, used: false, near: 0, nearDay: -Infinity })) });
  }
  const use = (title, words, day) => {
    // The same words may also fit another category, so mark them used there too.
    for (const s of state.values()) {
      const mask = maskOf(s.c, words);
      if (s.c.title !== title && bits(mask) < 4) continue;
      for (const f of s.fours) {
        const same = bits(f.mask & mask);
        if (same === 4) f.used = true;
        else if (same === 3) { f.near++; f.nearDay = day; }
      }
      if (s.c.title === title) { s.lastDay = day; s.lastMask = mask; }
    }
  };
  const lastUsed = (c) => state.get(c.title).lastDay;

  /**
   * The best four for a category from the words usable that day, or null. Never a four that has been
   * used before. A four sharing three words with an earlier one must wait NEAR_GAP days.
   */
  function bestFour(c, usable, day, rand) {
    const { fours, lastMask } = state.get(c.title);
    const allowed = maskOf(c, usable);
    let best = null;
    for (const f of fours) {
      if (f.used || (f.mask & ~allowed) || day - f.nearDay < NEAR_GAP) continue;
      const score = f.near * 10 + bits(f.mask & lastMask) + rand() * 0.5;
      if (!best || score < best.score) best = { mask: f.mask, near: f.near, score };
    }
    return best && { near: best.near, four: c.members.filter((_, i) => best.mask & (1 << i)) };
  }

  const out = publishedDays('quartets', () => true, () => [], KEEP_TO);
  out.forEach((d, day) => d.g.forEach((g) => use(g.t, g.m, day)));

  for (let day = out.length; day < N; day++) {
    const rand = rng(hash('quartets-day') + day * 104729);
    let made = null;
    for (let attempt = 0; attempt < 400; attempt++) {
      const slotLevels = [1, 2, rand() < 0.6 ? 3 : 2, rand() < 0.75 ? 4 : 3];
      const chosen = [];
      const tags = new Set();
      for (const lv of slotLevels) {
        const pool = byLevel[lv].filter((c) => !chosen.includes(c) && !c.tags.some((t) => tags.has(t)) && day - lastUsed(c) >= THEME_GAP);
        if (!pool.length) break;
        const c = pool[Math.floor(rand() * pool.length)];
        chosen.push(c);
        c.tags.forEach((t) => tags.add(t));
      }
      if (chosen.length < 4) continue;
      const ids = new Set(chosen.map((c) => c.id));
      const usedText = new Set();
      const groups = [];
      for (const c of chosen) {
        // Words usable for each group: belong to no other chosen category.
        const usable = c.members.filter((m) => [...memberOf.get(m)].every((id) => id === c.id || !ids.has(id)) && !usedText.has(m));
        const best = bestFour(c, usable, day, rand);
        if (!best) break;
        best.four.forEach((m) => usedText.add(m));
        groups.push({ c, four: shuffle(best.four, rand), near: best.near });
      }
      if (groups.length < 4) continue;
      const near = groups.filter((g) => g.near).length;
      if (!made || near < made.near) made = { near, groups };
      if (!near) break;
    }
    if (!made) throw new Error(`Quartets: no puzzle without a repeat for ${dateOf(day)}. Add words or categories to quartets.txt.`);
    // Colour order: by level, ties random.
    const groups = shuffle(made.groups, rand).sort((a, b) => a.c.level - b.c.level);
    for (const g of groups) use(g.c.title, g.four, day);
    out.push({
      g: groups.map((g) => ({ t: g.c.title, m: g.four })),
      o: shuffle(groups.flatMap((g) => g.four), rand),
    });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const q = genQuartets(+process.argv[2] || 10);
  for (const d of q.slice(0, 4)) console.log(d.g.map((g) => `${g.t}: ${g.m.join(', ')}`).join('\n') + '\n');
}
