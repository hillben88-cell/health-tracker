# Dollop

A cooking app for the Home Screen: recipes, search and filters, a weekly plan, a shopping list and a
step-by-step cook mode with timers. It also has a Skills section, "Use it up" (what can I make with this?), "All at
once" (one running order for several dishes) and room for people's own recipes.

Plain HTML, CSS and JavaScript with no build tools. What a person saves stays on their own phone unless they make an
account or turn on syncing. There are two small server functions, both optional:

- `public/api/dollop-sync.mjs` keeps a kitchen's devices in step, and looks after accounts (see below). It sits in the Elevenses project, because that one already
  has a Redis database connected; Dollop's own address passes `/api/sync` on to it (`public/dollop/vercel.json`), so nobody
  using Dollop sees the other name. Everything it stores starts with `dollop:`. A change to it goes live with Elevenses,
  so both projects need to build. If the Elevenses address ever changes, change it in that file too.
- `public/dollop/api/import.mjs` reads a recipe from a link, using the hidden description most recipe sites include.

- `public/dollop/` is the app itself. It has its own Vercel project, whose Root Directory is `public/dollop`, so it
  sits at the top of its own address and shares nothing with Elevenses.
- One repo, three Vercel projects, one free allowance of 100 deployments a day between them. Pushes to the Dollop branches named
  in `/vercel.json` and `/public/vercel.json` (`git.deploymentEnabled`) deploy Dollop only; a merge to `main` still deploys all
  three. Name a new branch `claude/dollop-…` and it's covered. An "ignored build step" wouldn't help, as it still counts.
- `dollop-src/` is what it's made from: the recipes, the kitchen that renders the pictures, and the scripts.

## Add or change a recipe

1. Copy a file in `dollop-src/recipes/` and rename it. The file name is the recipe's address, so keep it short
   (`miso-butter-salmon.json` opens at `/#/r/miso-butter-salmon`).
2. Fill it in:
   - `ingredients` are `[amount, name, aisle]`. Write amounts for the number in `serves`, in metric (`"300 g"`,
     `"2 tbsp"`, `"1"`, or `""` for "to taste").
   - In `method`, put amounts that should scale in curly brackets: `"Beat the {3 tbsp} miso…"`. Leave
     temperatures and times bare. Times such as "12 minutes" become timers by themselves.
   - `ahead` is for waiting that isn't in `prep` or `cook`, such as `"overnight marinating"`.
   - `why` (optional) explains the science behind a step, for someone who wants to become a better cook:
     `"why": { "2": "rest-meat" }` puts the note called `rest-meat` in `dollop-src/whys.json` under step 2. Use one from
     there if it fits, add a new one if other recipes could use it, or write a one-off in the recipe as
     `"2": ["Why …?", "Because …"]`. Keep to one or two plain sentences, no more than three notes a recipe, and skip
     steps with nothing to teach. The recipe shows the question and opens the answer on a tap; cook mode shows both.
   - `swaps` says how to make it without gluten, onion or peanut: `"free"` if it already is, a
     sentence if there's a swap, or `null` if there isn't one. A swap has to cover everything the recipe contains: English
     mustard, black vinegar and sausages are easy to miss. The lactose one is worked out by `scripts/allergens.mjs`; add
     `"lactose"` to `swaps` only to say something better.
   - Only put `plant-based` in `diet` if it can be made with nothing from an animal, honey included. Anything that isn't has to be
     optional ("feta (optional)") or have a choice ("Parmesan or 3 tbsp nutritional yeast"). The recipe page then says which to
     pick, also worked out by `scripts/allergens.mjs`, and the build stops if there's nothing to pick.
   - `tomato` is needed if it uses fresh tomatoes: `"raw"`, or `"cooked"` if every one of them gets a good 15 minutes of heat.
   - `also` lists anything the method uses that isn't an ingredient, such as flour to seal a lid.
   - `allergens.json` says what every food brings with it, and the build stops at a food it doesn't know. Go by what's
     usually in the supermarket version, and list it if in doubt. It feeds the "Free from" filter and "Contains" on a recipe.
     Onion is the exception: the filter also shows a recipe whose `swaps.onion` says how to leave it out, so use `null` if the dish needs it. The build adds what to check the label on.
   - `eaten` is for things that mostly get left behind, such as frying oil, brine or a salt crust:
     `"eaten": { "groundnut oil": 0.25 }` counts a quarter of it. Oil marked "for frying" is dealt with already.
   - `from` credits the site a recipe came from, as a link.
   - `"added": "2027-01-31"` marks it as new.
3. Give it a picture (below).
4. Run `node dollop-src/scripts/build.mjs`. It checks every recipe, stops on anything that would look wrong in
   the app, and writes `public/dollop/data/recipes.json`.

