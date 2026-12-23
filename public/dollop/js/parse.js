// Turns ordinary recipe text into something Dollop can scale, shop for and cook from.
const GLYPH = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875, '⅕': 0.2 };
const WORD = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, half: 0.5 };
const G = Object.keys(GLYPH).join('');
const QTY = `(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?\\s?[${G}]?|[${G}])`;
const toNumber = (s) => {
  const t = s.trim();
  if (WORD[t.toLowerCase()]) return WORD[t.toLowerCase()];
  let n = 0;
  for (const p of t.replace(',', '.').replace(new RegExp(`[${G}]`), (c) => ` ${c}`).split(/\s+/)) n += GLYPH[p] ?? (p.includes('/') ? p.split('/')[0] / p.split('/')[1] : Number(p) || 0);
  return Math.round(n * 1000) / 1000;
};
// [what people write, our unit, times]
const UNITS = [
  ['kilograms?|kilos?|kgs?', 'kg', 1], ['grams?|gms?|gr|g', 'g', 1], ['millilit(?:re|er)s?|mls?', 'ml', 1], ['lit(?:re|er)s?|l', 'l', 1], ['centilit(?:re|er)s?|cl', 'ml', 10], ['decilit(?:re|er)s?|dl', 'ml', 100],
  ['teaspoons?|teasp|tsps?', 'tsp', 1], ['tablespoons?|tablesp|tbsps?|tbs|tblsp', 'tbsp', 1], ['dessertspoons?|dsp', 'tsp', 2],
  ['(?:fl\\.?|fluid)\\s?(?:ounces?|oz)', 'ml', 30], ['ounces?|oz', 'g', 28.35], ['pounds?|lbs?', 'g', 453.6], ['pints?|pt', 'ml', 568], ['cups?', 'cup', 1], ['(?:big|large|good|generous) pinch(?:es)?', 'large pinch', 1], ['(?:small )?pinch(?:es)?|dash(?:es)?', 'pinch', 1],
];
const UNIT = UNITS.map(([u]) => u).join('|');
const unitOf = (s) => { const [, unit, k] = UNITS.find(([u]) => new RegExp(`^(?:${u})$`, 'i').test(s)); return [unit, k]; };
const convert = (n, u) => { const [unit, k] = unitOf(u); const v = n * k; return [k === 28.35 || k === 453.6 ? (v < 20 ? Math.round(v) : Math.round(v / 5) * 5) : Math.round(v * 1000) / 1000, unit]; };

