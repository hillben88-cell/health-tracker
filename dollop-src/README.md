# Dollop

A cooking app for the Home Screen: recipes, search and filters, a weekly plan, a shopping list and a
step-by-step cook mode with timers. Plain HTML, CSS and JavaScript with no build tools and no server; everything
a person saves stays on their own phone.

- `public/dollop/` is the app itself. It has its own Vercel project, whose Root Directory is `public/dollop`, so it
  sits at the top of its own address and shares nothing with Elevenses.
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
     sentence if there's a swap, or `null` if there isn't one.
   - `"added": "2027-01-31"` marks it as new.
3. Give it a picture (below).
4. Run `node dollop-src/scripts/build.mjs`. It checks every recipe, stops on anything that would look wrong in
   the app, and writes `public/dollop/data/recipes.json`.

## Pictures

Every dish is a 3D model, lit and rendered in Blender. None of them are photographs.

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

The icon is `icon.py`. `public/dollop/share.jpg` is the picture shown when someone shares the link.

## Check it

```bash
node dollop-src/tests/app.cjs    # needs Playwright; cooks, plans, shops and goes offline on a phone-sized screen
node dollop-src/scripts/stamp-sw.mjs --check
```

After changing anything in `public/dollop/` by hand, run `node dollop-src/scripts/stamp-sw.mjs`. Phones only pick
up a change once the service worker's list of files has been restamped.

## Fonts

Parkinsans and Figtree, both under the SIL Open Font License 1.1, hosted in `public/dollop/fonts/`.
