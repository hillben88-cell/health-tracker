// Stamp public/elevenses/sw.js with a fingerprint of every app file, so phones notice a new version
// and download only the files that changed.
//   node elevenses-src/scripts/stamp-sw.mjs          (write sw.js)
//   node elevenses-src/scripts/stamp-sw.mjs --check  (fail if sw.js is out of date; run before committing)
// The puzzle build (build.mjs) runs this at the end.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'elevenses');
const SW = path.join(APP, 'sw.js');
const SKIP = new Set(['sw.js', 'data/meta.json']); // the worker itself, and build notes the app never loads
const hash = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12);

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else out.push(path.relative(APP, full).split(path.sep).join('/'));
  }
  return out;
}

export function stamp({ check = false } = {}) {
  const files = Object.fromEntries(
    walk(APP)
      .filter((p) => !SKIP.has(p))
      .sort()
      .map((p) => [p, hash(fs.readFileSync(path.join(APP, p)))]),
  );
  const version = 'elevenses-' + hash(JSON.stringify(files));
  const src = fs.readFileSync(SW, 'utf8');

  // Every script must be saved on install, or the app won't start offline.
  const shell = new Set([...src.matchAll(/^\s+'([^']+)',$/gm)].map((m) => m[1]));
  const missing = Object.keys(files).filter((p) => /^(js\/.*\.js|css\/.*\.css|index\.html|manifest\.webmanifest)$/.test(p) && !shell.has(p));
  if (missing.length) throw new Error(`Add to SHELL in sw.js so they work offline: ${missing.join(', ')}`);

  const block = [
    '// FILES:START',
    `const VERSION = '${version}';`,
    'const FILES = {',
    ...Object.entries(files).map(([p, h]) => `  '${p}': '${h}',`),
    '};',
    '// FILES:END',
  ].join('\n');
  const next = src.replace(/\/\/ FILES:START[\s\S]*?\/\/ FILES:END/, block);
  if (next === src) {
    console.log(`  sw.js: up to date (${version}, ${Object.keys(files).length} files)`);
    return version;
  }
  if (check) {
    console.error('  sw.js is out of date: run node elevenses-src/scripts/stamp-sw.mjs');
    process.exitCode = 1;
    return null;
  }
  fs.writeFileSync(SW, next);
  console.log(`  sw.js: stamped ${version} (${Object.keys(files).length} files)`);
  return version;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) stamp({ check: process.argv.includes('--check') });
