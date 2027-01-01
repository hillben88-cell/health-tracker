// Matching what someone has in against what each recipe needs.
import { fold, family, suits, RECIPES, SAME } from './data.js';

/** What the Fridge screen suggests: first the things people most often need to use up, then the rest. */
export const SUGGEST = 'spinach|eggs|chicken thighs|carrots|courgettes|mushrooms|peppers|feta|beef mince|yoghurt|cherry tomatoes|broccoli|salmon|potatoes|cauliflower|coriander|aubergines|bacon|cabbage|double cream|prawns|sausages|tofu|leeks|chickpeas|lemons|spring onions|coconut milk|kale|parsley|chicken breasts|lamb mince|pork mince|steak|chorizo|white fish|smoked mackerel|smoked haddock|tuna|mussels|pork belly|pork shoulder|lamb shoulder|beef shin|duck|halloumi|paneer|ricotta|mozzarella|Cheddar|Parmesan|blue cheese|milk|butter|soured cream|crème fraîche|onions|shallots|garlic|ginger|celery|cucumber|green beans|peas|fennel|beetroot|celeriac|pak choi|lettuce|rocket|watercress|avocado|sweet potatoes|asparagus|radishes|beansprouts|tomatoes|chillies|mint|dill|basil|chives|limes|oranges|apples|pears|mangoes|rhubarb|raspberries|blackberries|cherries|bananas|dates|black beans|butter beans|kidney beans|white beans|lentils|rice|pasta|noodles|quinoa|bread|flatbreads|tortillas|tinned tomatoes|puff pastry|kimchi|tahini|miso|olives|capers|walnuts|cashews|almonds|peanuts|pistachios|dark chocolate|honey'.split('|');

const stem = (w) => w.replace(/ies$/, 'y').replace(/(tomato|potato|mango)es$/, '$1').replace(/leaves$/, 'leaf').replace(/([^s])s$/, '$1');
const tidy = (s) => fold(s).replace(/\(.*?\)/g, ' ').replace(/yogurt/g, 'yoghurt').split(/[^a-z]+/).filter(Boolean).map(stem).join(' ');
// One of these words makes it a different thing: chicken isn't chicken stock, and butter isn't peanut butter.
const APART = 'stock puree paste sauce oil powder vinegar flour seed sugar syrup jam jelly wine sherry extract coconut peanut makrut noodle wrapper vermicelli paper cake bean cheese dripping rind bone carcass ice molasses chutney flake mustard horseradish pastry liver preserved dried ground salad slaw pickled aleppo espelette granule salt ketchup mayonnaise blossom stem fat'.split(' ');
const PAIRS = ['spring onion', 'sweet potato', 'black pepper', 'white pepper', 'rice noodle', 'banana shallot', 'cherry tomato', 'lemon sole', 'almond butter', 'almond milk', 'evaporated milk', 'roast duck'];
// Loose words people use for a whole family of things.
const WIDE = { fish: 'fish salmon cod haddock sea+bass bream sole mackerel tuna pollock', 'white fish': 'white+fish cod haddock pollock sea+bass bream sole', cheese: 'cheese cheddar parmesan feta halloumi ricotta mozzarella gruyere paneer pecorino manchego mascarpone', bacon: 'bacon lardon pancetta guanciale', pasta: 'pasta spaghetti linguine tagliatelle macaroni orecchiette lasagne trofie bucatini orzo', noodle: 'noodle vermicelli', bread: 'bread sourdough baguette brioche', lentil: 'lentil dal', steak: 'sirloin rump bavette flank', squash: 'squash pumpkin', green: 'green kale spinach cabbage chard cavolo', broccoli: 'broccoli tenderstem', chilli: 'chilli chillies birds+eye scotch+bonnet', 'white bean': 'white+bean cannellini butter+bean haricot', 'tinned tomato': 'tinned+chopped+tomato tinned+plum+tomato', berry: 'raspberry blackberry strawberry mixed+berry', 'chicken breast': 'chicken+breast', nut: 'walnut almond cashew pistachio hazelnut pecan' };

