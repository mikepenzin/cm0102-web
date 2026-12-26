// The vault's real code (WEB=<web folder>) at a start, again and again: createVault, open, mount (its own walk and check), then the
// read a game makes; the page loads itself again. A collection is forced at one place (GCAT=walk: when the walk's parts' keys came, before
// the check; open: before the game's open; sweep: MODE=save, see below). FRESH=1: every second load reads nothing and collects twice.
// MODE=start | startopen | save (one page: a save is written over by the vault itself, then read for the first time after a collection)
import https from 'node:https';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, openSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, basename } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.NODE_PATH ?? ''}/`)('playwright');
const E = process.env, SECONDS = Number(process.argv[2] ?? 60);
const C = { MODE: E.MODE ?? 'start', GCAT: E.GCAT ?? '', FRESH: E.FRESH === '1', SAVES: +(E.SAVES ?? 6), PARTS: +(E.PARTS ?? 25), SZ: +(E.SZ ?? 4000), SETS: +(E.SETS ?? 40), DELAY: +(E.DELAY ?? 0) };
const dir = mkdtempSync(join(tmpdir(), 'vs_'));
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=127.0.0.1', '-addext', 'subjectAltName=IP:127.0.0.1', '-keyout', join(dir, 'k'), '-out', join(dir, 'c')], { stdio: 'ignore' });
const page = `<!doctype html><meta charset=utf-8><script type=module>
const C = ${JSON.stringify(C)};
const say = (t) => fetch('/log?' + encodeURIComponent(t)).catch(() => {});
addEventListener('unhandledrejection', (e) => say('rejected: ' + (e.reason?.stack ?? e.reason)));
addEventListener('error', (e) => say('error: ' + e.message));
const api = window.crashReport; try { await api.initialize(256); } catch {}
const note = (s) => { try { api.set('step', s); } catch {} };
const { createVault } = await import('/vault.js');
const nodes = new Map(), dirs = new Set(['/', '/user']), no = (p) => { throw Object.assign(new Error('ENOENT ' + p), { errno: 44 }); };
const FS = { streams: [], mkdirTree: (p) => dirs.add(p), getPath: (n) => n.path, isFile: () => true, readFile: (p) => nodes.get(p).contents,
  lookupPath: (p) => (nodes.has(p) ? { node: nodes.get(p) } : dirs.has(p) ? { node: { path: p } } : no(p)),
  writeFile(p, data) { const n = nodes.get(p) ?? { path: p, stream_ops: {} }; nodes.set(p, n); Object.assign(n, { contents: data, usedBytes: data.length, mtime: Date.now() }); },
  unlink: (p) => nodes.delete(p), readdir: (d) => (d === '/user' ? [...nodes.keys()].filter((p) => !p.slice(6).includes('/')).map((p) => p.slice(6)) : no(d)), stat: (p) => (nodes.has(p) ? { mode: 1 } : no(p)) };
const vault = createVault({ FS, stable: 0, log: () => {} });
await vault.open();
const d = await new Promise((ok) => { const r = indexedDB.open('cm0102-vault'); r.onsuccess = () => ok(r.result); });
const put = (v, k) => new Promise((ok, bad) => { const t = d.transaction('files', 'readwrite'); t.objectStore('files').put(v, k); t.oncomplete = ok; t.onabort = () => bad(t.error); });
const count = await new Promise((ok) => { const r = d.transaction('files').objectStore('files').count(); r.onsuccess = () => ok(r.result); });
const sav = (f) => '/user/A' + f + '.sav';
const again = async () => { location.reload(); await new Promise(() => {}); };
if (!count) {
  for (let f = 0; f < C.SAVES; f++) { for (let i = 0; i < C.PARTS; i++) await put({ part: true, blob: new Blob([new Uint8Array(C.SZ).fill(f + i)]) }, '~part:id' + f + ':' + String(i).padStart(6, '0'));
    await put({ size: C.PARTS * C.SZ, mtime: 1, partsId: 'id' + f, parts: C.PARTS }, sav(f)); }
  for (let f = 0; f < C.SETS; f++) await put({ size: 100, mtime: 1, blob: new Blob([new Uint8Array(100)]) }, '/user/Databases/x/f' + String(f).padStart(3, '0') + '.dat');
  sessionStorage.n = '0'; await say('stored'); await again();
}
if (C.FRESH && sessionStorage.blank !== '1') { sessionStorage.blank = '1'; note('a load that reads nothing'); gc(); await new Promise((r) => setTimeout(r, 30)); gc(); await new Promise((r) => setTimeout(r, 30)); await again(); }
sessionStorage.blank = '0';
if (C.GCAT === 'walk') { const g = IDBObjectStore.prototype.getAllKeys; IDBObjectStore.prototype.getAllKeys = function (...a) { const r = g.apply(this, a); r.addEventListener('success', () => { gc(); const e = performance.now() + (Number(sessionStorage.n ?? 0) * 37 % 1500) / 1000; while (performance.now() < e); }); return r; }; }
note('the start: the walk and the check'); vault.active = true; if (C.GCAT === 'before') { gc(); const e = performance.now() + (Number(sessionStorage.n ?? 0) * 37 % 1500) / 1000; while (performance.now() < e); }
const m = await vault.mount();
if (m.files !== C.SAVES + C.SETS) say('mounted ' + m.files);
let n = Number(sessionStorage.n ?? 0);
const tick = async () => { sessionStorage.n = String(++n); if (n % 20 === 0 || C.MODE === 'export') await fetch('/n?' + n); };
if (C.MODE === 'startopen') { if (C.GCAT === 'open') { note('after the check: a collection'); gc(); } note('the game opens a save'); const b = await vault.blob(sav(0)); await b.slice(0, 1).arrayBuffer(); window.kept = b; await b.slice(0, 4000).arrayBuffer(); }
if (C.MODE === 'save') for (let k = 0; ; k++) {
  // As the game saves: the file is written whole, the vault stores it (its sweep walks the records), and later a reader (ledger, diary, upload) reads it.
  FS.writeFile(sav(0), new Uint8Array(4096 * 25 + k % 7).fill(k)); FS.lookupPath(sav(0)).node.vault = undefined;
  note('the vault stores a save'); await vault.persist({ force: true });
  if (C.DELAY) await new Promise((r) => setTimeout(r, C.DELAY));
  gc(); note('the first reader of a save after it was stored'); const b = await vault.blob(sav(0)); await b.slice(0, 64).arrayBuffer(); await tick(); }