## The same dish with something else in it

`everyday` puts a recipe in **Everyday meals**, apart from the collections for cooking properly: `"everyday": ["lunch", "dinner"]`, from `breakfast`,
`lunch` and `dinner`, the likeliest first. Once two meals have something in them, buttons for each appear at the top of the section.
Something that's only ever breakfast has `"course": "breakfast"`, which keeps it out of the dinner, bites and pudding collections, and can
leave `cuisine` empty. For a product with its own nutrition label, add `"label": "Huel’s"` so the page says whose figures they are, and give the
food a `kcal` in `nutrition/foods.json`.

`usedIn` is for basics such as pasta dough: a list of recipe ids, shown under it as "Make something with it".

`proteins` gives a recipe a "Make it with" choice, for dishes that work with several things (not ones that are about one
thing, like saag paneer). `protein` is the name of what it uses as written. Each choice says only what changes:

```json
"protein": "Paneer",
"proteins": {
  "tofu": {
    "name": "Tofu", "title": "Tofu Ruby", "diet": ["vegetarian", "plant-based"], "cook": 48,
    "use": { "paneer, cubed": ["450 g", "extra-firm tofu, pressed and cubed", "Chilled"] },
    "steps": { "1": "Fry the {450 g} tofu…", "7": "Return the tofu…" }
  }
}
```

`use` replaces an ingredient by its exact name and `steps` replaces a step by its number. `blurb`, `prep`, `cook`, `why`,
`tip` and `swaps` can change too. The build turns each one into a full recipe (`paneer-ruby--tofu`), checks it like any
other, and stops if the words still mention what was taken out. Each needs its own picture; `alt()` at the end of
`render/dishes.py` makes one from the original by swapping the piece. Search and filters show one card for each dish: as
it's written if that matches, or else the first version that does.

## Freezing

A recipe that freezes well has a `freeze`, which puts it on the **Fill the freezer** page, in the Search filter and in Home's rail,
and marks where to stop in the method and in cook mode:

```json
"freeze": {"as": "curry", "after": 6, "ml": 200, "add": "paneer and rice", "what": "Freeze the sauce on its own, then carry on from step 7 with fresh paneer."}
```

- `as` is its group: `soup`, `curry`, `stew`, `sauce`, `bake` or `loose` (meatballs and the like, frozen apart on a baking sheet). `after` is the last step to do before freezing.
- `ml` is what one person's portion takes up, without the rice or pasta. `js/freezer.js` turns that into cubes of 125, 250 or 500 ml.
- `add` finishes the sentence "Just add…". Leave garnishes out, so anything that only needs a carb is found by that filter.
- Leave out what freezes badly (pasta, rice, boiled eggs, crisp things) and never stop at a step where meat is only part-cooked.
- A version under `proteins` can have its own `freeze` with whatever differs.

On the plan, a meal from the freezer is `{"id": …, "serves": 0, "frozen": true, "out": 2}`. Nothing gets cooked, so it stays off the shopping list, but what's
eaten still counts. The day before says to take it out.

`state.stock` is what's in there now, one entry for each batch: `{"id", "n", "at"}`, the portions left and the day it went in. Once a planned meal's day has
passed, `settle()` in `js/freezer.js` takes its portions off the oldest batch and marks it `used`. A batch is "needs eating" after three months.

The safety advice (into the freezer within two hours, defrost in the fridge, eat within 24 hours, reheat once until steaming) follows
the Food Standards Agency.

## The plan

- `state.plan` is `{"2027-01-09": [{"id", "serves", "eat", "meal"}]}`. `meal` is `breakfast` or `lunch`, and missing means dinner.
- `js/week.js` fills the gaps. Breakfasts and lunches come from Everyday meals, what's in the freezer goes first, and nothing that isn't suitable repeats too soon.
- `state.usual` is a usual week, kept by weekday, that can be put into any week without touching what's already there.
- `state.days` marks a day as easy, hard or rest by hand. `state.training` is what Triline sent: `{"2027-01-09": {"l": 0-3, "s": [["Long ride", 180]]}}`.
  `js/training.js` turns either into what suits that day: more carbs on and before hard days, more protein after. Calories are never mentioned.
- Triline sends the next two weeks only if its owner switches that on there. It arrives through syncing like anything else, so it needs the kitchen's code.

## Pizza night

