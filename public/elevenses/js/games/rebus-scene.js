// Rebus scenes: a tiny text format for picture-word puzzles, and a renderer that draws them on a card.
//
// A scene is rows separated by " / ". Each row is tokens separated by spaces; tokens joined with "^"
// sit together with no gap. A token is optional {mods} then text, where "_" is a space.
//   MIND / --- / MATTER          "mind over matter"
//   RO^🐘^OM                     "elephant in the room"
//   {xl,blue}MOON                "once in a blue moon"
//   [left] WORD                  rows can take [mods] too: left, right, tight, wide
// Special tokens: "---" a line, "_" / "__" / "___" an empty space, "|" a bar.
// A scene starting "# " is a letter grid instead: rows of letters, "." for an empty square and
// lower-case letters picked out in red, e.g. "# .R.. / ROAD / .A.. / .D.." for "crossroads".
//
// parseScene() is pure (the puzzle builder uses it to check every scene); renderScene() needs a DOM.

export const SIZE_MODS = { xs: 0.5, s: 0.72, l: 1.4, xl: 1.9, xxl: 2.6 };
export const COLOUR_MODS = {
  red: '#d22f27', blue: '#2a62d6', green: '#2e9a4b', pink: '#f06aa8', yellow: '#e8b400', orange: '#f08a1c',
  purple: '#7d3cc6', grey: '#8d939c', brown: '#8a5a2b', gold: '#c99a16', silver: '#9aa3ad', black: '#111',
};
const STYLE_MODS = ['heavy', 'light', 'thin', 'ital', 'serif', 'script', 'mono', 'under', 'over', 'strike', 'box', 'circle', 'inv', 'hi',
  'sh', 'hollow', 'blur', 'faint', 'half', 'lowhalf', 'tall', 'short', 'fat', 'wide', 'sp', 'tight', 'r90', 'r-90'];
// r90 / r-90 (a word standing on end) are styles, not transforms, so the layout makes room for them.
const TRANSFORM_MODS = { rev: 'scaleX(-1)', up: 'rotate(180deg)', flip: 'scaleY(-1)', r45: 'rotate(45deg)', 'r-45': 'rotate(-45deg)', tilt: 'rotate(-14deg)', tiltr: 'rotate(14deg)', high: 'translateY(-0.55em)', low: 'translateY(0.55em)' };
const LETTER_MODS = ['vert', 'vertup', 'stairs', 'stairsup', 'scatter', 'fall', 'arc', 'smile', 'wave', 'grow', 'shrink', 'fade'];
const ROW_MODS = ['left', 'right', 'tight', 'wide', 'loose'];
const KNOWN = new Set([...Object.keys(SIZE_MODS), ...Object.keys(COLOUR_MODS), ...STYLE_MODS, ...Object.keys(TRANSFORM_MODS), ...LETTER_MODS]);

/** Parse a scene string into {grid} or {rows}. Throws on anything it doesn't understand. */
export function parseScene(src) {
  const s = src.trim();
  if (s.startsWith('# ')) {
    const rows = s.slice(2).split(' / ').map((r) => r.trim());
    const w = Math.max(...rows.map((r) => [...r].length));
    for (const r of rows) if (!/^[A-Za-z.0-9]+$/.test(r)) throw new Error(`bad grid row "${r}"`);
    return { grid: rows.map((r) => [...r.padEnd(w, '.')]) };
  }
  const rows = s.split(' / ').map((raw) => {
    let r = raw.trim();
    let mods = [];
    const rm = r.match(/^\[([a-z,]+)\]\s*/);
    if (rm) {
      mods = rm[1].split(',');
      for (const m of mods) if (!ROW_MODS.includes(m)) throw new Error(`unknown row mod "${m}"`);
      r = r.slice(rm[0].length);
    }
    if (!r) throw new Error('empty row');
    const tokens = r.split(/ +/).map((tok) => {
      if (/^_+$/.test(tok)) return { gap: tok.length };
      if (tok === '---') return { rule: true };
      return { parts: tok.split('^').map(parsePart) };
    });
    return { mods, tokens };
  });
  return { rows };
}

