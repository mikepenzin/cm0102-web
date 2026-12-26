// The vault: saves, older copies and data sets kept out of the page's memory (web/README.md, "Where the saves live").
//
// The engine's file system keeps every file in memory (Emscripten's MEMFS), and IDBFS reads the whole user folder into
// it at the start. A player with many saves ran the tab out of memory ("Array buffer allocation failed"). The vault
// keeps these files in an IndexedDB store of its own, as Blobs, which the browser keeps on disk:
// - the user folder holds a placeholder for each one: a file with its real size and time and no contents, so the game
//   lists it as before;
// - when the game opens a placeholder to read it, nothing is loaded: each read of the game takes the pieces of the Blob
//   it needs (4 MB each, the last dozen kept), so a save is never in memory whole. instantiate below makes the engine's
//   open and read Suspending imports under JSPI, so they can wait for the browser's storage. The game opens a save about
//   100 times during a load, and the vault once read the whole file at every open: with a player's saves of 690 MB a
//   load took 99 s and 5.6 GB of memory in the tab, and the Load Game list 17 s for four of them (15 November 2026).
//   A file opened to be written (and not emptied) still comes into memory whole, and goes again when it is closed
//   unchanged;
// - a file that the game or the page writes stays in memory until it is closed and has not changed for STABLE ms,
//   then it goes into the vault and becomes a placeholder;
// - a renamed file keeps its record (the record moves to the new name before anything new is stored under the old
//   one), a deleted file loses it. The record of a save that the game saves over stays until the new version is whole
//   in the storage (persist; review C292);
// - the page removes only the records it knows (mounted or stored by it): another tab's are not its own. Two tabs of
//   the game removed each other's new saves every 2 seconds that way, and a Download of such a save then gave an empty
//   file (loader.js now lets one tab play at a time; this is the second guard).
// The game files (/game) can be placeholders too (gameFile, loader.js): a file the browser keeps in its cache storage
// is read in pieces from there, as a save is from the vault, and the 467 MB of game files are no longer in the page's
// memory (the game reads 18 MB of them on the way to its first screen; the tab's JS heap was 497 MB, 21 November
// 2026). Such a placeholder has a source (node.vaultSource: its Blob, from the cache) and no record: nothing of the
// vault's store, rounds or IDBFS touches it.
// The rest of the user folder (settings.txt, game.cfg, the fitted .lng files, the notes of the data sets) stays with
// IDBFS. An engine the vault cannot hook (an Asyncify build from before 8 December 2026, no JSPI) keeps no saves here; a
// hooked Asyncify engine does, as JSPI (10 December 2026: an iPhone read every save into memory and iOS closed the tab
// in a loop). Without it the files that an earlier visit put in
// it then come back into the user folder (materialize). The Asyncify engine's game files still go through it
// (instantiate with asyncify): an iPhone held all of them in memory and iOS closed the tab (report 7ksrt3).

import { engineSaves } from './midsave.js';
import { whyNot } from './notkept.js';
import { NUDGE_PAGES, nudgeCollection } from './memcheck.js';

export const VAULT_DB = 'cm0102-vault';
// Version 2 shuts out the pages from before one tab at a time (loader.js, myTurn): such a page takes no turn, and its
// rounds removed the records of other tabs. Opening version 2 asks its connection to close; the page then cannot open
// version 1 again, so it reads and writes nothing more here. A page so old that it keeps its connection open holds the
// opening up (blocked) until it is closed or loaded again: onBlocked says so.
export const VAULT_VERSION = 2;
const STORE = 'files';
const IDBFS_STORE = 'FILE_DATA', IDBFS_VERSION = 21;   // Emscripten's IDBFS: one database per mount point
const O_TRUNC = 512, O_ACCMODE = 3;                     // Emscripten's flags (musl); O_RDONLY is 0
const ENOENT = 44, EIO = 29;
export const PIECE = 4 << 20;                           // a save is read from the storage in pieces of this size
// A file that comes as a stream (a cloud download, adoptStream) is stored as part records of PIECE bytes, written one at
// a time as it comes, and a main record that names them ({ size, mtime, partsId, parts }): an iPhone could not hold a
// 446 MB cloud save as one Blob, and iOS closed the tab at every start (18 November 2026). A part's key starts with PART
// (a file's key starts with /), so records() and the rounds never take a part for a file; mount() removes the parts
// that no record names any more (a copy shares its parts, a rename keeps them).
export const PART = '~part:';
const partKey = (id, i) => `${PART}${id}:${String(i).padStart(6, '0')}`;
const KEEP_PIECES = 12;                                 // the pieces kept in memory, the last used (48 MB)
// A placeholder: the file's contents are in the browser's storage, not in its node ('lazy' while the game reads it in
// pieces). The page reads such a file with bytes, view or blob.
export const isAway = (node) => node?.vault === 'out' || node?.vault === 'lazy';
const STABLE = 1500;
// The Asyncify engine's longest wait for an open or a read of the browser's storage (createVault waitLimitMs).
export const WAIT_LIMIT = 30000;

// The files that live in the vault: saves (*.sav) at the top of the user folder, every file in backups/ (older
// copies) and the files of each data set folder in Databases/ (not its notes, which start with a dot). The save in
// progress, temp_save_file.sav, is renamed when the game has written it, so it never goes into the vault.
export function isVaultFile(path) {
  return /^\/user\/[^/]+\.sav$/i.test(path) || /^\/user\/backups\/[^/]+$/.test(path)
    || /^\/user\/Databases\/[^/]+\/[^./][^/]*$/.test(path);
}
// The vault's files for the log, as lines (looin4, review C69): the saves first, then each data set folder as one line
// (its files and their size), then older copies; at most 20 lines, the rest counted. list: [{ key, size }].
export function vaultNames(list, mb) {
  const saves = [], sets = new Map(), older = [];
  for (const f of list) {
    const set = /^\/user\/(Databases\/[^/]+)\//.exec(f.key);
    if (set) { const s = sets.get(set[1]) ?? { n: 0, size: 0 }; s.n++; s.size += f.size; sets.set(set[1], s); }
    else (/^\/user\/backups\//.test(f.key) ? older : saves).push(`${f.key.replace(/^\/user\//, '')} (${mb(f.size)})`);
  }
  const all = [...saves, ...[...sets].map(([d, s]) => `${d}: ${s.n} files (${mb(s.size)})`), ...older];
  return all.length > 20 ? [...all.slice(0, 20), `and ${all.length - 20} more`] : all;
}
const isSave = (path) => /^\/user\/[^/]+\.sav$/i.test(path);
const isTemp = (path) => /^\/user\/temp_save_file\.sav$/i.test(path);

const done = (r) => new Promise((ok, bad) => { r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); });

// Chromium ends the whole tab ("Bad blob references in BlobRegistry::Register") when the page joins or cuts a stored Blob
// that it had read before, if the last handle of that read is collected at the same moment: seen 7 to 8 s after a
// load, in 9 of 102 (26 December 2026, docs/research/2026-12-26-first-minute-memory.md). While the page keeps a handle to each part
// it does not happen, in this page, a worker or another tab. So each read of a kept file holds its parts' handles (not their
// bytes) until those parts go. They wait in a message channel nobody reads: closing it frees them at once, where a list
// would keep a deleted save on the disk until the browser next collects. Safari and Firefox: nothing is held.
// Chrome, Edge, Opera, Samsung Internet, a test's HeadlessChrome; not Chrome on an iPhone (CriOS), which is WebKit.
export const isChromium = (agent) => /Chrome\/\d/.test(agent ?? '');
export function createHolder({ on = isChromium(globalThis.navigator?.userAgent), Channel = globalThis.MessageChannel } = {}) {
  const held = new Map();                       // the parts' id, or the record's key for a file stored whole -> its channel
  const close = (c) => { c?.port1.close(); c?.port2.close(); };
  const letGo = (id) => { close(held.get(id)); held.delete(id); };
  return {
    hold(id, blobs) {
      if (!on || !Channel || !blobs.length) return;
      let c;
      try { c = new Channel(); c.port1.postMessage(blobs); } catch { return; }
      const before = held.get(id);
      held.set(id, c);                          // the new ones first, so that no part is without a handle in between
      close(before);
    },
    letGo,
    letGoAll() { for (const id of [...held.keys()]) letGo(id); },
    get size() { return held.size; },
  };
}
const holder = createHolder();

