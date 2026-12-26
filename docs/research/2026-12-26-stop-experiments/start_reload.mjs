// Can the vault's own start end the tab, with no other reader of a save?
//
// docs/research/2026-12-26-stop-experiments.md, section 3. One of the week's crash reports without a reason ended while
// the vault listed and probed its files, before the engine ran; two more within five seconds of the engine's start.
// This page does at each load what the live site's vault does at each start (web/vault.js at 2ded988b: records,
// dropUnnamedParts, mount with probe and blobOf, then openForGame), on made-up bytes: nothing of the game.
//
//   NODE_PATH=$(npm root -g) node start_reload.mjs [seconds, 60] [start | startopen | stay | stayopen]
//
//   start      a walk over every record with a cursor, the parts' keys, then for each file its record and the first
//              byte of its Blob (a save: its parts read and joined); then the page loads itself again
//   startopen  the same, and then one save opened as the game opens it (its record, its parts joined again, that Blob
//              kept, its first piece read); then the page loads itself again
//   stay       as start, again and again in one page that is never loaded again
//   stayopen   as startopen, again and again in one page
//
// Environment: SAVES (6 saves), PARTS (25 parts each), SZ (4000 bytes a part), SMALL (40 files stored whole),
// PAUSE (ms before the next load or round, 0), GC=1 (a forced collection after the probes; with BLANK=gc the only
// runs with --expose-gc; GCAT=walk forces it after the walk and before the probes instead, GCAT=each before each
// file's probe, GCAT=open after the game's open, so that the page leaves a kept Blob whose parts' handles are
// collected, as a game that ran for a while does),
// ALLOC (MB of arrays made after the probes, as an engine that starts would, 0), GAP (ms between that and the game's
// open, 0), FIRST=1 (the saves' names sort before the other files', so a save is the first file probed after the walk),
// ARGS (flags for Chromium). Four more, to see what protects: KEEPJOIN=1 (the page keeps the probe's joined Blob of the
// save that the game opens), DROP=1 (it lets go of the game's kept Blob before the collection), HOLD=1 (it keeps every
// handle to a part that it ever got, for the page's whole life), NOJOIN=1 (it never joins and never slices a stored
// Blob: it reads a part or a whole file through its own handle; NOJOIN=probe: only the probe does so, the game's open
// joins). OPEN=files: the game opens the files stored whole instead of a save (a data set's files: each one's record,
// then slices of its Blob, with no join). OPEN=slices: the same files fetched in one request, as a save's parts are,
// and a slice made of each at once (as many references in one instant as a join has). OPEN=streams: the same, but the
// first piece of each is read through the Blob's own stream, with no slice.
// Whose earlier read is it? WALK=keys: the walk asks for the keys only, so the start's own walk fetches no Blob.
// WALK=files: the walk fetches the files' records and not the parts'. BLANK=1: every second load reads nothing and
// collects twice (without GC=1: it waits 1.5 s while CHURN makes garbage), so the page before leaves no handle behind.
// BLANK=gc: that load collects twice by force although GC=1 is not set, so the loads that read force nothing.
// Without a forced collection: CHURN=n makes n arrays of 1 MB at every tick of a timer and lets them go 32 ticks later,
// as a page that is loading makes garbage, so that the browser collects by itself. TRACEGC=1 counts those collections
// (V8's --trace-gc, its "Mark-Compact" lines).
// SKIP0=1: the check leaves out the save that the game then opens, so that nothing has read that save's parts before.
// FRESH=1: one start in each browser's life: after it the script ends the browser and starts a new one on the same
// stored files, so nothing of an earlier page or process is left (loads counted: the starts that were done; TRACEGC's
// count is not complete there, because a browser that is ended does not write out what it had counted).
// STORE=old: the storage format that Chromium's code gives by default (LevelDB: each stored Blob a file of its own).
// Without it Playwright's Chromium 159 gives a new profile the newer format (SQLite). The last line names the store
// that the browser really made. ERRLOG=<file>: Chromium's own log is kept there.
// It prints how many loads were done, what Chromium said when it ended the tab, and Chrome's crash report with the step
// the page had noted, and during the check the number of the file being checked (crash_report_note.mjs). It needs
// openssl, as that script does. The site's own vault code through a start: vault_start.mjs.
import https from 'node:https';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, readdirSync, openSync, closeSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(`${process.env.NODE_PATH ?? ''}/`)('playwright');
const SECONDS = Number(process.argv[2] ?? 60);
const MODE = ['start', 'startopen', 'stay', 'stayopen'].includes(process.argv[3]) ? process.argv[3] : 'start';
const num = (name, d) => Number(process.env[name] ?? d);
const C = { MODE, SAVES: num('SAVES', 6), PARTS: num('PARTS', 25), SZ: num('SZ', 4000), SMALL: num('SMALL', 40), PAUSE: num('PAUSE', 0),
  GC: process.env.GC === '1', GCAT: process.env.GC === '1' ? (process.env.GCAT ?? 'probe') : '', ALLOC: num('ALLOC', 0), GAP: num('GAP', 0), FIRST: process.env.FIRST === '1',
  KEEPJOIN: process.env.KEEPJOIN === '1', DROP: process.env.DROP === '1', HOLD: process.env.HOLD === '1', NOJOIN: process.env.NOJOIN === '1' ? 'all' : process.env.NOJOIN === 'probe' ? 'probe' : '', OPEN: ['files', 'slices', 'streams'].includes(process.env.OPEN) ? process.env.OPEN : '',
  WALK: ['keys', 'files'].includes(process.env.WALK) ? process.env.WALK : '', BLANK: ['1', 'gc'].includes(process.env.BLANK) ? process.env.BLANK : '', CHURN: num('CHURN', 0), FRESH: process.env.FRESH === '1', SKIP0: process.env.SKIP0 === '1' };
