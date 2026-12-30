// A store in memory with versions, as the bucket has them (s3.mjs getWithEtag, put with ifMatch and ifAbsent), for the tests of
// what two servers write at once.
export function versionedStore() {
  const m = new Map(), etags = new Map();
  let n = 0;
  return {
    m,
    get: async (k) => m.get(k) ?? null,
    getWithEtag: async (k) => (m.has(k) ? { body: m.get(k), etag: etags.get(k) ?? '"0"' } : null),
    put: async (k, v, opts = {}) => {
      if (opts?.ifMatch && (etags.get(k) ?? '"0"') !== opts.ifMatch) return null;
      if (opts?.ifAbsent && m.has(k)) return null;
      m.set(k, v); etags.set(k, `"${++n}"`);
      return { etag: etags.get(k) };
    },
    list: async (p) => [...m.keys()].filter((k) => k.startsWith(p)).map((key) => ({ key })),
    delete: async (k) => { m.delete(k); etags.delete(k); },
  };
}