const cache = new Map();
/** Is this ingredient (as written in a recipe) the thing they typed? */
function test(typed) {
  if (cache.has(typed)) return cache.get(typed);
  const said = tidy(typed);
  const same = SAME[fold(typed)] ?? SAME[said];
  const options = (WIDE[said]?.split(' ').map((x) => x.replace(/\+/g, ' ')) ?? (same && !same.includes('|') ? [tidy(same)] : [said])).filter(Boolean);
  const wide = Boolean(WIDE[said]);
  const fn = (name) => options.some((o) => {
    const want = o.split(' ');
    return name.some((words) => {
      if (!want.every((w) => words.includes(w))) return false;
      const extra = (x) => !want.includes(x) && !(wide && said.split(' ').includes(x));
      const line = words.join(' ');
      return !words.some((w) => APART.includes(w) && extra(w)) && !PAIRS.some((p) => line.includes(p) && !o.includes(p));
    });
  });
  cache.set(typed, fn);
  return fn;
}
const heads = new Map();
const headOf = (name) => { if (!heads.has(name)) heads.set(name, name.replace(/\(.*?\)/g, ' ').split(',')[0].split(/ or | and /).map((x) => tidy(x).split(' '))); return heads.get(name); };

// Nobody goes to the shop for these.
const BASIC = /^(?:fine |flaky |coarse )?(?:sea )?salt$|^(?:black|white) pepper|pepper$|(^| )water$|\b(?:olive|groundnut|rapeseed|sunflower|vegetable|neutral) oil\b|^caster sugar$|^plain flour$/;
const isBasic = ([, unit, name, aisle]) => BASIC.test(fold(name.split(',')[0]).trim()) && !/peppers?$/.test(name) || (/^(tsp|tbsp|pinch|large pinch)$/.test(unit) && ['Cupboard', 'Herbs & spices', 'World foods', 'Bakery & baking'].includes(aisle));

let counts;
const often = (name) => {
  if (!counts) { counts = new Map(); for (const r of RECIPES) for (const i of r.ingredients) { const k = headOf(i[2])[0].join(' '); counts.set(k, (counts.get(k) ?? 0) + 1); } }
  return counts.get(headOf(name)[0].join(' ')) ?? 0;
};
/** Recipes that use what they have (and pass ok, if there is one): the most of it first, then the fewest things still to buy. */
export function useUp(have, ok = () => true) {
  const tests = have.map((h) => [h, test(h)]);
  const seen = new Set();
  return RECIPES.flatMap((r) => r.kinds ?? [r]).filter((r) => suits(r) && ok(r)).map((r) => {
    const uses = new Set();
    const need = [];
    for (const i of r.ingredients) {
      const head = headOf(i[2]);
      const hit = tests.filter(([, t]) => t(head));
      hit.forEach(([h]) => uses.add(h));
      const name = i[2].replace(/\s*\(.*?\)/g, '').split(',')[0];
      if (!hit.length && !isBasic(i) && !need.includes(name)) need.push(name);
    }
    need.sort((a, b) => often(a) - often(b)); // the unusual things first: nearly everyone has an onion
    return { r, uses: [...uses], need };
  }).filter((x) => x.uses.length).sort((a, b) => b.uses.length - a.uses.length || a.need.length - b.need.length + (a.r.course === 'main' ? 0 : 1.5) - (b.r.course === 'main' ? 0 : 1.5))
    .filter(({ r }) => !seen.has(family(r)) && seen.add(family(r))); // of a dish's versions, only the one that suits best
}
/** Does anything in the book use it? */
export const known = (typed) => { const t = test(typed); return RECIPES.some((r) => (r.kinds ?? [r]).some((k) => k.ingredients.some((i) => t(headOf(i[2]))))); };