const TRACEGC = process.env.TRACEGC === '1';
const dir = mkdtempSync(join(tmpdir(), 'start_reload_'));
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=127.0.0.1',
  '-addext', 'subjectAltName=IP:127.0.0.1', '-keyout', join(dir, 'key.pem'), '-out', join(dir, 'cert.pem')], { stdio: 'ignore' });

const page = `<!doctype html><meta charset=utf-8><script type=module>
const C = ${JSON.stringify(C)};
const say = (t) => fetch('/log?' + encodeURIComponent(t)).catch(() => {});
const api = window.crashReport;
if (api) { try { await api.initialize(256); } catch {} }
const note = (step) => { try { api?.set('step', step); } catch {} };
const PART = '~part:';
const partKey = (id, i) => PART + id + ':' + String(i).padStart(6, '0');
const done = (r) => new Promise((ok, bad) => { r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); });
const db = await new Promise((ok) => { const o = indexedDB.open('vault'); o.onupgradeneeded = () => o.result.createObjectStore('files'); o.onsuccess = () => ok(o.result); });
const request = (mode, ask) => ask(db.transaction(['files'], mode).objectStore('files'));
const put = (key, value) => request('readwrite', (s) => new Promise((ok, bad) => { s.put(value, key); s.transaction.oncomplete = () => ok(); s.transaction.onabort = () => bad(s.transaction.error); }));
const get = (key) => request('readonly', (s) => done(s.get(key)));
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const saveKey = (f) => '/user/' + (C.FIRST ? 'a-' : '') + 'save' + f + '.sav';
const fileKey = (f) => '/user/file' + String(f).padStart(3, '0') + '.dat';
if (!(await request('readonly', (s) => done(s.count())))) {
  for (let f = 0; f < C.SAVES; f++) {
    for (let i = 0; i < C.PARTS; i++) await put(partKey('id' + f, i), { blob: new Blob([new Uint8Array(C.SZ).fill(f * 16 + i)]) });
    await put(saveKey(f), { size: C.PARTS * C.SZ, mtime: Date.now(), partsId: 'id' + f, parts: C.PARTS });
  }
  for (let f = 0; f < C.SMALL; f++) await put(fileKey(f), { size: 100, mtime: Date.now(), blob: new Blob([new Uint8Array(100)]) });
  await say('stored: ' + C.SAVES + ' saves of ' + C.PARTS + ' parts of ' + C.SZ + ' bytes, ' + C.SMALL + ' files stored whole; crashReport ' + (api ? 'there' : 'not there'));
  sessionStorage.n = '0';
  if (C.FRESH) await fetch('/next'); else location.reload();
  await new Promise(() => {});
}
// As web/vault.js: records, blobOf, probe.
const records = () => request('readonly', (s) => new Promise((ok, bad) => {
  const out = [];
  const c = C.WALK === 'keys' ? s.openKeyCursor() : C.WALK === 'files' ? s.openCursor(IDBKeyRange.upperBound(PART, true)) : s.openCursor();
  c.onsuccess = () => {
    const cur = c.result;
    if (!cur) { ok(out); return; }
    if (!(typeof cur.key === 'string' && cur.key.startsWith(PART))) out.push(C.WALK === 'keys' ? { key: cur.key } : { key: cur.key, size: cur.value.size, mtime: cur.value.mtime, partsId: cur.value.partsId ?? null });
    cur.continue();
  };
  c.onerror = () => bad(c.error);
}));
const held = [];
async function partsOf(rec) {
  const parts = await request('readonly', (s) => done(s.getAll(IDBKeyRange.bound(partKey(rec.partsId, 0), partKey(rec.partsId, rec.parts - 1)))));
  if (C.HOLD) held.push(parts);
  return parts;
}
async function blobOf(rec) {
  if (rec.blob) return rec.blob;
  return new Blob((await partsOf(rec)).map((x) => x.blob));
}
const probe = async (rec, key) => {
  if (C.NOJOIN) { await (rec.blob ?? (await partsOf(rec))[0].blob).arrayBuffer(); return; }
  const blob = await blobOf(rec);
  if (C.KEEPJOIN && key === saveKey(0)) window.joined = blob;
  await blob.slice(0, 1).arrayBuffer();
};
async function start() {
  note('the walk over the records');
  const all = await records();
  await request('readonly', (s) => done(s.getAllKeys(IDBKeyRange.bound(PART, PART + '\\uffff'))));
  if (C.GCAT === 'walk') gc();
  note('the probe of each file');
  let k = 0;
  for (const r of all) {
    if (C.SKIP0 && r.key === saveKey(0)) continue;   // nothing reads this save's parts before the game opens it
    if (C.GCAT === 'each') gc();
    try { api?.set('file', String(k++)); } catch {}
    const rec = await get(r.key);
    await probe(rec, r.key);
  }
  try { api?.delete('file'); } catch {}
  if (C.DROP) window.kept = null;
  if (C.GCAT === 'probe') { note('after the probe: a collection'); gc(); }
  if (C.ALLOC) { note('after the probe: arrays are made'); const keep = []; for (let i = 0; i < C.ALLOC; i++) keep.push(new Uint8Array(1 << 20).fill(1)); window.arrays = keep; }
  if (C.MODE.endsWith('open')) {
    if (C.GAP) await sleep(C.GAP);
    note(C.OPEN ? 'the game opens files stored whole' : 'the game opens a save');
    if (C.OPEN === 'slices' || C.OPEN === 'streams') {
      const recs = await request('readonly', (s) => done(s.getAll(IDBKeyRange.bound(fileKey(0), fileKey(C.SMALL - 1)))));
      window.kept = recs;
      if (C.OPEN === 'slices') await Promise.all(recs.map((r) => r.blob.slice(0, 1).arrayBuffer()));
      else await Promise.all(recs.map(async (r) => { const reader = r.blob.stream().getReader(); await reader.read(); await reader.cancel(); }));
    } else if (C.OPEN === 'files') {
      window.kept = [];
      for (let f = 0; f < C.SMALL; f++) {
        const blob = (await get(fileKey(f))).blob;
        await blob.slice(0, 1).arrayBuffer();
        window.kept.push(blob);
        await blob.slice(0, blob.size).arrayBuffer();
      }
    } else if (C.NOJOIN === 'all') {
      const parts = await partsOf(await get(saveKey(0)));
      window.kept = parts;
      await parts[0].blob.arrayBuffer();
    } else {
      const blob = await blobOf(await get(saveKey(0)));
      await blob.slice(0, 1).arrayBuffer();
      window.kept = blob;
      await blob.slice(0, Math.min(4 << 20, blob.size)).arrayBuffer();
    }
    if (C.GCAT === 'open') { note('after the open: a collection'); gc(); }
  }
  note('the start is done');
}
let n = Number(sessionStorage.n ?? 0);
if (C.CHURN) {
  const ring = [];
  let at = 0;
  setInterval(() => { for (let k = 0; k < C.CHURN; k++) ring[at++ % (32 * C.CHURN)] = new Uint8Array(1 << 20); }, 0);
}
if (C.BLANK && sessionStorage.blank !== '1') {
  sessionStorage.blank = '1';
  note('a load that reads nothing');
  if (C.GC || C.BLANK === 'gc') { gc(); await sleep(30); gc(); await sleep(30); } else await sleep(1500);   // else CHURN makes the browser collect
  location.reload();
  await new Promise(() => {});
}
sessionStorage.blank = '0';
if (C.FRESH) {   // one start in this browser's life: the script ends the browser and starts a new one
  await start();
  await fetch('/next?done');
  await new Promise(() => {});
}
for (;;) {
  await start();
  sessionStorage.n = String(++n);
  if (n % 20 === 0) await fetch('/n?' + n);
  if (C.PAUSE) await sleep(C.PAUSE);
  if (C.MODE.startsWith('start')) { location.reload(); await new Promise(() => {}); }
}
</script>`;