// onBlocked(true): another page's connection holds the opening up, which goes on once it closes; onBlocked(false): it
// went on. Without onBlocked a blocked opening fails.
export function openDB(idb, name, version, upgrade, onBlocked = null) {
  return new Promise((ok, bad) => {
    let r, blocked = false;
    try { r = idb.open(name, version); } catch (e) { bad(e); return; }
    r.onupgradeneeded = (e) => upgrade(r.result, e.target.transaction);
    r.onsuccess = () => { if (blocked) onBlocked(false); ok(r.result); };
    r.onerror = () => bad(r.error);
    r.onblocked = () => {
      if (!onBlocked) { bad(Object.assign(new Error(`the browser's storage ${name} is in use by another tab`), { key: 'the browser\'s storage {name} is in use by another tab', vars: { name } })); return; }
      if (!blocked) { blocked = true; onBlocked(true); }
    };
  });
}

// The engine's file as bytes, after its streamed instantiate failed. A fetch that does not come (the network, or a
// service worker whose own fetch failed: an iPhone back on the tab, "FetchEvent.respondWith received an error: Load
// failed", 10 December 2026) or an answer that is not ok is asked for once more after againMs, as the engine's script
// is (loader.js load). A second failure is thrown with notLoaded set: the page then says the engine did not load.
export async function engineBytes(url, { againMs = 2000, log = () => {} } = {}) {
  const once = async () => {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.arrayBuffer();
  };
  try { return await once(); } catch (e) {
    log(`page: the engine's file did not come (${e?.message ?? e}): asked for again in ${againMs / 1000} s`);
    await new Promise((ok) => setTimeout(ok, againMs));
    try { return await once(); } catch (e2) { throw Object.assign(e2 instanceof Error ? e2 : new Error(String(e2)), { notLoaded: true }); }
  }
}

// The browser refused memory (an engine's own, when it is made or grown): WebKit says "Out of memory", Chrome "could not
// allocate memory" or "Array buffer allocation failed". WebKit's "Out of executable memory" (its JIT) is not this.
export const OUT_OF_MEMORY = /Array buffer allocation failed|out of memory|Cannot allocate|could not allocate/i;
// The waits before the engine is made again after the browser refused its memory (docs/web-port/ios-reload-memory.md):
// a page loaded again in the same tab can come before the browser has freed the engine's memory of the page before it.
export const MEMORY_WAITS = [500, 1000, 2000];

// Makes the engine: streamed, and from its bytes when that fails (engineBytes), as before. A refusal of memory is not
// answered with the bytes (52 MB more in a tab that has none to spare): the page waits (waits, in ms) and makes it
// again, streamed, and only the last refusal is thrown (after a nudge that was itself refused, the next refusal is the last). Before each wait it has the browser collect what it can
// (memcheck.js nudgeCollection: in WebKit that frees the engine's memory of the pages before). waiting(n, ms): told
// before each wait (the page's status).
export async function makeEngine(url, imports, { log = () => {}, waits = MEMORY_WAITS, waiting = () => {},
  nudge = (n) => nudgeCollection(NUDGE_PAGES[Math.min(n, NUDGE_PAGES.length - 1)]),
  sleep = (ms) => new Promise((ok) => setTimeout(ok, ms)), wasm = WebAssembly, get = (u) => fetch(u), bytes = engineBytes } = {}) {
  const refused = (e) => OUT_OF_MEMORY.test(String(e?.message ?? e));
  const once = () => wasm.instantiateStreaming(get(url), imports).catch(async (e) => {
    if (refused(e)) throw e;
    return wasm.instantiate(await bytes(url, { log }), imports);
  });
  let nudged = null;                                   // what the nudge before this try said
  for (let n = 0; ; n++) {
    try {
      const made = await once();
      if (n) log(`page: the engine's memory was given at try ${n + 1}`);
      return made;
    } catch (e) {
      if (!refused(e) || n >= waits.length) throw e;
      // The nudge before this try was refused: the browser collected everything then and had no room, and the engine
      // is refused again. There is nothing more for a collection to free (the owner's iPhone, 12 December 2026: three
      // such tries in a row, 3.5 s for nothing): the page says so now.
      if (nudged === 'refused') { log('page: the browser collected and still refuses the engine\'s memory: no more tries'); throw e; }
      nudged = nudge(n);
      log(`page: the browser refused the engine's memory (${e?.message ?? e}), try ${n + 1} of ${waits.length + 1}: a collection asked for (${nudged}), again in ${waits[n] / 1000} s`);
      waiting(n + 1, waits[n]);
      await sleep(waits[n]);
    }
  }
}

// FS: the engine's FS (Module.FS), or a function that gives it (the engine is instantiated before its FS is there).
// An import of an Asyncify engine that may wait (vault.instantiate): fn gives its answer, or a promise of it. A promise
// unwinds the engine's stack (Asyncify.handleSleep, as its sleep does); when it settles, the stack is rewound, which
// calls the import again with the same arguments: that call gives the answer kept, and fn does not run twice. failed:
// the answer if the promise fails (it should not: fn's promises give their errors as answers).
export function asyncifyImport(A, fn, failed) {
  return (...args) => {
    if (A.state === A.State.Rewinding) return A.handleSleep(() => {});
    const r = fn(...args);
    if (typeof r?.then !== 'function') return r;
    return A.handleSleep((wake) => { r.then(wake, () => wake(failed)); });
  };
}

