// A kept save read again and again, and starts of the page one after the other, each time as the browser collects the handles
// of the read before (partsfile.js). Chromium ends the tab ("Bad blob references in BlobRegistry::Register") where a page
// joins or cuts the stored Blobs then (26 December 2026, docs/research/2026-12-26-first-minute-memory.md, section 1).
// Then: a replaced save reads as the new one, and a replaced or removed one gives its room back, also while another tab has
// read it for the year story. And a save with a part's file gone from the disk, or cut short, is named as lost at the next
// start and never reads as whole (review C594). NODE_PATH=$(npm root -g) node web/test/keptread-check.mjs [seconds] [WEB=<another web/>] [ONLY=<text>]
import http from 'node:http';
import { closeSync, mkdtempSync, openSync, readdirSync, readFileSync, readSync, rmSync, statSync, truncateSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.NODE_PATH ?? ''}/`)('playwright');
const WEB = process.env.WEB ?? new URL('..', import.meta.url).pathname, SECONDS = Number(process.argv[2] ?? 30), ONLY = process.env.ONLY ?? '';
const SAVES = Number(process.env.SAVES ?? 8), PARTS = Number(process.env.PARTS ?? 25);

// ---- What runs in the page ----
// A small file system, and a vault on it over the browser's real storage.
const setUp = async () => {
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
  // name: a save of parts parts of size bytes, the bytes of part i all i + 1.
  const store = async (name, parts, size) => {
    for (let i = 0; i < parts; i++) await put({ part: true, blob: new Blob([new Uint8Array(size).fill(i + 1)]) }, `~part:${name}:${String(i).padStart(6, '0')}`);
    await put({ size: parts * size, mtime: 1, partsId: name, parts }, `/user/${name}.sav`);
  };
  let n = 0;
  // touch: a small write. Chromium deletes the files that nothing holds at a later write, not by itself.
  window.t = { vault, FS, savesInStorage, store, touch: () => put({ size: 1, mtime: n++, blob: new Blob(['x']) }, '/user/settings.txt') };
};
// Reads of one save for ms: each asked for, then a collection 0.3 to 1.8 ms later.
const again = async ({ ms, by }) => {
  const spin = (us) => { const e = performance.now() + us / 1000; while (performance.now() < e); };
  const worker = new Worker('/reader.js', { type: 'module' });
  const { vault } = window.t, early = by === 'before' ? (await window.t.savesInStorage())[0] : null;
  for (let i = 0; i < 8; i++) setInterval(() => new Blob(['x']), 4);
  let kept = null, n = 0, wrong = 0;
  const one = async (r) => {
    const b = await r;
    const x = by === 'worker' ? await new Promise((done) => { worker.onmessage = (e) => done(e.data); worker.postMessage(b); }) : new Uint8Array(await b.slice(3990, 4010).arrayBuffer());
    if (x[0] !== 1 || x[19] !== 2) wrong++;
    kept = b;
  };
  for (const end = Date.now() + ms; Date.now() < end; n++) {
    let r = early ? early.blob() : (vault.file ?? vault.blob)('/user/Kept.sav');
    spin(300 + (n * 37) % 1500); gc();
    await one(r); r = null;
  }
  return kept && !wrong ? n : -wrong;
};
// A start, as the page's: the vault's walk and its check of each save, then the game opens the first and reads it. A collection
// after the walk (dropUnnamedParts asks for the keys right after it) and before the game's open. Then the page loads itself again.
const starts = async (setUpText) => {
  const real = IDBObjectStore.prototype.getAllKeys;
  IDBObjectStore.prototype.getAllKeys = function (...a) { gc(); return real.apply(this, a); };
  await (0, eval)(`(${setUpText})`)();
  const { vault, FS } = window.t;
  vault.active = true;
  await vault.mount();
  const node = FS.lookupPath('/user/Save0.sav').node;
  gc();
  await vault.openForGame(node, 0);
  await vault.readForGame(node, 0, 100);
  sessionStorage.n = Number(sessionStorage.n ?? 0) + 1;
  location.reload();
};

const server = http.createServer((q, r) => {
  const html = (s) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(`<!doctype html><title>kept read check</title>${s}`); };
  if (q.url === '/') { html(''); return; }
  if (q.url === '/starts') { html(`<script type=module>(${starts})(${JSON.stringify(String(setUp))});</script>`); return; }
  r.writeHead(200, { 'content-type': 'text/javascript' });
  if (q.url === '/reader.js') { r.end(`const parts = import('/partsfile.js').catch(() => ({}));      // not in a build before it
