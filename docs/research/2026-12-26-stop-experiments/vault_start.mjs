// The site's own vault code through a start, again and again: does Chromium end the tab?
//   NODE_PATH=$(npm root -g) WEB=<a web/ folder> node vault_start.mjs [seconds]
//
// Made-up bytes only, no game files and no engine. The page imports /vault.js from WEB (and what that file imports,
// from the same folder), stores SAVES (60) saves of PARTS (25) parts of SZ (4000) bytes once, in the form in which the
// vault keeps a save in parts, and then does what a start does with the vault: createVault, open, mount (the walk of
// the records and the check of each stored save). After that the next start comes:
//   FRESH=1   in a newly launched browser on the same stored files (the first start in a browser's life), or
//   without   the page loads itself again in the same tab.
// Nothing is forced. CHURN=n makes n arrays of 1 MB at every tick of a timer and lets them go 32 ticks later, as a
// page that is loading makes garbage (start_reload.mjs has the same). STORE=old: the storage format that Chromium's
// code gives by default (LevelDB); without it Playwright's Chromium 159 gives a new profile the newer one (SQLite).
// TIMES=1: the page says how long each mount took.
// Parts of real size: SZ=4194304. The time given counts from the launch, the storing included: 27 saves of 34 such
//   parts (3.85 GB) took 11 to 29 s to store here, so give such a run two minutes.
// BURN=n: n workers of the page that only count, so that the processor is busy from inside the page's own process
//   (a real start compiles the engine's code on every core meanwhile; this is only a rough stand-in for that).
// WEB can be the folder of any version of the page: for another commit, put that commit's web/*.js (vault.js and
// what it imports) into a folder of their own: git archive <commit> web | tar -x --strip-components=1 -C <folder>
//   --wildcards 'web/*.js'
// The run ends when Chromium writes "Terminating render process for bad Mojo message", or when the time is up.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, readdirSync, openSync, closeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.NODE_PATH ?? ''}/`)('playwright');
const SECONDS = Number(process.argv[2] ?? 60);
const WEB = process.env.WEB ?? new URL('../../../web/', import.meta.url).pathname;
const num = (name, d) => Number(process.env[name] ?? d);
const C = { SAVES: num('SAVES', 60), PARTS: num('PARTS', 25), SZ: num('SZ', 4000), CHURN: num('CHURN', 0), BURN: num('BURN', 0),
  FRESH: process.env.FRESH === '1', TIMES: process.env.TIMES === '1' };
const dir = mkdtempSync(join(tmpdir(), 'vault_start_'));

const page = `<!doctype html><meta charset=utf-8><title>vault start</title><script type=module>
const C = ${JSON.stringify(C)};
const say = (t) => fetch('/log?' + encodeURIComponent(t)).catch(() => {});
window.onerror = (m) => say('error: ' + m);
window.onunhandledrejection = (e) => say('error: ' + (e.reason?.message ?? e.reason));
if (C.CHURN) {
  const ring = [];
  let at = 0;
  setInterval(() => { for (let k = 0; k < C.CHURN; k++) ring[at++ % (32 * C.CHURN)] = new Uint8Array(1 << 20); }, 0);
}
for (let k = 0; k < C.BURN; k++) new Worker('/burn.js');
const { createVault } = await import('/vault.js');
// A small file system, enough for the vault's mount (its shape is that of web/test/parts-held-check.mjs on the branch
// claude/save-parts-held).
const nodes = new Map(), dirs = new Set(['/', '/user']), no = (p) => { throw Object.assign(new Error('ENOENT ' + p), { errno: 44 }); };
const FS = { streams: [], mkdirTree: (p) => dirs.add(p), getPath: (n) => n.path, isFile: () => true, readFile: (p) => nodes.get(p).contents,
  lookupPath: (p) => (nodes.has(p) ? { node: nodes.get(p) } : dirs.has(p) ? { node: { path: p } } : no(p)),
  writeFile(p, data) { const n = nodes.get(p) ?? { path: p, stream_ops: {} }; nodes.set(p, n); Object.assign(n, { contents: data, usedBytes: data.length, mtime: Date.now() }); },
  unlink: (p) => nodes.delete(p), readdir: (d) => (d === '/user' ? [...nodes.keys()].map((p) => p.slice(6)) : no(d)), stat: (p) => (nodes.has(p) ? { mode: 1 } : no(p)) };
const vault = createVault({ FS, stable: 0 });
await vault.open();
// Stored already? The count of the vault's own records says so (a browser that is ended at once keeps this, and not
// what the page wrote elsewhere a moment before).
const d = await new Promise((ok) => { const r = indexedDB.open('cm0102-vault'); r.onsuccess = () => ok(r.result); });
const count = await new Promise((ok, bad) => { const r = d.transaction('files', 'readonly').objectStore('files').count(); r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); });
if (!count) {
  const put = (v, k) => new Promise((ok, bad) => { const t = d.transaction('files', 'readwrite'); t.objectStore('files').put(v, k); t.oncomplete = ok; t.onabort = () => bad(t.error); });
  for (let f = 0; f < C.SAVES; f++) {
    for (let i = 0; i < C.PARTS; i++) await put({ part: true, blob: new Blob([new Uint8Array(C.SZ).fill(f * 16 + i)]) }, '~part:id' + f + ':' + String(i).padStart(6, '0'));
    await put({ size: C.PARTS * C.SZ, mtime: 1, partsId: 'id' + f, parts: C.PARTS }, '/user/Made up ' + String(f).padStart(3, '0') + '.sav');
  }
  d.close();
  await say('stored: ' + C.SAVES + ' saves of ' + C.PARTS + ' parts of ' + C.SZ + ' bytes');
  await fetch('/next');
  if (!C.FRESH) location.reload();
  await new Promise(() => {});
}
d.close();
vault.active = true;
const before = performance.now();
await vault.mount();
if (C.TIMES) await say('the mount took ' + Math.round(performance.now() - before) + ' ms');
const there = FS.readdir('/user').length;
if (there !== C.SAVES) await say('the mount shows ' + there + ' of ' + C.SAVES + ' saves');
await fetch('/next?done');
if (!C.FRESH) location.reload();
await new Promise(() => {});
</script>`;

