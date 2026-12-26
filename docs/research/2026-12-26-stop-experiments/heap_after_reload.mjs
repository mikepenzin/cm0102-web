// What does performance.memory say at the start of a page that was loaded again in the same tab, when the page before
// held large arrays? Made-up bytes. NODE_PATH=$(npm root -g) node heap_after_reload.mjs [MB, 300]
import http from 'node:http';
import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.NODE_PATH ?? ''}/`)('playwright');
const MB = Number(process.argv[2] ?? 300);
const server = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' }); res.end('<!doctype html><title>t</title>'); });
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ args: ['--enable-precise-memory-info'] });
const page = await browser.newPage();
const heap = () => page.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1048576));
const pid = async () => (await (await page.context().newCDPSession(page)).send('SystemInfo.getProcessInfo').catch(() => ({ processInfo: [] }))).processInfo.filter((p) => p.type === 'renderer').map((p) => p.id).join(',');
await page.goto(url);
console.log(`a new page: ${await heap()} MB`);
await page.evaluate((mb) => { window.keep = []; for (let i = 0; i < mb; i++) window.keep.push(new Uint8Array(1 << 20).fill(1)); }, MB);
console.log(`after ${MB} MB of arrays were made and kept: ${await heap()} MB`);
for (const how of ['reload', 'goto']) {
  if (how === 'reload') await page.reload(); else await page.goto(url + '?again');
  const t0 = Date.now();
  const first = await heap();
  const type = await page.evaluate(() => performance.getEntriesByType('navigation')[0]?.type);
  console.log(`loaded again (${how}; the page says its navigation is "${type}"): at once ${first} MB`);
  for (const s of [1, 3, 8]) { await new Promise((ok) => setTimeout(ok, s * 1000 - (Date.now() - t0))); console.log(`  ${s} s later, nothing done: ${await heap()} MB`); }
  if (how === 'reload') { await page.evaluate((mb) => { window.keep = []; for (let i = 0; i < mb; i++) window.keep.push(new Uint8Array(1 << 20).fill(1)); }, MB); console.log(`after ${MB} MB of arrays were made again: ${await heap()} MB`); }
}
await browser.close(); server.close();
