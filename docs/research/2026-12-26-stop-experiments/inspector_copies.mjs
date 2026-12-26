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
// After each step the page asks for a collection (gc()) and the tab's process is read from /proc (RssAnon, Linux).
//
//   NODE_PATH=$(npm root -g) node inspector_copies.mjs [files] [MB of each] [Playwright|bare]
//   (default 8 files of 25 MB, both ways; about 40 s. The tool keeps only bodies under a size of its own: try 40 5.)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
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
function tabMB(marker) {                      // the largest renderer under the browser whose command line has the marker
  let most = 0;
  for (const pid of readdirSync('/proc').filter((d) => /^\d+$/.test(d))) {
    try {
      if (!readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes('--type=renderer')) continue;
      let mine = false;
      for (let p = Number(pid), k = 0; p > 1 && k < 6 && !mine; p = parent(p), k++) mine = readFileSync(`/proc/${p}/cmdline`, 'utf8').includes(marker);
      if (mine) most = Math.max(most, Number(/RssAnon:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))?.[1] ?? 0) / 1024);
    } catch { /* gone */ }
  }
  return Math.round(most);
}

let marker = '', marks = {}, done = () => {};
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
  marker = dir; marks = {};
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
  const more = (name) => (marks[name] === undefined ? 'no answer' : `+${marks[name] - marks.start} MB`);
  if (step === 'later') return `a later visit, read from the cache and dropped: ${more('after')}`;
  return step === 'fetch' ? `fetched and dropped: ${more('after')}` : `stored in the cache: ${more('after')}; then read from the cache and dropped: ${more('fromcache')}`;
}

console.log(`${FILES} files of ${MB} MB (${FILES * MB} MB together). What the tab's process holds more than at its start, after a collection:`);
try {
  for (const how of process.argv[4] ? [process.argv[4]] : ['Playwright', 'bare']) {
    for (const step of ['fetch', 'store']) console.log(`  ${how.padEnd(10)} ${await run(how, step)}`);
    console.log(`  ${how.padEnd(10)} ${await run(how, 'later', await run(how, 'store', undefined, true))}`);
  }
} finally { server.closeAllConnections(); server.close(); }
process.exit(0);