const t0 = Date.now(), at = () => `${((Date.now() - t0) / 1000).toFixed(1)} s`;
let loads = 0, port = 0, finish;
const done = new Promise((ok) => { finish = ok; });
const reports = [];
const server = https.createServer({ key: readFileSync(join(dir, 'key.pem')), cert: readFileSync(join(dir, 'cert.pem')) }, (req, res) => {
  if (req.url.startsWith('/log?')) { console.log(`${at()}  page: ${decodeURIComponent(req.url.slice(5))}`); res.end(); return; }
  if (req.url.startsWith('/n?')) { loads = Number(req.url.slice(3)); res.end(); return; }
  if (req.url.startsWith('/next')) { res.end(); if (req.url.endsWith('done')) loads++; next(); return; }
  if (req.url === '/reports' && req.method === 'POST') {
    let text = '';
    req.on('data', (d) => { text += d; });
    req.on('end', () => {
      res.end();
      for (const r of JSON.parse(text)) { reports.push(r); if (r.type === 'crash') console.log(`${at()}  Chrome's crash report: body ${JSON.stringify(r.body)}`); }
      if (reports.some((r) => r.type === 'crash')) finish('a crash report came');
    });
    return;
  }
  if (req.url === '/reports') { res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type' }); res.end(); return; }
  res.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store',
    'Reporting-Endpoints': `crash-reporting="https://127.0.0.1:${port}/reports", default="https://127.0.0.1:${port}/reports"` });
  res.end(page);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
port = server.address().port;

const errFile = join(dir, 'chromium.err'), outFile = join(dir, 'chromium.out');
const jsFlags = [C.GC || C.BLANK === 'gc' ? '--expose-gc' : '', TRACEGC ? '--trace-gc' : ''].filter(Boolean).join(' ');
const OLD_STORE = process.env.STORE === 'old';
const flags = ['--headless=new', '--no-sandbox', '--enable-logging=stderr', ...(jsFlags ? [`--js-flags=${jsFlags}`] : []),
  '--ignore-certificate-errors', '--short-reporting-delay', ...(process.env.ARGS ? process.env.ARGS.split(/\s+/) : []),
  ...(OLD_STORE ? ['--disable-field-trial-config', '--disable-features=IdbSqliteOnDiskRollout,IdbSqliteBackingStore'] : []),
  `--user-data-dir=${join(dir, 'profile')}`, `https://127.0.0.1:${port}/`];
let browser = null, over = false, hung = null;
function launch() {
  const fds = [openSync(outFile, 'a'), openSync(errFile, 'a')];
  browser = spawn(chromium.executablePath(), flags, { stdio: ['ignore', ...fds] });
  fds.forEach(closeSync);
  if (C.FRESH) { clearTimeout(hung); hung = setTimeout(next, 15000); }   // a start that never tells: the next browser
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
let killedAt = null;
function look() {
  const why = /Terminating render process for bad Mojo message: (.*)/.exec(readFileSync(errFile, 'utf8'))?.[1];
  if (why && !killedAt) { killedAt = at(); console.log(`${killedAt}  Chromium ended the tab after ${loads} or more ${MODE.startsWith('start') ? 'loads' : 'rounds'}: ${why}`); }
}
launch();
const watch = setInterval(look, 200);
const how = await Promise.race([done, new Promise((ok) => setTimeout(() => ok('time is up'), SECONDS * 1000))]);
clearInterval(watch);
clearTimeout(hung);
look();
over = true;
// Which storage format the browser really made: the older one keeps a folder that ends in .leveldb.
let store = 'not seen';
try { const names = readdirSync(join(dir, 'profile', 'Default', 'IndexedDB')); store = names.some((n) => n.endsWith('.leveldb')) ? 'old store (LevelDB)' : names.length ? 'new store (SQLite)' : 'not seen'; } catch { /* no folder */ }
const what = `${Object.entries(C).filter(([k, v]) => k !== 'MODE' && v).map(([k, v]) => `${k}=${v}`).join(' ')}; ${store}`;
if (TRACEGC) console.log(`${at()}  collections of the whole heap that V8 noted: ${(`${readFileSync(outFile, 'utf8')}\n${readFileSync(errFile, 'utf8')}`.match(/Mark-Compact/g) ?? []).length}`);
console.log(`${at()}  ${MODE} (${what}): ${how}; the tab was ${killedAt ? `ended by Chromium at ${killedAt}` : 'not ended'}; ${MODE.startsWith('start') ? 'loads' : 'rounds'} counted: ${loads}`);
browser.kill();
await new Promise((ok) => setTimeout(ok, 500));
if (process.env.ERRLOG) copyFileSync(errFile, process.env.ERRLOG);   // Chromium's own log, kept for a look
server.close(); server.closeAllConnections();
rmSync(dir, { recursive: true, force: true });
