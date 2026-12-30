// Where the Career diary is kept in this browser (diarybook.js): IndexedDB cm0102-diary, three stores, every key begun
// with whose it is (an account's id, or guest), so that no two are ever read together:
//   careers  <who>/<career id>               { rec, etag, rev, sent, newer }
//   looked   <who>                           { since, saves, chosen }
//   drafts   <who>/<career id>/<season key>  { t, at, base }
// change() is the one way to write: what is there is read, changed and written in one transaction, so a look, a sync and
// a note that come together, in two tabs too, never write over each other. A browser that opens no IndexedDB keeps it
// for this visit only (kept: false).
const DB = 'cm0102-diary', STORES = ['careers', 'looked', 'drafts'], OPEN_MS = 10000;

const opened = (idb) => new Promise((resolve, reject) => {
  const late = setTimeout(() => reject(new Error('no answer')), OPEN_MS);
  late.unref?.();
  const r = idb.open(DB, 1);
  r.onupgradeneeded = () => { for (const s of STORES) r.result.createObjectStore(s); };
  r.onsuccess = () => { clearTimeout(late); resolve(r.result); };
  r.onerror = () => { clearTimeout(late); reject(r.error); };
});

// fn({ entry, looked }) at once, never a promise: { entry, looked, drafts: { season key: value, or null to remove it },
// dropDrafts } what to write (what is absent stays), or null for nothing. id: the career, or null. An error of fn writes
// nothing. Resolves to what fn gave once it is written.
const all = (who) => IDBKeyRange.bound(`${who}/`, `${who}/\uffff`);
const under = (map, start) => [...map].filter(([k]) => k.startsWith(start));

function inMemory() {
  const m = { careers: new Map(), looked: new Map(), drafts: new Map() }, copy = (x) => (x === undefined ? undefined : structuredClone(x));
  return {
    async load(who) {
      const of = (s) => new Map(under(m[s], `${who}/`).map(([k, v]) => [k.slice(who.length + 1), copy(v)]));
      return { careers: of('careers'), looked: copy(m.looked.get(who)), drafts: of('drafts') };
    },
    async change(who, id, fn) {
      const out = fn({ entry: copy(m.careers.get(`${who}/${id}`)), looked: copy(m.looked.get(who)) });
      if (out?.entry) m.careers.set(`${who}/${id}`, copy(out.entry));
      if (out?.looked) m.looked.set(who, copy(out.looked));
      if (out?.dropDrafts) for (const [k] of under(m.drafts, `${who}/${id}/`)) m.drafts.delete(k);
      for (const [k, v] of Object.entries(out?.drafts ?? {})) if (v) m.drafts.set(`${who}/${id}/${k}`, v); else m.drafts.delete(`${who}/${id}/${k}`);
      return out ?? null;
    },
    async clear(who) { for (const s of ['careers', 'drafts']) for (const [k] of under(m[s], `${who}/`)) m[s].delete(k); m.looked.delete(who); },
  };
}

