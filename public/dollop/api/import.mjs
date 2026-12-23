// Reads a recipe from a link. Most recipe sites describe their recipe in a standard hidden block
// (schema.org "Recipe"); this fetches the page, pulls that out and sends back only the recipe.
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const LIMIT = 3_000_000;

/** Only ordinary public websites. Nothing on a private network, whatever a page redirects to. */
const privateIp = (ip) => /^(?:0|10|127|169\.254|192\.168|172\.(?:1[6-9]|2\d|3[01])|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])|192\.0\.0|198\.1[89]|22[4-9]|23\d|24\d|25[0-5])\./.test(ip) || /^(?:::1?$|f[cd]|fe[89ab]|ff|::ffff:|64:ff9b)/i.test(ip);
async function allowed(url) {
  if (url.protocol !== 'https:' || url.port || url.username || isIP(url.hostname.replace(/[[\]]/g, '')) || !/\.[a-z]{2,}$/i.test(url.hostname) || /\.(?:local|internal|localhost|test|home|lan)$/i.test(url.hostname)) return false;
  const found = await lookup(url.hostname, { all: true });
  return found.length > 0 && found.every((a) => !privateIp(a.address));
}
async function read(start, get = fetch) {
  let url = start;
  for (let hop = 0; hop < 5; hop++) {
    if (!(await allowed(url))) return null;
    const res = await get(url, { redirect: 'manual', signal: AbortSignal.timeout(8000), headers: { accept: 'text/html,application/xhtml+xml', 'accept-language': 'en-GB,en;q=0.9', 'user-agent': 'Mozilla/5.0 (compatible; recipe reader)' } });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) { url = new URL(res.headers.get('location'), url); continue; }
    if (!res.ok || !/html/i.test(res.headers.get('content-type') ?? '')) return null;
    const parts = [];
    let size = 0;
    for await (const p of res.body) { parts.push(p); size += p.length; if (size > LIMIT) break; }
    return Buffer.concat(parts).toString('utf8');
  }
  return null;
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', deg: '°', frac12: '½', frac14: '¼', frac34: '¾', ndash: '–', mdash: '–', rsquo: '’', lsquo: '‘', eacute: 'é', egrave: 'è', ccedil: 'ç', ntilde: 'ñ' };
const text = (s) => String(s ?? '').replace(/<(?:br|\/p|\/li|\/div)[^>]*>/gi, '\n').replace(/<[^>]*>/g, '').replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, d, h, n) => (d || h ? String.fromCodePoint(Math.min(0x10ffff, d ? Number(d) : parseInt(h, 16))) : ENT[n.toLowerCase()] ?? all)).replace(/[ \t\u00a0]+/g, ' ').trim();
const one = (v) => (Array.isArray(v) ? v[0] : v);
/** PT1H20M → 80 */
const iso = (v) => { const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?/.exec(String(one(v) ?? '')); return m ? Math.min(9999, Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0)) : 0; };
const number = (v) => Math.round(Number(/\d+(?:\.\d+)?/.exec(String(one(v) ?? '').replace(/,/g, ''))?.[0] ?? 0));
const steps = (v) => (typeof v === 'string' ? text(v).split('\n') : Array.isArray(v) ? v.flatMap(steps) : v?.itemListElement ? steps(v.itemListElement) : v?.text ? text(v.text).split('\n') : v?.name ? [text(v.name)] : []).map((s) => s.trim()).filter(Boolean);
const is = (x) => [x?.['@type']].flat().some((t) => /(^|\/)Recipe$/.test(t));
const dig = (x, deep = 0) => { if (!x || typeof x !== 'object' || deep > 6) return null; if (is(x)) return x; for (const v of Array.isArray(x) ? x : [x['@graph'], x.mainEntity, x.mainEntityOfPage]) { const hit = dig(v, deep + 1); if (hit) return hit; } return null; };

export function findRecipe(page) {
  for (const [, body] of page.matchAll(/<script[^>]*type\s*=\s*["']?application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data;
    try { data = JSON.parse(body.trim().replace(/^<!--|-->$/g, '')); } catch { try { data = JSON.parse(body.replace(/[\u0000-\u001f]+/g, ' ')); } catch { continue; } }
    const r = dig(data);
    if (!r) continue;
    const ingredients = [r.recipeIngredient ?? r.ingredients ?? []].flat().flatMap((i) => text(i).split('\n')).map((s) => s.trim()).filter(Boolean);
    const method = steps(r.recipeInstructions);
    if (!ingredients.length && !method.length) continue;
    const n = r.nutrition ?? {};
    const kcal = /kj/i.test(String(n.calories)) && !/cal/i.test(String(n.calories)) ? Math.round(number(n.calories) / 4.184) : number(n.calories);
    const prep = iso(r.prepTime);
    const cook = iso(r.cookTime) || Math.max(0, iso(r.totalTime) - prep);
    const about = text(r.description).replace(/\s*\n\s*/g, ' ');
    return {
      title: text(r.name).slice(0, 90), about: about.length > 300 ? `${about.slice(0, 300).replace(/\s+\S*$/, '')}…` : about, serves: Math.min(24, number(r.recipeYield)), prep, cook,
      course: /dessert|pudding|cake|sweet|baking|biscuit/i.test([r.recipeCategory].flat().join(' ')) ? 'sweet' : /\bside|accompaniment/i.test([r.recipeCategory].flat().join(' ')) ? 'side' : /snack|starter|appetizer|dip|sauce|condiment/i.test([r.recipeCategory].flat().join(' ')) ? 'snack' : 'main',
      ingredients: ingredients.slice(0, 80).join('\n').slice(0, 6000), method: method.slice(0, 60).join('\n').slice(0, 15000),
      n: kcal >= 20 && kcal < 4000 ? [kcal, number(n.proteinContent), number(n.carbohydrateContent), number(n.fatContent), number(n.fiberContent)] : null,
    };
  }
  return null;
}

export async function GET(request) {
  // For Dollop's own pages only, so nobody can use this to fetch things through us.
  const from = request.headers.get('sec-fetch-site');
  if (from && from !== 'same-origin') return reply(403, { why: 'elsewhere' });
  let url;
  try { url = new URL(new URL(request.url).searchParams.get('url')); } catch { return reply(400, { why: 'link' }); }
  if (url.protocol === 'http:') url.protocol = 'https:';
  try {
    const page = await read(url);
    if (!page) return reply(502, { why: 'closed' });
    const recipe = findRecipe(page);
    return recipe ? reply(200, { recipe }) : reply(404, { why: 'none' });
  } catch {
    return reply(502, { why: 'closed' });
  }
}