function parsePart(p) {
  let mods = [];
  let text = p;
  const m = p.match(/^\{([a-z0-9,-]+)\}/);
  if (m) {
    mods = m[1].split(',');
    text = p.slice(m[0].length);
    for (const x of mods) if (!KNOWN.has(x) && !/^[xv][2-9]$/.test(x)) throw new Error(`unknown mod "${x}"`);
  }
  if (!text) throw new Error(`empty text in "${p}"`);
  return { mods, text: text.replace(/_/g, ' ') };
}

// ---------------------------------------------------------------- rendering (browser only)

const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('en', { granularity: 'grapheme' }) : null;
const graphemes = (t) => (seg ? [...seg.segment(t)].map((x) => x.segment) : [...t]);

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

/** A small deterministic wobble so "scatter" looks the same every time. */
const jitter = (i, k) => {
  const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x) - 0.5;
};

function letters(text, mods) {
  const g = graphemes(text);
  const n = g.length;
  const box = el('span', 'rbx-letters');
  g.forEach((ch, i) => {
    const s = el('span', 'rbx-ch', ch);
    const t = [];
    const mid = (n - 1) / 2;
    if (mods.includes('stairs')) t.push(`translateY(${(i - mid) * 0.62}em)`);
    if (mods.includes('stairsup')) t.push(`translateY(${(mid - i) * 0.62}em)`);
    if (mods.includes('scatter')) t.push(`translate(${jitter(i, 1) * 0.5}em, ${jitter(i, 2) * 1.1}em) rotate(${jitter(i, 3) * 70}deg)`);
    if (mods.includes('fall')) t.push(`translateY(${Math.pow(i / Math.max(1, n - 1), 1.6) * 1.6}em) rotate(${(i / Math.max(1, n - 1)) * 50}deg)`);
    if (mods.includes('arc') || mods.includes('smile')) {
      const a = (i - mid) * (n > 6 ? 9 : 13);
      const dy = Math.pow((i - mid) / Math.max(1, mid), 2) * 0.55 * (mods.includes('arc') ? 1 : -1);
      t.push(`translateY(${dy}em) rotate(${mods.includes('arc') ? a : -a}deg)`);
    }
    if (mods.includes('wave')) t.push(`translateY(${i % 2 ? 0.28 : -0.28}em)`);
    if (t.length) s.style.transform = t.join(' ');
    if (mods.includes('grow')) s.style.fontSize = `${0.55 + (i / Math.max(1, n - 1)) * 0.95}em`;
    if (mods.includes('shrink')) s.style.fontSize = `${1.5 - (i / Math.max(1, n - 1)) * 0.95}em`;
    if (mods.includes('fade')) s.style.opacity = String(1 - (i / Math.max(1, n - 1)) * 0.85);
    box.append(s);
  });
  if (mods.includes('vert') || mods.includes('vertup')) box.classList.add('rbx-vert');
  if (mods.includes('vertup')) box.classList.add('rbx-vertup');
  return box;
}

/**
 * Repaint a picture (emoji) in one flat colour. It's drawn on a canvas laid exactly over the emoji, which
 * stays in place unseen to hold the space. Don't do this with a text-shadow on transparent text: some
 * versions of Safari (WebKit bug 282068) leave out the shadow of a see-through emoji, so the card is blank.
 */
function silhouette(inner, colour) {
  const PX = 256; // drawn at this size, then scaled to fit
  const PAD = 0.25; // room around the letter box, in ems, for pictures that spill out of it
  const text = inner.textContent;
  const cv = document.createElement('canvas');
  const g = cv.getContext('2d');
  const font = `750 ${PX}px ${getComputedStyle(document.documentElement).getPropertyValue('--sans') || 'sans-serif'}`;
  g.font = font;
  const m = g.measureText(text);
  const w = m.width / PX;
  cv.width = Math.ceil((w + PAD * 2) * PX);
  cv.height = Math.ceil((1 + PAD * 2) * PX);
  g.font = font; // resizing a canvas resets it
  // The baseline of a line one em high, as the page lays it out.
  const base = PX / 2 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
  g.fillText(text, PAD * PX, PAD * PX + base);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = colour;
  g.fillRect(0, 0, cv.width, cv.height);
  cv.className = 'rbx-sil-ink';
  cv.style.cssText = `left: ${-PAD}em; top: ${-PAD}em; width: ${cv.width / PX}em; height: ${cv.height / PX}em`;
  cv.setAttribute('aria-hidden', 'true');
  inner.classList.add('rbx-sil');
  inner.replaceChildren(el('span', 'rbx-sil-space', text), cv);
}

