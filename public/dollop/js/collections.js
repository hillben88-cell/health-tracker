// The themed sets of recipes on Home and Search. A set is either a rule or a list of ids; add one here and it appears.
import { RECIPES, recipe } from './data.js';

const ids = (s) => { const list = s.split(' '); return { list: () => list.map(recipe).filter(Boolean) }; };
const rule = (test, sort) => ({ list: () => { const l = RECIPES.filter(test); return sort ? l.sort(sort) : l; } });
const main = (r) => r.course === 'main';

export const COLLECTIONS = {
  quick: { name: 'Ready in 30', line: 'Proper dinners, half an hour, no waiting around.', cover: 'miso-butter-salmon', ...rule((r) => main(r) && r.time <= 35 && !r.long, (a, b) => a.time - b.time) },
  protein: { name: 'Big protein', line: '45g or more in every serving.', cover: 'bistecca-rocket', ...rule((r) => main(r) && r.protein >= 45, (a, b) => b.protein - a.protein) },
  carbs: { name: 'Carb up', line: 'The night before a long one. 60g of carbs or more.', cover: 'pad-thai', ...rule((r) => main(r) && r.carbs >= 60, (a, b) => b.carbs - a.carbs) },
  veg: { name: 'Meat-free mains', short: 'No meat', line: 'Nothing missing. Every one is a full dinner.', cover: 'green-shakshuka', ...rule((r) => main(r) && r.diet.includes('vegetarian')) },
  onepan: { name: 'One pan dinners', line: 'Trays, pans and pots that do the lot. Less washing up.', cover: 'baked-feta-tomato-chickpea', ...ids('lemon-herb-chicken-traybake salmon-dill-potato-traybake harissa-chicken-chickpeas baked-feta-tomato-chickpea greek-lemon-chicken arroz-pollo paella-marisco shakshuka green-shakshuka pisto-huevos chorizo-butterbean-spinach pork-chops-apple-cider cod-white-beans-chorizo poulet-basquaise pollo-cacciatore jambalaya kleftiko toad-in-the-hole dakgalbi tagine') },
  curry: { name: 'Curry night', line: 'Pastes, masalas and coconut milk.', cover: 'butter-chicken', ...ids('butter-chicken cauliflower-korma paneer-ruby black-daal garlic-naan mint-raita green-curry goan-prawn rogan-josh saag-paneer massaman tarka-dal chana-masala red-curry-duck prawn-malai lamb-dhansak chettinad beef-madras panang-beef keema-matar fish-moilee sri-lankan-fish-curry paneer-makhani japanese-curry khao-soi curry-goat rendang coconut-dal-spinach aloo-gobi baingan-bharta') },
  noodles: { name: 'Pasta and noodles', short: 'Pasta, noodles', line: 'Twirl, slurp, repeat.', cover: 'prawn-courgette-linguine', ...ids('carbonara cacio-e-pepe prawn-courgette-linguine bolognese vongole puttanesca pesto-trofie orecchiette-sausage sarde-finocchio gnocchi-sage-butter lasagne mac-and-cheese pad-thai dan-dan chilli-tofu-noodles sesame-tuna-noodles japchae shoyu-ramen pho-bo khao-soi prawn-laksa pasta-e-fagioli') },
  light: { name: 'Lighter dinners', line: 'Under 500 calories, 30g of protein or more.', cover: 'thai-beef-salad', ...rule((r) => main(r) && r.kcal < 500 && r.protein >= 30, (a, b) => a.kcal - b.kcal) },
  weekend: { name: 'Weekend projects', line: 'Low, slow and worth the wait.', cover: 'bbq-brisket', ...rule((r) => main(r) && r.time >= 170, (a, b) => a.time - b.time) },
  fish: { name: 'Fish and seafood', line: 'From a tin of sardines to a whole baked bass.', cover: 'gambas-al-ajillo', ...rule((r) => main(r) && (r.diet.includes('fish') || r.diet.includes('seafood'))) },
  guests: { name: 'People coming over', short: 'People over', line: 'Recipes that get a noise when they hit the table.', cover: 'jewelled-rice', ...ids('salt-baked-bass porchetta roast-beef-yorkshires rack-lamb-flageolet paella-marisco lamb-shoulder-anchovy jewelled-rice bouillabaisse musakhan duck-cherry-star-anise boeuf-bourguignon venison-blackberry kleftiko galbi-jjim biryani moussaka crab-fennel-risotto cochinita') },
  bake: { name: 'Bake something', line: 'Bread, tarts, cakes and biscuits.', cover: 'basque-cheesecake', ...ids('focaccia garlic-naan basque-cheesecake rye-cookies orange-almond-cake khachapuri tahini-brownies bakewell-tart madeleines galette polenta-cake treacle-tart semolina-cake chocolate-torte scones-cream-tea sausage-rolls tarte-tatin pissaladiere gougeres quiche-lorraine baklava flourless-choc-cookies lahmacun zaatar-crackers clafoutis') },
  sweet: { name: 'Something sweet', line: 'Puddings, cakes and freezer treats.', cover: 'passionfruit-pavlova', ...rule((r) => r.course === 'sweet') },
  sides: { name: 'Side dishes', line: 'Something to go with it. A few are dinner on their own too.', cover: 'patatas-bravas', ...rule((r) => r.course === 'side' || r.side) },
  bites: { name: 'Bites and starters', short: 'Bites, starters', line: 'Dips, snacks and things for the middle of the table.', cover: 'whipped-ricotta-tomatoes', ...rule((r) => r.course === 'snack') },
};
export const collection = (key) => COLLECTIONS[key];

/** Tonight's suggestion: a main that suits the day, the same all day until you shuffle it. */
export function tonight(day, skip = 0) {
  const weekend = [0, 5, 6].includes(new Date(day + 'T12:00').getDay());
  const pool = RECIPES.filter((r) => main(r) && !r.mine && (weekend ? r.time >= 40 && r.time <= 200 : r.time <= 45 && !r.long));
  const seed = [...day].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  return pool[(seed + skip * 7) % pool.length];
}
