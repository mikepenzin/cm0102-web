// Does Chrome's crash report say what the page was doing when Chromium ended its tab?
//
// Yesterday's solution 5 (docs/research/2026-12-25-sudden-stops-causes.md, section 9) proposed window.crashReport, "not
// tried in 159". This tries it, with a kill that can be made at will: the join of stored parts
// (docs/research/2026-12-26-stop-experiments.md, section 3; the loop is that of blob_join.mjs on
// claude/first-minute-memory, mode usnf). Nothing of the game: ten parts of made-up bytes.
//
//   NODE_PATH=$(npm root -g) node crash_report_note.mjs [seconds, 75] [join | heap]
//
// join (the default): Chromium ends the tab itself. heap: the tab dies by itself, its JavaScript heap full (the heap is
// kept at 64 MB for this, so the run is light).
//
// ARGS="--flag ..." adds flags to Chromium, for example --disable-field-trial-config (Playwright's Chromium switches
// Chrome's test features on by itself).
// It needs openssl (a certificate for 127.0.0.1, made in a temporary folder and removed: Chrome sends reports to https only).
// It prints whether window.crashReport is there, when the tab was ended, and the crash report as Chrome sent it.
import https from 'node:https';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, openSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(`${process.env.NODE_PATH ?? ''}/`)('playwright');
const SECONDS = Number(process.argv[2] ?? 75), HOW = process.argv[3] === 'heap' ? 'heap' : 'join';
const dir = mkdtempSync(join(tmpdir(), 'crash_note_'));
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=127.0.0.1',
  '-addext', 'subjectAltName=IP:127.0.0.1', '-keyout', join(dir, 'key.pem'), '-out', join(dir, 'cert.pem')], { stdio: 'ignore' });

// The page: what a page of ours would do (a note before each risky step), then the loop that makes Chromium end the tab.
const page = `<!doctype html><meta charset=utf-8><script type=module>
const HOW = '${HOW}';
const say = (t) => fetch('/log?' + encodeURIComponent(t)).catch(() => {});
const api = window.crashReport;
await say('window.crashReport: ' + (api ? 'there (' + Object.getOwnPropertyNames(Object.getPrototypeOf(api)).filter((n) => n !== 'constructor').join(', ') + ')' : 'not there'));
const note = (key, value) => { try { api?.set(key, value); } catch (e) { say('set failed: ' + e); } };
if (api) { try { await api.initialize(1024); note('visit', 'made-up-visit-id'); note('step', 'starting'); await say('initialized, two notes set'); } catch (e) { await say('initialize failed: ' + e); } }
if (HOW === 'heap') { note('step', 'filling the heap'); await say('filling the heap'); const all = []; for (;;) all.push(new Array(100000).fill(Math.random())); }
const db = await new Promise((ok) => { const o = indexedDB.open('v'); o.onupgradeneeded = () => o.result.createObjectStore('s'); o.onsuccess = () => ok(o.result); });
const put = (value, key) => new Promise((ok, no) => { const t = db.transaction('s', 'readwrite'); t.objectStore('s').put(value, key); t.oncomplete = ok; t.onabort = () => no(t.error); });
const all = () => new Promise((ok, no) => { const r = db.transaction('s', 'readonly').objectStore('s').getAll(IDBKeyRange.bound('p:', 'p:z')); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
for (let i = 0; i < 10; i++) await put({ blob: new Blob([new Uint8Array(4000).fill(i)]) }, 'p:' + String(i).padStart(6, '0'));
for (let i = 0; i < 2; i++) new Worker(URL.createObjectURL(new Blob(['setInterval(() => { for (let i = 0; i < 8; i++) new Blob(["x"]); }, 4)'])));
const spin = (us) => { const end = performance.now() + us / 1000; while (performance.now() < end); };
let older = new Blob((await all()).map((x) => x.blob)); await older.slice(0, 10).arrayBuffer();
note('step', 'joining the parts of a stored save');
for (let k = 0; ; k++) {
  if (k % 10 === 0) note('round', String(k));
  const read = all(); spin(300 + (k * 37) % 1500); gc();
  const joined = new Blob((await read).map((x) => x.blob)); await joined.slice(0, 4096).arrayBuffer(); older = joined;
  if (k % 10 === 9) fetch('/round?' + (k + 1));
}
</script>`;

const t0 = Date.now(), at = () => `${((Date.now() - t0) / 1000).toFixed(1)} s`;
let rounds = 0, port = 0, finish;
const done = new Promise((ok) => { finish = ok; });
const reports = [];
const server = https.createServer({ key: readFileSync(join(dir, 'key.pem')), cert: readFileSync(join(dir, 'cert.pem')) }, (req, res) => {
  if (req.url.startsWith('/log?')) { console.log(`${at()}  page: ${decodeURIComponent(req.url.slice(5))}`); res.end(); return; }
  if (req.url.startsWith('/round?')) { rounds = Number(req.url.slice(7)); res.end(); return; }
  if (req.url === '/reports' && req.method === 'POST') {
    let text = '';
    req.on('data', (d) => { text += d; });
    req.on('end', () => {
      res.end();
      for (const r of JSON.parse(text)) { reports.push(r); console.log(`${at()}  a report of type "${r.type}": body ${JSON.stringify(r.body)}`); }
      if (reports.some((r) => r.type === 'crash')) finish('a crash report came');
    });
    return;
  }
  if (req.url === '/reports') { res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type' }); res.end(); return; }
  res.writeHead(200, { 'content-type': 'text/html', 'Reporting-Endpoints': `crash-reporting="https://127.0.0.1:${port}/reports", default="https://127.0.0.1:${port}/reports"` });
  res.end(page);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
port = server.address().port;

const errFile = join(dir, 'chromium.err');
const browser = spawn(chromium.executablePath(), ['--headless=new', '--no-sandbox', '--enable-logging=stderr', `--js-flags=--expose-gc${HOW === 'heap' ? ' --max-old-space-size=64' : ''}`,
  '--ignore-certificate-errors', '--short-reporting-delay', ...(process.env.ARGS ? process.env.ARGS.split(/\s+/) : []),
  `--user-data-dir=${join(dir, 'profile')}`, `https://127.0.0.1:${port}/`],
  { stdio: ['ignore', 'ignore', openSync(errFile, 'w')] });
let killedAt = null;
const watch = setInterval(() => {
  const why = /Terminating render process for bad Mojo message: (.*)/.exec(readFileSync(errFile, 'utf8'))?.[1];
  if (why && !killedAt) { killedAt = at(); console.log(`${killedAt}  Chromium ended the tab after ${rounds} or more reads: ${why}`); }
}, 200);
const how = await Promise.race([done, new Promise((ok) => setTimeout(() => ok('time is up'), SECONDS * 1000))]);
clearInterval(watch);
console.log(`${at()}  ${how}; ${HOW === 'heap' ? 'the tab filled its heap' : `the tab was ${killedAt ? `ended by Chromium at ${killedAt}` : 'not ended'}`}; reports of type crash: ${reports.filter((r) => r.type === 'crash').length}`);
if (HOW === 'heap') console.log((readFileSync(errFile, 'utf8').match(/.*(out of memory|OOM|heap limit).*/gi) ?? []).slice(0, 2).join('\n').slice(0, 400));
browser.kill();
await new Promise((ok) => setTimeout(ok, 500));
server.close(); server.closeAllConnections();
rmSync(dir, { recursive: true, force: true });
