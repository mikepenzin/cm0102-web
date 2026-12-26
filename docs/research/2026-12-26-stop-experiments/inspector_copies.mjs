// Does the test tool change what a tab holds? The first-minute measurement (claude/first-minute-memory) found that
// Playwright keeps a copy of every downloaded body inside the tab, and withdrew its numbers for a first visit. This
// asks the same of a stand-in page, with made-up bytes, in the same Chromium started two ways: by Playwright, and bare
// (the binary alone, nothing attached). The page does what the game's page does with a game file:
//   fetch     a file is fetched, read to its end and dropped
//   store     a file is fetched and stored in the browser's cache while the page reads it for the progress bar
//             (cache.put(url, r.clone()), web/loader.js oneFile)
//   fromcache the stored files are read from the browser's cache and dropped
//   later     the browser is started again on the same profile and the page reads the stored files from the
//             browser's cache, as a later visit does: nothing is downloaded in that run
// After each step the page asks for a collection (gc()) and the browser's tab processes are read from /proc (RssAnon,
// Linux), all of them together.
//
//   NODE_PATH=$(npm root -g) node inspector_copies.mjs [files] [MB of each] [Playwright|bare]
//   (default 8 files of 25 MB, both ways; under a minute. The tool keeps only bodies under a size of its own: try 40 5.)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { chromium } = createRequire(`${process.env.NODE_PATH ?? ''}/`)('playwright');

const FILES = Number(process.argv[2] ?? 8), MB = Number(process.argv[3] ?? 25);
const piece = randomBytes(1 << 20);

const PAGE = `<!doctype html><title>copies</title><script>
const q = new URLSearchParams(location.search), n = +q.get('n'), step = q.get('step');
const settle = async () => { for (let i = 0; i < 3; i++) { if (typeof gc === 'function') gc(); await new Promise((ok) => setTimeout(ok, 700)); } };
const mark = async (name) => { await settle(); await fetch('/mark?name=' + name); };
(async () => {
  await mark('start');
  if (step === 'fetch') { for (let i = 0; i < n; i++) await (await fetch('/big?i=' + i)).arrayBuffer(); await mark('after'); }
  if (step === 'store') {
    const cache = await caches.open('files');
    for (let i = 0; i < n; i++) { const r = await fetch('/big?i=' + i); const put = cache.put('/big?i=' + i, r.clone()); const rd = r.body.getReader(); while (!(await rd.read()).done); await put; }
    await mark('after');
    for (let i = 0; i < n; i++) await (await cache.match('/big?i=' + i)).arrayBuffer();
    await mark('fromcache');
  }
  if (step === 'later') {
    const cache = await caches.open('files');
    for (let i = 0; i < n; i++) await (await cache.match('/big?i=' + i)).arrayBuffer();
    await mark('after');
  }
  await fetch('/done');
})();
</script>`;

const parent = (pid) => { try { return Number(readFileSync(`/proc/${pid}/stat`, 'utf8').replace(/^.*\) /, '').split(' ')[1]); } catch { return 0; } };
// Every renderer process under the browser whose command line has the marker, together: a browser keeps more than one
// (a spare one too), and which of them is the page's cannot be told from outside. At the start mark each one's size is
// kept and its highest point reset (clear_refs, which needs root); `rise` is then the most that any of them went over
// its own start (all it maps, VmHWM over VmRSS). A step that fetches 200 MB must show a rise: it proves that the
// page's process is among those read.
function tabMB(marker) {
  let sum = 0; const seen = [];
  for (const pid of readdirSync('/proc').filter((d) => /^\d+$/.test(d))) {
    try {
      if (!readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes('--type=renderer')) continue;
      let mine = false;
      for (let p = Number(pid), k = 0; p > 1 && k < 6 && !mine; p = parent(p), k++) mine = readFileSync(`/proc/${p}/cmdline`, 'utf8').includes(marker);
      if (!mine) continue;
      const status = readFileSync(`/proc/${pid}/status`, 'utf8'), mb = (what) => Number(new RegExp(`${what}:\\s+(\\d+)`).exec(status)?.[1] ?? 0) / 1024;
      sum += mb('RssAnon'); seen.push({ pid, all: mb('VmRSS'), peak: mb('VmHWM') });
    } catch { /* gone */ }
  }
  if (first) {
    first = false; atStart = new Map(seen.map((x) => [x.pid, x.all]));
    for (const x of seen) { try { writeFileSync(`/proc/${x.pid}/clear_refs`, '5'); } catch { /* not root: the rise is then from the process's start */ } }
  }
  rise = Math.round(Math.max(0, ...seen.map((x) => x.peak - (atStart.get(x.pid) ?? 0))));
  count = seen.length;
  return Math.round(sum);
}

