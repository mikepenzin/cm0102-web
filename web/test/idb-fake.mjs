// IndexedDB as far as diarystore.js uses it (Node has none): stores of string keys, a transaction that is over once its
// requests are done and no new one was put in their answers, writes that wait for the write before, an abort that undoes.
// faults.puts: the next n transactions that write fail as a full disk does. fakeIdb().raw(store): what is really kept.
globalThis.IDBKeyRange ??= class { static bound(lower, upper) { return { lower, upper }; } };

export function fakeIdb({ fails = false } = {}) {
  const stores = new Map(), faults = { puts: 0 }, log = [];
  let life = 0;                                        // closeAll: the browser closed every connection by itself
  let turn = Promise.resolve();
  const inside = (k, q) => (typeof q === 'string' ? k === q : k >= q.lower && k <= q.upper);
  const names = () => [...stores.keys()];
  function transaction(list, mode) {
    const t = { oncomplete: null, onabort: null, onerror: null, error: null }, wants = [], work = new Map();
    let over = false, wrote = false;
    const request = (act) => { if (over) throw new Error('TransactionInactiveError'); const r = { onsuccess: null, result: undefined }; wants.push({ r, act }); return r; };
    t.abort = () => { over = true; t.aborted = true; };
    t.objectStore = (s) => {
      if (!list.includes(s)) throw new Error('NotFoundError');
      const now = () => work.get(s), change = (fn) => { if (mode !== 'readwrite') throw new Error('ReadOnlyError'); wrote = true; return request(fn); };
      return {
        get: (k) => request(() => structuredClone(now().get(k))),
        put: (v, k) => { const x = structuredClone(v); return change(() => { now().set(k, x); return k; }); },
        delete: (q) => change(() => { for (const k of [...now().keys()]) if (inside(k, q)) now().delete(k); }),
        getAllKeys: () => request(() => [...now().keys()].sort()),
        openCursor(q) {
          const keys = () => [...now().keys()].filter((k) => inside(k, q)).sort();
          const at = (i) => () => { const k = keys()[i]; return k === undefined ? null : { key: k, value: structuredClone(now().get(k)), continue() { wants.push({ r, act: at(i + 1) }); } }; };
          const r = request(at(0));
          return r;
        },
      };
    };
    const run = async () => {
      for (const s of list) work.set(s, new Map(stores.get(s)));
      await null;
      while (wants.length && !t.aborted) { const { r, act } = wants.shift(); r.result = act(); r.onsuccess?.({ target: r }); await new Promise((x) => { setImmediate(x); }); }
      over = true;
      if (!t.aborted && wrote && faults.puts > 0) { faults.puts--; t.error = Object.assign(new Error('full'), { name: 'QuotaExceededError' }); t.aborted = true; }
      if (t.aborted) { t.onabort?.(); return; }
      if (wrote) { for (const s of list) stores.set(s, work.get(s)); log.push(mode); }
      t.oncomplete?.();
    };
    turn = turn.then(run);
    return t;
  }
  return {
    faults, log,
    raw: (s) => stores.get(s),
    closeAll: () => { life++; },
    open() {
      const r = { result: null, error: null }, born = life;
      setImmediate(() => {
        if (fails) { r.error = new Error('SecurityError'); r.onerror?.(); return; }
        r.result = { objectStoreNames: { contains: (s) => stores.has(s) }, createObjectStore: (s) => stores.set(s, new Map()), transaction: (...a) => { if (born !== life) throw new DOMException('The database connection is closing.', 'InvalidStateError'); return transaction(...a); }, close() {} };
        if (!names().length) r.onupgradeneeded?.({ target: r });
        r.onsuccess?.();
      });
      return r;
    },
  };
}
