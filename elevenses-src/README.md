# Elevenses — daily British puzzles

Elevenses is a small daily-puzzle web app built for iPhone (it installs to the Home
Screen and runs full-screen and offline). It has nine games:

| Game | What it is |
| --- | --- |
| **Mini Crossword** | 5×5 quick crossword, fully checked, with a timer. |
| **Midi Crossword** | 9×9 British-style quick crossword (unchecked squares, answer lengths in brackets). |
| **Inkling** | Guess the five-letter word in six goes (British word list, optional hard mode). |
| **Spokes** | A seven-letter word wheel: make words of four or more letters that use the hub letter. Letters can be reused. Every wheel has at least one *Full Circle* word using all seven letters (+10 points). Ranks run from *Stabilisers* to *Yellow Jersey* and *Hors Catégorie* (every counted word). Less common words are accepted as bonus words. **Hints** show words left by first letter and length, two-letter starts, and can reveal the start of a word. |
| **Quartets** | Sixteen words, four hidden groups of four, four lives. Categories are British-flavoured. **Hints** reveal a group's theme (easiest first), then mark its words. |
| **Ramble** | A themed word trail: every letter of the 6×7 grid belongs to one theme word. Find bonus words to earn hints. |
| **Pub Quiz** | Two quizzes of ten a day (three before 22 Dec 2026). Each quiz has one multiple-choice question from every round (general knowledge, history, geography, science, music, TV & film, sport, books, food & drink, Britain): two gentle, four medium, then four hard (four medium and six hard before 26 Dec 2026). One 50:50 per quiz; each quiz earns a title from *Wooden Spoon* (0–2) to *Perfect Pint* (10). |
| **Conundrum** | Five seven-letter anagrams a day, easiest first. Tap the scrambled tiles (or type) to spell each word; every one has a single answer. Hints lock in the next letter; Reveal gives up on a word. Timed, with a perfect day for five without hints. |
| **Crossings** | A criss-cross grid whose 10–13 interlocking words are all spelled from one wheel of eight letters, against a five-minute clock (drag across the wheel, or tap or type; a clue costs 15 seconds). Then a seven-letter conundrum with 30 seconds on the clock. Stars for each part (★★★ for 2:00 left on the grid, 20 seconds left on the conundrum) make a bronze, silver or gold medal. |
| **Rebus** | Nine picture puzzles a day (three easy, three medium, three hard): words, emoji and arrangements on a card stand for a phrase, place, film or saying (MIND over MATTER). The category and letter counts are shown; type the answer and it's checked when every box is full. A hint locks in a letter; Give up shows the answer. Scored out of nine. |
| **Iconic** | One theme a day (Tube stations, countries, biscuits, birds…) and eight emoji clues to it, easiest first. The pictures work like cryptic clues: 💧 🚽 is WATERLOO (water + loo), 👔 🛬 is THAILAND (tie + land). Letter counts are shown; type the answer. Same hint, give up and scoring as Rebus, out of eight. |

Every game has a new puzzle each day at local midnight. Puzzle No. 1 was on
1 September 2026, and puzzles are pre-generated to 31 December 2030. The
**Archive** tab has a calendar for each game, so you can play any past day. Stats and
streaks are tracked per game. A streak only counts puzzles finished on their own day;
for crosswords, the solve must also be without reveals.

The app itself lives in [`public/elevenses/`](../public/elevenses). This folder
(`elevenses-src/`) holds the puzzle content and the scripts that turn it into daily
puzzle data.

**Christmas 2026** (`js/festive.js`, `js/games/christmas.js`): the home screen is dressed up from 25 to
27 December. On Christmas Day a greeting pops up once, leading to the *12 Questions of Christmas*, a one-off
quiz that can only be played that day. It counts towards the daily streak but isn't one of the eleven
games, so it's left out of the archive, stats and the Full House and Explorer badges. The dates are at
the top of `festive.js`; it all switches on and off by the date on the player's phone.

