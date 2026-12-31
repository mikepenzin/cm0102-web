// Large files through the browser's disk instead of the page's memory (web/README.md, "Cloud saves"). A cloud save
// came down as one Blob of new Response(stream).blob(): Chrome keeps a Blob that large on disk, but an iPhone kept it
// in the tab's memory, about 446 MB for a long career, on top of the game files, and iOS closed the tab at each start
// ("A problem repeatedly occurred", an iPhone 17 Pro Max, 18 November 2026; iOS gives a tab about 2 GB whatever the
// phone has).
//
// toDisk writes the stream into a file of the origin's private file system (OPFS, cm0102-tmp/) as it comes, a piece at
// a time, and gives that file: a Blob the browser reads from disk. done() removes the file once its bytes are kept
// elsewhere (the vault copies them into IndexedDB, an upload has sent them). A browser without a writable OPFS gets the
// Blob in memory, as before.

import { isChromium } from './partsfile.js';
import { openDB } from './vault.js';

const DIR = 'cm0102-tmp';
let dirOf = null;

async function tempDir() {
  dirOf ??= (async () => {
    try {
      if (typeof navigator.storage?.getDirectory !== 'function') return null;
      const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle(DIR, { create: true });
      return typeof FileSystemFileHandle === 'function' && 'createWritable' in FileSystemFileHandle.prototype ? dir : null;
    } catch { return null; }
  })();
  return dirOf;
}

// WebKit (Safari, every browser of an iPhone) keeps such a file twice: createWritable writes into a file of WebKit's own temporary folder, copies it to its
// place at the end and never deletes it, and no page can. One upload of a 210 MB save left 91 MB on the disk, each try once more. It also counts each
// piece written with the file's whole length so far, so the browser's room for the site seemed to shrink by many times that (a tester's iPhone,
// 28 December 2026; WebKitGTK 2.52.6). There the bytes go in parts into an IndexedDB of their own, as the vault keeps saves: on the disk, not in memory,
// not counted, and gone once they are deleted. A part's key: <time>-<tab>-<random>:<number>. The tab holds a lock of the browser while it is open, so
// the parts of one that iOS closed go at the next start (sweepDisk).
export const isWebKit = () => /AppleWebKit\//.test(globalThis.navigator?.userAgent ?? '') && !isChromium(globalThis.navigator?.userAgent);
const PARTS_DB = 'cm0102-tmp', PARTS = 'parts', PART_SIZE = 4 << 20;
const partKey = (id, i) => `${id}:${String(i).padStart(6, '0')}`, allOf = (id) => IDBKeyRange.bound(`${id}:`, `${id}:\uffff`);
const TAB = Math.random().toString(36).slice(2, 10), LOCK = 'cm0102-tmp:';
let partsDb = null, holding = null;
const holdTab = () => holding ??= new Promise((ok) => {
  if (!navigator.locks?.request) { ok(); return; }
  navigator.locks.request(LOCK + TAB, () => { ok(); return new Promise(() => {}); }).catch(() => ok());
});
const openParts = async () => partsDb ??= await openDB(indexedDB, PARTS_DB, 1, (d) => { d.createObjectStore(PARTS); }).then((d) => {
  d.onclose = () => { partsDb = null; };
  d.onversionchange = () => { d.close(); partsDb = null; };
  return d;
});
// One request in a transaction of its own, whose result counts once it is committed. A connection the browser closed by itself is opened again.
async function parts(mode, ask) {
  for (let tries = 0; ; tries++) {
    const d = await openParts();
    try {
      return await new Promise((ok, bad) => {
        const t = d.transaction([PARTS], mode), r = ask(t.objectStore(PARTS));
        t.oncomplete = () => ok(r.result);
        t.onabort = t.onerror = () => bad(t.error ?? r.error ?? new DOMException('the browser\'s storage did not keep the write', 'AbortError'));
      });
    } catch (e) {
      if (tries || !['InvalidStateError', 'AbortError', 'UnknownError'].includes(e?.name)) throw e;
      partsDb = null;
    }
  }
}
async function toParts(stream) {
  const id = `${Date.now()}-${TAB}-${Math.random().toString(36).slice(2, 10)}`, reader = stream.getReader();
  await holdTab();
  const done = () => parts('readwrite', (s) => s.delete(allOf(id))).then(() => {}, () => {});
  let n = 0, held = [], size = 0;
  const flush = async () => { const blob = new Blob(held); held = []; size = 0; await parts('readwrite', (s) => s.put({ blob }, partKey(id, n))); n++; };
  try {
    for (let x; !(x = await reader.read()).done;) {
      held.push(x.value);
      size += x.value.byteLength;
      if (size >= PART_SIZE) await flush();
    }
    if (size) await flush();
    const kept = [];
    for (let i = 0; i < n; i++) kept.push((await parts('readonly', (s) => s.get(partKey(id, i)))).blob);
    return { blob: new Blob(kept), done, onDisk: true };
  } catch (e) {
    reader.cancel(e).catch(() => {});
    await done();
    throw e;
  }
}