const clean = (s) => s.replace(/\u00a0/g, ' ').replace(/[\u200b\ufe0f]/g, '').replace(/⁄/g, '/').replace(/^\s*(?:[-–—•·*▢☐□◦‣✓]|\[\s?\])\s*/, '').replace(/\s+/g, ' ').trim();
const lower = (s) => (/^[A-Z][a-z]/.test(s) && !/^(?:Worcester|Parmesan|Dijon|Tabasco|Sichuan|Shaoxing|Thai|Greek|Italian|French|Spanish|Chinese|Japanese|Cajun|Marmite|Cheddar|Gruy|Parma|Medjool|King Edward|Maris|Puy|Arborio|Marsala|Sriracha)/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

/** "For the sauce:" on a line of its own. */
export const isHeading = (line) => /^(?:for|to) (?:the|serve|garnish|finish)\b[^,\d]{0,40}:?$/i.test(line) || (/:$/.test(line) && line.length < 48 && !/\d/.test(line));

// Some sites leave out the comma: "onions finely chopped". Only when nothing but preparation follows, so "sliced bread" stays whole.
const HOW = '(?:(?:very |finely |roughly |thinly |thickly |coarsely |freshly |lightly )*(?:chopped|sliced|diced|crushed|grated|peeled|trimmed|deseeded|drained|rinsed|halved|quartered|shredded|minced|melted|softened|beaten|zested|juiced|toasted|torn|cubed|defrosted|leaves picked|picked)|cut into .+|to serve|to taste|for (?:frying|dusting|garnish|greasing|serving)|at room temperature)';
const PREP = new RegExp(`^([^,(]*?[a-zà-ÿ]{3,})\\s(${HOW}(?:(?:,| and| then|, then) ?(?:left whole|${HOW}))*)(\\s?\\(.*|,.*|\\s(?:and|plus|into|in|with|if|or)\\b.*)?$`, 'i');
const NOT_FOOD = /^(?:fresh|large|medium|small|ripe|dried|hot|cold|warm|good|finely|roughly|thinly|very|freshly|coarsely|lightly)$/i;
const split = (name) => { const m = PREP.exec(name); return m && !NOT_FOOD.test(m[1].trim()) ? `${m[1]}, ${m[2]}${m[3] ?? ''}` : name; };
/** One line of an ingredients list → [amount, unit, name]. */
export function parseIngredient(input) { const row = readLine(input); if (row) row[2] = split(row[2]); return row; }
function readLine(input) {
  let s = clean(input).replace(/^\d+[.)]\s+(?=\d|[a-z])/i, '');
  if (!s) return null;
  s = s.replace(new RegExp(`(\\d+(?:[.,]\\d+)?\\s?(?:g|kg|ml|l|cm))\\s?\\/\\s?(?:${QTY})\\s?(?:lb\\s?(?:${QTY})\\s?oz|fl\\s?oz|oz|lbs?|pints?|cups?|in|inch(?:es)?)\\b`, 'i'), '$1'); // 400g/14oz
  // "zest of 1 lemon"
  const of = new RegExp(`^(?:the )?(?:finely |freshly )?(?:grated |squeezed )?(zest|juice)(?: and (?:the )?(?:zest|juice))? (?:of )?(${QTY}|half an?|an?|one|two|three) (.+)$`, 'i').exec(s);
  if (of) return [toNumber(of[2].replace(/^half an?$/i, 'half')), '', `${lower(of[3])}, ${/ and /.test(s.slice(0, 26)) ? 'zest and juice' : of[1].toLowerCase()}`];
  // "2 x 400g tins of tomatoes", "1 (400g) tin tomatoes", "400g tin tomatoes"
  const tin = new RegExp(`^(?:(${QTY}|an?|one|two|three|four)(?:\\s*(?:x|×)\\s*|\\s+(?=\\(?\\d)))?\\(?(\\d+(?:[.,]\\d+)?)\\s?(g|kg|ml|l)\\)?[- ]?(tins?|cans?|jars?|packs?|packets?|pouch(?:es)?|cartons?|blocks?|bags?|tubs?|bottles?)\\b\\s*(?:of )?(.+)$`, 'i').exec(s);
  if (tin) return [Math.round((tin[1] ? toNumber(tin[1]) : 1) * toNumber(tin[2]) * 100) / 100, tin[3].toLowerCase(), `${lower(tin[5])}${/^(tin|can)/i.test(tin[4]) && !/[,(]/.test(tin[5]) ? ', tinned' : ''}`];
  const times = new RegExp(`^(\\d+)\\s*(?:x|×)\\s*(\\d+(?:[.,]\\d+)?)\\s?(g|kg|ml|l)\\b\\s*(?:of )?(.+)$`, 'i').exec(s);
  if (times) return [toNumber(times[1]) * toNumber(times[2]), times[3].toLowerCase(), lower(times[4])];

  s = s.replace(/^(?:about|approx(?:imately)?\.?|around|roughly|up to|a scant|scant|a heaped|heaped|a generous|a good)\s+(?=[\d½¼¾⅓⅔]|an?\b)/i, '');
  const num = new RegExp(`^(${QTY}|half an?|(?:an?|one|two|three|four|five|six|seven|eight|nine|ten|twelve|half)(?=\\s))(?:\\s?(?:-|–|to|or)\\s?(${QTY}))?\\s*`, 'i').exec(s);
  if (!num) {
    const bare = new RegExp(`^(${UNITS.slice(-2).map(([u]) => u).join('|')})\\s+(?:of )?(.+)$`, 'i').exec(s);
    return bare ? [1, unitOf(bare[1])[0], lower(bare[2])] : [0, '', lower(s)];
  }
  let n = Math.max(toNumber(num[1].replace(/^half an?$/i, 'half')), num[2] ? toNumber(num[2]) : 0);
  let rest = s.slice(num[0].length);
  if (/^(?:cm|inch(?:es)?|in|mm)\b/i.test(rest)) return [0, '', lower(s)];
  let unit = '';
  const u = new RegExp(`^(?:heaped |level |rounded )?(${UNIT})\\b\\.?\\s*(?:of )?`, 'i').exec(rest);
  if (u) {
    [n, unit] = convert(n, u[1]);
    rest = rest.slice(u[0].length);
    // "1 cup (240ml) milk": the metric figure is the better one
    const metric = new RegExp(`^\\(?\\/?\\s?(?:about |approx\\.? )?(\\d+(?:[.,]\\d+)?)\\s?(g|kg|ml|l)\\b[^)]*\\)?\\s*`, 'i').exec(rest);
    if (metric && (unit === 'cup' || /oz|ounce|lb|pound/i.test(u[1]))) { n = toNumber(metric[1]); unit = metric[2].toLowerCase(); rest = rest.slice(metric[0].length); }
  }
  rest = rest.replace(/^(?:of|x)\s+/i, '').trim();
  if (!rest) return [0, '', lower(s)];
  return [n, unit, lower(rest)];
}