onmessage = async (e) => { const { asFile = (x) => x } = await parts; postMessage(new Uint8Array(await asFile(e.data).slice(3990, 4010).arrayBuffer())); };`); return; }
  let text = '';
  try { text = readFileSync(join(WEB, basename(q.url))); } catch { /* not there: an empty module */ }
  r.end(text);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const url = `http://127.0.0.1:${server.address().port}/`;
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
// A profile on the disk each time: a private window's storage is in memory, and has none of this.
const profiles = [];
const visit = async ({ again = false, args = [] } = {}) => {
  if (!again) profiles.push(mkdtempSync(join(tmpdir(), 'keptread-')));
  const ctx = await chromium.launchPersistentContext(profiles.at(-1), { args: ['--js-flags=--expose-gc', ...args] });
  const page = await ctx.newPage(), t0 = Date.now();
  let end;
  const died = new Promise((done) => { end = done; });
  page.on('crash', () => end(`ended by the browser after ${((Date.now() - t0) / 1000).toFixed(0)} s`));
  await page.goto(url);
  await page.evaluate(setUp);
  return { ctx, page, died };
};
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const shut = (ctx) => Promise.race([ctx.close().catch(() => {}), wait(5000)]);       // a page the browser ended can hold it up
try {
  for (const [what, by] of [['the page', 'page'], ['a worker', 'worker'], ['the page, before the game runs', 'before']]) {
    const name = `a kept save read again and again by ${what}: the tab lives, the bytes are right`;
    if (!name.includes(ONLY)) continue;
    const { ctx, page, died } = await visit();
    await page.evaluate(async () => { await window.t.store('Kept', 10, 4000); window.t.vault.active = true; await window.t.vault.mount(); });
    const n = await Promise.race([page.evaluate(again, { ms: SECONDS * 1000, by }).catch((e) => wait(1000).then(() => String(e.message))), died]);
    check(name, n > 0, typeof n === 'number' ? `${n} reads` : n);
    await shut(ctx);
  }
  const name = `a start with ${SAVES} saves, and the page loaded again in the same tab, again and again: the tab lives`;
  if (name.includes(ONLY)) {
    const { ctx, page, died } = await visit();
    await page.evaluate(async ([saves, parts]) => { for (let i = 0; i < saves; i++) await window.t.store(`Save${i}`, parts, 4000); }, [SAVES, PARTS]);
    await page.goto(`${url}starts`);
    let n = 0;
    const end = Date.now() + SECONDS * 2000, how = await Promise.race([died, (async () => {
      while (Date.now() < end) { await wait(500); n = Number(await page.evaluate(() => sessionStorage.n ?? 0).catch(() => n)); }
      return null;
    })()]);
    check(name, !how && n > 10, `${how ? `${how}, ` : ''}${n} starts`);
    await shut(ctx);
  }
  // Saves of three parts of real size (4, 4 and 2 MB; the bytes of part i all i + 1, a save's own in its second byte), each hurt in its way.
  for (const [store, args] of [['the new storage form', []], ['the old one', ['--disable-field-trial-config', '--disable-features=IdbSqliteOnDiskRollout,IdbSqliteBackingStore']]]) {
    const name = `a part's file gone or cut short, ${store}`;
    if (!name.includes(ONLY)) continue;
    const hurt = [['Whole', -1], ['NoFirst', 0], ['NoMiddle', 1], ['NoLast', 2], ['CutFirst', 0], ['CutMiddle', 1], ['CutLast', 2]];
    let { ctx, page } = await visit({ args });
    await page.evaluate(async (names) => {
      for (const [k, name] of names.entries()) {
        const all = new Uint8Array(10 << 20);
        for (let i = 0; i < 3; i++) { all.fill(i + 1, i * (4 << 20)); all[i * (4 << 20) + 1] = k + 1; }
        await window.t.vault.adoptStream(`/user/${name}.sav`, new Blob([all]).stream(), 1);
      }
    }, hurt.map(([n]) => n));
    await wait(1500); await shut(ctx);
    const at = join(profiles.at(-1), 'Default');
    let found = 0;
    for (const f of readdirSync(at, { recursive: true }).map((x) => join(at, x))) {
      const s = statSync(f);
      if (!s.isFile() || (s.size !== 4 << 20 && s.size !== 2 << 20)) continue;
      const b = Buffer.alloc(3), fd = openSync(f, 'r'); readSync(fd, b, 0, 3, 0); closeSync(fd);
      const [what, part] = hurt[b[1] - 1] ?? [];
      if (!what || b[0] !== b[2] || b[0] !== part + 1) continue;
      found++;
      if (what.startsWith('No')) rmSync(f); else truncateSync(f, 1 << 20);
    }
    check(`${name}: the check hurt each file`, found === 6, String(found));
    ({ ctx, page } = await visit({ again: true, args }));
    const r = await page.evaluate(async (names) => {
      const { vault, FS } = window.t, t0 = performance.now(), { savesInStorage } = await import('/vault.js');
      vault.active = true;
      await vault.mount();
      const out = { ms: Math.round(performance.now() - t0), shown: FS.readdir('/user').sort(), lost: vault.unreadable().map((x) => x.key.slice(6)).sort(), readAsWhole: [] };
      const kept = await savesInStorage();
      for (const n of names) for (const [how, of] of [['bytes', (f) => f.arrayBuffer().then((b) => b.byteLength)], ['stream', async (f) => { let k = 0; const r = f.stream().getReader(); for (;;) { const { done, value } = await r.read(); if (done) return k; k += value.length; } }]]) {
        const size = await (kept.find((x) => x.name === `${n}.sav`).blob().then(of)).catch((e) => e.name);
        if (n !== 'Whole' && !/^Not(Found|Readable)Error$/.test(size)) out.readAsWhole.push(`${n} ${how}: ${size}`);
        if (n === 'Whole' && size !== 10 << 20) out.readAsWhole.push(`${n} ${how}: ${size}`);
      }
      return out;
    }, hurt.map(([n]) => n)).catch((e) => ({ error: e.message.split('\n')[0] }));
    check(`${name}: the start names each save with a file gone as lost, whichever part it is, and shows the whole one`,
      ['NoFirst', 'NoLast', 'NoMiddle'].every((n) => r.lost?.includes(`${n}.sav`)) && r.shown.includes('Whole.sav') && !r.lost.includes('Whole.sav'), JSON.stringify(r));
    check(`${name}: a read of one ends with the browser's error, never short`, r.readAsWhole?.length === 0);
    await shut(ctx);
  }
  if ('room'.includes(ONLY)) {
    const { ctx, page } = await visit(), story = await ctx.newPage();
    // What the storage takes on the disk, in MB (navigator.storage.estimate repeats an old number for up to 30 s).
    const onDisk = () => { const at = join(profiles.at(-1), 'Default'); let n = 0; for (const f of readdirSync(at, { recursive: true })) if (/IndexedDB/.test(f)) try { const s = statSync(join(at, f)); if (s.isFile()) n += s.size; } catch { /* just gone */ } return n / 1048576; };
    const first = () => page.evaluate(async () => new Uint8Array(await (await (window.t.vault.file ?? window.t.vault.blob)('/user/Kept.sav')).slice(0, 1).arrayBuffer())[0]);
    const quiet = async () => { for (let i = 0; i < 3; i++) { await wait(1000); for (const p of [page, story]) await p.evaluate(() => gc()); } };
    const fall = async (to) => { const t0 = Date.now(); while (Date.now() - t0 < 40000 && onDisk() > to) { await page.evaluate(() => window.t.touch()); await wait(1000); } return { used: Math.round(onDisk()), s: Math.round((Date.now() - t0) / 1000) }; };
    // The year story's tab reads the save there is and is done with it; it runs no game, and stays open in the background.
    const read = async () => { await story.goto(url); await story.evaluate(async () => { const { savesInStorage } = await import('/vault.js'); for (const s of await savesInStorage()) await (await s.blob()).slice(5e6, 5e6 + 9).arrayBuffer(); }); await page.bringToFront(); };
    await page.evaluate(async () => { await window.t.store('Kept', 6, 4 << 20); window.t.vault.active = true; await window.t.vault.mount(); });
    await read();
    const old = await first(), start = Math.round(onDisk());
    await quiet();
    await page.evaluate(async () => { const { vault, FS } = window.t; FS.writeFile('/user/Kept.sav', new Uint8Array(9 << 20).fill(77)); FS.lookupPath('/user/Kept.sav').node.vault = undefined; await vault.persist({ force: true }); });
    const replaced = await fall(12), fresh = await first();
    await read(); await quiet();
    await page.evaluate(async () => { const { vault, FS } = window.t; vault.dropped('/user/Kept.sav'); FS.unlink('/user/Kept.sav'); await vault.persist({ force: true }); });
    const removed = await fall(2);
    check('a replaced save reads as the new one', old === 1 && fresh === 77, JSON.stringify([old, fresh]));
    check('the replaced save gives its room back, with the year story\'s tab open', replaced.used <= 12, `${start} MB, then ${replaced.used} after ${replaced.s} s`);
    check('so does a removed one', removed.used <= 2, `${removed.used} MB after ${removed.s} s`);
    await shut(ctx);
  }
} finally { server.close(); for (const p of profiles) rmSync(p, { recursive: true, force: true, maxRetries: 5 }); }
console.log(ok ? 'kept read check: all ok' : 'kept read check: FAILED');
process.exit(ok ? 0 : 1);