// { blob, done, onDisk }: the stream's bytes, on disk when the browser can.
export async function toDisk(stream) {
  if (isWebKit()) {
    const can = typeof indexedDB !== 'undefined' && await openParts().then(() => true, () => false);
    return can ? toParts(stream) : { blob: await new Response(stream).blob(), done: async () => {}, onDisk: false };
  }
  const dir = await tempDir();
  if (dir) {
    const name = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    let writable = null;
    try {
      writable = await (await dir.getFileHandle(name, { create: true })).createWritable();
    } catch {
      writable = null;                               // no writable here after all: in memory, before the stream is read
      await dir.removeEntry(name).catch(() => {});
    }
    if (writable) {
      const done = () => dir.removeEntry(name).catch(() => {});
      try {
        await stream.pipeTo(writable);
      } catch (e) {
        await done();
        throw e;
      }
      const blob = await (await dir.getFileHandle(name)).getFile();
      return { blob, done, onDisk: true };
    }
  }
  return { blob: await new Response(stream).blob(), done: async () => {}, onDisk: false };
}

// A file packed for an upload: make() gives the packed stream. On the disk (toDisk); on a full one that file has no room, and
// it is packed once more, in the page's memory (piece by piece: a Blob that Chromium makes of a stream goes to that disk
// too). The pieces are there at once, so the page gets a pause to draw every 30 ms (it stood still 2 s for a save of 200 MB,
// review C553); not in a hidden tab, where a pause lasts a second. An error of that has again and notPacked: it may work later.
export async function packed(make) {
  try { return await toDisk(make()); } catch { /* in memory */ }
  try {
    const parts = [];
    let from = performance.now();
    for (let r = make().getReader(), x; !(x = await r.read()).done;) {
      parts.push(x.value);
      if (performance.now() - from < 30 || globalThis.document?.hidden) continue;
      await new Promise((ok) => { setTimeout(ok); });
      from = performance.now();
    }
    return { blob: new Blob(parts), done: async () => {}, onDisk: false };
  } catch (e) { throw Object.assign(new Error(`the save could not be packed: ${e?.message ?? e}`, { cause: e }), { again: true, notPacked: true }); }
}

// Whether this browser's IndexedDB keeps its own copy of a Blob that comes from a file, or only a reference to the file.
// Chromium keeps a reference, for a file of the OPFS and for one the player picked (Upload) alike: the vault's record
// then broke when that file went (NotFoundError), a save uploaded from Downloads and deleted there could no longer be
// read (18 November 2026, web/test/vault-check.cjs). A Blob that the browser made itself (new Response(…).blob()) is
// copied. Found out once per browser version with a file of 16 bytes, and kept in localStorage.
const PROBE_KEY = 'cm0102-storage-copies-files';
let copies = null;
export function storageCopiesFiles() {
  copies ??= (async () => {
    const ua = typeof navigator === 'object' ? navigator.userAgent : '';
    try { const kept = JSON.parse(localStorage.getItem(PROBE_KEY) ?? 'null'); if (kept?.ua === ua) return kept.copies; } catch { /* probe */ }
    const dir = await tempDir();
    if (!dir || typeof indexedDB === 'undefined') return false;      // no file to try with: copy, to be sure
    const name = `${Date.now()}-probe`, db = 'cm0102-probe';
    let result = false;
    try {
      const h = await dir.getFileHandle(name, { create: true });
      const w = await h.createWritable();
      await w.write(new Uint8Array(16).fill(7));
      await w.close();
      const file = await h.getFile();
      const idb = await new Promise((ok, bad) => { const r = indexedDB.open(db, 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); });
      await new Promise((ok, bad) => { const t = idb.transaction('s', 'readwrite'); t.objectStore('s').put(file, 'f'); t.oncomplete = ok; t.onerror = t.onabort = () => bad(t.error); });
      await dir.removeEntry(name);
      const back = await new Promise((ok, bad) => { const r = idb.transaction('s').objectStore('s').get('f'); r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); });
      try { const a = new Uint8Array(await back.arrayBuffer()); result = a.length === 16 && a[15] === 7; } catch { result = false; }
      idb.close();
    } catch { result = false; } finally {
      await dir.removeEntry(name).catch(() => {});
      try { indexedDB.deleteDatabase(db); } catch { /* left */ }
    }
    try { localStorage.setItem(PROBE_KEY, JSON.stringify({ ua, copies: result })); } catch { /* found again next time */ }
    return result;
  })();
  return copies;
}