/** The ingredients box → rows, with "For the sauce:" headings folded into the names below them. */
export function parseIngredients(text) {
  const rows = [];
  let part = '';
  for (const l of String(text).split('\n')) {
    const line = clean(l);
    if (!line) continue;
    if (isHeading(line)) { const t = line.replace(/:$/, '').trim(); part = /^(?:for|to) /i.test(t) ? t[0].toLowerCase() + t.slice(1) : `for the ${t.toLowerCase()}`; if (/^for the (?:ingredients|main)/.test(part)) part = ''; continue; }
    const row = parseIngredient(line);
    if (row) rows.push(part && !row[2].toLowerCase().includes(part) ? [row[0], row[1], `${row[2]}${/,/.test(row[2]) ? ',' : ','} ${part}`] : row);
  }
  return rows;
}

/** The method box → steps. A single block of writing is broken into bites. */
export function parseMethod(text) {
  const lines = String(text).split('\n').map((l) => clean(l).replace(/^(?:step\s*)?\d{1,2}\s*[.):–-]\s+/i, '').replace(/^step\s*\d{1,2}\s*:?$/i, '').replace(/^step\s*\d{1,2}\s+(?=[A-Z])/i, '')).filter((l) => l && !/^\d{1,2}\.?$/.test(l) && !isHeading(l));
  return lines.flatMap((l) => {
    if (l.length < 420) return [l];
    const out = [''];
    for (const s of l.match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)(?:\s|$)?|\S+/g) ?? [l]) { if (out.at(-1) && out.at(-1).length + s.length > 230) out.push(''); out[out.length - 1] += s; }
    return out.map((s) => s.trim()).filter(Boolean);
  });
}
const IN_STEP = new RegExp(`(?<![\\w.,/])(${QTY})\\s?(${UNITS.slice(0, 14).map(([u]) => u).join('|')})\\b(?!\\s?(?:pieces?|portions?|balls?|chunks?|each|slices?|tins?|cake|loaf|pan|dish))`, 'gi');
/** Amounts written in a step are marked so they scale with the portions. */
export const markAmounts = (step) => step.replace(/[{}]/g, '').replace(IN_STEP, (all, q, u) => { const [n, unit] = convert(toNumber(q), u); return n ? `{${n} ${unit}}` : all; });

/** "1 hr 20 mins" → 80 */
export function minutes(s) {
  const h = new RegExp(`(${QTY})\\s*(?:hours?|hrs?|h)\\b`, 'i').exec(s);
  const m = /(\d+)\s*(?:minutes?|mins?|m)\b/i.exec(s);
  return Math.round((h ? toNumber(h[1]) * 60 : 0) + (m ? Number(m[1]) : 0));
}
/** "less than 30 mins", "30 mins to 1 hour", "10-15 mins": the longer one, and nothing after the next label. */
const span = (s) => minutes(s.split(/\b(?:prep|cook|total|serves|makes|ready|yield|servings)/i)[0].split(/\s+to\s+|\s?[-–]\s?/).filter((x) => /\d|[½¼¾]/.test(x)).at(-1) ?? '');
const TIME = '\\W{0,4}(?:less than |under |about |around |approx\\.? |up to |over )?((?:\\d|½|¼|¾).{0,34})';
const FACTS = ['kcal|calories|energy', 'protein', 'carbs?|carbohydrates?', '(?<!saturated |sat |trans )fat', 'fib(?:re|er)'];
/** kcal, protein, carbs, fat, fibre from "kcal 520 fat 28g" or "520 kcal, 28g fat". */
function nutrition(text) {
  const at = new RegExp(FACTS[0], 'i').exec(text);
  if (!at) return null;
  const labelFirst = /^\D{0,14}\d/.test(text.slice(at.index + at[0].length)) && !/\d\s?$/.test(text.slice(0, at.index));
  const out = FACTS.map((f) => Math.round(Number(new RegExp(labelFirst ? `(?<![a-z])(?:${f})\\D{0,14}(\\d+(?:\\.\\d+)?)` : `(\\d+(?:\\.\\d+)?)\\s?g?(?:rams)?(?: of)? ?(?:${f})\\b`, 'i').exec(text)?.[1] ?? 0)));
  return out[0] >= 20 && out[0] < 4000 ? out : null;
}

/** No time given: add up the ones in the method and allow for the chopping. */
export function guessTimes(ingredients, method) {
  let cook = 0;
  for (const s of method) for (const m of s.matchAll(/(\d+)(?:\s?(?:-|–|to)\s?(\d+))?\s*(hours?|hrs?|minutes?|mins?)\b/gi)) { const v = Number(m[2] ?? m[1]) * (/^h/i.test(m[3]) ? 60 : 1); if (v <= 360) cook += v; }
  return { prep: Math.max(10, Math.round((ingredients.length * 1.6) / 5) * 5), cook: Math.round(cook / 5) * 5 };
}