if (C.MODE === 'export') { note('Download all on the move card'); const { exportFiles } = await import('/move.js'); let L = null; for (let k = 0; k < 40; k++) { L = await exportFiles(); if (L.length < C.SAVES) say('exported ' + L.length); L = null; const e = performance.now() + (k * 37 % 1500) / 1000; if (k % 2) gc(); while (performance.now() < e); } }
if (C.MODE === 'race') { const { savesInStorage } = await import('/vault.js'); for (let k = 0; ; k++) {
  // A reader is on its way (the parts asked for) as the version it reads is replaced. No collection is forced.
  FS.writeFile(sav(0), new Uint8Array(4096 * 25 + k % 7).fill(k)); FS.lookupPath(sav(0)).node.vault = undefined; await vault.persist({ force: true });
  const b0 = await vault.blob(sav(0)); await b0.slice(0, 64).arrayBuffer();
  const one = (await savesInStorage()).find((x) => x.name === 'A0.sav');
  note('a reader on its way as the save is replaced');
  FS.writeFile(sav(0), new Uint8Array(4096 * 25 + k % 5).fill(k + 1)); FS.lookupPath(sav(0)).node.vault = undefined; const p = vault.persist({ force: true });
  let over = false; p.finally(() => { over = true; }); let m = 0, good = 0;
  while (!over) { await Promise.all([one.blob().then((b) => b.slice(0, 64).arrayBuffer()).then(() => { good++; }, () => {}), new Promise((r) => setTimeout(r, k % 3))]); m++; }
  await p; if (k === 5) say('reads beside one store: ' + m + ', good ' + good); await tick(); } }
await tick(); note('done'); await again();
</script>`;
let loads = 0, killed = null, finish; const t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(1); const done = new Promise((ok) => { finish = ok; }); let body = '', port;
const server = https.createServer({ key: readFileSync(join(dir, 'k')), cert: readFileSync(join(dir, 'c')) }, (q, r) => {
  const path = q.url.split('?')[0];
  if (path === '/log') { console.log('  page:', decodeURIComponent(q.url.slice(5))); r.end(); return; }
  if (path === '/n') { loads = +q.url.slice(3); r.end(); return; }
  if (path === '/reports') { if (q.method !== 'POST') { r.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type' }); r.end(); return; } let s = ''; q.on('data', (x) => { s += x; }); q.on('end', () => { r.end(); for (const x of JSON.parse(s)) if (x.type === 'crash') { body = JSON.stringify(x.body); finish(); } }); return; }
  if (path !== '/') { const f = join(E.WEB, basename(path)); if (!existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': 'text/javascript' }); r.end(readFileSync(f)); return; }
  r.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store', 'Reporting-Endpoints': `crash-reporting="https://127.0.0.1:${port}/reports", default="https://127.0.0.1:${port}/reports"` }); r.end(page); });
await new Promise((ok) => server.listen(0, '127.0.0.1', ok)); port = server.address().port;
const err = join(dir, 'e'); const br = spawn(chromium.executablePath(), ['--headless=new', '--no-sandbox', '--enable-logging=stderr', '--js-flags=--expose-gc', '--ignore-certificate-errors', '--short-reporting-delay', ...(E.ARGS ? E.ARGS.split(' ') : []), `--user-data-dir=${join(dir, 'p')}`, `https://127.0.0.1:${port}/`], { stdio: ['ignore', 'ignore', openSync(err, 'w')] });
const look = () => { const w = /Terminating render process for bad Mojo message: (.*)/.exec(readFileSync(err, 'utf8'))?.[1]; if (w && !killed) killed = `${at()} s: ${w}`; }; const iv = setInterval(look, 200);
await Promise.race([done, new Promise((ok) => setTimeout(ok, SECONDS * 1000))]); clearInterval(iv); look();
console.log(`${E.TAG ?? E.WEB} ${C.MODE} gc=${C.GCAT} fresh=${C.FRESH}: ${killed ? 'ENDED ' + killed : 'lives'}; ${loads} done; ${body}`);
br.kill(); await new Promise((ok) => setTimeout(ok, 500)); server.closeAllConnections(); server.close(); rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); process.exit(0);