export function createDiaryStore({ idb = globalThis.indexedDB, log = () => {} } = {}) {
  let db = null, memory = null;
  const open = () => (db ??= opened(idb).then((d) => {
    d.onclose = () => { db = null; };                              // the browser closed it (WebKit does, in the background)
    d.onversionchange = () => { d.close(); db = null; };
    return d;
  }));
  // One transaction; work(stores) puts its requests at once or from their answers. Again once if the database had closed.
  async function tx(mode, work, again = true) {
    const d = await open();
    let t;
    try { t = d.transaction(STORES, mode); } catch (e) {
      if (!again) throw e;
      db = null;
      return tx(mode, work, false);
    }
    return new Promise((resolve, reject) => {
      let result, failed = null;
      const fail = (e) => { failed = e; try { t.abort(); } catch { /* over already */ } };
      t.oncomplete = () => resolve(result);
      t.onabort = t.onerror = () => reject(failed ?? t.error ?? new Error('not written'));
      work(Object.fromEntries(STORES.map((s) => [s, t.objectStore(s)])), (v) => { result = v; }, (fn) => (...a) => { try { fn(...a); } catch (e) { fail(e); } });
    });
  }
  // The database once it has opened; else this visit's memory. Opened by the first use: a browser whose player does not have the
  // diary (not released, or locked) keeps nothing of it, not an empty database either.
  let first = null;
  const ready = () => (first ??= (async () => {
    try { if (!idb) throw new Error('none here'); await open(); } catch (e) {
      memory = inMemory();
      log(`page: career diary: kept for this visit only: IndexedDB: ${e?.message ?? e}`);
    }
  })());
  return {
    get ready() { return ready(); },
    get kept() { return !memory; },
    async load(who) {
      await ready();
      if (memory) return memory.load(who);
      return tx('readonly', (s, done) => {
        const out = { careers: new Map(), looked: undefined, drafts: new Map() };
        for (const name of ['careers', 'drafts']) {
          s[name].openCursor(all(who)).onsuccess = (e) => { const c = e.target.result; if (c) { out[name].set(String(c.key).slice(who.length + 1), c.value); c.continue(); } };
        }
        s.looked.get(who).onsuccess = (e) => { out.looked = e.target.result; };
        done(out);
      });
    },
    async change(who, id, fn) {
      await ready();
      if (memory) return memory.change(who, id, fn);
      return tx('readwrite', (s, done, guard) => {
        const key = `${who}/${id}`;
        s.looked.get(who).onsuccess = guard((l) => {
          const looked = l.target.result;
          const go = (entry) => {
            const out = fn({ entry, looked });
            if (out?.entry) s.careers.put(out.entry, key);
            if (out?.looked) s.looked.put(out.looked, who);
            if (out?.dropDrafts) s.drafts.delete(all(key));
            for (const [k, v] of Object.entries(out?.drafts ?? {})) if (v) s.drafts.put(v, `${key}/${k}`); else s.drafts.delete(`${key}/${k}`);
            done(out ?? null);
          };
          if (id === null) go(undefined); else s.careers.get(key).onsuccess = guard((c) => go(c.target.result));
        });
      });
    },
    async clear(who) {
      await ready();
      if (memory) return memory.clear(who);
      return tx('readwrite', (s) => { s.careers.delete(all(who)); s.drafts.delete(all(who)); s.looked.delete(who); });
    },
  };
}

// Delete account: that account's diary goes from this browser, also when the page has none (the game's files are not there
// yet, the game is open in another tab, the start failed; C313). What could not be erased now is noted by its id and
// erased at the next visit: eraseLeft(). tell(id): the other tabs, whose diary must not write it again.
const GONE = 'cm0102-diary-gone';
const left = (storage) => { try { const l = JSON.parse(storage.getItem(GONE) ?? '[]'); return Array.isArray(l) ? l.filter((x) => typeof x === 'string') : []; } catch { return []; } };
const note = (storage, l) => { try { if (l.length) storage.setItem(GONE, JSON.stringify(l)); else storage.removeItem(GONE); } catch { /* not kept: this visit only */ } };
export async function eraseDiary(id, { store, storage = globalThis.localStorage, tell = () => {}, log = () => {} } = {}) {
  if (!id) return;
  note(storage, [...new Set([...left(storage), id])]);
  tell(id);
  const s = store ?? createDiaryStore({ log });
  await s.ready;
  if (!s.kept) return;
  try { await s.clear(id); } catch (e) { log(`page: career diary: the deleted account's is not erased yet: ${e?.name ?? 'error'}`); return; }
  note(storage, left(storage).filter((x) => x !== id));
}
export async function eraseLeft({ storage = globalThis.localStorage, ...opts } = {}) {
  for (const id of left(storage)) await eraseDiary(id, { storage, ...opts });
}
