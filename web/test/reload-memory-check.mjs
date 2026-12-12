// The engine's memory over reloads of the page, in WebKit, with the real engine (docs/web-port/ios-reload-memory.md):
// what a page that is loaded again leaves of the engine's memory in the browser's process, and whether the next
// engine is refused for it.
//
//   PLAYWRIGHT_BROWSERS_PATH=<folder with webkit> NODE_PATH=$(npm root -g) node web/test/reload-memory-check.mjs
//        <build-web folder> <game folder> [--reloads n] [--how reload|restart] [--settle ms] [--cage GB] [--kept]
//
// WebKit counts the bytes of every WebAssembly memory of a process (BufferMemoryManager, m_physicalBytes);
// JSC_logWasmMemory=1 prints that count at each memory made or freed, and the check reads those lines.
//   (no mode) n reloads; at each start, the bytes of the process before the engine's memory was made (what the pages
//     before left, not collected yet). Then the probe: the page makes memories of 4 GB until WebKit refuses one. WebKit
//     collects everything before that refusal, so the count then, less the probe's own and the running engine's, is
//     what the pages before left for good. It passes when that is nothing.
//   --cage GB: as an iPhone or iPad: no "fast memory" (JSC_useWasmFastMemory=0), and only GB of address space for
//     memories (theirs is 16): a second window of the same process holds the rest of this WebKit's 64. Then n reloads:
//     it passes when no start was refused, and tells how many starts needed a second try (the page's log).
//   --kept: one start, then a pagehide as of a page kept for the back button (persisted), then the probe: it tells
//     whether the engine's memory of a page that is still there can be freed. In WebKit it is not (26.6, measured:
//     whatever the page lets go of; it goes when the page goes), so this mode only reports.
// --how: reload (the browser's reload, the default) or restart (the page's own: the saves go to the storage, the
//   engine is let go, then location.reload(), as Restart Game).
// Needs Playwright with WebKit; in no CI (the game files, and WebKit).
import { createRequire } from 'node:module';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.mjs';
import { createStats } from '../stats.mjs';

// Playwright prints the browser's own lines (its stderr) with DEBUG=pw:browser: read below, not shown.
process.env.DEBUG = 'pw:browser';
const require = createRequire(`${process.env.NODE_PATH ?? ''}/`);
const { webkit } = require('playwright');
const HERE = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const build = resolve(args[0] ?? ''), game = resolve(args[1] ?? '');
const reloads = Number(value('--reloads', 6)), settle = Number(value('--settle', 4000)), how = value('--how', 'reload');
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
const MB = 1048576, GB4 = 4096 * MB;
const mb = (bytes) => `${Math.round(bytes / MB)} MB`;

const server = createApp({ gameDir: game, buildDir: build, asyncifyDir: join(build, 'none'),
  manifestPath: join(HERE, '..', '..', 'tools', 'clean_files', 'manifest.tsv'), stats: createStats({ log: () => {} }), statsMode: 'optout', yearInvite: false });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