// A Blob whose bytes the browser's storage keeps (the vault stores it): as it is where the storage copies files, else a
// copy that the browser makes (on its own disk in Chromium, not in the page's memory).
export async function ownable(blob) {
  return await storageCopiesFiles() ? blob : new Response(blob.stream()).blob();
}

// A stream to store in the vault (a cloud download): through a file on the disk where the storage copies files (an
// iPhone kept new Response(…).blob() in memory), else as a Blob the browser makes and the storage copies. { blob, done,
// onDisk, owned: true }.
export async function toStoredBlob(stream) {
  if (await storageCopiesFiles()) return { ...(await toDisk(stream)), owned: true };
  return { blob: await new Response(stream).blob(), done: async () => {}, onDisk: false, owned: true };
}

// A Blob as a stream read a piece at a time, only as the reader asks (slice, arrayBuffer): WebKit's blob.stream() reads
// a file ahead, as fast as the disk gives it, while the reader waits for the browser's storage, and a 646 MB save was
// then in the tab's memory as the vault stored it (web/test/upload-memory-check.mjs: 700 MB more in the tab, 52 MB in
// pieces). piece: the bytes of a read (a packed file's smaller, so what one piece unpacks to stays small).
export function pieceStream(blob, piece = 4 << 20) {
  let at = 0;
  return new ReadableStream({
    async pull(ctl) {
      if (at >= blob.size) { ctl.close(); return; }
      const end = Math.min(blob.size, at + piece);
      const bytes = new Uint8Array(await blob.slice(at, end).arrayBuffer());
      if (bytes.length !== end - at) throw new Error('the file ends early');        // cut short on the disk: not a short save
      at = end;
      ctl.enqueue(bytes);
    },
  }, { highWaterMark: 0 });
}

// A save as a stream to pack: in pieces, for blob.stream() above took 870 MB more in WebKit's tab for a save of 210 MB packed and fingerprinted at
// once (27 December 2026; in pieces 600). Chromium takes the file's own stream: a stored file cut there can close the tab (partsfile.js).
export const steady = (blob) => (isChromium(globalThis.navigator?.userAgent) ? blob.stream() : pieceStream(blob));

// Files left by a visit that ended in the middle (a closed tab): those older than an hour go (a younger one may be
// another tab's work in progress).
export async function sweepDisk({ olderThan = 3600e3 } = {}) {
  let n = 0;
  if (isWebKit() && typeof indexedDB !== 'undefined') {
    try {
      const ids = new Set((await parts('readonly', (s) => s.getAllKeys())).map((k) => k.slice(0, k.lastIndexOf(':'))));
      const locks = await navigator.locks?.query?.().catch(() => null), open = locks && new Set((locks.held ?? []).map((l) => l.name));
      for (const id of ids) if (open ? !open.has(LOCK + id.split('-')[1]) : Date.now() - Number(id.split('-')[0]) > olderThan) { await parts('readwrite', (s) => s.delete(allOf(id))); n++; }
    } catch { /* nothing to sweep */ }
  }
  const dir = await tempDir();
  if (!dir) return n;
  try {
    for await (const [name, handle] of dir.entries()) {
      const at = Number(name.split('-')[0]);
      if (handle.kind === 'file' && at > 0 && Date.now() - at > olderThan) { await dir.removeEntry(name).catch(() => {}); n++; }
    }
  } catch { /* nothing to sweep */ }
  return n;
}
