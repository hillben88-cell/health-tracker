// Shared helpers for the Elevenses puzzle build scripts.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const CONTENT = path.join(ROOT, 'content');
export const OUT = path.resolve(ROOT, '..', 'public', 'elevenses', 'data');

// Puzzle No. 1 is on EPOCH. Puzzles are generated up to END (inclusive).
export const EPOCH = '2026-09-01';
export const END = '2030-12-31';

export function dayCount(from = EPOCH, to = END) {
  return Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000) + 1;
}
export function dateOf(index) {
  return new Date(Date.parse(EPOCH + 'T00:00:00Z') + index * 86400000).toISOString().slice(0, 10);
}

// mulberry32 PRNG
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
export function shuffle(arr, rand) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function pick(arr, rand) {
  return arr[Math.floor(rand() * arr.length)];
}

let _lex;
/** Map word -> {level, zipf} from the SCOWL/wordfreq lexicon. */
export function lexicon() {
  if (_lex) return _lex;
  _lex = new Map();
  for (const line of fs.readFileSync(path.join(ROOT, 'lexicon', 'lexicon.tsv'), 'utf8').split('\n')) {
    if (!line) continue;
    const [w, l, z] = line.split('\t');
    _lex.set(w, { level: +l, zipf: +z });
  }
  return _lex;
}

export function readLines(file) {
  return fs
    .readFileSync(path.join(CONTENT, file), 'utf8')
    .split('\n')
    .map((l) => l.replace(/\r$/, ''))
    .filter((l) => l.trim() && !l.trim().startsWith('#'));
}

const wordsIn = (file) => readLines(file).flatMap((l) => l.trim().toLowerCase().split(/\s+/));
/** Words that must never appear: rude ones (blocklist.txt) and derogatory ones (derogatory.txt). */
export function blocklist() {
  return new Set([...wordsIn('blocklist.txt'), ...wordsIn('derogatory.txt')]);
}
/** The rude words alone. Spokes picks its letters with these, so adding to derogatory.txt never changes a wheel. */
export function letterBlocklist() {
  return new Set(wordsIn('blocklist.txt'));
}
export function derogatory() {
  return new Set(wordsIn('derogatory.txt'));
}

export function writeJSON(name, data) {
  fs.mkdirSync(OUT, { recursive: true });
  const file = path.join(OUT, name);
  fs.writeFileSync(file, JSON.stringify(data));
  return fs.statSync(file).size;
}

// ---------------------------------------------------------------- keeping published days, spacing repeats

// Days up to and including PUBLISHED_TO are kept exactly as already published: the Pub Quiz, Rebus
// and Iconic builds read them back from data/ and only schedule the days after. When a bank grows or
// the scheduling changes, move this forward to the day the change goes live (never back).
export const PUBLISHED_TO = '2026-12-25';
// A question, puzzle or clue never comes back within this many days.
export const REPEAT_GAP = 60;

/** A published data file (e.g. "quiz/bank.json"), or null. */
export function readPublished(name) {
  const file = path.join(OUT, name);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

/**
 * The days already published for a game, EPOCH to PUBLISHED_TO, read back from data/<game>/<year>.json.
 * sameItem(id) must say whether bank item id is still the one those days were built with, so that a
 * line inserted mid-bank (shifting every id after it) is caught instead of silently changing old days.
 * idsOf(day) lists the bank ids a day uses. to is the last day kept, for a game with its own date.
 */
export function publishedDays(game, sameItem, idsOf = (d) => d.flat(Infinity), to = PUBLISHED_TO) {
  const n = dayCount(EPOCH, to);
  const dir = path.join(OUT, game);
  const days = [];
  if (fs.existsSync(dir)) {
    for (const f of fs.readdirSync(dir).filter((x) => /^\d{4}\.json$/.test(x))) {
      const { first, days: list } = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      const start = dayCount(EPOCH, first) - 1;
      list.forEach((d, i) => start + i < n && (days[start + i] = d));
    }
  }
  const kept = [];
  for (let i = 0; i < n && days[i] !== undefined; i++) kept.push(days[i]);
  const bad = new Set();
  for (const d of kept) for (const id of idsOf(d)) if (!sameItem(id)) bad.add(id);
  if (bad.size) throw new Error(`${game}: published days use bank items that have changed or moved (ids ${[...bad].slice(0, 8).join(', ')}). Add new lines at the end of the bank only.`);
  return kept;
}

/**
 * Picks items so that none comes back within REPEAT_GAP days. last[id] is the day an item was last
 * used. Picks at random from the longest-unused quarter of the items that are free, so the order
 * doesn't settle into a fixed rotation. Returns null if every item was used too recently.
 */
export function freshPicker(salt) {
  const last = new Map();
  const key = (id) => hash(`${salt}-${id}-${last.get(id) ?? -1}`);
  const free = (ids, day) => ids.filter((id) => !last.has(id) || day - last.get(id) >= REPEAT_GAP);
  return {
    last,
    use(id, day) {
      last.set(id, day);
    },
    free,
    /** The free items in ids, longest unused first. */
    ranked(ids, day) {
      return free(ids, day).sort((a, b) => (last.get(a) ?? -1e9) - (last.get(b) ?? -1e9) || key(a) - key(b));
    },
    pick(ids, day, rand) {
      const r = this.ranked(ids, day);
      if (!r.length) return null;
      const id = r[Math.floor(rand() * Math.max(1, Math.ceil(r.length / 4)))];
      last.set(id, day);
      return id;
    },
  };
}