const t0 = Date.now(), at = () => `${((Date.now() - t0) / 1000).toFixed(1)} s`;
let starts = 0, stored = false;
const server = http.createServer((req, res) => {
  if (req.url.startsWith('/log?')) { console.log(`${at()}  page: ${decodeURIComponent(req.url.slice(5))}`); res.end(); return; }
  if (req.url.startsWith('/next')) { res.end(); stored = true; if (req.url.endsWith('done')) starts++; if (C.FRESH) next(); return; }
  if (req.url === '/burn.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); res.end('for (;;) {}'); return; }
  if (req.url === '/') { res.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' }); res.end(page); return; }
  try { const file = readFileSync(join(WEB, basename(req.url.split('?')[0]))); res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' }); res.end(file); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const errFile = join(dir, 'chromium.err'), outFile = join(dir, 'chromium.out');
const flags = ['--headless=new', '--no-sandbox', '--enable-logging=stderr',
  ...(process.env.STORE === 'old' ? ['--disable-field-trial-config', '--disable-features=IdbSqliteOnDiskRollout,IdbSqliteBackingStore'] : []),
  `--user-data-dir=${join(dir, 'profile')}`, `http://127.0.0.1:${server.address().port}/`];
let browser = null, over = false, hung = null, killedAt = null;
function launch() {
  const fds = [openSync(outFile, 'a'), openSync(errFile, 'a')];
  browser = spawn(chromium.executablePath(), flags, { stdio: ['ignore', ...fds] });
  fds.forEach(closeSync);
  // A start that never tells: the next browser. Not while the saves are being stored, which may take long.
  if (C.FRESH) { clearTimeout(hung); hung = setTimeout(next, stored ? 15000 : 600000); }
}
// FRESH=1: the browser that has done its one start is ended, and a new one is started on the same stored files.
function next() {
  look();
  if (over || killedAt) return;
  const old = browser;
  old.once('exit', () => {
    for (const f of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) rmSync(join(dir, 'profile', f), { force: true });
    if (!over) launch();
  });
  old.kill('SIGKILL');
}
function look() {
  const why = /Terminating render process for bad Mojo message: (.*)/.exec(readFileSync(errFile, 'utf8'))?.[1];
  if (why && !killedAt) { killedAt = at(); console.log(`${killedAt}  Chromium ended the tab after ${starts} starts: ${why}`); }
}
launch();
await new Promise((ok) => { const watch = setInterval(() => { look(); if (killedAt || Date.now() - t0 > SECONDS * 1000) { clearInterval(watch); ok(); } }, 200); });
clearTimeout(hung);
over = true;
let store = 'not seen';
try { const names = readdirSync(join(dir, 'profile', 'Default', 'IndexedDB')); store = names.some((n) => n.endsWith('.leveldb')) ? 'old store (LevelDB)' : names.length ? 'new store (SQLite)' : 'not seen'; } catch { /* no folder */ }
const what = `${Object.entries(C).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join(' ')}; ${store}; ${WEB}`;
console.log(`${at()}  vault start (${what}): the tab was ${killedAt ? `ended by Chromium at ${killedAt}` : 'not ended'}; starts counted: ${starts}`);
browser.kill('SIGKILL');
await new Promise((ok) => setTimeout(ok, 500));
server.close(); server.closeAllConnections();
rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
