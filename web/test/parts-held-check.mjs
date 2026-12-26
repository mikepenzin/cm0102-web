// A kept save read again and again, each time as the browser collects the handles of the read before (vault.js createHolder).
// Without the holding Chromium ends the tab within seconds: "Bad blob references in BlobRegistry::Register" (26 December
// 2026, docs/research/2026-12-26-first-minute-memory.md, section 1). Then: a replaced save reads as the new one, and a
// removed one gives its room back. NODE_PATH=$(npm root -g) node web/test/parts-held-check.mjs [seconds] [WEB=<another web/>]
import http from 'node:http';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.NODE_PATH ?? ''}/`)('playwright');
const WEB = process.env.WEB ?? new URL('..', import.meta.url).pathname, SECONDS = Number(process.argv[2] ?? 40);
const server = http.createServer((q, r) => {
  if (q.url === '/') { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<!doctype html><title>parts held check</title>'); return; }
  try { r.writeHead(200, { 'content-type': 'text/javascript' }); r.end(readFileSync(join(WEB, basename(q.url)))); } catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const url = `http://127.0.0.1:${server.address().port}/`;
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };

// In the page: a small file system, a vault on it, and a save in its storage, in parts parts of size bytes.
const setUp = async ({ parts, size, whole }) => {
  const { createVault, savesInStorage } = await import('/vault.js');
  const nodes = new Map(), dirs = new Set(['/', '/user']), no = (p) => { throw Object.assign(new Error(`ENOENT ${p}`), { errno: 44 }); };
  const FS = { streams: [], mkdirTree: (p) => dirs.add(p), getPath: (n) => n.path, isFile: () => true, readFile: (p) => nodes.get(p).contents,
    lookupPath: (p) => (nodes.has(p) ? { node: nodes.get(p) } : dirs.has(p) ? { node: { path: p } } : no(p)),
    writeFile(p, data) { const n = nodes.get(p) ?? { path: p, stream_ops: {} }; nodes.set(p, n); Object.assign(n, { contents: data, usedBytes: data.length, mtime: Date.now() }); },
    unlink: (p) => nodes.delete(p), readdir: (d) => (d === '/user' ? [...nodes.keys()].map((p) => p.slice(6)) : no(d)), stat: (p) => (nodes.has(p) ? { mode: 1 } : no(p)) };
  const vault = createVault({ FS, stable: 0 });
  await vault.open();
  const d = await new Promise((done) => { const r = indexedDB.open('cm0102-vault'); r.onsuccess = () => done(r.result); });
  const put = (v, k) => new Promise((done, bad) => { const t = d.transaction('files', 'readwrite'); t.objectStore('files').put(v, k); t.oncomplete = done; t.onabort = () => bad(t.error); });
  const bytes = (i) => new Blob([new Uint8Array(size).fill(i + 1)]);
  if (whole) await put({ size, mtime: 1, blob: bytes(0) }, '/user/Kept.sav');
  else {
    for (let i = 0; i < parts; i++) await put({ part: true, blob: bytes(i) }, `~part:first:${String(i).padStart(6, '0')}`);
    await put({ size: parts * size, mtime: 1, partsId: 'first', parts }, '/user/Kept.sav');
  }
  vault.active = true; await vault.mount();
  // A small write: Chromium deletes the files that nothing holds any more at a later write, not by itself (main, without
  // any holding, kept 9 MB for over 80 s in 3 of 5 runs of a page that wrote nothing).
  let n = 0;
  window.t = { vault, FS, savesInStorage, touch: () => put({ size: 1, mtime: n++, blob: new Blob(['x']) }, '/user/settings.txt') };
};
// The reads, for ms: each asked for, then a collection 0.3 to 1.8 ms later. inWorker: another thread cuts the Blob, as the diary does.
const again = async ({ ms, by }) => {
  const spin = (us) => { const e = performance.now() + us / 1000; while (performance.now() < e); };
  const worker = new Worker(URL.createObjectURL(new Blob(['onmessage = async (e) => { await e.data.slice(9, 99).arrayBuffer(); postMessage(1); }'])));
  const before = by === 'before the game' ? (await window.t.savesInStorage())[0] : null;
  for (let i = 0; i < 8; i++) setInterval(() => new Blob(['x']), 4);
  let kept = null, n = 0;
  const one = async (r) => { const b = await r; if (by === 'a worker') await new Promise((done) => { worker.onmessage = done; worker.postMessage(b); }); else await b.slice(0, 64).arrayBuffer(); kept = b; };
  for (const end = Date.now() + ms; Date.now() < end; n++) {
    let r = before ? before.blob() : window.t.vault.blob('/user/Kept.sav');
    spin(300 + (n * 37) % 1500); gc();
    await one(r); r = null;
  }
  return n + (kept ? 0 : 1);
};
// A profile on the disk each time: a private window's storage is in memory, and has none of this.
const profiles = [];
const visit = async () => {
  profiles.push(mkdtempSync(join(tmpdir(), 'parts-held-')));
  const ctx = await chromium.launchPersistentContext(profiles.at(-1), { args: ['--js-flags=--expose-gc'] });
  return { ctx, page: await ctx.newPage() };
};
try {
  for (const [what, how] of [['the page', { by: 'the page' }], ['a worker', { by: 'a worker' }], ['the page, before the game runs', { by: 'before the game' }]]) {
    const { ctx, page } = await visit(), t0 = Date.now();
    await page.goto(url);
    await page.evaluate(setUp, { parts: 10, size: 4000 });
    const died = new Promise((done) => page.on('crash', () => done(null)));
    const n = await Promise.race([page.evaluate(again, { ms: SECONDS * 1000, ...how }).catch(() => null), died]);
    check(`a kept save read again and again by ${what}: the tab lives`, n !== null, n === null ? `ended by the browser after ${((Date.now() - t0) / 1000).toFixed(0)} s` : `${n} reads`);
    await ctx.close().catch(() => {});
  }
  const { ctx, page } = await visit();
  await page.goto(url);
  // What the storage takes on the disk, in MB (navigator.storage.estimate repeats an old number for up to 30 s).
  await page.exposeFunction('onDisk', () => { const at = join(profiles.at(-1), 'Default'); let n = 0; for (const f of readdirSync(at, { recursive: true })) if (/IndexedDB/.test(f)) try { const s = statSync(join(at, f)); if (s.isFile()) n += s.size; } catch { /* just gone */ } return n / 1048576; });
  await page.evaluate(setUp, { parts: 6, size: 4 << 20 });
  const r = await page.evaluate(async () => {
    const { vault, FS } = window.t, name = '/user/Kept.sav', used = () => window.onDisk(), first = async () => new Uint8Array(await (await vault.blob(name)).slice(0, 1).arrayBuffer())[0];
    const fall = async (to) => { const t0 = Date.now(); while (Date.now() - t0 < 40000 && await used() > to) { await window.t.touch(); await new Promise((done) => setTimeout(done, 1000)); } return { used: Math.round(await used()), s: Math.round((Date.now() - t0) / 1000) }; };
    const quiet = async () => { for (let i = 0; i < 3; i++) { await new Promise((done) => setTimeout(done, 1000)); gc(); } await new Promise((done) => setTimeout(done, 2000)); };      // read a while ago
    const out = { old: await first(), start: Math.round(await used()) };
    await quiet();
    FS.writeFile(name, new Uint8Array(9 << 20).fill(77));
    FS.lookupPath(name).node.vault = undefined;
    await vault.persist({ force: true });
    out.replaced = await fall(12); out.fresh = await first();
    await quiet();
    vault.dropped(name); FS.unlink(name);
    await vault.persist({ force: true });
    out.removed = await fall(2);
    return out;
  });
  check('a replaced save reads as the new one', r.old === 1 && r.fresh === 77, JSON.stringify([r.old, r.fresh]));
  check('the replaced save gives its room back', r.replaced.used <= 12, `${r.start} MB, then ${r.replaced.used} after ${r.replaced.s} s`);
  check('so does a removed one', r.removed.used <= 2, `${r.removed.used} MB after ${r.removed.s} s`);
  await ctx.close();
} finally { server.close(); for (const p of profiles) rmSync(p, { recursive: true, force: true, maxRetries: 5 }); }
console.log(ok ? 'parts held check: all ok' : 'parts held check: FAILED');
process.exit(ok ? 0 : 1);