`js/dough.js` has the sums and the timings, and `js/views/pizza.js` is the page. The ball weights and the cold prove are
[Ooni's own](https://ooni.com/blogs/recipes/cold-prove-pizza-dough). Four 12 inch pizzas with two nights in the fridge come to exactly
what's in `recipes/ooni-pizza-dough.json`, and a test checks they still match, so change both together.

A pizza for it goes in `recipes/` with `["4", "pizza dough balls, 250g each", …]`, in the `pizza` list in `js/collections.js`, and in `usedIn` on the dough.

## Accounts and syncing

- An account is an email and a password that open a kitchen. Each kitchen has a 12-character code, and sharing that code is how two people, or Triline, use the same one.
- The email is hashed, the password is stretched with scrypt, and the kitchen's code is locked with that, so neither can be read from the database. What's in a
  kitchen is stored as it is, under a hash of its code and with nothing to say whose it is. A forgotten password can be changed
  from a device that's still signed in, or with the kitchen's code. There are no emails, so there's no other way.
- Ten wrong passwords in a quarter of an hour stops that email being tried for a while.
- New kinds of thing to sync need adding in four places: `blank()` in `js/core.js`, `flat()` and `put()` in `js/sync.js`, and `ITEM` in `public/api/dollop-sync.mjs`. Add them to
  `since()` there too, with the next version number, and raise `V` in `js/sync.js` to match: a phone that's still running the old app then isn't sent something it can't use.

## Planning together

Two people (or more) can share some of their meals and one shopping list, and keep everything else to themselves: `#/with`, `js/table.js` and `js/views/with.js`.

- Everyone keeps their own account and kitchen. What's shared is in one more kitchen, the "table", which holds only `who/`, `meal/`, `shop/` and any `mine/` recipe that a shared
  meal needs. Each person's own kitchen has its code in `table`, so signing in on another device brings the sharing along. Anyone with that code can see and change what's on the table,
  but it opens nothing else.
- A shared meal is also in each person's own plan, with `sh` set to its key. What it is, when, how many are being cooked and whose freezer it's from are the same for everyone. How much
  of it they'll eat (`eat`) is their own. So totals, Home and Triline only ever need to look at the plan.
- `pass()` notes changes made here, before every save. `settleIn()` copies in changes made elsewhere. Someone else's change reaches Triline the next time one of this person's own devices opens Dollop.
- While there's a table, the shopping list is on it instead of in anyone's own kitchen. Joining adds the two lists together, and leaving gives everyone a copy.
- `got` on a planned meal is how many portions have already gone on the list, so "Shop for it" never adds the same ones twice, whoever taps it.
- A meal from someone's freezer (`from`) is only ever counted out of theirs.

## Foods to avoid

Chosen once in Settings, kept in `state.avoid` (`{ gluten: 1 }`) and synced with the account as `avoid/<food>`. The list of foods is `ALLERGENS` in `data.js`, the same one the Free from filter uses, and it goes by each recipe's `contains`.

- **Anything that suggests recipes has to leave them out.** Use `matching()` or `find()` from `data.js`, which do it by themselves, or ask `suits(r)`. `orElse(r)` gives the version of a dish that suits, if there is one. The `allergies` tests look through every collection, rail and idea, and fill forty weeks, so a new list that forgets should fail there.
- **Nothing they chose themselves is taken away.** Saved and planned meals stay, marked in red. Search says how many it's left out and can show them.
- **Onion** only counts where there's no doing without it (`swaps[1]`), like the filter. Everything else counts even if there's a swap, and the recipe page gives the swap.
- **Their own recipes** can't be checked. They're still shown, with a note to check, but Dollop won't pick one by itself if anything's being avoided.
- **Planning together:** each person's list goes on the table as `who/<id>.avoid`, unless they switch that off in Settings (`state.table.quiet`). Only shared meals have to suit everyone. `avoid.js` has the wording and the checks for two people.

## Nutrition

`scripts/nutrition.mjs` works out a portion from the ingredients, using `nutrition/foods.json`: what's in 100 g of each food
and what one weighs. Most values come from the US Department of Agriculture's public database (Standard Reference 28);
the file says where each one is from. The build stops at a food that isn't there, and lists portions that look wrong.

The app shows protein, carbs, fat and fibre at the top of a recipe, and the rest folded away further down. Calories appear
only in the small print there, on purpose: the app shouldn't push anyone into counting them. Please keep them out of
cards, filters, sorting and the plan.

## Skills

`skills.json` groups the notes in `whys.json` into the techniques on the Skills pages. Every note belongs to one skill,
so when you add a note, add its name to a skill's `notes` as well. The build says if one's been missed.

## How the cleverer bits work

- `js/schedule.js` reads the times in each step and works out how long it needs you and how long it looks after itself,
  then places everything backwards from when you want to eat, for one cook. It leans on methods being written plainly:
  "simmer for 20 minutes", "Meanwhile, …", "The night before, …".
- `js/fridge.js` matches what's typed against ingredient names, with short lists of words that change what a thing is
  (a cherry tomato isn't a cherry).
- `js/views/send.js` writes out a week's plan, as a plain list for a person or with the figures for Claude.
- `js/parse.js` turns pasted text into a recipe. Own recipes are saved as they were typed and read afresh each time.
- `js/views/settings.js` lists the settings. They stay on the device and aren't synced, apart from foods to avoid. Hide calories covers the recipe page, sharing and the form for your own recipes, so anything new that shows calories should check it too.
- `js/sync.js` sends only what changed, item by item, and the latest change to each item wins.

## Pictures

Most dishes are 3D models, lit and rendered in Blender. The ones listed in `photos/pexels.json` are real photos from
[Pexels](https://www.pexels.com/license/) (free to use and edit, no credit needed), cut out and put on the same coloured
backgrounds. Home, the collections and the start screen show those first.

### Real photos

The collection, skill and place headings show the dish itself, cut out, from `public/dollop/img/cut`. To change one, pick a cover in
`js/collections.js`, `skills.json` or `FACE` in `js/views/home.js`, then run `python3 photos/covers.py`. `photos/covers.json` lists the few photos that
are only used there and don't belong to a recipe. The steps below make a recipe's own photo.

Only use one that's clearly the right dish, with nothing in it the recipe doesn't have: check it against the recipe's
`contains`, and keep plant-based dishes plant-based. Add the recipe and the Pexels photo number to `photos/pexels.json`, then:

```
export PHOTOS=/tmp/photos; mkdir -p $PHOTOS/{big,cutout,final}   # save the photo as big/<number>.jpg, 2400 wide
# if the dish is small in the photo, download it larger and crop to the dish first; `flip` in tune.json mirrors one that is cut off at the left
node photos/cut.cjs $PHOTOS/big/<number>.jpg $PHOTOS/cutout/<number>.png   # needs @imgly/background-removal-node
python3 photos/clean.py <recipe>      # needs numpy, scipy and opencv; first say how to find its edge, in HOW
python3 photos/compose.py <recipe>    # puts it on its colour; adjust size and brightness in tune.json
python3 render/pack.py $PHOTOS/final
```

`masks.py` traces the shakshuka, pad thai and butter chicken, which needed doing by hand.

### Rendered pictures

`render/dishes.py` has a line per recipe saying what's on the plate, for example:

```python
D['miso-butter-salmon'] = dish('forest', 'stone', 'bowl', grains('rice_brown', h=.1), 'salmon*2 s1.08; tenderstem*4 @.48,.42 r.28; …')
```

`foods.py` holds the ingredients it can use, `scene.py` the plates, sauces and placing, and `kit.py` the shapes,
materials and lights.

```bash
python3 -m venv ~/blender && ~/blender/bin/pip install bpy numpy
cd dollop-src/render
~/blender/bin/python check.py                                  # every recipe has a picture, every ingredient exists
~/blender/bin/python render.py --out /tmp/renders --size 800x1000 --samples 16 miso-butter-salmon
python3 pack.py /tmp/renders                                   # needs Pillow; writes the app's pictures and colours
```

To use a real photo instead, save it as `/tmp/renders/<recipe>.png` (800 x 1000, on a plain coloured background
if possible, because the page takes its colour from the picture's edges) and run `pack.py`.

## Logo

`public/dollop/js/logo.js` holds the logo: the red d, its pink, and the whole name. `node dollop-src/logo/logo.cjs`
(needs Playwright) draws everything that carries it: the app icons, `public/dollop/share.jpg` (the picture shown when
someone shares the link), and the pink start screen. The start screen's markup and styles are written into `index.html`
between its START markers, so change them in `logo.cjs`. `js/start.js` fills in
tonight's dish and what's left to buy, then moves it out of the way for whichever page someone chooses. The five tabs are the
same pink (`PINK_PAGE` in `js/ui.js`), with anything to read or tick off on white. `launch/` holds what an
iPhone or iPad shows for the moment before it: one picture per screen size, so a new model needs a line in `SCREENS`.
If the icon changes, give the files new names (phones hold on to an old icon for as long as its address stays the same)
and point the old names at them in `public/dollop/vercel.json`: a phone with a saved copy of the page still asks for those.

## Check it

```bash
node dollop-src/tests/app.cjs    # needs Playwright; cooks, plans, shops, syncs and goes offline on a phone-sized screen
node dollop-src/scripts/stamp-sw.mjs --check
```

After changing anything in `public/dollop/` by hand, run `node dollop-src/scripts/stamp-sw.mjs`. Phones only pick
up a change once the service worker's list of files has been restamped.

## Fonts

Parkinsans and Figtree, both under the SIL Open Font License 1.1, hosted in `public/dollop/fonts/`.
