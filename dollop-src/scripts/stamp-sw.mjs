// Stamp public/dollop/sw.js with a fingerprint of every app file, so phones notice a new version and
// download only what changed.
//   node dollop-src/scripts/stamp-sw.mjs          (write sw.js)
//   node dollop-src/scripts/stamp-sw.mjs --check  (fail if sw.js is out of date)
// The recipe build (build.mjs) runs this at the end.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'dollop');
const SW = path.join(APP, 'sw.js');
const hash = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 10);

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name === 'vercel.json' || e.name === 'api' || e.name === 'share.jpg' || e.name === 'launch') continue; // hosting settings, the server's own code, the link preview and the launch pictures: the app never asks for these
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else out.push(path.relative(APP, full).split(path.sep).join('/'));
  }
  return out;
}

export function stamp({ check = false } = {}) {
  const files = Object.fromEntries(walk(APP).filter((p) => p !== 'sw.js').sort().map((p) => [p, hash(fs.readFileSync(path.join(APP, p)))]));
  const src = fs.readFileSync(SW, 'utf8');
  const version = 'dollop-' + hash(JSON.stringify(files));
  const block = ['// FILES:START', `const VERSION = '${version}';`, 'const FILES = {', ...Object.entries(files).map(([p, h]) => `  '${p}': '${h}',`), '};', '// FILES:END'].join('\n');
  const next = src.replace(/\/\/ FILES:START[\s\S]*?\/\/ FILES:END/, block);
  if (next === src) return console.log(`  sw.js: up to date (${version}, ${Object.keys(files).length} files)`);
  if (check) {
    console.error('  sw.js is out of date: run node dollop-src/scripts/stamp-sw.mjs');
    process.exitCode = 1;
    return;
  }
  fs.writeFileSync(SW, next);
  console.log(`  sw.js: stamped ${version} (${Object.keys(files).length} files)`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) stamp({ check: process.argv.includes('--check') });