// WebKit's own lines: "Allocated physical: <bytes>, <result>; state: fast memories =  n/8, bytes = <count>/<limit>".
const seen = [];
const LINE = /(Allocated|Freed) physical: (\d+)(?:, (\w+))?; state: fast memories =\s+(\d+)\/\d+, bytes = (\d+)\/(\d+)/;
const errWrite = process.stderr.write.bind(process.stderr);
process.stderr.write = (chunk, ...rest) => {
  const text = String(chunk);
  if (!/pw:browser/.test(text)) return errWrite(chunk, ...rest);
  for (const line of text.split('\n')) {
    const m = LINE.exec(line);
    if (m) seen.push({ made: m[1] === 'Allocated', bytes: Number(m[2]), result: m[3] ?? null, fast: Number(m[4]), count: Number(m[5]), limit: Number(m[6]) });
  }
  return true;
};
const cage = Number(value('--cage', 0)), kept = flag('--kept');
const browser = await webkit.launch({ env: { ...process.env, JSC_logWasmMemory: '1', ...(cage ? { JSC_useWasmFastMemory: '0' } : {}) } });
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ auth: false }) }));
  await ctx.route('**/api/report', (r) => r.fulfill({ status: 204, body: '' }));
  const p = await ctx.newPage();
  const logText = () => p.evaluate(() => document.getElementById('log')?.textContent ?? '').catch(() => '');
  const start = async () => {
    await p.waitForSelector('#go, #canvas[data-engine="1"], #whatsnew[open], .box.error', { timeout: 600000 });
    if (await p.locator('#whatsnew[open]').isVisible().catch(() => false)) await p.click('#whatsnew-ok');
    await p.waitForSelector('#go, #canvas[data-engine="1"], .box.error', { timeout: 600000 });
    if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
    await p.waitForSelector('#canvas[data-engine="1"], .box.error', { timeout: 600000 });
    if (await p.locator('.box.error').isVisible().catch(() => false)) return (await p.textContent('#overlay')).replace(/\s+/g, ' ').slice(0, 260);
    await p.waitForTimeout(settle);                        // the game is at its first screen, in a sleep
    return null;
  };
  const engineSize = () => p.evaluate(() => window.wasmMemory?.buffer?.byteLength ?? 0);
  // The engine's memory: the first large one made since `from` (its line says the count with it).
  const engineMade = (from) => seen.slice(from).find((l) => l.made && l.bytes >= 256 * MB && l.result !== 'SyncTryToReclaimMemory');
  if (cage) {
    // The holder: a window this page opens (the same process). It reserves 4 GB at a time until WebKit refuses, lets
    // go what leaves `cage` GB and asks once more: that one is refused first, WebKit collects what was let go, and it
    // is given. So `cage` GB are free and nothing uncollected is left.
    await p.goto(`${BASE}privacy.html`);
    const [hold] = await Promise.all([ctx.waitForEvent('page'), p.evaluate(() => { window.open('/privacy.html', 'holder'); })]);
    await hold.waitForLoadState();
    const held = await hold.evaluate((free) => {
      const make = () => new WebAssembly.Memory({ initial: 1, maximum: 65536, shared: true });
      window.held = [];
      try { for (;;) window.held.push(make()); } catch { /* the cage is full */ }
      window.held.splice(0, free + 1);
      window.held.push(make());
      return window.held.length;
    }, Math.round(cage / 4));
    console.log(`… as an iPhone: no fast memory; a second window holds ${held} × 4 GB, so about ${cage} GB of address space are left for memories`);
  }
  await p.goto(BASE);
  let mark = 0, engineBytes = 0, stopped = null, starts = 0;
  for (let i = 0; i <= (kept ? 0 : reloads); i++) {
    stopped = await start();
    if (stopped) { console.log(`… start ${i + 1}: refused: ${stopped}`); break; }
    starts++;
    const made = engineMade(mark);
    if (!made) { check(`start ${i + 1}: WebKit told of the engine's memory`, false, 'no line: is this WebKit, with JSC_logWasmMemory?'); stopped = 'no line'; break; }
    engineBytes = await engineSize();
    const tries = (await logText()).split('\n').filter((l) => /refused the engine's memory|memory was given at try/.test(l));
    console.log(`… start ${i + 1}: the engine's memory ${mb(engineBytes)}; in the process before it was made ${mb(made.count - made.bytes)}${tries.length ? `; ${tries.map((l) => l.replace(/^.*page: /, '')).join(' | ')}` : ''}`);
    mark = seen.length;
    if (i === reloads || kept) break;
    if (how === 'reload') await p.reload();
    else {
      await p.evaluate(() => window.Module.rtRestart());   // the page's own way out, as Restart Game (loader.js rtRestart)
      await p.waitForFunction(() => !document.querySelector('#canvas[data-engine="1"]'), null, { timeout: 120000 }).catch(() => {});
    }
  }
  if (cage) check(`${reloads} reloads (${how}) with ${cage} GB of address space: no start was refused`, !stopped, stopped ? `${starts} starts before the refusal` : `${starts} starts`);
  else if (!stopped && engineBytes) {
    if (kept) await p.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
    if (kept) await p.waitForTimeout(1000);
    const limit = seen.at(-1).limit;
    mark = seen.length;
    const made = await p.evaluate(() => {
      const held = [];
      try { for (;;) held.push(new WebAssembly.Memory({ initial: 65536, maximum: 65536 })); } catch { /* refused */ }
      window.__probe = held;                               // alive until the count is read
      return held.length;
    });
    await p.waitForTimeout(500);
    // The count at the refusal: the last line of a refused memory (after WebKit's full collection).
    const refused = seen.slice(mark).filter((l) => l.made && l.result === 'SyncTryToReclaimMemory').pop();
    check('the probe: WebKit refused a memory after its collection', Boolean(refused), `${made} memories of 4 GB made, limit ${mb(limit)}`);
    if (refused && kept) {
      const left = refused.count - made * GB4;
      console.log(`… at the refusal: ${mb(refused.count)} in the process = ${made} × 4096 MB of the probe + ${mb(left)}`);
      console.log(`… a page kept for the back button: ${left < engineBytes / 2 ? 'its engine\'s memory was freed by the collection' : `its engine's memory stays (${mb(left)} of ${mb(engineBytes)})`}`);
    } else if (refused) {
      const left = refused.count - made * GB4 - engineBytes;
      console.log(`… at the refusal: ${mb(refused.count)} in the process = ${made} × 4096 MB of the probe + ${mb(engineBytes)} of the running engine + ${mb(left)}`);
      check(`after ${reloads} reloads (${how}) the pages before left no engine memory that a collection does not free`, left < engineBytes / 2, mb(left));
    }
  }
} finally {
  await browser.close();
  server.close();
}
console.log(ok ? 'reload-memory check: all ok' : 'reload-memory check: FAILED');
process.exit(ok ? 0 : 1);
