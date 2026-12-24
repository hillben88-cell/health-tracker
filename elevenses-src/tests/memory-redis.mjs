// Stands in for the Redis database in tests: just the commands the morning notification uses.
export function memoryRedis() {
  const kept = new Map();
  const DO = {
    GET: (k) => kept.get(k) ?? null,
    SET: (k, v, ...o) => (o.includes('NX') && kept.has(k) ? null : (kept.set(k, String(v)), 'OK')),
    INCR: (k) => (kept.set(k, String(Number(kept.get(k) ?? 0) + 1)), Number(kept.get(k))),
    EXPIRE: () => 1,
    HGET: (k, f) => kept.get(k)?.[f] ?? null,
    HSET: (k, f, v) => (kept.set(k, { ...kept.get(k), [f]: v }), 1),
    HDEL: (k, ...fs) => fs.filter((f) => kept.get(k) && f in kept.get(k) && delete kept.get(k)[f]).length,
    HLEN: (k) => Object.keys(kept.get(k) ?? {}).length,
    HGETALL: (k) => Object.entries(kept.get(k) ?? {}).flat(),
  };
  return { kept, run: async (...commands) => commands.map(([c, ...a]) => DO[c](...a)) };
}