const IS = {
  ingredients: /^(?:ingredients?|you(?:’|')?ll need|you will need|what you(?:’|')?ll? need|shopping list)\b[^.]{0,30}:?$/i,
  method: /^(?:method|directions?|instructions?|preparation|steps?|how to (?:make|cook)[^.]{0,40}|what to do|to make)\s*:?$/i,
  tip: /^(?:(?:cook|chef|recipe|top)?(?:’s|'s|s)?\s?(?:notes?|tips?)|tips? (?:and|&) \w+)\s*:?$/i,
  stop: /^(?:nutrition(?:al)?\b.*|equipment|comments?.*|reviews?.*|related.*|more recipes.*|you may also like.*|share|print|save|rate this.*|advertisement|goes well with.*)$/i,
};
const startsWithAmount = (l) => new RegExp(`^(?:${QTY}\\s*(?:x\\s|${UNIT}|[a-z(])|(?:an?|one|two|three|four|six|half) [a-z]|(?:pinch|handful|knob|splash|drizzle|bunch|juice|zest)\\b|salt\\b)`, 'i').test(l) && !/^\d{1,2}[.)]\s/.test(l);

/** A whole recipe pasted in → what goes in each box. */
export function parseRecipe(text) {
  const out = { title: '', about: '', serves: 0, prep: 0, cook: 0, ingredients: '', method: '', tip: '', n: null };
  const lines = String(text).replace(/\r/g, '').split('\n').map((l) => l.trim());
  const box = { top: [], ingredients: [], method: [], tip: [], stop: [] };
  const headed = lines.some((l) => IS.method.test(clean(l))) || lines.some((l) => IS.ingredients.test(clean(l)));
  let at = 'top';
  let total = 0;
  const rest = []; // where the nutrition might be
  for (const l of lines) {
    const line = clean(l).replace(/^#+\s*/, '').replace(/\*\*/g, '');
    if (!line) { if (at === 'method') box.method.push(''); continue; }
    const head = Object.keys(IS).find((k) => IS[k].test(line));
    if (at !== 'ingredients' && at !== 'method' || head === 'stop') rest.push(line);
    if (head) { at = head; continue; }
    // The bits of information that can turn up anywhere outside the method
    if (at !== 'method' && at !== 'ingredients' || line.length < 40) {
      let used = false;
      const serves = /\b(?:serves|servings?|makes|yields?|feeds|portions?)\b\D{0,14}(\d+)/i.exec(line) ?? /^(\d+)\s*(?:servings|portions|people)\b/i.exec(line);
      if (serves && line.length < 80) { if (!/\b1 (?:large |small |\S+cm )?(?:loaf|cake|tart|pie|quiche|traybake|batch|jar)/i.test(line)) out.serves ||= Number(serves[1]); used = true; }
      const time = (label) => { const m = new RegExp(`\\b(?:${label})(?: time)?${TIME}`, 'i').exec(line); return m && line.length < 110 && /\d\s*(?:m|h)|[½¼¾]/i.test(m[1]) ? span(m[1]) : 0; };
      if (at !== 'method') { const [p, c, t] = ['prep(?:aration)?', 'cook(?:ing)?|baking', 'total|ready in|takes'].map(time); if (p || c || t) { out.prep ||= p; out.cook ||= c; total ||= t; used = true; } }
      if (used) continue;
    }
    if (!headed && at === 'top' && out.title && startsWithAmount(line) && line.length < 90) at = 'ingredients';
    else if (!headed && at === 'ingredients' && (/^(?:step\s*)?\d{1,2}[.)]\s+[A-Z]/.test(line) || (!startsWithAmount(line) && line.length > 45 && /[.!]$/.test(line)))) at = 'method';
    if (at === 'top' && !out.title) { out.title = line.replace(/\s*(?:recipe|\|.*)$/i, '').replace(/[.:]$/, ''); continue; }
    box[at].push(at === 'method' ? l.trim() : line);
  }
  out.about = box.top.find((l) => l.length > 24 && l.length < 400 && !/^(?:by |photo|image|updated|published|skip to|jump to|©)/i.test(l)) ?? '';
  out.ingredients = box.ingredients.join('\n');
  out.method = parseMethod(box.method.join('\n')).join('\n');
  out.tip = box.tip.join(' ').slice(0, 500);
  if (total && !out.cook) out.cook = Math.max(0, total - out.prep);
  out.n = nutrition(rest.join(' '));
  if (out.title === out.title.toUpperCase()) out.title = out.title.toLowerCase();
  out.title = out.title.replace(/^[a-z]/, (c) => c.toUpperCase());
  return out;
}