**New Year 2027** (`js/festive.js`): from 1 to 3 January the panel at the top of the home screen says Happy New Year,
with fireworks and a line inviting players to start a daily streak, or to keep going with the one they have.
The first time the home screen is opened on 1 January there are also a few seconds of full-screen fireworks (a tap ends them),
unless the phone is set to reduce motion.

## Putting it on your iPhone

The app is plain static files, so any static host works. It sits in Vite's `public/`
folder, so the existing Vercel deployment of this repo serves it at:

```
https://<your-vercel-domain>/elevenses/
```

On the iPhone:

1. Open that address in **Safari**.
2. Tap **Share** → **Add to Home Screen** → **Add**.
3. Launch Elevenses from the new icon.

It saves itself on the phone and opens from that copy, online or offline (iOS 15.4 or later; iOS 16.2+ recommended).
Opening it only asks the server whether there's a new version, and an update downloads just the files that
changed, which keeps each player to a few requests a day on Vercel's free plan. Progress is stored on the device; use
**Settings → Back up your progress → Export** now and then.

## Sharing with friends and family

Elevenses has no accounts. Each person's progress, stats and
streaks are saved in their own browser on their own phone, so everyone you share it
with gets their own stats automatically. **Settings → Share Elevenses with friends**
sends them the link, and shared results include it too.

**Give Elevenses its own address before sharing it.** On the main deployment it sits
next to the health tracker, which ships with personal Strava history
(`src/data/stravaSeed.json`). Anyone with the main address could open that too. A
separate Vercel project serves *only* the puzzles:

1. In Vercel: **Add New… → Project**, then import this same GitHub repository.
2. Set **Root Directory** to `public` and **Framework Preset** to *Other*.
   Leave the build and output settings empty. The app is then at `/elevenses/` (the bare
   address redirects there, via `public/vercel.json`), the
   private usage page at `/stats/`, and the counting functions in `public/api/` run
   there too. (The live project, `health-tracker-public`, is set up this way, with the
   short address `elevenses-puzzles.vercel.app` added under Settings → Domains.)
3. Deploy. Production deployments are public by default, unlike preview links, which
   ask visitors to sign in to Vercel.
4. Share that address. On iPhone, friends open it in Safari and tap Share → Add to
   Home Screen. On Android, they open it in Chrome and tap **Install** on the home
   screen tip (or ⋮ → Install app). The tip shows the right steps for each phone.

Stats stay on the device, so a friend who switches phones should use **Settings →
Export** first, then **Import** on the new phone. Installing to the Home Screen
matters on iPhone: Safari can clear a website's saved data if it hasn't been opened
for about a week, but Home Screen apps keep theirs.

## Daily streak and badges

`js/achievements.js` works everything out from the scores already saved on the device, so it
works offline and players who were here before badges arrived get credit for what they'd done.
The only extra thing stored is which badges have been celebrated (`elevenses.badges`).

- **Daily streak:** days in a row with at least one finished puzzle, in any game, win or lose.
  Spokes counts from Club Run. An archive puzzle counts on the day it's played.
- **Rest days:** every 7 days in a row banks one (up to 2); a missed day uses one automatically.
- **Badges:** ladders for the daily streak, Five a Day (5+ puzzles a day, days in a row),
  Full House (all 11 in a day), Explorer, puzzles finished and perfect games, plus a comeback
  badge and three hidden ones. Each game's own streak (`streakRule` in each game) still shows
  on the Stats screen, with its best.

Why it's built this way:

- **Any finished puzzle counts, and rest days cover a slip.** Broken streaks sap motivation more
  than unbroken ones help, but much less so when the streak can be repaired (Silverman and
  Barasch, *Journal of Consumer Research*, 2023). Duolingo found the same in practice: allowing
  a second streak freeze raised daily active learners.
