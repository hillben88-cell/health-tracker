// Game icons (inline SVG). Colours come from CSS custom properties so they adapt to themes.
export const LOGO = `<svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true">
  <g transform="translate(31.4 21.6) rotate(24)"><rect x="-2.9" y="-17.6" width="5.8" height="21" fill="#e8a33d"/><rect x="-0.8" y="-17.6" width="1.6" height="21" fill="#cf8a25"/>
    <path d="M-2.9 -17.6L0 -25L2.9 -17.6z" fill="#d9c3a0"/><path d="M-1 -22.3L0 -25L1 -22.3z" fill="var(--brand)"/></g>
  <path class="steam" d="M13.4 6.2c-2 2.4 2 4.4 0 7M20.4 6.2c-2 2.4 2 4.4 0 7" fill="none" stroke="var(--brand-2)" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M8 18h30v6a15 15 0 0 1-30 0z" fill="var(--brand)"/>
  <path d="M38 21h2.5a5 5 0 0 1 0 10H36" fill="none" stroke="var(--brand)" stroke-width="3.2"/>
  <path d="M5 42h36" stroke="var(--brand)" stroke-width="3.2" stroke-linecap="round"/>
</svg>`;

export const GAME_ICONS = {
  christmas: `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="3" width="34" height="34" rx="5" fill="#a82420"/>
    <path d="M20 8.5l6.2 8h-2.9l5 6.4h-3.4l5.4 6.8H9.7l5.4-6.800h-3.400l5-6.400h-2.900z" fill="#fff"/><rect x="18.2" y="29.7" width="3.6" height="3.6" fill="#fff"/>
    <circle cx="20" cy="8.3" r="2.3" fill="#f4c542"/><circle cx="17.6" cy="20" r="1.4" fill="#d0312d"/><circle cx="22.8" cy="23.3" r="1.4" fill="#1f6b4a"/><circle cx="16.6" cy="26.6" r="1.4" fill="#f4c542"/></svg>`,
  mini: `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="3" width="34" height="34" rx="5" fill="var(--icon-bg)"/>
    <g fill="#fff">${[0, 1, 2, 3, 4].flatMap((r) => [0, 1, 2, 3, 4].map((c) => ((r === 0 && c === 0) || (r === 4 && c === 4) || (r === 0 && c === 1) || (r === 4 && c === 3) ? '' : `<rect x="${6.2 + c * 5.8}" y="${6.2 + r * 5.8}" width="4.9" height="4.9" rx=".8"/>`))).join('')}</g></svg>`,
  midi: `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="3" width="34" height="34" rx="5" fill="var(--icon-bg)"/>
    <g fill="#fff">${[0, 1, 2, 3, 4, 5, 6].flatMap((r) => [0, 1, 2, 3, 4, 5, 6].map((c) => (r % 2 && c % 2 ? '' : (r === 0 && c === 3) || (r === 6 && c === 3) ? '' : `<rect x="${6.4 + c * 3.95}" y="${6.4 + r * 3.95}" width="3.3" height="3.3" rx=".5"/>`))).join('')}</g></svg>`,
  inkling: `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="3" width="34" height="34" rx="5" fill="var(--icon-bg)"/>
    <rect x="7" y="8" width="12" height="11" rx="2" fill="#fff"/><rect x="21" y="8" width="12" height="11" rx="2" fill="var(--ink-near)"/>
    <rect x="7" y="21" width="12" height="11" rx="2" fill="var(--ink-hit-2)"/><rect x="21" y="21" width="12" height="11" rx="2" fill="#fff"/></svg>`,
  spokes: `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="3" width="34" height="34" rx="5" fill="var(--icon-bg)"/>
    <circle cx="20" cy="20" r="12.5" fill="#fff"/>
    <g stroke="var(--icon-bg)" stroke-width="1.6">${[0, 1, 2, 3, 4, 5].map((k) => { const a = (k * Math.PI) / 3 + Math.PI / 6; return `<line x1="${20 + 4.5 * Math.cos(a)}" y1="${20 + 4.5 * Math.sin(a)}" x2="${20 + 12.5 * Math.cos(a)}" y2="${20 + 12.5 * Math.sin(a)}"/>`; }).join('')}</g>
    <circle cx="20" cy="20" r="4.8" fill="var(--hub)" stroke="#fff" stroke-width="1.4"/></svg>`,
  quartets: `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="3" width="34" height="34" rx="5" fill="var(--icon-bg)"/>
    <rect x="7" y="7" width="12" height="12" rx="2.5" fill="var(--q1)"/><rect x="21" y="7" width="12" height="12" rx="2.5" fill="var(--q2)"/>
    <rect x="7" y="21" width="12" height="12" rx="2.5" fill="var(--q3)"/><rect x="21" y="21" width="12" height="12" rx="2.5" fill="#fff"/></svg>`,
  quiz: `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="3" width="34" height="34" rx="5" fill="var(--icon-bg)"/>
    <circle cx="20" cy="20" r="12.5" fill="#fff"/><circle cx="20" cy="20" r="10" fill="none" stroke="var(--icon-bg)" stroke-width="1.2" stroke-dasharray="2 2"/>
    <path d="M16.6 16.4a3.5 3.5 0 0 1 6.8 1.1c0 2.4-3.4 2.6-3.4 5" fill="none" stroke="var(--icon-bg)" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="20" cy="26.2" r="1.6" fill="var(--icon-bg)"/></svg>`,
  conundrum: `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="3" width="34" height="34" rx="5" fill="var(--icon-bg)"/>
    <g fill="#fff"><rect x="7.5" y="8" width="7" height="7" rx="1.6" transform="rotate(-10 11 11.5)"/><rect x="16.5" y="9" width="7" height="7" rx="1.6" transform="rotate(8 20 12.5)"/><rect x="25.5" y="7.5" width="7" height="7" rx="1.6" transform="rotate(-6 29 11)"/>
    <rect x="7.5" y="25" width="7" height="7" rx="1.6"/><rect x="16.5" y="25" width="7" height="7" rx="1.6"/><rect x="25.5" y="25" width="7" height="7" rx="1.6"/></g>
    <path d="M20 17.5v5.2m-2.4-2.4 2.4 2.4 2.4-2.4" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  crossings: `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="3" width="34" height="34" rx="5" fill="var(--icon-bg)"/>
    <g fill="#fff">${[[8, 9], [14, 9], [20, 9], [26, 9], [14, 15], [14, 21], [8, 21], [20, 21], [26, 21], [26, 27]].map(([x, y]) => `<rect x="${x}" y="${y}" width="5.2" height="5.2" rx="1.2"/>`).join('')}</g>
    <circle cx="11" cy="29.5" r="4" fill="none" stroke="#fff" stroke-width="1.6"/></svg>`,
  rebus: `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="3" width="34" height="34" rx="5" fill="var(--icon-bg)"/>
    <rect x="7" y="9" width="26" height="22" rx="3" fill="#fff"/>
    <text x="20" y="18" text-anchor="middle" font-family="-apple-system, system-ui, sans-serif" font-weight="800" font-size="7.2" fill="var(--icon-bg)">MIND</text>
    <rect x="11" y="20" width="18" height="1.4" rx=".7" fill="var(--icon-bg)"/>
    <text x="20" y="28.4" text-anchor="middle" font-family="-apple-system, system-ui, sans-serif" font-weight="800" font-size="6" fill="var(--icon-bg)">MATTER</text></svg>`,
  iconic: `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="3" width="34" height="34" rx="5" fill="var(--icon-bg)"/>
    <circle cx="17.5" cy="22" r="10.5" fill="#fff"/>
    <circle cx="14" cy="19.6" r="1.6" fill="var(--icon-bg)"/><circle cx="21" cy="19.6" r="1.6" fill="var(--icon-bg)"/>
    <path d="M12.6 24.2q4.9 4.6 9.8 0" fill="none" stroke="var(--icon-bg)" stroke-width="1.9" stroke-linecap="round"/>
    <circle cx="29" cy="11" r="5.4" fill="#fff" stroke="var(--icon-bg)" stroke-width="1.4"/>
    <text x="29" y="14" text-anchor="middle" font-family="-apple-system, system-ui, sans-serif" font-weight="800" font-size="8" fill="var(--icon-bg)">?</text></svg>`,
  ramble: `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="3" width="34" height="34" rx="5" fill="var(--icon-bg)"/>
    <path d="M10.5 10.5 L20 10.5 L29.5 20 L20 29.5 L10.5 29.5" fill="none" stroke="var(--ramble-path)" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
    <g fill="#fff">${[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => `<circle cx="${10.5 + c * 9.5}" cy="${10.5 + r * 9.5}" r="2.9"/>`)).join('')}</g></svg>`,
};
