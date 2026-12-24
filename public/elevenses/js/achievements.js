// Elevenses — the daily streak (any puzzle counts), badges to collect and personal bests.
//
// Everything here is worked out from the scores already saved on this device, so it works offline,
// needs no account, and players who were here before badges arrived get credit for what they've done.
// The only extra thing remembered is which badges this device has already celebrated.
//
// Choices behind the design (see the README for sources):
// - Any finished puzzle counts, win or lose, so one hard puzzle never costs a streak.
// - Rest days: every 7 days in a row banks one (up to 2). A missed day uses one automatically. People
//   who can recover a slip keep going; people whose streak simply breaks often stop altogether.
// - Milestones come thick and fast at first (2, 3, 5, 7 days) for early wins, then spread out.
// - Progress is shown as a bar towards the next milestone, or towards beating your own best.
// - After a break the home card talks about what you've built (puzzles, badges), not the lost number.
import { store, today, addDays, daysBetween } from './core.js';

const SEEN_KEY = 'elevenses.badges';
const CLUB_RUN = 3; // Spokes counts towards the daily streak from this rank
export const MAX_RESTS = 2;
export const REST_EVERY = 7;

/** Does this record count as a finished puzzle for the daily streak? Win or lose; Spokes from Club Run. */
export const counts = (gameId, r) => !!r && (!!r.done || (gameId === 'spokes' && (r.rank ?? 0) >= CLUB_RUN));

export const dayOf = (ms) => {
  const n = new Date(ms);
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
};
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

/* ---------------- Badges ---------------- */
// Each group is a ladder of steps [n, name]. A badge is earned once the group's value reaches n.
export const GROUPS = [
  {
    id: 'streak', name: 'Daily streak', icon: '🔥',
    how: (n) => `Finish a puzzle ${n} days in a row. Any game counts.`,
    value: (p) => p.best, now: (p) => p.current, unit: (n) => plural(n, 'day'),
    steps: [[2, 'Back for More'], [3, 'Hat-trick'], [5, 'High Five'], [7, 'Full Week'], [10, 'Double Figures'], [14, 'Fortnight'], [21, 'Three-Week Wonder'], [30, 'Full Month'], [50, 'Half Century'], [100, 'Century'], [200, 'Double Century'], [365, 'Year of Elevenses']],
  },
  {
    id: 'five', name: 'Five a Day', icon: '🍎',
    how: (n) => (n === 1 ? 'Finish 5 puzzles in one day.' : `Finish 5 or more puzzles a day, ${n} days in a row.`),
    value: (p) => p.fiveBest, now: (p) => p.fiveCurrent, unit: (n) => plural(n, 'day'),
    steps: [[1, 'Five a Day'], [2, 'Second Helping'], [3, 'Hearty Appetite'], [7, 'Balanced Diet'], [14, 'Fortnight Feast'], [30, 'Puzzle Gourmet']],
  },
  {
    id: 'house', name: 'Full House', icon: '🏠',
    how: (n) => (n === 1 ? 'Finish all 11 games in one day.' : `Finish all 11 games in a day, on ${n} different days.`),
    value: (p) => p.fullHouses, unit: (n) => plural(n, 'day'),
    steps: [[1, 'Full House'], [5, 'Clean Sweep'], [20, 'House Proud']],
  },
  {
    id: 'explore', name: 'Explorer', icon: '🧭',
    how: (n) => (n === 11 ? 'Finish a puzzle in every one of the 11 games.' : `Finish a puzzle in ${n} different games.`),
    value: (p) => p.gamesTried, unit: (n) => plural(n, 'game'),
    steps: [[5, 'Pick and Mix'], [11, 'The Full Set']],
  },
  {
    id: 'total', name: 'Puzzles finished', icon: '☕',
    how: (n) => (n === 1 ? 'Finish your first puzzle.' : `Finish ${n} puzzles in all.`),
    value: (p) => p.total, unit: (n) => plural(n, 'puzzle'),
    steps: [[1, 'First Cuppa'], [10, 'Warming Up'], [25, 'Regular'], [50, 'Fifty Up'], [100, 'Ton Up'], [250, 'Old Hand'], [500, 'Puzzle Master'], [1000, 'Living Legend']],
  },
  {
    id: 'perfect', name: 'Perfect games', icon: '⭐',
    how: (n) => (n === 1 ? 'Play a perfect game: no hints, reveals or slips.' : `Play ${n} perfect games: no hints, reveals or slips.`),
    value: (p) => p.perfect, unit: (n) => plural(n, 'perfect game'),
    steps: [[1, 'Flawless'], [10, 'Perfect Ten'], [50, 'Immaculate']],
  },
  {
    id: 'comeback', name: 'Comeback', icon: '🚲',
    how: () => 'Come back after a week or more away and play 3 days in a row.',
    value: (p) => p.comebacks,
    steps: [[1, 'Back in the Saddle']],
  },
  { id: 'early', hidden: true, name: 'Early Bird', icon: '🌅', how: () => 'Finish a puzzle between 4am and 7am.', value: (p) => p.early, steps: [[1, 'Early Bird']] },
  { id: 'tea', hidden: true, name: 'Elevenses', icon: '🫖', how: () => 'Finish a puzzle at elevenses, between 11 and noon.', value: (p) => p.elevenses, steps: [[1, 'Elevenses']] },
  { id: 'owl', hidden: true, name: 'Night Owl', icon: '🦉', how: () => 'Finish a puzzle between 11pm and 4am.', value: (p) => p.owl, steps: [[1, 'Night Owl']] },
];

