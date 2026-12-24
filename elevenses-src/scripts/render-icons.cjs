// Draw the Elevenses mark (a cup of tea with a pencil standing in it) at every size it is used:
//   public/elevenses/icons/icon.svg            browser tab icon, and the source for the PNGs
//   public/elevenses/icons/icon-180.png        iPhone Home Screen
//   public/elevenses/icons/icon-192.png / -512 Android Home Screen and the app's notices
//   public/elevenses/icons/icon-maskable-512   Android adaptive icon (kept inside the safe circle)
//   public/elevenses/icons/badge.png           the small white shape Android shows in its status bar for a notification
//   elevenses-src/brand/profile-picture.png    1080x1080 social media profile picture
// The small header logo is a simplified copy in public/elevenses/js/icons.js (LOGO).
// Run: node elevenses-src/scripts/render-icons.cjs, then node elevenses-src/scripts/stamp-sw.mjs
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..', '..');
const ICONS = path.join(ROOT, 'public', 'elevenses', 'icons');
const NAVY = '#1f3a5f', CREAM = '#fbf7f0', AMBER = '#e8a33d', AMBER_DARK = '#cf8a25';

// "11" in Source Serif 4 Bold, as outlines so it never depends on the fonts a device has.
const ELEVEN = 'M-5.2 84L-61.0 84L-61.0 80.7L-38.6 77.4L-27.7 77.4L-5.2 80.7L-5.2 84ZM-22.3 84L-43.9 84Q-43.6 80.1-43.3 74.7Q-43.1 69.3-43.1 63.5Q-43.1 57.6-43.1 52.7L-43.1 52.7L-43.1 0.3L-58.4 1.7L-58.4-1.5L-24.7-12L-22.6-10.5L-23.2 19.8L-23.2 52.7Q-23.2 57.6-23.1 63.5Q-23.0 69.3-22.9 74.7Q-22.7 80.1-22.3 84L-22.3 84ZM67.0 84L11.3 84L11.3 80.7L33.6 77.4L44.5 77.4L67.0 80.7L67.0 84ZM49.9 84L28.3 84Q28.6 80.1 28.9 74.7Q29.1 69.3 29.1 63.5Q29.1 57.6 29.1 52.7L29.1 52.7L29.1 0.3L13.8 1.7L13.8-1.5L47.5-12L49.6-10.5L49.0 19.8L49.0 52.7Q49.0 57.6 49.1 63.5Q49.2 69.3 49.4 74.7Q49.5 80.1 49.9 84L49.9 84Z';

// The artwork, in cup units: the cup's rim runs from x -150 to 150 at y -40.
const ART = [
  `<g transform="translate(84 -4) rotate(24)"><rect x="-28" y="-176" width="56" height="210" fill="${AMBER}"/><rect x="-8" y="-176" width="16" height="210" fill="${AMBER_DARK}"/><path d="M-28 -176L0 -250L28 -176z" fill="${CREAM}"/><path d="M-10 -223L0 -250L10 -223z" fill="${NAVY}"/></g>`,
  `<path d="M-96 -158c-20 24 20 44 0 70M-26 -158c-20 24 20 44 0 70" fill="none" stroke="${AMBER}" stroke-width="26" stroke-linecap="round"/>`,
  `<path d="M-150 -40h300v56a150 150 0 0 1-300 0z" fill="${CREAM}"/>`,
  `<path d="M150 -10h24a46 46 0 0 1 0 92h-42" fill="none" stroke="${CREAM}" stroke-width="30"/>`,
  `<path d="M-166 170h332" stroke="${CREAM}" stroke-width="30" stroke-linecap="round"/>`,
  `<path d="${ELEVEN}" fill="${NAVY}"/>`,
].join('');
// The artwork's outer edge, strokes included, runs from (-181, -232) to (235, 185); its middle is (27, -23.5).
const centred = (size, scale) => `translate(${+(size / 2 - 27 * scale).toFixed(2)} ${+(size / 2 + 23.5 * scale).toFixed(2)}) scale(${scale})`;
const svg = (size, transform) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" fill="${NAVY}"/><g transform="${transform}">${ART}</g></svg>\n`;

const ICON_SVG = svg(512, centred(512, 0.88)); // fills the square; iPhone rounds the corners
const MASKABLE_SVG = svg(512, centred(512, 0.7)); // Android may cut it to a circle, so keep it small
// Android keeps only the shape and ignores colours, so this is the cup and steam alone, on nothing.
const BADGE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><g fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round"><path d="M16 5c-2.5 3 2.5 5.5 0 9M27 5c-2.5 3 2.5 5.5 0 9"/><path d="M38 22h2a5 5 0 0 1 0 10h-3"/><path d="M6 43h34"/></g><path d="M6 19h32v5a16 15 0 0 1-32 0z" fill="#fff"/></svg>`;
const PROFILE_SVG = svg(1080, 'translate(572 588) scale(1.6)'); // sized for a circle crop

(async () => {
  fs.writeFileSync(path.join(ICONS, 'icon.svg'), ICON_SVG);
  const b = await chromium.launch();
  const png = async (markup, size, out, clear = false) => {
    const p = await b.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await p.setContent(`<!doctype html><html><head><style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style></head><body>${markup}</body></html>`);
    await p.screenshot({ path: out, omitBackground: clear });
    await p.close();
    console.log('wrote', path.relative(ROOT, out));
  };
  for (const s of [180, 192, 512]) await png(ICON_SVG, s, path.join(ICONS, `icon-${s}.png`));
  await png(MASKABLE_SVG, 512, path.join(ICONS, 'icon-maskable-512.png'));
  await png(BADGE_SVG, 96, path.join(ICONS, 'badge.png'), true);
  await png(PROFILE_SVG, 1080, path.join(ROOT, 'elevenses-src', 'brand', 'profile-picture.png'));
  await b.close();
})();
