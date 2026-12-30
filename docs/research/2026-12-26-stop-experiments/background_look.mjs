// What the page's own reads of a save cost while the game is played (experiment 1 of
// docs/research/2026-12-26-stop-experiments.md): the year ledger's read (web/yearbook.js openLight, for every player,
// 30 s after each save) and the Career diary's look (web/diarybook.js, with the feature career-diary, 45 s after each
// save), in their worker (web/diaryworker.js, web/savepieces.js), in Chromium.
//
// A stand-in save, not a real one (random numbers in a save's layout): make it with
//     node docs/research/2026-12-22-career-diary-measure/gen.mjs 10 <file> 270      # 10 seasons, filled up to 270 MB
// then
//     NODE_PATH=$(npm root -g) node background_look.mjs <file>
//
// The save is put into IndexedDB first and read from there, as the vault's stored copy is. For each read: its time,
// the most the tab's process held over what it held before (VmHWM, Linux, as root; the worker is a thread of that
// process), and the longest time the page's own thread stood still while it ran, once with the page idle and once
// with the page's thread busy 12 ms of every 16 (a stand-in for the running game). The last row is the cloud upload's
// own work before it sends (the fingerprint and the packing), which only an account with Cloud Saves has. The stand-in's
// bytes are random, so they pack worse and slower than a real save's. About 30 s.
import { createReadStream, readFileSync, statSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(`${process.env.NODE_PATH ?? ''}/`);
const { chromium } = require('playwright');
const save = process.argv[2], web = fileURLToPath(new URL('../../../web/', import.meta.url));
if (!save) { console.error('usage: node background_look.mjs <stand-in save>'); process.exit(2); }
const server = createServer(async (q, r) => {
  if (q.url === '/') return r.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><title>measure</title>');
  if (q.url === '/save') { r.writeHead(200); return createReadStream(save).pipe(r); }
  if (!/^\/[\w-]+\.js$/.test(q.url)) return r.writeHead(404).end();
  try { r.writeHead(200, { 'Content-Type': 'text/javascript' }).end(await readFile(web + q.url.slice(1))); } catch { r.writeHead(404).end(); }
}).listen(0, '127.0.0.1');
await new Promise((done) => server.once('listening', done));
const browser = await chromium.launch(), base = `http://127.0.0.1:${server.address().port}/`;
console.log(`Chromium ${browser.version()}, a stand-in save of ${(statSync(save).size / 1048576).toFixed(0)} MB`);
try {
  for (const busy of [false, true]) {
    const p = await browser.newPage();
    await p.goto(base);
    const { processInfo } = await (await browser.newBrowserCDPSession()).send('SystemInfo.getProcessInfo');
    const pid = processInfo.filter((x) => x.type === 'renderer').map((x) => x.id).at(-1);
    const held = (what) => Number(new RegExp(`${what}:\\s+(\\d+)`).exec(readFileSync(`/proc/${pid}/status`, 'utf8'))[1]) / 1024;
    let before = 0;
    await p.exposeFunction('start', () => { writeFileSync(`/proc/${pid}/clear_refs`, '5'); before = held('VmRSS'); });
    await p.exposeFunction('peak', () => Math.round(held('VmHWM') - before));
    const rows = await p.evaluate(async ({ busy }) => {
      const { readerOf } = await import('/savepieces.js');
      // Into IndexedDB and back: a Blob that the browser keeps on its disk, as the vault's.
      const db = await new Promise((yes, no) => { const q = indexedDB.open('measure', 1); q.onupgradeneeded = () => q.result.createObjectStore('files'); q.onsuccess = () => yes(q.result); q.onerror = () => no(q.error); });
      const tx = (mode, fn) => new Promise((yes, no) => { const q = fn(db.transaction(['files'], mode).objectStore('files')); q.onsuccess = () => yes(q.result); q.onerror = () => no(q.error); });
      const fetched = await (await fetch('/save')).blob();
      await tx('readwrite', (s) => s.put(fetched, 'save'));
      const blob = await tx('readonly', (s) => s.get('save'));
      const rows = [];
      // The page's own thread: how long it stood still at most; busy: it works 12 ms of every 16.
      let longest = 0, last = performance.now(), on = true;
      const beat = () => {
        const n = performance.now(); longest = Math.max(longest, n - last);
        if (busy) { const until = performance.now() + 12; while (performance.now() < until) { /* the game's turn */ } }
        last = performance.now();
        if (on) setTimeout(beat, busy ? 4 : 0);
      };
      beat();
      const step = async (name, fn) => {
        await window.start(); longest = 0; last = performance.now();
        const at = performance.now(), r = readerOf(blob);
        try { await fn(r); } finally { r.end(); }
        rows.push({ name, s: +((performance.now() - at) / 1000).toFixed(2), peakMB: await window.peak(), pageStoodStillMs: Math.round(longest) });
      };
      await step("the year ledger's read (light)", (r) => r.light());
      await step("the Career diary's look, an iPhone's (no results)", (r) => r.look({ results: false }));
      await step("the Career diary's look, a computer's or an Android phone's", (r) => r.look());
      // The cloud upload's own work before it sends (web/account.js up): the fingerprint in its worker and the packing
      // (gzip, to a file on the browser's disk), both at once, as there. With Cloud Saves only.
      const { packed } = await import('/disk.js'), { fingerprint } = await import('/sha256.js');
      await window.start(); longest = 0; last = performance.now();
      const at = performance.now(), print = fingerprint(blob);
      const out = await packed(() => blob.stream().pipeThrough(new CompressionStream('gzip')));
      const packedMs = performance.now() - at;
      await print;
      rows.push({ name: `the cloud upload's packing and fingerprint (packed ${(out.blob.size / 1048576).toFixed(0)} MB, ${out.onDisk ? 'on the disk' : 'in memory'}; packed after ${(packedMs / 1000).toFixed(1)} s)`,
        s: +((performance.now() - at) / 1000).toFixed(2), peakMB: await window.peak(), pageStoodStillMs: Math.round(longest) });
      await out.done();
      on = false;
      return rows;
    }, { busy });
    console.log(busy ? 'the page busy 12 ms of every 16:' : 'the page idle:');
    for (const r of rows) console.log(`  ${r.name}: ${r.s} s, the tab's peak +${r.peakMB} MB, the page stood still ${r.pageStoodStillMs} ms at most`);
    await p.close();
  }
} finally { await browser.close(); server.close(); }
