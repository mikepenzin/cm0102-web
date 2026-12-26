// Chrome's performance.memory, which the memory breadcrumb keeps as "JavaScript heap" (web/breadcrumb.js:36): exact in
// a tab whose process is locked to its site (Chrome on a computer), rounded to one of 100 steps and kept for 20 minutes
// in a tab that is not (Chrome on Android for most sites). docs/research/2026-12-26-stop-experiments.md, "What the
// reports cannot show".
//
//   NODE_PATH=$(npm root -g) node jsheap_steps.mjs [MB values of reports to check against the steps ...]
//
// 1. The steps, computed as Chromium does (third_party/blink/renderer/core/timing/memory_info.cc, QuantizeMemorySize:
//    100 steps from 10,000,000 bytes to 4,000,000,000, each the one before times the 100th root of 400, cut to three
//    digits; a size reads as the first step that is not below it).
// 2. The same page in two Chromium runs: as usual (locked to its site), and with --disable-site-isolation-trials (not
//    locked, as on Android): the number at the load, after the page took 300 MB of typed arrays, 10 s later, and after
//    a reload. About 30 s.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';

const require = createRequire(`${process.env.NODE_PATH ?? ''}/`);
const { chromium } = require('playwright');

// As QuantizeMemorySize: float arithmetic, three significant digits, rounded down.
function steps() {
  const list = [], f = Math.fround;
  let next = f(10000000), power = 10 ** (Math.floor(Math.log10(next)) + 1), grain = power / 1000;
  const factor = f(Math.exp(Math.log(f(4000000000) / next) / 100));
  for (let i = 0; i < 100; i++) {
    const size = Math.trunc(next);
    list.push(size - (size % grain));
    next = f(next * factor);
    if (next >= power) { power *= 10; grain *= 10; }
  }
  return list;
}
const STEPS = steps(), MB = 1048576;
console.log(`the steps: ${STEPS.length}, from ${STEPS[0]} bytes (${(STEPS[0] / MB).toFixed(1)} MB) to ${STEPS.at(-1)} (${(STEPS.at(-1) / MB).toFixed(0)} MB); in MB: ${STEPS.map((s) => Math.round(s / MB)).join(' ')}`);
for (const mb of process.argv.slice(2).map(Number)) {
  const hit = STEPS.find((s) => Math.round(s / MB) === mb);
  const below = STEPS.filter((s) => s < (hit ?? mb * MB)).at(-1) ?? 0;
  console.log(`${mb} MB: ${hit ? `a step (${hit} bytes): the real size was over ${(below / MB).toFixed(0)} MB and at most ${(hit / MB).toFixed(0)} MB when it was taken` : 'not a step: an exact value'}`);
}

const server = createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<!doctype html><title>heap</title>'); });
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const url = `http://127.0.0.1:${server.address().port}/`;
for (const [name, args] of [['locked to its site (a computer)', []], ['not locked to its site (as Chrome on Android)', ['--disable-site-isolation-trials']]]) {
  // channel chromium: the whole browser, as a player's. Playwright's usual headless shell locks no page to its site.
  const browser = await chromium.launch({ channel: 'chromium', args });
  try {
    const page = await browser.newPage();
    await page.goto(url);
    const used = () => page.evaluate(() => performance.memory.usedJSHeapSize);
    const row = [await used()];
    await page.evaluate(() => { window.held = []; for (let i = 0; i < 75; i++) window.held.push(new Uint8Array(4 << 20).fill(1)); });
    await new Promise((r) => setTimeout(r, 3000));
    row.push(await used());
    await new Promise((r) => setTimeout(r, 10000));
    row.push(await used());
    await page.reload();
    row.push(await used());
    console.log(`${name}: at the load ${row[0]} bytes; with 300 MB of typed arrays ${row[1]}; 10 s later ${row[2]}; after a reload ${row[3]}`);
  } finally { await browser.close(); }
}
server.close();