/** Every badge id, e.g. "streak7", "five1", "owl1". The server only counts ids from this list. */
export const BADGE_IDS = GROUPS.flatMap((g) => g.steps.map(([n]) => g.id + n));

/** Every badge with whether it's earned and how far along it is. */
export function badges(p) {
  return GROUPS.flatMap((g) => {
    const value = g.value(p);
    const now = g.now ? g.now(p) : value;
    return g.steps.map(([n, name], i) => ({
      id: g.id + n, group: g, n, name, icon: g.icon, step: i, hidden: !!g.hidden,
      how: g.how(n), earned: value >= n, progress: Math.min(now, n),
    }));
  });
}

/* ---------------- Progress ---------------- */
/** The daily streak, rest days, totals and everything the badges need, from the saved scores.
 *  A `special` one-off (the Christmas quiz) counts as a finished puzzle, but not towards the badges for
 *  playing all eleven games. */
export function progress(games) {
  const t = today();
  const daily = games.filter((g) => !g.special);
  const days = new Map(); // activity day -> { n, games }
  const tried = new Set();
  let total = 0, perfect = 0, early = 0, elevenses = 0, owl = 0;
  for (const g of games) {
    for (const [date, r] of Object.entries(store.all(g.id))) {
      if (!counts(g.id, r)) continue;
      // The day it was finished, which for an archive puzzle isn't the puzzle's own date.
      const at = r.solvedAt || r.finishedAt;
      let day = at ? dayOf(at) : date;
      if (day > t) day = t; // a clock that has been changed
      const e = days.get(day) || { n: 0, games: new Set() };
      e.n++;
      if (!g.special) e.games.add(g.id);
      days.set(day, e);
      total++;
      if (!g.special) tried.add(g.id);
      try {
        if (r.done && g.perfect?.(r)) perfect++;
      } catch {} // an unreadable old record just doesn't count as perfect
      if (at) {
        const hr = new Date(at).getHours();
        if (hr >= 4 && hr < 7) early++;
        if (hr === 11) elevenses++;
        if (hr >= 23 || hr < 4) owl++;
      }
    }
  }

  // Walk every day from the first puzzle to today. Today only counts once played: until then the
  // streak shown is the one that today can extend.
  let current = 0, best = 0, prevBest = 0, rests = 0, comebacks = 0, gap = 0, back = false;
  let fiveCurrent = 0, fiveBest = 0, fullHouses = 0;
  const restDays = [];
  const first = [...days.keys()].sort()[0];
  if (first) {
    for (let d = first; d <= t; d = addDays(d, 1)) {
      if (d === t) prevBest = best; // the best before today, to spot a new one
      const e = days.get(d);
      if (e) {
        if (gap >= 7) back = true; // back after a week or more away
        gap = 0;
        current++;
        if (current % REST_EVERY === 0 && rests < MAX_RESTS) rests++;
        if (back && current >= 3) (comebacks++, (back = false));
        if (e.n >= 5) fiveCurrent++;
        else if (d !== t) fiveCurrent = 0; // today may yet reach five
        if (e.games.size >= daily.length) fullHouses++;
      } else if (d !== t) {
        gap++;
        if (current > 0 && rests > 0) {
          rests--;
          restDays.push(d);
        } else {
          current = 0;
          rests = 0;
        }
        fiveCurrent = 0;
      }
      best = Math.max(best, current);
      fiveBest = Math.max(fiveBest, fiveCurrent);
    }
  }
  const lastRest = restDays.at(-1);
  return {
    current, best, prevBest, rests, total, perfect, fiveCurrent, fiveBest, fullHouses, comebacks, early, elevenses, owl,
    gamesTried: tried.size,
    gameCount: daily.length,
    activeDays: days.size,
    playedToday: days.has(t),
    todayCount: days.get(t)?.n || 0,
    // A rest day covered yesterday (or the day before) and the streak is still going.
    restSaved: current > 0 && lastRest && daysBetween(lastRest, t) <= MAX_RESTS ? lastRest : null,
  };
}

