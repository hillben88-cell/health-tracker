// node cut.cjs in.jpg out.png : keeps the dish and makes the rest see-through
const { removeBackground } = require('@imgly/background-removal-node');
const fs = require('fs'); const { pathToFileURL } = require('url');
(async () => {
  const [, , a, b] = process.argv; const t = Date.now();
  const blob = await removeBackground(pathToFileURL(a).href, { model: 'medium', output: { format: 'image/png' } });
  fs.writeFileSync(b, Buffer.from(await blob.arrayBuffer())); console.log(b.split('/').pop(), Math.round((Date.now() - t) / 1000) + 's');
})().catch((e) => { console.log('failed', process.argv[2], String(e.message).slice(0, 200)); process.exit(1); });
