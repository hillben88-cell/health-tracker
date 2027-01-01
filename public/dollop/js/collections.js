// The themed sets of recipes on Home and Search. A set is either a rule or a list of ids; add one here and it appears.
import { RECIPES, recipe, matching, family, isPlant, orElse } from './data.js';

// list: what's in it, in order. has: whether this belongs, counting every version of a dish, so filters can find the tofu one.
const ids = (s) => { const list = s.split(' '); return { list: () => list.map(recipe).filter(Boolean).map(orElse).filter(Boolean), has: (r) => list.includes(family(r)) }; };
const rule = (test, sort) => ({ has: test, list: () => { const l = matching(test); return sort ? l.sort(sort) : l; } });
const main = (r) => r.course === 'main';
const COURSES = ['main', 'snack', 'sweet', 'breakfast'];

const MEAL = ['breakfast', 'lunch', 'dinner'];

export const COLLECTIONS = {
  // Anything with "everyday" in its file. It has its own way in on Home and Search, apart from the sets for cooking properly.
  everyday: { name: 'Everyday meals', line: 'Simple breakfasts, lunches and midweek dinners.', cover: 'curried-lamb-meatballs', ...rule((r) => Boolean(r.everyday), (a, b) => MEAL.indexOf(a.everyday[0]) - MEAL.indexOf(b.everyday[0])) },
  quick: { name: 'Ready in 30', line: 'Proper dinners, half an hour, no waiting around.', cover: 'carbonara', ...rule((r) => main(r) && r.time <= 35 && !r.long, (a, b) => a.time - b.time) },
  protein: { name: 'Big protein', line: '45g or more in every serving.', cover: 'korean-fried-chicken', ...rule((r) => main(r) && r.protein >= 45, (a, b) => b.protein - a.protein) },
  carbs: { name: 'Carb up', line: 'The night before a long one. 60g of carbs or more.', cover: 'pad-thai', ...rule((r) => main(r) && r.carbs >= 60, (a, b) => b.carbs - a.carbs) },
  veg: { name: 'Meat-free mains', short: 'No meat', line: 'Nothing missing. Every one is a full dinner.', cover: 'saag-paneer', ...rule((r) => main(r) && r.diet.includes('vegetarian')) },
  plants: { name: 'Plant-based', line: 'Nothing from an animal in any of them. Dinners first, then bites and puddings.', cover: 'hummus-proper', ...rule(isPlant, (a, b) => COURSES.indexOf(a.course) - COURSES.indexOf(b.course)) },
  onepan: { name: 'One pan dinners', line: 'Trays, pans and pots that do the lot. Less washing up.', cover: 'shakshuka', ...ids('lemon-herb-chicken-traybake salmon-dill-potato-traybake harissa-chicken-chickpeas baked-feta-tomato-chickpea greek-lemon-chicken arroz-pollo paella-marisco shakshuka green-shakshuka pisto-huevos chorizo-butterbean-spinach pork-chops-apple-cider cod-white-beans-chorizo poulet-basquaise pollo-cacciatore jambalaya kleftiko toad-in-the-hole gluten-free-toad-in-the-hole dakgalbi tagine halloumi-beans sausage-lentils-grapes coconut-chickpea-curry veggie-chilli') },
  curry: { name: 'Curry night', line: 'Pastes, masalas and coconut milk.', cover: 'butter-chicken', ...ids('butter-chicken cauliflower-korma paneer-ruby black-daal garlic-naan mint-raita green-curry goan-prawn rogan-josh saag-paneer massaman tarka-dal chana-masala red-curry-duck prawn-malai lamb-dhansak chettinad beef-madras panang-beef keema-matar fish-moilee sri-lankan-fish-curry paneer-makhani japanese-curry khao-soi curry-goat rendang coconut-dal-spinach aloo-gobi baingan-bharta halloumi-curry masoor-dal coconut-chickpea-curry curried-lentil-soup') },
  // Its page has the dough calculator on it, so that's where its tiles go.
  pizza: { name: 'Pizza night', line: 'Dough to the gram, timed for when you want to eat.', cover: 'neapolitan-margherita', to: '#/pizza', ...ids('neapolitan-margherita pepperoni-hot-honey mushroom-ricotta-pizza prosciutto-rocket-pizza pear-gorgonzola-pizza marinara-capers pizza-margherita ooni-pizza-dough') },
  noodles: { name: 'Pasta and noodles', short: 'Pasta, noodles', line: 'Twirl, slurp, repeat.', cover: 'shoyu-ramen', ...ids('carbonara tagliatelle-al-limone fresh-egg-pasta-dough cacio-e-pepe prawn-courgette-linguine bolognese vongole puttanesca pesto-trofie orecchiette-sausage sarde-finocchio gnocchi-sage-butter lasagne mac-and-cheese pad-thai dan-dan chilli-tofu-noodles sesame-tuna-noodles japchae shoyu-ramen pho-bo khao-soi prawn-laksa pasta-e-fagioli charred-cabbage-udon plant-carbonara spaghetti-meatballs veggie-bolognese pesto-pasta egg-yolk-ravioli mushroom-lasagne cabbage-lentil-lasagne') },
  light: { name: 'Lighter dinners', line: 'Fresh, not too heavy, and still plenty of protein.', cover: 'tom-yum', ...rule((r) => main(r) && !r.mine && r.kcal < 600 && r.protein >= 20 && r.m[0] <= 12, (a, b) => a.time - b.time) },
  weekend: { name: 'Weekend projects', line: 'Low, slow and worth the wait.', cover: 'lasagne', ...rule((r) => main(r) && r.time >= 170, (a, b) => a.time - b.time) },
  fish: { name: 'Fish and seafood', line: 'From a tin of sardines to a whole baked bass.', cover: 'moules', ...rule((r) => main(r) && (r.diet.includes('fish') || r.diet.includes('seafood'))) },
  guests: { name: 'People coming over', short: 'People over', line: 'Recipes that get a noise when they hit the table.', cover: 'biryani', ...ids('salt-baked-bass porchetta roast-beef-yorkshires rack-lamb-flageolet paella-marisco lamb-shoulder-anchovy jewelled-rice bouillabaisse musakhan duck-cherry-star-anise boeuf-bourguignon venison-blackberry kleftiko galbi-jjim biryani moussaka crab-fennel-risotto cochinita egg-yolk-ravioli choc-truffle-torte mushroom-bourguignon') },
  bake: { name: 'Bake something', line: 'Bread, tarts, cakes and biscuits.', cover: 'tarte-tatin', ...ids('focaccia garlic-naan basque-cheesecake rye-cookies orange-almond-cake khachapuri tahini-brownies bakewell-tart madeleines galette polenta-cake treacle-tart semolina-cake chocolate-torte scones-cream-tea sausage-rolls tarte-tatin pissaladiere gougeres quiche-lorraine baklava flourless-choc-cookies lahmacun zaatar-crackers clafoutis white-loaf chocolate-brownies pizza-margherita gluten-free-cheese-scones gluten-free-yorkshire-puddings') },
  sweet: { name: 'Something sweet', line: 'Puddings, cakes and freezer treats.', cover: 'chocolate-brownies', ...rule((r) => r.course === 'sweet') },
  bites: { name: 'Bites and sides', line: 'Dips, snacks and things for the middle of the table.', cover: 'samosas', ...rule((r) => r.course === 'snack') },
};
export const collection = (key) => COLLECTIONS[key];

/** Tonight's suggestion: a main that suits the day, the same all day until you shuffle it. It opens on a dish with a real photo,
 * then shuffling goes back and forth between those and everything else. */
export function tonight(day, skip = 0) {
  const weekend = [0, 5, 6].includes(new Date(day + 'T12:00').getDay());
  const all = RECIPES.filter((r) => !r.mine).map(orElse).filter(Boolean);
  // With a lot to avoid there may be nothing for tonight in particular, so settle for any main, then for anything at all.
  const pool = [all.filter((r) => main(r) && (weekend ? r.time >= 40 && r.time <= 200 : r.time <= 45 && !r.long)), all.filter(main), all].find((l) => l.length) ?? [];
  const seed = [...day].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const shot = pool.filter((r) => r.photo);
  const rest = pool.filter((r) => !r.photo);
  return (skip % 2 && rest.length) || !shot.length ? rest[(seed + skip * 7) % rest.length] : shot[(seed + Math.ceil(skip / 2)) % shot.length];
}