let marker = '', marks = {}, first = true, atStart = new Map(), rise = 0, count = 0, done = () => {};
const server = createServer((q, r) => {
  const url = new URL(q.url, 'http://x');
  if (url.pathname === '/big') {
    r.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': MB << 20 });
    let left = MB; const more = () => { while (left > 0) { left--; if (!r.write(piece)) return r.once('drain', more); } r.end(); }; more();
  } else if (url.pathname === '/mark') { marks[url.searchParams.get('name')] = tabMB(marker); r.end('ok'); }
  else if (url.pathname === '/done') { r.end('ok'); done(); }
  else { r.writeHead(200, { 'content-type': 'text/html' }); r.end(PAGE); }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`;
const ARGS = ['--js-flags=--expose-gc', '--no-sandbox'];

async function run(how, step, dir = mkdtempSync(join(tmpdir(), 'copies-')), keep = false) {
  marker = dir; marks = {}; first = true;
  const ended = new Promise((ok) => { done = ok; });
  const url = `${base}/?step=${step}&n=${FILES}`;
  let stop;
  if (how === 'Playwright') {
    const ctx = await chromium.launchPersistentContext(dir, { args: ARGS });
    await (ctx.pages()[0] ?? await ctx.newPage()).goto(url);
    stop = () => ctx.close();
  } else {
    const child = spawn(chromium.executablePath(), ['--headless=new', `--user-data-dir=${dir}`, ...ARGS, url], { stdio: 'ignore' });
    stop = () => new Promise((ok) => { child.once('exit', ok); child.kill('SIGTERM'); });
  }
  await Promise.race([ended, new Promise((ok) => setTimeout(ok, 90000))]);
  await stop();
  if (keep) return dir;
  try { rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 400 }); } catch { /* the browser was still closing: a temp folder stays */ }
  // A start of 0 MB would mean that the tab's process was not found: then the line says so and is no measurement.
  const more = (name) => (marks[name] === undefined || !marks.start ? 'no answer' : `+${marks[name] - marks.start} MB`);
  const from = ` (${count} tab processes, ${marks.start ?? 'not found'} MB together at the start; on the way one of them rose by ${rise} MB)`;
  if (step === 'later') return `a later visit, read from the cache and dropped: ${more('after')}${from}`;
  return (step === 'fetch' ? `fetched and dropped: ${more('after')}` : `stored in the cache: ${more('after')}; then read from the cache and dropped: ${more('fromcache')}`) + from;
}

console.log(`${FILES} files of ${MB} MB (${FILES * MB} MB together). What the browser's tab processes hold more than at the start, after a collection:`);
try {
  for (const how of process.argv[4] ? [process.argv[4]] : ['Playwright', 'bare']) {
    for (const step of ['fetch', 'store']) console.log(`  ${how.padEnd(10)} ${await run(how, step)}`);
    console.log(`  ${how.padEnd(10)} ${await run(how, 'later', await run(how, 'store', undefined, true))}`);
  }
} finally { server.closeAllConnections(); server.close(); }
process.exit(0);
