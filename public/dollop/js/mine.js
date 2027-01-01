// Your own recipes: what you typed is kept as you typed it, and worked out afresh each time the app opens.
import { state, save } from './core.js';
import { setMine, aisleOf, fold } from './data.js';
import { parseIngredients, parseMethod, markAmounts, guessTimes } from './parse.js';

const COLOURS = [['#b7e0f7', '#b0dcf3'], ['#f9cd70', '#f7c75d'], ['#48acac', '#319796'], ['#f99e86', '#f79478'], ['#c2f6dc', '#bbf1d4'], ['#5a77f4', '#4166ec'], ['#488263', '#316f4f'], ['#f86e5f', '#f45c47']];
const MEAT = [['chicken', /\bchicken\b(?! stock| thighs? stock)/], ['beef', /\b(?:beef|steak|brisket|oxtail|sirloin|rump|ribeye)\b(?! stock| tomato)/], ['lamb', /\b(?:lamb|mutton)\b/], ['pork', /\b(?:pork|bacon|pancetta|ham|chorizo|prosciutto|sausages?|lardons|guanciale|nduja|salami)\b/], ['duck', /\bduck\b/], ['game', /\b(?:venison|pheasant|rabbit)\b/], ['fish', /\b(?:salmon|cod|haddock|tuna|mackerel|trout|bass|bream|anchov\w+|sardines?|hake|monkfish|fish)\b(?! sauce)/], ['seafood', /\b(?:prawns?|mussels|clams|squid|crab|lobster|scallops|octopus)\b/]];
const ANIMAL = /\b(?:gelatine|lard|suet|fish sauce|oyster sauce|dripping|stock)\b/;
const VEG_STOCK = /\b(?:vegetable|veg|mushroom) stock\b/;
const DAIRY = /\b(?:milk|butter|cream|cheese|cheddar|parmesan|mozzarella|feta|halloumi|paneer|ricotta|mascarpone|yogh?urt|eggs?|yolks?|honey|ghee|crème|creme)\b(?! beans?)/;
const PLANTY = /\b(?:coconut|oat|almond|soy|soya|peanut|nut|cocoa|butter) (?:milk|butter|cream|beans?|yogh?urt)\b|\bbutternut\b/g;
/** What's in it, worked out from the ingredients. Nothing is claimed if there's any doubt. */
export function dietOf(rows) {
  const names = rows.map((i) => fold(i[2]).replace(PLANTY, ' '));
  const found = MEAT.filter(([, re]) => names.some((n) => re.test(n))).map(([d]) => d);
  if (found.length) return found;
  if (!rows.length || names.some((n) => ANIMAL.test(n) && !VEG_STOCK.test(n))) return [];
  return names.some((n) => DAIRY.test(n)) ? ['vegetarian'] : ['plant-based', 'vegetarian'];
}

function build([id, m]) {
  const rows = parseIngredients(m.ingredients);
  const steps = parseMethod(m.method);
  const guess = m.prep || m.cook ? { prep: m.prep || 0, cook: m.cook || 0 } : guessTimes(rows, steps);
  const seed = [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  return {
    id, mine: true, title: m.title, blurb: m.about || '', cuisine: '', course: m.course || 'main', skill: 0, serves: m.serves || 4, ...guess, ahead: m.ahead || '',
    colour: COLOURS[seed % COLOURS.length], diet: dietOf(rows), n: m.n?.some(Boolean) ? m.n : null,
    ingredients: rows.map(([n, unit, name]) => [n, unit, name, aisleOf(name)]), method: steps.map(markAmounts), tip: m.tip || '', swaps: null, why: {}, photo: m.photo || 0, from: m.from || '',
  };
}
/** Put your recipes in with the rest. Call it whenever they change. */
export function refreshMine() {
  setMine(Object.entries(state.mine).sort((a, b) => b[1].at - a[1].at).flatMap((e) => { try { return [build(e)]; } catch { return []; } }));
}
export const newId = () => `my-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export function keep(id, fields) {
  state.mine[id] = { at: Date.now(), ...state.mine[id], ...fields };
  delete state.mine[id].via; // theirs to change now, if it came from someone they plan with
  save();
  refreshMine();
}
export function bin(id) {
  const old = state.mine[id];
  delete state.mine[id];
  save();
  refreshMine();
  return () => { state.mine[id] = old; save(); refreshMine(); };
}

/** As plain text, laid out so it can be pasted straight into someone else's Dollop. */
export function asText(id) {
  const m = state.mine[id];
  const list = parseMethod(m.method).map((s, i) => `${i + 1}. ${s}`);
  return [m.title, m.about, [`Serves ${m.serves}`, m.prep ? `Prep ${m.prep} min` : '', m.cook ? `Cook ${m.cook} min` : ''].filter(Boolean).join('\n'), `Ingredients\n${m.ingredients.trim()}`, `Method\n${list.join('\n')}`, m.tip ? `Tips\n${m.tip}` : '', m.from ? `From ${m.from}` : ''].filter(Boolean).join('\n\n');
}
