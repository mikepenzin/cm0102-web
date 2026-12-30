// One JSON object of the store that several servers change (Fly may run two machines): the states, causes, versions and
// answers of the error reports (stats.mjs). A change reads the file, changes the copy and writes it with the version it
// read (If-Match, or If-None-Match for a new file): a write that another one came before reads again and applies its change
// again, a few times at most, so no change is lost. Changes of one server go one at a time.
const TRIES = 3;
const FRESH_MS = 10000;                // the lists may show a copy this old

// store: { get, put, getWithEtag? } (without getWithEtag, the tests' memory store: a plain write) or null: in memory only.
// name: in the log's lines. prune(all): what goes at each write.
export function sharedFile({ store = null, key, name = key, log = () => {}, now = () => Date.now(), prune = () => {} }) {
  let cache = null, at = 0, queue = Promise.resolve();
  const keep = (all) => { cache = all; at = now(); return all; };
  const parse = (buf) => (buf ? JSON.parse(buf.toString()) : {});       // null: not there

  // As the store has it now; throws when it cannot be read.
  async function fresh() {
    if (!store) return cache ??= {};
    return keep(parse(await store.get(key)));
  }
  // For the lists: the last read when it is young or the store does not answer, or nothing.
  async function read() {
    if (!store) return cache ??= {};
    if (cache && now() - at < FRESH_MS) return cache;
    try { return await fresh(); } catch (e) { log(`stats: ${name} not read: ${e.message}`); return cache ?? {}; }
  }
  // change(all) changes the copy and says whether to write it; it may run more than once. false: not read, or beaten each
  // time (nothing was written; the caller says so).
  function change(fn) {
    const run = queue.then(async () => {
      if (!store) { if (fn(cache ??= {})) prune(cache); return true; }
      const versioned = typeof store.getWithEtag === 'function';
      for (let i = 0; i < TRIES; i++) {
        let all, etag = null;
        try {
          if (versioned) {
            const got = await store.getWithEtag(key);
            all = parse(got?.body);
            etag = got?.etag ?? null;
          } else all = parse(await store.get(key));
        } catch (e) { log(`stats: ${name} not read, not changed: ${e.message}`); return false; }
        keep(structuredClone(all));
        if (!fn(all)) return true;
        prune(all);
        const written = await store.put(key, Buffer.from(JSON.stringify(all)), versioned ? (etag ? { ifMatch: etag } : { ifAbsent: true }) : undefined);
        if (versioned && written === null) continue;
        keep(all);
        return true;
      }
      log(`stats: ${name} not changed: the file changed ${TRIES} times meanwhile`);
      return false;
    });
    queue = run.catch(() => {});
    return run;
  }
  return { fresh, read, change };
}