function renderPart({ mods, text }) {
  const rep = mods.find((m) => /^[xv][2-9]$/.test(m));
  if (rep) {
    const wrap = el('span', rep[0] === 'v' ? 'rbx-repv' : 'rbx-rep');
    const rest = mods.filter((m) => m !== rep);
    for (let i = 0; i < +rep[1]; i++) wrap.append(renderPart({ mods: rest, text }));
    return wrap;
  }
  const perLetter = mods.some((m) => LETTER_MODS.includes(m));
  const inner = perLetter ? letters(text, mods) : el('span', 'rbx-t', text);
  const outer = el('span', 'rbx-part');
  outer.append(inner);
  const size = mods.find((m) => SIZE_MODS[m]);
  if (size) outer.style.fontSize = `${SIZE_MODS[size]}em`;
  const colour = mods.find((m) => COLOUR_MODS[m]);
  if (colour) outer.style.color = COLOUR_MODS[colour];
  if (isPicture(text)) {
    // Pictures read a little small beside capitals, and can't take a colour: a coloured (or
    // white-on-black) picture becomes a silhouette in that colour.
    inner.classList.add('rbx-pic');
    if (colour || mods.includes('inv')) {
      silhouette(inner, colour ? COLOUR_MODS[colour] : '#fff');
    }
  }
  for (const m of mods) if (STYLE_MODS.includes(m)) outer.classList.add(`rbx-${m}`);
  const tf = mods.filter((m) => TRANSFORM_MODS[m]).map((m) => TRANSFORM_MODS[m]);
  if (tf.length) outer.style.transform = tf.join(' ');
  return outer;
}

/** True when a piece of text is all pictures (emoji), no letters or digits. */
export const isPicture = (t) => /\p{Extended_Pictographic}/u.test(t) && !/[A-Za-z0-9]/.test(t);

/** Draw a parsed scene into a new element. Call fitScene() once it's in the page. */
export function renderScene(scene) {
  const root = el('div', 'rbx-scene');
  if (scene.grid) {
    const g = el('div', 'rbx-grid');
    g.style.setProperty('--gw', scene.grid[0].length);
    for (const row of scene.grid) for (const ch of row) {
      const c = el('span', ch === '.' ? 'rbx-cell empty' : 'rbx-cell', ch === '.' ? '' : ch.toUpperCase());
      if (/[a-z]/.test(ch)) c.style.color = COLOUR_MODS.red;
      g.append(c);
    }
    root.append(g);
    return root;
  }
  for (const row of scene.rows) {
    const r = el('div', 'rbx-row');
    for (const m of row.mods) r.classList.add(`rbx-row-${m}`);
    for (const tok of row.tokens) {
      if (tok.gap) {
        const sp = el('span', 'rbx-gap');
        sp.style.width = `${tok.gap * 0.6}em`;
        sp.style.height = `${tok.gap * 0.5}em`;
        r.append(sp);
      } else if (tok.rule) {
        r.append(el('span', row.tokens.length === 1 ? 'rbx-rule full' : 'rbx-rule'));
      } else {
        const t = el('span', 'rbx-tok');
        for (const p of tok.parts) t.append(renderPart(p));
        r.append(t);
      }
    }
    root.append(r);
  }
  return root;
}

/** Scale a rendered scene's font so it fills its card without spilling. */
export function fitScene(sceneEl, card, { base = 0.13, pad = 0.1 } = {}) {
  const W = card.clientWidth;
  const H = card.clientHeight;
  if (!W || !H) return;
  let fs = W * base;
  sceneEl.style.fontSize = `${fs}px`;
  // Two passes: layout is close to linear in font size, but wrapped rules and rotations aren't quite.
  for (let k = 0; k < 2; k++) {
    const b = sceneEl.getBoundingClientRect();
    const w = Math.max(b.width, sceneEl.scrollWidth);
    const h = Math.max(b.height, sceneEl.scrollHeight);
    const scale = Math.min(1, (W * (1 - pad * 2)) / w, (H * (1 - pad * 2)) / h);
    if (scale > 0.98) break;
    fs *= scale;
    sceneEl.style.fontSize = `${fs}px`;
  }
}
