// What freezes well, how much of the tray it fills, and what's left to add on the night.
import { matching } from './data.js';

export const GROUPS = { soup: 'Soups', curry: 'Curries', stew: 'Stews and chillies', sauce: 'Sauces', bake: 'Bakes', loose: 'Everything else' };

const CARB = /\b(rice|peas|naan|chapatis|flatbreads?|bread|rye|stale|pasta|vermicelli|noodles|tortillas|mash|potatoes|couscous|polenta|spaghetti|rigatoni|tagliatelle|penne|pizza|dough|and|or)\b|,/g;
/** Nothing to add but the rice, pasta or bread. */
export const justCarb = (r) => Boolean(r.freeze) && !r.freeze.add.replace(CARB, '').trim();

/** Everything that freezes well (and passes ok, if there is one), the least work on the night first. */
export const freezable = (ok = () => true) => matching((r) => r.freeze && ok(r)).sort((a, b) => justCarb(b) - justCarb(a) || a.time - b.time);

/** How to fill a silicone tray with it. A portion of 200 ml goes in a 250 ml cube, one each. */
export function cubes({ as, ml }, serves) {
  if (as === 'loose') return 'No need for the tray. Spread them out on a baking sheet so they don’t stick together, then bag them once they’re solid.';
  if (as === 'bake') return 'A 2-cup cube (500 ml) holds one portion.';
  const [cup, size, each, say] = ml <= 150 ? ['½-cup', 125, 1, 'one each'] : ml <= 275 ? ['1-cup', 250, 1, 'one each'] : ml < 440 ? ['1-cup', 250, 1.5, 'three between two'] : ['2-cup', 500, 1, 'one each'];
  const n = Math.ceil(serves * each);
  return `About ${n} × ${cup} cube${n > 1 ? 's' : ''} (${size} ml)${serves > 1 ? `, ${say}` : ''}.`;
}