// onLost(paths, held): the browser's storage no longer has these files, though the page removed none of them (gonesaves.js). held: those
// still in memory; the round stores them again, where there is room.
// log(text): the engine log. idb: indexedDB (a test can pass another). saving(): engineSaves.
export function createVault({ FS: fsOrGetter, log = () => {}, idb = globalThis.indexedDB, stable = STABLE, onBlocked = null, onLost = () => {}, waitLimitMs = WAIT_LIMIT, saving = engineSaves }) {
  const getFS = typeof fsOrGetter === 'function' ? fsOrGetter : () => fsOrGetter;
  const FS = new Proxy({}, { get: (_, k) => getFS()[k], set: (_, k, v) => { getFS()[k] = v; return true; } });
  let db = null, active = false, filtering = false, memory = null, exportsOf = null;
  const managed = new Set();                    // the nodes with a record in the vault (placeholders and loaded files)
  // The records this page mounted or stored, the only ones it removes: key -> { size, mtime } of the version there (older).
  const mine = new Map();
  const isThere = (key, { size, mtime }) => { mine.set(key, { size, mtime: +new Date(mtime) }); };
  const deleted = new Set();                    // saves the player deleted in the page (dropped)
  const loading = new Map();
  // The records the browser can no longer read (key -> { key, size, mtime, why }): Chromium kept some by reference to a
  // file on the disk (an upload before 18 November 2026, disk.js), and once that file changed or went every read fails
  // (NotReadableError, NotFoundError). The game then met a save it could not read ("Disk Space Error", Setup..cpp 1044,
  // 7 December 2026). Such a record gets no placeholder, the rounds keep it (nothing is deleted by itself), and the page
  // names it in Saved games: the player uploads a copy (adopt) or removes it (forget).
  const unreadable = new Map();
  const cannotRead = (e) => e?.name === 'NotReadableError' || e?.name === 'NotFoundError' || e?.key === 'the browser\'s storage has {have} of the {parts} parts of this file';
  // Reads the first byte of a record: null when it reads, else the error.
  const probe = async (rec, key) => { try { await (await blobOf(rec, key)).slice(0, 1).arrayBuffer(); return null; } catch (e) { return e; } };
  const markUnreadable = (key, size, mtime, e) => {
    unreadable.set(key, { key, size, mtime, why: e?.message ?? String(e) });
    log(`page: the vault: the browser can no longer read ${key} (${e?.name ?? 'Error'}: ${e?.message ?? e}); it stays in the browser's storage until the player removes it or uploads a copy`);
  };
  let chain = Promise.resolve();
  const serial = (fn) => { const p = chain.then(fn); chain = p.catch(() => {}); return p; };

  // The browser can close the connection by itself (Android's Chrome does, for example when it frees memory or the
  // site's storage is cleared): onclose fires, and every transaction after it fails with "The database connection is
  // closing". The vault then opens it again at its next request, and a request that met the closing tries once more.
  let opening = null;
  const connect = () => opening ??= openDB(idb, VAULT_DB, VAULT_VERSION, (d) => {
    if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE);
  }, onBlocked).then((d) => {
    const gone = () => { if (db === d) db = null; };
    d.onclose = () => { gone(); log('page: the vault: the browser closed its storage; it opens again at the next use'); };
    d.onversionchange = () => { d.close(); gone(); };
    db = d;
    return d;
  }).finally(() => { opening = null; });
  const closing = (e) => e?.name === 'InvalidStateError' || e?.name === 'AbortError' || e?.name === 'UnknownError';
  async function request(mode, ask) {
    for (let tries = 0; ; tries++) {
      const d = db ?? await connect();
      try {
        return await ask(d.transaction([STORE], mode).objectStore(STORE));
      } catch (e) {
        if (tries || !closing(e)) throw e;
        if (db === d) db = null;
      }
    }
  }
  const get = (key) => request('readonly', (s) => done(s.get(key)));
  // A write counts once its transaction committed. A request's success comes before the commit, and the commit can
  // still fail (a full disk, or the site's room in the browser: QuotaExceededError); the vault once dropped a save's
  // contents from memory on the request's success, and a failed commit then lost the save.
  const committed = (s, r) => new Promise((ok, bad) => {
    const t = s.transaction;
    const no = () => bad(t.error ?? r.error ?? new DOMException('the browser\'s storage did not keep the write', 'AbortError'));
    t.oncomplete = () => ok(r.result);
    t.onabort = no;
    t.onerror = no;
  });
  const put = (key, value) => request('readwrite', (s) => committed(s, s.put(value, key))).then((r) => { holder.letGo(key); return r; });
  // Let go before, so that the room comes back at once, and after, for a read that was on its way (the delete waits for it).
  const lettingGo = async (id, remove) => { holder.letGo(id); try { return await remove(); } finally { holder.letGo(id); } };
  const del = (key) => lettingGo(key, () => request('readwrite', (s) => committed(s, s.delete(key))));
  const keys = () => request('readonly', (s) => done(s.getAllKeys()));
  // A record's Blob: its own, or its parts joined (a Blob of the storage's own, read from disk; never in memory whole).
  // key: the record's, for a file stored whole (holder).
  async function blobOf(rec, key) {
    if (rec.blob) { holder.hold(key, [rec.blob]); return rec.blob; }
    if (!rec.partsId) return new Blob([]);
    const parts = rec.parts ? await request('readonly', (s) => done(s.getAll(IDBKeyRange.bound(partKey(rec.partsId, 0), partKey(rec.partsId, rec.parts - 1))))) : [];
    if (parts.length !== rec.parts) {
      throw Object.assign(new Error(`the browser's storage has ${parts.length} of the ${rec.parts} parts of this file`),
        { key: 'the browser\'s storage has {have} of the {parts} parts of this file', vars: { have: parts.length, parts: rec.parts } });
    }
    const blobs = parts.map((x) => x.blob);
    holder.hold(rec.partsId, blobs);
    return new Blob(blobs);
  }
  // A placeholder's Blob: a game file's from its source (the cache), a vault file's from its record.
  async function sourceOf(node) {
    if (node.vaultSource) return node.vaultSource(waitLimit ? { limitMs: waitLimit } : undefined);
    const rec = await limited(get(node.vaultKey), node.vaultKey);
    if (!rec) throw Object.assign(new Error(`the browser's storage has no ${node.vaultKey}`), { key: 'the browser\'s storage has no {name}', vars: { name: node.vaultKey } });
    return blobOf(rec, node.vaultKey);
  }
  const dropParts = (id) => lettingGo(id, () => request('readwrite', (s) => committed(s, s.delete(IDBKeyRange.bound(`${PART}${id}:`, `${PART}${id}:\uffff`)))));
  const newPartsId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const writing = new Set();                    // the ids of parts being written, whose main record is not there yet

  // A file of the user folder into the storage as parts of PIECE bytes, each a Blob of its own written on its own:
  // a Blob of the whole file was a second copy of it in the tab's memory, beside the file (an iPhone closed the tab
  // after the game saved, 21 November 2026). still(): the file is still the version being stored; when it changed
  // meanwhile, its parts go and the call gives null (the next round stores the new version). Else { partsId, parts }.
  async function putParts(bytes, size, still) {
    const id = newPartsId();
    writing.add(id);
    let n = 0;
    try {
      for (let at = 0; at < size || n === 0; at += PIECE, n++) {
        if (!still()) { await dropParts(id); return null; }
        await put(partKey(id, n), { part: true, blob: new Blob([bytes.subarray(at, Math.min(size, at + PIECE))]) });
      }
      return { partsId: id, parts: n };
    } catch (e) {
      await dropParts(id).catch(() => {});
      throw e;
    } finally { writing.delete(id); }
  }

  // After a file did not go in, with an error that does not say why: whether that can be for room. Yes when the storage takes a
  // small record without a Blob (it works), or refuses that for room too. Room itself is never tried with large records: a disk
  // filled to its last bytes makes Chromium's next small write fail, and Chromium then looks at once for storage to delete:
  // this site's, unless it promised to keep it (gonesaves.js; test/smalldisk-check.cjs).
  async function canBeRoom() {
    const id = newPartsId();
    writing.add(id);
    try { await put(partKey(id, 0), { part: true }); return true; } catch (e) { return whyNot(e) === 'full'; } finally {
      await dropParts(id).catch(() => {});
      writing.delete(id);
    }
  }

  // The parts that no record names go: of a version replaced, of a file removed, of one that did not fit.
  const sweep = async () => dropUnnamedParts(new Set((await records()).map((r) => r.partsId).filter(Boolean)));
  const lookup = (path) => { try { return FS.lookupPath(path).node; } catch { return null; } };
  const pathOf = (node) => { try { return FS.getPath(node); } catch { return null; } };
  const alive = (node) => { const p = pathOf(node); return p && lookup(p) === node ? p : null; };
  const inUse = (node) => FS.streams.some((s) => s && s.node === node);
  // A node's name in the log: a vault file's key, else its path (a game file has no key).
  const nameOf = (node) => node?.vaultKey ?? pathOf(node) ?? 'a file';
  // The node is whole in memory again, or a file of its own: its reads are MEMFS's, and its Blob is not kept (the
  // record may change; the next open takes it anew, and with it other pieces).
  const release = (node) => { if (node.vaultOps) node.stream_ops = node.vaultOps; node.vaultBlob = null; };
  const evict = (node) => { node.contents = new Uint8Array(0); node.vault = 'out'; release(node); };

  // ---- Reading in pieces ----
  const pieces = new Map();                     // "<blob id>:<index>" -> bytes; in the order of use, the oldest first
  let blobIds = 0;
  // The reads of a node that the game reads in pieces: from the pieces readForGame brought. A stream opened so keeps
  // these after the node changed (loaded whole, rewritten): they then read as MEMFS does.
  function pieceRead(stream, buffer, offset, length, position) {
    const node = stream.node;
    if (node.vault !== 'lazy') return node.vaultOps.read(stream, buffer, offset, length, position);
    const n = Math.max(0, Math.min(length, node.usedBytes - position));
    let done = 0;
    while (done < n) {
      const at = position + done, i = Math.floor(at / PIECE), piece = pieces.get(`${node.vaultBlobId}:${i}`);
      if (!piece) throw FS.ErrnoError ? new FS.ErrnoError(EIO) : Object.assign(new Error('a piece of the file was not read first'), { errno: EIO });
      const from = at - i * PIECE, take = Math.min(n - done, piece.length - from);
      buffer.set(piece.subarray(from, from + take), offset + done);
      done += take;
    }
    return done;
  }
  const readInPieces = (node, blob) => {
    node.vaultBlob = blob;
    node.vaultBlobId = ++blobIds;
    node.vaultOps ??= node.stream_ops;
  };
  const lazy = (node) => { node.stream_ops = { ...node.vaultOps, read: pieceRead }; node.vault = 'lazy'; };
  // The game opens a placeholder (flags: those of open). To read: nothing is loaded. To write: the whole file, as load.
  // null when the open can go on at once, else a promise that it waits for.
  function openForGame(node, flags) {
    if (!isAway(node)) return null;
    if (flags & O_TRUNC) { release(node); node.vault = undefined; return null; }     // rewritten whole
    if ((flags & O_ACCMODE) !== 0) return load(node);
    if (node.vault === 'lazy') return null;
    if (node.vaultBlob) { lazy(node); return null; }
    const take = async () => {
      if (node.vault !== 'out') return;
      let blob = await sourceOf(node);
      if (!node.vaultSource) {
        const e = await (async () => { try { await blob.slice(0, 1).arrayBuffer(); return null; } catch (x) { return x; } })();
        if (e) { blob = null; gone(node, e); }
      }
      if (node.vault !== 'out') return;
      readInPieces(node, blob);
      lazy(node);
    };
    // A game file needs nothing of the vault's store, so it does not wait behind a round of it.
    return node.vaultSource ? take() : serial(take);
  }
  // A placeholder whose record can no longer be read: the record is marked and kept, the placeholder goes (the game no
  // longer lists it), and the game's open fails as for a missing file.
  function gone(node, e) {
    const key = node.vaultKey;
    if (cannotRead(e) && key) {
      markUnreadable(key, node.vaultSize ?? node.usedBytes, node.vaultMtime ?? node.mtime, e);
      managed.delete(node);
      mine.delete(key);
      const p = alive(node);
      if (p) { try { FS.unlink(p); } catch { /* gone already */ } }
      throw FS.ErrnoError ? new FS.ErrnoError(ENOENT) : Object.assign(new Error(`${key}: ${e.message}`), { errno: ENOENT });
    }
    throw e;
  }
  // Before a read of the game at position, of length bytes: the pieces it needs. null when they are all there.
  function readForGame(node, position, length) {
    if (node.vault !== 'lazy') return null;
    const end = Math.min(node.usedBytes, position + length);
    if (position >= end) return null;
    const first = Math.floor(position / PIECE), last = Math.floor((end - 1) / PIECE), id = node.vaultBlobId, missing = [];
    for (let i = first; i <= last; i++) {
      const k = `${id}:${i}`, piece = pieces.get(k);
      if (piece) { pieces.delete(k); pieces.set(k, piece); } else missing.push(i);
    }
    if (!missing.length) return null;
    let blob = node.vaultBlob, again = false;
    const size = node.usedBytes;
    const piece = async (b, i) => new Uint8Array(await limited(b.slice(i * PIECE, Math.min(size, (i + 1) * PIECE)).arrayBuffer(), nameOf(node)));
    return (async () => {
      for (const i of missing) {
        let bytes;
        try { bytes = await piece(blob, i); } catch (e) {
          // WebKit can fail a read of a Blob it gave before, after the browser closed its storage (NotFoundError "The
          // object can not be found here.": an iPad, 7 December 2026, then the game's Setup..cpp 1672). Once: a fresh
          // copy from the file's source (a game file from the server, a save from its record), the same size.
          if (again) throw e;
          again = true;
          log(`page: ${nameOf(node)}: a read failed (${e?.name ?? 'Error'}: ${e?.message ?? e}): read again from a fresh copy`);
          const fresh = node.vaultSource ? await node.vaultSource({ fresh: true }) : await limited(get(node.vaultKey).then((rec) => blobOf(rec, node.vaultKey)), nameOf(node));
          if (fresh?.size !== size) throw e;
          blob = fresh;
          if (node.vaultBlobId === id) node.vaultBlob = fresh;
          bytes = await piece(blob, i);
        }
        pieces.set(`${id}:${i}`, bytes);
      }
      for (const k of [...pieces.keys()]) {             // the oldest go, but none of this read
        if (pieces.size <= KEEP_PIECES) break;
        const [kid, ki] = k.split(':').map(Number);
        if (!(kid === id && ki >= first && ki <= last)) pieces.delete(k);
      }
    })();
  }
  // The longest wait of the Asyncify engine for the browser's storage (instantiate sets it; 0: none, as under JSPI): a
  // piece of a Blob, the cache's answer for a game file (gameFileBlob limitMs), a record of the vault. A wait that the
  // browser never ends would hold the game for good: past this a read tries a fresh copy once (from the server for a
  // game file), the cache's answer counts as a failed cache (then the server), and else the game gets an error (EIO,
  // ENOENT) and the log says why. A download from the server has no limit (review C74: 195 MB on mobile data).
  let waitLimit = 0;
  function limited(promise, name) {
    if (!waitLimit) return promise;
    let timer;
    const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error(`${name}: the browser took more than ${waitLimit / 1000} s to read it`)), waitLimit); });
    return Promise.race([promise, late]).finally(() => clearTimeout(timer));
  }
  // Whether an open or a read of the game would wait (for canWait in instantiate): an open to write loads the whole
  // file; an open to read takes the file's Blob the first time; a read needs the pieces it covers.
  const opensWhole = (node, flags) => !(flags & O_TRUNC) && (flags & O_ACCMODE) !== 0;
  const needsBlob = (node) => node.vault !== 'lazy' && !node.vaultBlob;
  function piecesThere(node, position, length) {
    const end = Math.min(node.usedBytes, position + length);
    for (let i = Math.floor(position / PIECE); position < end && i <= Math.floor((end - 1) / PIECE); i++) if (!pieces.has(`${node.vaultBlobId}:${i}`)) return false;
    return true;
  }
  // After a close (or an open that failed): a node read in pieces with no stream left is a plain placeholder again.
  // Its Blob and its pieces stay for the next open.
  function settle(node) {
    if (node?.vault === 'lazy' && !inUse(node)) { node.stream_ops = node.vaultOps; node.vault = 'out'; }
  }

  async function open() {
    await connect();
  }

  // The vault's files that IDBFS of an earlier page kept: each one moves to the vault, one at a time, so that only one
  // file is in memory at once, and leaves IDBFS's store. Returns how many moved.
  async function migrateFrom(mount) {
    const src = await openDB(idb, mount, IDBFS_VERSION, (d, t) => {     // as IDBFS opens it (getDB)
      const s = d.objectStoreNames.contains(IDBFS_STORE) ? t.objectStore(IDBFS_STORE) : d.createObjectStore(IDBFS_STORE);
      if (!s.indexNames.contains('timestamp')) s.createIndex('timestamp', 'timestamp', { unique: false });
    });
    let moved = 0;
    try {
      const all = await done(src.transaction([IDBFS_STORE], 'readonly').objectStore(IDBFS_STORE).getAllKeys());
      for (const key of all.filter((k) => typeof k === 'string' && isVaultFile(k))) {
        const entry = await done(src.transaction([IDBFS_STORE], 'readonly').objectStore(IDBFS_STORE).get(key));
        if (entry?.contents) {
          const mtime = +new Date(entry.timestamp);
          await put(key, { size: entry.contents.length, mtime, blob: new Blob([entry.contents]) });
        }
        await done(src.transaction([IDBFS_STORE], 'readwrite').objectStore(IDBFS_STORE).delete(key));
        moved++;
      }
    } finally { src.close(); }
    filtering = true;                           // from now on IDBFS leaves the vault's files alone (owns)
    return moved;
  }

  async function records() {
    return request('readonly', (s) => new Promise((ok, bad) => {
      const out = [];
      const c = s.openCursor();
      c.onsuccess = () => {
        const cur = c.result;
        if (!cur) { ok(out); return; }
        if (!(typeof cur.key === 'string' && cur.key.startsWith(PART))) out.push({ key: cur.key, size: cur.value.size, mtime: cur.value.mtime, partsId: cur.value.partsId ?? null });
        cur.continue();
      };
      c.onerror = () => bad(c.error);
    }));
  }

  // The parts that no record names (a deleted or replaced file, a download that stopped): removed at the start.
  async function dropUnnamedParts(named) {
    const ids = await request('readonly', (s) => done(s.getAllKeys(IDBKeyRange.bound(PART, `${PART}\uffff`))));
    const gone = new Set(ids.map((k) => k.slice(PART.length, k.lastIndexOf(':'))).filter((id) => !named.has(id) && !writing.has(id)));
    for (const id of gone) await dropParts(id);
    return gone.size;
  }

  // A placeholder for each record: the game sees the file, its size and its time; its contents stay in the vault.
  // The placeholder of a record in the user folder: the file's name, size and time, no contents.
  function placeholder(key, size, mtime) {
    FS.mkdirTree(key.slice(0, key.lastIndexOf('/')));
    FS.writeFile(key, new Uint8Array(0));
    const node = lookup(key);
    node.usedBytes = size;
    node.mtime = node.atime = node.ctime = mtime;
    node.vaultKey = key; node.vaultMtime = mtime; node.vaultSize = size;
    evict(node);
    managed.add(node);
  }
  async function mount() {
    let n = 0, bytes = 0;
    const list = [];                            // { key, size } of each placeholder: the log names them
    const all = await records();
    await dropUnnamedParts(new Set(all.map((r) => r.partsId).filter(Boolean)));
    for (const r of all) {
      if (lookup(r.key)) { isThere(r.key, r); continue; }   // a file there already (an older page put it in IDBFS): it wins
      const rec = await get(r.key);
      const e = rec ? await probe(rec, r.key) : null;
      if (e && cannotRead(e)) { markUnreadable(r.key, r.size, r.mtime, e); continue; }
      isThere(r.key, r);
      placeholder(r.key, r.size, r.mtime);
      list.push({ key: r.key, size: r.size });
      n++; bytes += r.size;
    }
    return { files: n, bytes, list };
  }
  // A file from outside (an upload, a cloud download) straight into the vault: its Blob is stored as it is (the browser
  // copies it, not the page) and the user folder gets its placeholder, so it is never in the page's memory. A file of
  // that name there is replaced. In one step of the vault's queue: a round between the two would remove the record.
  function adopt(path, blob, mtime = Date.now()) {
    return serial(async () => {
      // A file renamed away from this name whose record the round has not moved yet (the save editor keeps the save as
      // it was under backups/, then stores the edited one here): its record moves first, or the round would later give
      // it this new file's bytes.
      await moveRenamed();
      await put(path, { size: blob.size, mtime, blob });
      isThere(path, { size: blob.size, mtime });
      unreadable.delete(path);
      const old = lookup(path);
      if (old) managed.delete(old);
      placeholder(path, blob.size, mtime);
    });
  }

  // A file that comes as a stream (a cloud download) straight into the vault, in parts of PIECE bytes written as it comes:
  // never more than a part of it in the page's memory (an iPhone, 18 November 2026: a 446 MB cloud save as one Blob,
  // and iOS closed the tab). check(head, size): why the file is refused (its first bytes, at most a part, and its size),
  // or null. Resolves to why, or null once it is stored and the user folder has its placeholder. onBytes(size): after
  // each part is stored, the bytes stored so far (the upload's log).
  async function adoptStream(path, stream, mtime = Date.now(), check = () => null, onBytes = () => {}) {
    const id = newPartsId();
    writing.add(id);
    const reader = stream.getReader();
    let buf = new Uint8Array(PIECE), fill = 0, n = 0, size = 0, head = null;
    const flush = async () => {
      if (!fill) return;
      const part = buf.subarray(0, fill);
      if (!head) head = part.slice();
      await put(partKey(id, n), { part: true, blob: new Blob([part]) });
      n++;
      fill = 0;
      onBytes(size);
    };
    try {
      for (;;) {
        const { value, done: end } = await reader.read();
        if (end) break;
        let at = 0;
        while (at < value.length) {
          const take = Math.min(PIECE - fill, value.length - at);
          buf.set(value.subarray(at, at + take), fill);
          fill += take; at += take; size += take;
          if (fill === PIECE) await flush();
        }
      }
      await flush();
      buf = null;
      const why = check(head ?? new Uint8Array(0), size);
      if (why) { await dropParts(id); writing.delete(id); return why; }
    } catch (e) {
      reader.cancel().catch(() => {});
      await dropParts(id).catch(() => {});
      writing.delete(id);
      throw e;
    }
    try {
      await serial(async () => {
        await moveRenamed();
        await put(path, { size, mtime, partsId: id, parts: n });
        isThere(path, { size, mtime });
        unreadable.delete(path);
        const old = lookup(path);
        if (old) managed.delete(old);
        placeholder(path, size, mtime);
      });
    } finally { writing.delete(id); }
    return null;
  }

  // A file of the vault copied under another name, as a record of its own: the browser copies the Blob, not the page,
  // and the file keeps its name all the while. The save editor's older copy: it once renamed the save away and stored
  // the edited one after, and a cloud sync in between found the save missing and brought the cloud's back over the
  // edit. Resolves to false for a file whose bytes are not in the vault yet (written, not stored): the caller copies it.
  function copy(from, to) {
    return serial(async () => {
      const node = lookup(from);
      if (!node || !managed.has(node)) return false;
      if (node.vault === 'in' && (node.mtime !== node.vaultMtime || node.usedBytes !== node.vaultSize)) return false;
      await moveRenamed();
      const rec = await get(from);
      if (!rec) return false;
      await put(to, { ...rec });
      isThere(to, rec);
      unreadable.delete(to);
      const old = lookup(to);
      if (old) managed.delete(old);
      placeholder(to, rec.size, rec.mtime);
      return true;
    });
  }

  // Without JSPI: the records become files of the user folder again (in memory, as before the vault).
  async function materialize() {
    let n = 0;
    for (const r of await records()) {
      if (lookup(r.key)) continue;
      const rec = await get(r.key);
      let data;
      try { data = new Uint8Array(await (await blobOf(rec, r.key)).arrayBuffer()); } catch (e) {
        if (!cannotRead(e)) throw e;
        markUnreadable(r.key, r.size, r.mtime, e);
        continue;
      }
      FS.mkdirTree(r.key.slice(0, r.key.lastIndexOf('/')));
      FS.writeFile(r.key, data);
      const node = lookup(r.key);
      node.mtime = node.atime = node.ctime = r.mtime;
      n++;
    }
    return n;
  }

  // The contents of a placeholder into its node. The node stays pinned (not given up) until unpin.
  function load(node) {
    if (!isAway(node)) return Promise.resolve();
    if (loading.has(node)) return loading.get(node);
    const p = serial(async () => {
      if (!isAway(node)) return;
      let bytes;
      try { bytes = new Uint8Array(await (await sourceOf(node)).arrayBuffer()); } catch (e) { if (node.vaultSource) throw e; gone(node, e); }
      if (!isAway(node)) return;
      node.contents = bytes;
      node.usedBytes = bytes.length;
      node.vaultMtime = node.mtime; node.vaultSize = bytes.length;
      release(node);
      node.vault = 'in';
    }).finally(() => loading.delete(node));
    loading.set(node, p);
    return p;
  }

  // Module.instantiateWasm: the engine's open (__syscall_openat) and read (fd_read: the runtime reads with read(),
  // host/posix.c) can wait for the browser's storage. Under JSPI they become Suspending imports. asyncify: a function
  // that gives the Asyncify engine's Asyncify (Module.Asyncify, which only an engine built with these two imports in
  // ASYNCIFY_IMPORTS gives, web/web.cmake): a wait then unwinds the game's stack as its sleep does, and the import,
  // called again when the stack is rewound, gives the answer (asyncifyImport). Returns false when this engine or browser
  // cannot: the caller then instantiates as Emscripten does. failed(error): the engine did not compile or instantiate,
  // streamed nor from its bytes (the page says so: without it Emscripten waits for receive for good). waiting: as
  // makeEngine's (a refusal of the engine's memory is tried again after a wait).
  let gameOpens = 0;                            // the engine's own opens in progress: FS.open lets those through
  let gameFiles = 0;                            // game files made placeholders (gameFile)
  function instantiate(info, receive, wasmUrl, { asyncify = null, failed = () => {}, waiting = () => {} } = {}) {
    const env = info?.env, orig = env?.__syscall_openat;
    const wasi = info?.wasi_snapshot_preview1 ?? env, origRead = wasi?.fd_read;
    if (typeof orig !== 'function') return false;
    const A = asyncify ? asyncify() : null;
    if (asyncify ? typeof A?.handleSleep !== 'function' || !A.State : typeof WebAssembly.Suspending !== 'function') return false;
    if (A) waitLimit = waitLimitMs;
    // fn gives its answer, or a promise of it. failed: the answer when a wait cannot be (below).
    const wrap = A ? (fn, failed) => asyncifyImport(A, fn, failed) : (fn) => new WebAssembly.Suspending(fn);
    // Asyncify has one stack put away at a time: while the game sleeps, a call of the page into the engine (keyboard.js,
    // settings.js) cannot wait as well. None of those opens a game file (under JSPI such a wait stops the game too).
    const canWait = A ? () => A.state === A.State.Normal && !A.currData : () => true;
    const decoder = new TextDecoder();
    const cstr = (ptr) => {
      const b = new Uint8Array(memory.buffer);
      let e = ptr >>> 0;
      while (b[e]) e++;
      return decoder.decode(b.subarray(ptr >>> 0, e));
    };
    env.__syscall_openat = wrap((dirfd, path, flags, varargs) => {
      if (!memory || (!active && !gameFiles)) return orig(dirfd, path, flags, varargs);
      let p = cstr(path);
      if (!p.startsWith('/')) p = `${FS.cwd().replace(/\/$/, '')}/${p}`;
      const node = (active && p.startsWith('/user/')) || (gameFiles && p.startsWith('/game/')) ? lookup(p) : null;
      if (!node || !isAway(node)) return orig(dirfd, path, flags, varargs);
      const open = () => {
        gameOpens++;
        try { return orig(dirfd, path, flags, varargs); } finally { gameOpens--; settle(node); }
      };
      if (!canWait() && (opensWhole(node, flags) || needsBlob(node))) { log(`page: ${p}: the engine cannot wait here; the open fails`); return -EIO; }
      const wait = openForGame(node, flags);
      if (!wait) return open();
      node.vaultPin = (node.vaultPin || 0) + 1;
      return wait.then(open, (e) => { log(`page: ${e.message}`); return -ENOENT; }).finally(() => { node.vaultPin--; });
    }, -EIO);
    if (typeof origRead === 'function') {
      const read = wrap((fd, iov, iovcnt, pnum) => {
        const stream = (active || gameFiles) && memory ? FS.streams[fd] : null, node = stream?.node;
        if (node?.vault !== 'lazy') return origRead(fd, iov, iovcnt, pnum);
        const words = new Uint32Array(memory.buffer);
        let length = 0;
        for (let i = 0; i < iovcnt >>> 0; i++) length += words[((iov >>> 0) + 8 * i + 4) >>> 2];
        if (!canWait() && !piecesThere(node, stream.position, length)) { log(`page: ${nameOf(node)}: the engine cannot wait here; the read fails`); return EIO; }
        const wait = readForGame(node, stream.position, length);
        return wait ? wait.then(() => origRead(fd, iov, iovcnt, pnum), (e) => { log(`page: ${nameOf(node)}: ${e.message}`); return EIO; })
          : origRead(fd, iov, iovcnt, pnum);
      }, EIO);
      wasi.fd_read = read;
      if (env !== wasi && env.fd_read === origRead) env.fd_read = read;
    }
    const go = (r) => { memory = r.instance.exports.memory; exportsOf = r.instance.exports; receive(r.instance, r.module); };
    makeEngine(wasmUrl, info, { log, waiting }).then(go).catch(failed);
    return true;
  }

  // The engine's FS: a closed file that the game only read gives its contents up; a written one becomes a file of
  // its own (persist takes it); a page read of a placeholder fails loudly (use bytes or blob).
  function wrapFS() {
    const close = FS.close, openFn = FS.open;
    FS.close = (stream) => {
      const node = stream?.node;
      const r = close(stream);
      if (active && node?.vault === 'in' && !node.vaultPin) {
        if (node.mtime !== node.vaultMtime || node.usedBytes !== node.vaultSize) node.vault = undefined;
        else if (!inUse(node)) evict(node);
      }
      if (active) settle(node);
      return r;
    };
    FS.open = (path, flags, mode) => {
      if (active && typeof path === 'string') {
        const node = lookup(path);
        if (isAway(node) && !gameOpens) {
          const f = typeof flags === 'string' ? FS.modeStringToFlags(flags) : flags;
          if (f & O_TRUNC) { release(node); node.vault = undefined; }
          else throw new Error(`${path} is in the browser's storage, not in memory: the page must read it with the vault`);
        }
      }
      return openFn(path, flags, mode);
    };
  }

  // The vault's files of the user folder in memory: the ones the game or the page wrote.
  function written() {
    const out = [];
    const files = (dir) => { try { return FS.readdir(dir).filter((n) => n !== '.' && n !== '..').map((n) => `${dir}/${n}`); } catch { return []; } };
    const isFile = (p) => { try { return FS.isFile(FS.stat(p).mode); } catch { return false; } };
    const sets = files('/user/Databases').filter((p) => !isFile(p));
    for (const p of [...files('/user'), ...files('/user/backups'), ...sets.flatMap(files)]) {
      if (!isVaultFile(p) || isTemp(p) || !isFile(p)) continue;
      const node = lookup(p);
      if (node && !node.vault) out.push([p, node]);
    }
    return out;
  }

  // The records of the renamed files under their new names, all in one transaction, each read before any is written: a
  // game with older copies moves copy 2 to 3, copy 1 to 2 and the save to copy 1, and one at a time, in the order of the
  // folder, a record was written over one that had not moved yet (review C293: older copies lost). The records of the
  // old names stay: a round removes them (persist).
  async function moveRenamed() {
    const moves = [];
    for (const node of managed) { const p = alive(node); if (p && p !== node.vaultKey) moves.push({ node, from: node.vaultKey, to: p }); }
    if (!moves.length) return;
    await request('readwrite', (s) => {
      let left = moves.length;
      for (const m of moves) {
        const r = s.get(m.from);
        r.onsuccess = () => { m.rec = r.result; if (!--left) for (const x of moves) if (x.rec) s.put(x.rec, x.to); };
      }
      return committed(s, {});
    });
    for (const m of moves) { holder.letGo(m.from); holder.letGo(m.to); m.node.vaultKey = m.to; if (m.rec) isThere(m.to, m.rec); }
  }

  // The page deletes a save of the player's (Saved games): it goes also when the engine stopped in the middle of a save.
  const dropped = (path) => { deleted.add(path); };
  // Whether the record under key, which no stored file has, goes: no file has the name. While a file has it that is not
  // stored yet, the record is the last version there is. So it is while the game saves and no file has the name: with
  // Save Safely off the game deletes the old save first, and with it on between the delete and the rename.
  const unwanted = (key) => !lookup(key) && (deleted.has(key) || !(isSave(key) && saving()));

  // The versions the storage did not take: file node -> { mtime, size, wait, at, error }. Such a version is written again
  // at the next round (a failure can pass), then only after a wait that grows (2 s to a minute): each try of a large save
  // writes all that fits, and with a try every round a full disk was written about 45 GB an hour (review C296). At once
  // when something was removed, or in a forced round.
  const refused = new Map();
  // The placeholders whose record the browser deleted (Chromium, the whole storage of the site, on a low disk).
  const lost = new WeakSet();
  const isLost = (path) => { const node = lookup(path); return isAway(node) && lost.has(node); };
  const REFUSED_WAIT = [2000, 60000];

  // One pass: renamed files keep their records; records that no file needs go (first: a save the player deletes makes
  // room); written files go into the vault (and out of memory when closed), each in place of its version before.
  // force: also files that changed less than `stable` ms ago (the tab is closing).
  // A file that the storage does not take leaves the others to be stored; the round fails with its error at the end, also
  // while that file waits for its next try.
  function persist({ force = false } = {}) {
    if (!active) return Promise.resolve({ stored: 0, removed: 0 });
    return serial(async () => {
      let stored = 0, removed = 0, error = null;
      for (const node of [...managed]) if (!alive(node)) managed.delete(node);
      await moveRenamed();
      const wanted = new Set([...managed].map((n) => n.vaultKey));
      const there = new Set(await keys()), lostNow = [], held = [];
      for (const node of managed) {
        if (there.has(node.vaultKey)) lost.delete(node);
        else if (node.vault === 'in') { node.vault = undefined; held.push(node.vaultKey); }      // its bytes are still in memory: stored again below
        else if (isAway(node) && !lost.has(node)) { lost.add(node); lostNow.push(node.vaultKey); }
      }
      for (const k of [...mine.keys()]) if (!there.has(k)) mine.delete(k);          // no version before is there either (hasOlder)
      if (lostNow.length || held.length) onLost(lostNow, held);
      for (const k of [...mine.keys()]) {
        if (wanted.has(k) || !unwanted(k)) continue;
        await del(k); removed++;
        mine.delete(k);
      }
      for (const p of [...deleted]) if (!mine.has(p) || lookup(p)) deleted.delete(p);
      if (removed) { await sweep(); refused.clear(); }
      const files = written(), now = new Set(files.map(([, node]) => node));
      for (const node of [...refused.keys()]) if (!now.has(node)) refused.delete(node);
      for (const [p, node] of files) {
        if (inUse(node) || (!force && Date.now() - node.mtime < stable)) continue;
        const no = refused.get(node);
        if (no && no.mtime === node.mtime && no.size === node.usedBytes && !force && Date.now() < no.at) { error ??= no.error; continue; }
        await moveRenamed();
        const size = node.usedBytes, mtime = node.mtime, bytes = node.contents ?? new Uint8Array(0);
        // The new version beside the old one, which goes once the record names the new one's parts. Where there is no room
        // for both the old one stays, and the page tells the player (hasOlder): taken away first, its room is free only a
        // while later (Chromium on a full disk: 13 s, 23 December 2026), with neither version in the storage.
        try {
          const parts = await putParts(bytes, size, () => lookup(p) === node && node.mtime === mtime && node.usedBytes === size && node.contents === bytes);
          if (!parts) continue;                                     // changed while it was stored: the next round
          await put(p, { size, mtime, ...parts });
        } catch (e) {
          await sweep().catch(() => {});
          const wait = Math.min(REFUSED_WAIT[1], no && no.mtime === mtime && no.size === size ? Math.max(REFUSED_WAIT[0], no.wait * 2) : 0);
          refused.set(node, { mtime, size, wait, at: Date.now() + wait, error: e });
          error ??= e;
          continue;
        }
        refused.delete(node);
        isThere(p, { size, mtime });
        stored++;
        if (lookup(p) !== node || node.mtime !== mtime || node.usedBytes !== size || node.vault) continue;   // changed meanwhile
        node.vaultKey = p; node.vaultMtime = mtime; node.vaultSize = size;
        managed.add(node);
        if (!inUse(node) && !node.vaultPin) evict(node); else node.vault = 'in';
      }
      // The parts of the versions just replaced, when no other record names them.
      if (stored) await sweep();
      if (error) throw error;
      return { stored, removed };
    });
  }

  // For the page: the file's bytes (a copy the caller may change) or a Blob (for a download or an upload), without
  // bringing a placeholder's contents into the engine's memory. A placeholder whose record is gone fails: its node has
  // no contents, and a Download once made an empty file of it.
  // A game file (gameFile) as a placeholder of the engine's file system: its size, and source() for its Blob when the
  // game or the page opens it. Not one of the vault's records: no round stores, moves or removes it.
  function gameFile(path, size, source) {
    FS.mkdirTree(path.slice(0, path.lastIndexOf('/')));
    FS.writeFile(path, new Uint8Array(0));
    const node = lookup(path);
    node.usedBytes = size;
    node.vaultSource = source;
    node.vaultSize = size;
    evict(node);
    gameFiles++;
  }
  async function record(node, path) {
    const rec = await serial(() => get(node.vaultKey));
    if (!rec) {
      const name = path.slice(path.lastIndexOf('/') + 1);
      throw Object.assign(new Error(`the browser's storage no longer has ${name}`), { key: 'the browser\'s storage no longer has {name}', vars: { name } });
    }

    return rec;
  }
  async function bytes(path) {
    const node = lookup(path);
    if (isAway(node) && node.vaultSource) return new Uint8Array(await (await node.vaultSource()).arrayBuffer());
    if (isAway(node)) return new Uint8Array(await (await blobOf(await record(node, path), node.vaultKey)).arrayBuffer());
    return FS.readFile(path);
  }
  async function view(path) {
    const node = lookup(path);
    if (isAway(node)) return bytes(path);
    const n = node ?? FS.lookupPath(path).node;
    return n.contents instanceof Uint8Array ? n.contents.subarray(0, n.usedBytes ?? n.contents.length) : FS.readFile(path);
  }
  async function blob(path) {
    const node = lookup(path);
    if (isAway(node) && node.vaultSource) return node.vaultSource();
    if (isAway(node)) return blobOf(await record(node, path), node.vaultKey);
    const n = node ?? FS.lookupPath(path).node;
    return new Blob([n.contents instanceof Uint8Array ? n.contents.subarray(0, n.usedBytes ?? n.contents.length) : FS.readFile(path)]);
  }

  // The records into the user folder's IDBFS store took place (materialize, then a sync): the vault empties, so that
  // a later page with the vault on does not bring back files that were deleted meanwhile.
  // A record the browser cannot read stays (nothing is deleted by itself; review C47: the vault once kept every save
  // while one such record was there, each twice in the browser's storage).
  const clear = () => serial(async () => {
    if (!unreadable.size) { holder.letGoAll(); return request('readwrite', (s) => done(s.clear())); }
    for (const r of await records()) if (!unreadable.has(r.key)) await del(r.key);
    await dropUnnamedParts(new Set((await records()).map((r) => r.partsId).filter(Boolean)));
  });

  // IDBFS leaves the vault's files alone once they moved to the vault (migrateFrom), placeholders above all: their
  // contents are not in memory.
  const owns = (path) => {
    if (!filtering) return false;
    if (isVaultFile(path)) return true;
    const node = lookup(path);
    return Boolean(node?.vault);
  };

  // Whether the file as it is now is in the vault (loader.js: "Saved in this browser" only then).
  const stores = (path) => {
    const node = lookup(path);
    return Boolean(node?.vault) && node.vaultKey === path && (isAway(node) || (node.mtime === node.vaultMtime && node.usedBytes === node.vaultSize));
  };

  // Whether the storage has a version of the file that is not the file as it is now: the one before (the page says so
  // when the new one did not get there).
  const hasOlder = (path) => { const node = lookup(path); return Boolean(node) && !stores(path) && mine.has(path) && !unreadable.has(path); };
  // Its size and time ({ size, mtime }), or null: the cloud sync must know it from the file as it is now (account.js planSync).
  // Not read from the storage: on a disk with 0 bytes left Chromium closes it, and "none" would send that version over the newer
  // one in the cloud at the next start (review C552).
  const older = async (path) => (hasOlder(path) ? { ...mine.get(path) } : null);

  // The records the browser can no longer read: { key, size, mtime, why } each.
  const unreadableList = () => [...unreadable.values()];
  // Such a record read again (Saved games, Remove, before it asks; review C46: a failure can pass, a busy disk). True when
  // it reads now: the mark goes, and with the vault on the user folder gets its placeholder again (without it the next
  // start brings the file back). False when it still cannot be read.
  const retry = (key) => serial(async () => {
    const rec = await get(key);
    if (!rec) { unreadable.delete(key); return false; }
    if (await probe(rec, key)) return false;
    unreadable.delete(key);
    log(`page: the vault: ${key} reads again`);
    if (active && !lookup(key)) { isThere(key, rec); placeholder(key, rec.size, rec.mtime); }
    return true;
  });
  // The player removes such a record (Saved games, Remove): it and its parts leave the browser's storage. A record that
  // reads is not removed (false); else true.
  const forget = (key) => serial(async () => {
    const rec = await get(key);
    if (rec && !(await probe(rec, key))) { unreadable.delete(key); return false; }
    await del(key);
    if (rec?.partsId && !(await records()).some((r) => r.partsId === rec.partsId)) await dropParts(rec.partsId);
    unreadable.delete(key);
    mine.delete(key);
    return true;
  });

  // The vault off again (a step of the start failed): IDBFS takes all files, the page reads them from memory.
  const stop = () => { active = false; filtering = false; holder.letGoAll(); };

  return {
    get active() { return active; },
    get exports() { return exportsOf; },
    stop,
    set active(on) { active = Boolean(on); },
    open, migrateFrom, mount, materialize, clear, instantiate, wrapFS, persist, dropped, isLost, hasOlder, older, bytes, view, blob, owns, stores, records,
    openForGame, readForGame, settle, adopt, adoptStream, canBeRoom, copy, dropUnnamedParts, gameFile, forget, retry,
    unreadable: unreadableList,
    get gameFiles() { return gameFiles; },
    letGo: holder.letGoAll,
    held: () => [...managed].filter((n) => n.vault === 'in').length,
  };
}