const STREAK = GROUPS[0];
/** What the streak is heading for next: the next milestone, or beating your own best. */
export function nextGoal(p) {
  const { current, best } = p;
  if (current < best) return { target: best + 1, label: `${plural(best + 1 - current, 'more day')} to beat your best of ${best}`, beat: true };
  const step = STREAK.steps.find(([n]) => n > current);
  if (!step) return { target: current + 1, label: 'Every day is a new best', beat: true };
  const [n, name] = step;
  return { target: n, label: `${plural(n - current, 'more day')} for ${name}`, badge: name };
}

/* ---------------- Which badges have been celebrated ---------------- */
function readSeen() {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN_KEY));
    return v && Array.isArray(v.seen) ? v : null;
  } catch {
    return null;
  }
}
function writeSeen(v) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(v));
  } catch {}
}

/** Badges earned but not yet celebrated. The first time this runs on a device, badges already
 *  earned are quietly noted (they're introduced on the home screen instead of each popping up). */
export function unseen(list) {
  const earned = list.filter((b) => b.earned);
  let s = readSeen();
  if (!s) {
    const ids = earned.map((b) => b.id);
    s = { seen: ids, viewed: ids, intro: earned.length };
    writeSeen(s);
    return [];
  }
  const seen = new Set(s.seen);
  return earned.filter((b) => !seen.has(b.id));
}
export function markSeen(ids) {
  const s = readSeen() || { seen: [] };
  s.seen = [...new Set([...s.seen, ...ids])];
  writeSeen(s);
}
/** Players who were here before badges arrived: how many they'd already earned, until they look. */
export const introCount = () => readSeen()?.intro || 0;
/** Badges earned since the collection on the Stats screen was last looked at. */
export function notViewed(list) {
  const viewed = new Set(readSeen()?.viewed || []);
  return list.filter((b) => b.earned && !viewed.has(b.id));
}
/** The collection has been looked at: nothing is "new" any more. */
export function markViewed(list) {
  const s = readSeen() || { seen: [] };
  s.viewed = list.filter((b) => b.earned).map((b) => b.id);
  delete s.intro;
  writeSeen(s);
}

/** Was any other puzzle finished today? (So finishing this one is what keeps the streak going.) */
export function playedTodayExcept(games, gameId, date) {
  const t = today();
  return games.some((g) =>
    Object.entries(store.all(g.id)).some(([d, r]) => !(g.id === gameId && d === date) && counts(g.id, r) && (r.solvedAt || r.finishedAt ? dayOf(r.solvedAt || r.finishedAt) : d) === t),
  );
}

/** For the anonymous daily count: the streak as a band, never the exact number. */
export function streakBand(n) {
  if (n <= 0) return '0';
  if (n === 1) return '1';
  if (n < 7) return '2-6';
  if (n < 14) return '7-13';
  if (n < 30) return '14-29';
  return '30+';
}

/** All progress was deleted or replaced from a backup: start the badge record afresh. */
export function resetBadges() {
  try {
    localStorage.removeItem(SEEN_KEY);
  } catch {}
}