- **Early milestones close together (2, 3, 5, 7 days), then spaced out,** with a progress bar to
  the next one. People speed up as a goal gets close (the goal-gradient effect), and feel
  further along when the bar starts part-filled (Nunes and Drèze's endowed progress effect, 2006).
- **After a break, the home card talks about what's been built** (puzzles and badges) and offers a
  fresh start on Mondays and the 1st, rather than showing the lost number.
- **Gentle, gain-framed wording** ("Finish any puzzle today to make it 12"), never
  "you'll lose your streak". Heavily fear-based streak designs get criticised for turning play
  into a chore.
- **Beat your own best:** once a streak falls behind your best, the target becomes beating it.

## Usage counts (anonymous)

To see how many people play, the app sends small anonymous events to `/api/collect`
(`public/api/collect.mjs`), which adds each one to daily totals in a Redis database.
`js/track.js` is the client side.

- **Counted:** app opens; once per device per day/week/month an "active player" tick, with
  its country (Vercel's two-letter lookup), kind of device (iPhone, iPad, Android or
  computer) and whether it's the Home Screen app; a device's first ever open; for each
  game, puzzles started, finished and perfect (today's puzzle and archive kept apart); for
  today's puzzles, which of the day's games each device started first (and in what order),
  whether it played that game the day before, and a banded result once finished (time band,
  checks and reveals, guesses, mistakes, hints, quiz scores, medals; see `MILESTONES` in
  `public/api/_db.mjs`); Spokes ranks reached; for Rebus and Iconic, how each clue ended;
  result shares; games started from the home screen's *Today's picks* or from *Play next*
  on a result screen; how often the
  one-off prompts were shown (the Home Screen reminder, shown each time Elevenses is opened in a phone browser, and the share prompt) and Share
  tapped on it; the UK hour of each open; and where a visit came from, as one name from
  `SOURCES` in `public/api/_db.mjs` (counted for a new player's first open, and for every visit
  that arrived by a link). The app works it out from a tag on the link
  (`elevenses-puzzles.vercel.app/?from=bluesky`, also `utm_source`), else from the app whose
  built-in browser opened it (Instagram, Threads, Facebook), else from the kind of site that
  linked here. It then removes the tag from the address. WhatsApp, texts and most email apps
  don't pass anything on, so their links only show up when tagged. Once a day, the player's
  daily streak as a band (`STREAK_BANDS`: 0, 1, 2–6, 7–13, 14–29, 30+ days), and the name of
  each badge as it's earned (`BADGES`).
- **Not stored:** names, IDs, cookies, IP addresses, user agents, referring pages, words or answers. Each
  kind of total is kept separately, so they can't be combined into a picture of one player.
  The device itself only remembers when it was last counted, plus the events waiting to be
  sent: they go in one message when the player leaves the app (or after ten minutes of play),
  and if the counter is down the app waits 15 minutes before trying again.
- **Off switch:** Settings → *Share anonymous usage counts*. Browsers sending Global Privacy
  Control (or Do Not Track) never send anything. Under the UK's Data (Use and Access) Act 2025,
  analytics used only for aggregate statistics to improve a service don't need a consent
  pop-up, provided people are told (Settings → About) and can opt out.

**Setting it up** (in the Vercel project that serves `public`):

1. **Storage → Create Database → Upstash for Redis**, free plan, and connect it to the
   project. Vercel adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_…`;
   a custom prefix also works).
2. **Settings → Environment Variables:** add `STATS_KEY` with a password of your choice.
3. Redeploy. The stats page is at `/stats/`; it asks for that password.

The database is shared with Dollop, the recipe app, which keeps its syncing there under keys starting `dollop:`
(`public/api/dollop-sync.mjs`).

Without a database the endpoint quietly does nothing, so the app works either way. Local
development never sends counts (unless `localStorage['elevenses.track.test']` is set).

## Morning notification

One a day, saying the puzzles are ready, for anyone who turns it on. The installed app asks when it's opened, and never
again once it's had a no; it can be turned on or changed later in Settings → *Morning notification*. It's web push: free, with no App Store.

- **On the phone:** `js/bell.js` asks permission and registers the phone, `app.js` has the screen (`bellSheet`), and
  `sw.js` shows the notification and opens today's puzzles when it's tapped. iPhones need iOS 16.4 or later and the
  app opened from the Home Screen, so anyone in a browser tab gets the steps for that instead.
- **On the server:** `public/api/bell.mjs` (turn on, change the hour, send one now, turn off) and
  `public/api/remind.mjs` (the hourly run), both using `public/api/_push.mjs`. The `web-push` library is listed in
  `public/package.json`; Vercel installs it.
- **The schedule:** Vercel's free plan runs each scheduled job once a day at most, at any point in its hour, but
  allows 100, so `public/vercel.json` has 24, one for each hour. Each run sends to the phones whose chosen hour it is
  in their own time zone (or was, up to three hours ago). That's why the app says it arrives between, say, 8am and
  9am. A lock in the database means nobody gets the same day's twice.
- **When there's nothing to say, nothing goes out:** the app checks in once a day when it's opened, and a phone that
  has already checked in that day is skipped. That's one extra request a day, only for players who turned it on.
- **What's saved,** under keys starting `elevenses:` in the shared database: the phone's push address, its time zone,
  the chosen hour and the last day it opened the app. Turning it off deletes that, and a phone that no longer exists
  is forgotten when a send comes back 404 or 410.
- **Keys:** the pair that proves a notification came from Elevenses is made the first time it's needed. The private
  one is encrypted with the database's own token (or `APP_SECRET`, if set). If that changes, new keys are made and each
  phone re-registers the next time the app is opened.
- **`CRON_SECRET`** (Settings → Environment Variables, any long random text): Vercel sends it with each scheduled run,
  so nobody else can set one off. Without it, the run only checks that the caller says it's Vercel.

Tests: `cd public && npm install && cd .. && node --test elevenses-src/tests/*.test.mjs`

> Local preview: `cd public/elevenses && python3 -m http.server 8000`, then open
> <http://localhost:8000>. (With `npm run dev`, use `/elevenses/index.html`
> explicitly, because Vite's dev server hands bare folders to the main app.)

## How the puzzles are made

All puzzle data is generated ahead of time by `scripts/build.mjs` into
`public/elevenses/data/<game>/<year>.json`. Each daily puzzle is deterministic.

| Source file (`content/`) | Used for |
| --- | --- |
| `clues-*.txt` | ~3,400 original clues, British spelling and references. `answer = clue \| alternative clue` |
| `clues-mini.txt` | ~1,000 trickier clues (misdirection, wordplay, British references) used by the Mini in place of the plain ones. The Mini generator strongly prefers words that have one. |
| `quartets.txt` | ~340 categories with difficulty levels and tags. `level \| tags \| Title \| MEMBERS, …` |
| `ramble.txt` | ~150 themes. `Theme \| Hint \| WORDS, …` |
| `pubquiz.txt` | ~840 questions in ten `## code \| Round name` sections. `difficulty (0–3) \| question \| answer \| wrong \| wrong \| wrong` |
| `pubquiz-more.txt` | ~430 more medium and hard questions in the same format. Difficulty 0 (too easy) questions in `pubquiz.txt` are no longer used. |
| `pubquiz-gentle.txt` | ~340 gentle (difficulty 1) questions, a step below medium. |
| `inkling-answers.txt` | ~1,740 answer words (one per line) |
| `blocklist.txt` | Rude words: never an answer, never accepted |
| `derogatory.txt` | Derogatory words: the same. After adding to either list, run `node elevenses-src/scripts/clean-words.mjs`, which takes the words out of the published puzzles and changes nothing else. |

The generators:

- **Crosswords** — a constraint-solving grid filler (bitset word index plus
  most-constrained-slot backtracking). It only places words that have a clue, and it
  avoids words used in recent days. The Midi uses random 180°-symmetric British
  lattice grids with these checks: no 2-letter entries, at most two unchecked letters
  in a row, a connected grid, and at most four 9-letter entries.
- **Spokes** — starts from a well-known word with exactly seven different letters
  (never S), so every wheel has at least one Full Circle word. It then picks a hub
  letter that gives 20–75 valid words. Letter sets don't repeat for nearly four years.
- **Quartets** — picks one category per difficulty band. Categories sharing a tag never
  appear together, and any word that belongs to two chosen categories is kept off the
  board, so each puzzle has one solution. The same four words never make a group twice. A category
  rests for at least 55 days, and a group sharing three words with an earlier one waits at least a
  year. Days up to `KEEP_TO` (in `gen-quartets.mjs`) stay as published; move it forward before
  rebuilding. The build stops if it can't avoid a repeat, which means `quartets.txt` needs more words.
- **Ramble** — chooses theme words totalling 42 letters, then tiles the grid with
  paths that never cross, either another word's trail or their own (a diagonal step can't cut
  across an earlier one). A partition check keeps the remaining space fillable.
- **Inkling** — a seeded shuffle of the answer list.
- **Conundrum** — familiar seven-letter words (SCOWL level 50 or below, not plurals) whose
  letters make no other seven-letter word, split into five bands by how common they are; each
  day takes one from each band, at most one -ING and one -ED word. Scrambles never keep three
  letters of the answer together or start with its first letter. (It started with nine-letter
  words; days already finished that way keep their score.)
- **Crossings** — picks a familiar eight-letter word and lays out 10–13 of the everyday words
  its letters make (3–8 letters, at most one of three letters and four of four) as a dense
  criss-cross grid of at most 9×10. Each new word is placed where it crosses at least one other,
  preferring places with two or more crossings, so most words share letters with two others and
  solving one opens up those around it. It then reveals squares until every entry has exactly
  one dictionary word that fits (checked against every word in the lexicon, rude ones included,
  though they're never answers), plus a few more, keeping about a third of the grid on show.
  Every word keeps at least two squares to find (one for words of three or four letters).
  Answers are common words only: plurals, technical and old-fashioned words, and anything
  unsuitable for a relaxed game are left out. The final conundrum comes from the commoner half
  of the Conundrum list and never repeats that day's Conundrum words.
- **Rebus** — 636 hand-written puzzles in `elevenses-src/content/rebus.txt`, one per line:
  `difficulty | category | answer | scene`. A scene is a small layout language (rows split by
  ` / `, words styled with modifiers such as `{red}`, `{rev}`, `{stairs}`, `{x3}`, letter grids
  starting `# `); `js/games/rebus-scene.js` parses and draws it, and the generator rejects any
  line it can't parse. Puzzles sit in three tiers by difficulty (a new puzzle's tier is its
  difficulty) and each day takes three from each tier, easiest first. A puzzle never comes back
  within 60 days. Every puzzle needs a real leap: cards you can simply read aloud (a coloured word, a big word, two pictures that spell the answer) are left out.
- **Iconic** — 1,115 emoji clues in 50 themes in `elevenses-src/content/iconic.txt`: a theme line
  `== Name` (optionally `| note` and `@12-24,12-25` to pin it to dates, as Christmas is), then
  `difficulty | answer | scene` lines in the Rebus scene format. The build rejects unparseable
  scenes, duplicate answers and emoji newer than Unicode 14 (older phones can't draw them).
  A theme never comes back within 30 days (dated ones aside), and a clue never within 60;
  each day's eight clues mix easy, medium and hard. No answer appears in both Iconic and Rebus.
  Rebus and Iconic share their play screen (`js/games/picture-play.js`).
- **Spokes word lists** — the letters are chosen from a tight vocabulary; the counted list then
  adds everyday words and inflections, and anything else in the dictionary is a bonus word.
- **Pub Quiz** — two quizzes of ten a day (three before 22 Dec 2026; the data holds three up to 25 Dec 2026, and the app plays the first two). Each quiz takes one question from every round:
  two rounds give a gentle question, four a medium one and four a hard one, in that order. About
  2,400 questions across the four `pubquiz*.txt` files, and no question comes back
  within 60 days. Answer order is shuffled per day.
- **No repeats within 60 days** (Pub Quiz, Rebus, Iconic) — the builders keep every day up to
  `PUBLISHED_TO` (in `scripts/lib/util.mjs`) exactly as already published, then schedule the rest
  so nothing returns within `REPEAT_GAP` days, picking from the longest-unused items. Items are
  numbered by their position in the content files, so add new questions, puzzles and themes at
  the END of a file only (the build stops if a published day would change). Before rebuilding
  later on, move `PUBLISHED_TO` to the last day players may already have seen.

### Rebuilding or adding puzzles

```bash
pip install wordfreq            # only needed to regenerate the lexicon
node elevenses-src/scripts/build.mjs            # everything (~10 minutes, crosswords are the slow bit)
node elevenses-src/scripts/build.mjs quartets   # just one game: inkling|spokes|quartets|ramble|quiz|conundrum|crossings|rebus|iconic|crossword|dict
node elevenses-src/scripts/build.mjs clues      # re-export edited clue text without changing any grids
```

To extend past 2030, change `END` in `scripts/lib/util.mjs` and `LAST` in
`public/elevenses/js/core.js` and `public/api/_push.mjs`, then rebuild. Adding categories, themes or clues and
rebuilding gives more variety.

**After changing any file in `public/elevenses`, run `node elevenses-src/scripts/stamp-sw.mjs`**
(the build does this for you). It writes each file's fingerprint into `sw.js`, which is how
installed copies notice an update and fetch only what changed. Without it, phones keep the
old copy. `stamp-sw.mjs --check` fails if `sw.js` is out of date. New scripts must also be
added to `SHELL` in `sw.js` (the stamp script checks this).

The link preview card (`public/elevenses/og-image.png`, used by WhatsApp, Facebook and
others) is drawn by `node elevenses-src/scripts/render-og-image.cjs` from the app's own
icons; rerun it if the games or colours change.

The Elevenses mark (a cup of tea with a pencil in it) is drawn by
`node elevenses-src/scripts/render-icons.cjs`. It writes the tab icon (`icons/icon.svg`), the
Home Screen icons (`icons/icon-*.png`) and the social media profile picture
(`elevenses-src/brand/profile-picture.png`, 1080×1080, sized for a circle crop). The small
header logo is a simplified copy, `LOGO` in `js/icons.js`. After changing the mark, rerun
`render-icons.cjs`, then `render-og-image.cjs`, then `stamp-sw.mjs`.

Note: rebuilding regenerates *every* day, including past ones. Do it before you've
played much, or accept that archive puzzles will change.

## Credits

Word lists derive from [SCOWL](http://wordlist.aspell.net/) (© Kevin Atkinson,
permissive licence; see `lexicon/SCOWL-COPYRIGHT.txt`), with word frequencies from
[wordfreq](https://github.com/rspeer/wordfreq). All clues, categories and themes are
original to this project.

Draft social media posts live in `elevenses-src/social/`. `capture.cjs` screenshots each
game from a week-old puzzle (never today's), `tiles.cjs` draws the 1080×1350 posts into
`tiles/`, and `grid.cjs` previews them as a profile grid. `video.cjs` draws the 28-second
pinned demo video (`elevenses-demo.mp4`, 1080×1920) frame by frame from a timeline, with
`elevenses-demo-cover.png` as its thumbnail; it needs ffmpeg and the screenshots from
`capture.cjs`. Run `python3 soundtrack.py` (needs numpy and scipy) first: it synthesises the
video's original music and sound effects, timed to the same moments, into `soundtrack.wav`,
which `video.cjs` adds to the video. No samples or licensed music are used. All of these need
the app served at localhost:8790.