// The saves this browser keeps, read before the game runs (the year story's invite and its story, yearcard.js): the
// vault's records of saves (*.sav at the top of the user folder), then those an older engine's IDBFS keeps. [{ name,
// blob() }], read only: nothing is written, and a storage that is not there yet is not made (its creation is aborted).
export async function savesInStorage(idb = globalThis.indexedDB, { whole = false } = {}) {
  if (!idb) return [];
  const names = typeof idb.databases === 'function' ? await idb.databases().then((l) => l.map((d) => d.name), () => null) : null;
  const SAVE = /^\/user\/([^/]+\.sav)$/i;
  const out = [], seen = new Set();
  let shut = null;                                               // why one of them did not open
  const openAs = (name) => new Promise((ok) => {
    let r;
    try { r = idb.open(name); } catch (e) { shut = e; ok(null); return; }
    r.onupgradeneeded = () => r.transaction.abort();               // not there: make nothing
    r.onsuccess = () => ok(r.result);
    r.onerror = () => { if (r.error?.name !== 'AbortError') shut = r.error ?? new Error('the storage did not open'); ok(null); };
    r.onblocked = () => { shut = new Error('the storage is blocked'); ok(null); };
  });
  for (const [db, store, blobOf] of [
    [VAULT_DB, STORE, async (rec, get, key) => {
      const blobs = rec?.blob ? [rec.blob] : rec?.partsId
        ? (await get(IDBKeyRange.bound(partKey(rec.partsId, 0), partKey(rec.partsId, rec.parts - 1)), true)).map((x) => x.blob) : [];
      holder.hold(rec?.partsId ?? key, blobs);
      return rec?.blob ?? new Blob(blobs);
    }],
    ['/user', IDBFS_STORE, (rec) => new Blob([rec?.contents ?? new Uint8Array(0)])],
  ]) {
    if (names && !names.includes(db)) continue;
    const d = await openAs(db);
    if (!d) continue;
    try {
      if (!d.objectStoreNames.contains(store)) continue;
      const keys = await done(d.transaction([store], 'readonly').objectStore(store).getAllKeys());
      for (const key of keys) {
        const m = typeof key === 'string' && !isTemp(key) ? SAVE.exec(key) : null;
        if (!m || seen.has(m[1])) continue;
        seen.add(m[1]);
        out.push({ name: m[1], blob: async () => {
          const c = await openAs(db);
          if (!c) throw new Error(`the browser's storage ${db} did not open`);
          try {
            const get = (k, all = false) => done(c.transaction([store], 'readonly').objectStore(store)[all ? 'getAll' : 'get'](k));
            return await blobOf(await get(key), get, key);
          } finally { c.close(); }
        } });
      }
    } finally { d.close(); }
  }
  if (whole && shut) throw shut;
  return out;
}
