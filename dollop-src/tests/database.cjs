// Stands in for the online database while the tests run: just the commands public/api/dollop-sync.mjs uses.
const http = require('http');

const data = new Map();
const hash = (k) => data.get(k) ?? data.set(k, new Map()).get(k);
const RUN = {
  HSET: (k, ...f) => { for (let i = 0; i < f.length; i += 2) hash(k).set(f[i], String(f[i + 1])); return f.length / 2; },
  HGET: (k, f) => data.get(k)?.get(f) ?? null,
  HGETALL: (k) => [...(data.get(k) ?? [])].flat(),
  HLEN: (k) => data.get(k)?.size ?? 0,
  HEXISTS: (k, f) => Number(data.get(k)?.has(f) ?? false),
  EXISTS: (k) => Number(data.has(k)),
  EXPIRE: () => 1,
  HINCRBY: (k, f, by) => { const n = Number(hash(k).get(f) ?? 0) + Number(by); hash(k).set(f, String(n)); return n; },
  GET: (k) => data.get(k)?.get('v') ?? null,
  SET: (k, v, ...how) => { if (how.includes('NX') && data.has(k)) return null; hash(k).set('v', v); return 'OK'; },
  INCR: (k) => { const n = Number(hash(k).get('n') ?? 0) + 1; hash(k).set('n', n); return n; },
  INCRBY: (k, by) => { const n = Number(hash(k).get('n') ?? 0) + Number(by); hash(k).set('n', n); return n; },
  DEL: (...k) => k.filter((x) => data.delete(x)).length,
  // The same as the script in dollop-sync.mjs, which is what really runs.
  EVAL: (script, n, k, keep, max, ...a) => {
    if (!data.has(k)) return -1;
    const rev = Number(hash(k).get('_rev')) + 1;
    let wrote = false;
    for (let i = 0; i < a.length; i += 3) if (Number(a[i + 1]) > Number(/^\d+/.exec(hash(k).get(a[i]) ?? '')?.[0] ?? -1)) { hash(k).set(a[i], `${a[i + 1]}|${rev}|${a[i + 2]}`); wrote = true; }
    if (wrote) hash(k).set('_rev', String(rev));
    return wrote ? rev : rev - 1;
  },
};
exports.data = data;
/** Start it and point dollop-sync.mjs at it. */
exports.start = async () => {
  const s = http.createServer(async (q, r) => {
    let body = '';
    for await (const c of q) body += c;
    r.end(JSON.stringify(JSON.parse(body).map(([name, ...args]) => ({ result: RUN[name](...args) }))));
  });
  await new Promise((ok) => s.listen(0, ok));
  process.env.KV_REST_API_URL = `http://localhost:${s.address().port}`;
  process.env.KV_REST_API_TOKEN = 'test';
  return s;
};
