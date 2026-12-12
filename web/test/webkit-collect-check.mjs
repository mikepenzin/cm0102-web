// The engine's memory refused after reloads, in WebKit, and the page's answer (docs/web-port/ios-reload-memory.md):
// vault.js makeEngine with memcheck.js nudgeCollection, against making the engine once, as before. No game files:
// the "engine" is a WebAssembly module of nothing but a memory of the engine's size.
//
//   PLAYWRIGHT_BROWSERS_PATH=<folder with webkit> NODE_PATH=$(npm root -g) node web/test/webkit-collect-check.mjs
//        [--loads n] [--runs n] [--cage GB]
//
// As an iPhone or iPad: no "fast memory" (JSC_useWasmFastMemory=0), and 16 GB of address space for memories (--cage):
// a second window of the same process holds the rest of this WebKit's 64 GB. A test page makes the memory and is loaded
// again, n times (--loads, default 60), in --runs fresh browsers (default 3), for an engine of 1,920 MB (0.8.1) and of
// 896 MB (the compact layout): once as before (one try), once with the page's code. WebKit's collector runs when it
// likes, so the runs differ: the check tells each one, and passes when no load with the page's code was refused.
// Needs Playwright with WebKit; in no CI.
import { createRequire } from 'node:module';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.DEBUG = 'pw:browser';                        // the browser's own lines (WebKit's count of memory): read, not shown
const require = createRequire(`${process.env.NODE_PATH ?? ''}/`);
const { webkit } = require('playwright');
const WEB = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const value = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const loads = Number(value('--loads', 60)), runs = Number(value('--runs', 3)), cage = Number(value('--cage', 16));
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
const MB = 1048576;

let count = 0;
const errWrite = process.stderr.write.bind(process.stderr);
process.stderr.write = (chunk, ...rest) => {
  const text = String(chunk);
  if (!/pw:browser/.test(text)) return errWrite(chunk, ...rest);
  for (const line of text.split('\n')) { const m = /physical: .*bytes = (\d+)\//.exec(line); if (m) count = Number(m[1]); }
  return true;
};

// A module of one exported memory: `pages` at its start, 65536 at most (the engine's -sMAXIMUM_MEMORY=4GB).
const leb = (n) => { const out = []; do { let b = n & 127; n >>>= 7; if (n) b |= 128; out.push(b); } while (n); return out; };
const wasm = (pages) => {
  const memory = [1, 1, ...leb(pages), ...leb(65536)], exported = [1, 6, ...Buffer.from('memory'), 2, 0];
  return Buffer.from([0, 97, 115, 109, 1, 0, 0, 0, 5, memory.length, ...memory, 7, exported.length, ...exported]);
};
const PAGE = `<!doctype html><meta charset="utf-8"><script type="module">
  import { makeEngine } from '/vault.js';
  const q = new URLSearchParams(location.search), url = '/engine.wasm?pages=' + q.get('pages');
  window.lines = [];
  try {
    const made = q.get('mode') === 'before' ? await WebAssembly.instantiateStreaming(fetch(url), {})
      : await makeEngine(url, {}, { log: (l) => window.lines.push(l) });
    window.memory = made.instance.exports.memory;
    new Uint8Array(window.memory.buffer)[5] = 1;
  } catch (e) { window.refused = String(e?.message ?? e); }
  window.done = true;
</script>`;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/engine.wasm') { res.writeHead(200, { 'Content-Type': 'application/wasm' }); res.end(wasm(Number(url.searchParams.get('pages')))); return; }
  if (url.pathname === '/vault.js' || url.pathname === '/memcheck.js') { res.writeHead(200, { 'Content-Type': 'text/javascript' }); res.end(readFileSync(join(WEB, url.pathname))); return; }
  res.writeHead(200, { 'Content-Type': 'text/html' });
  res.end(url.pathname === '/hold' ? 'the holder' : PAGE);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

for (const [name, pages] of [['1,920 MB (0.8.1)', 30720], ['896 MB (the compact layout)', 14336]]) {
  for (const mode of ['before', 'page']) {
    const told = [];
    let refusedRuns = 0;
    for (let run = 0; run < runs; run++) {
      const browser = await webkit.launch({ env: { ...process.env, JSC_logWasmMemory: '1', JSC_useWasmFastMemory: '0' } });
      try {
        const ctx = await browser.newContext();
        const p = await ctx.newPage();
        await p.goto(`${BASE}/hold`);
        const [hold] = await Promise.all([ctx.waitForEvent('page'), p.evaluate(() => { window.open('/hold', 'holder'); })]);
        await hold.waitForLoadState();
        // The holder reserves 4 GB at a time until WebKit refuses, lets go what leaves `cage` GB and asks once more:
        // that one is refused first, WebKit collects what was let go, and it is given. Nothing uncollected is left.
        await hold.evaluate((free) => {
          const make = () => new WebAssembly.Memory({ initial: 1, maximum: 65536, shared: true });
          window.held = [];
          try { for (;;) window.held.push(make()); } catch { /* full */ }
          window.held.splice(0, free + 1);
          window.held.push(make());
        }, Math.round(cage / 4));
        await p.goto(`${BASE}/?mode=${mode}&pages=${pages}`);
        let made = 0, again = 0, refused = null, most = 0;
        for (let i = 0; i < loads; i++) {
          await p.waitForFunction(() => window.done, null, { timeout: 60000 });
          const s = await p.evaluate(() => ({ refused: window.refused ?? null, tries: window.lines.filter((l) => /refused the engine's memory/.test(l)).length }));
          most = Math.max(most, count);
          if (s.refused) { refused = s.refused; break; }
          made++;
          again += s.tries ? 1 : 0;
          await p.reload();
        }
        if (refused) refusedRuns++;
        told.push(refused ? `refused at load ${made + 1} (${refused}; ${Math.round(most / MB)} MB of memories in the process then)`
          : `${made} loads, none refused${mode === 'page' ? `, ${again} of them at a second try` : ''} (at most ${Math.round(most / MB)} MB in the process)`);
      } finally { await browser.close(); }
    }
    console.log(`… an engine of ${name}, ${mode === 'before' ? 'one try, as before' : 'the page\'s code'}:\n    ${told.join('\n    ')}`);
    if (mode === 'page') check(`an engine of ${name}: no load with the page's code was refused`, refusedRuns === 0, `${runs} runs of ${loads} loads`);
  }
}
server.close();
console.log(ok ? 'webkit-collect check: all ok' : 'webkit-collect check: FAILED');
process.exit(ok ? 0 : 1);
