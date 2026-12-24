// Time and memory of the reads of Progress between saves (web/squadreader: peek, facts, people) in Chromium, on real saves:
// NODE_PATH=$(npm root -g) node docs/research/2026-12-23-progress-measure/browser.mjs <older save> <newer save> <club id>
// In a worker as on the page, at full speed; then in the page's own thread with the processor slowed down four times, as
// app-measure.mjs does for a phone (Chromium slows no worker down). Memory: the highest the page's process, its worker in
// it, had (VmHWM, Linux, as root), over what it held before; the saves themselves are Blobs, which the browser keeps elsewhere.
import { createReadStream, readFileSync, statSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const [older, newer, club] = process.argv.slice(2), web = fileURLToPath(new URL('../../../web/', import.meta.url));
const server = createServer(async (q, r) => {
  const h = {};
  if (q.url === '/') return r.writeHead(200, { ...h, 'Content-Type': 'text/html' }).end('<!doctype html><title>measure</title>');
  if (q.url === '/older' || q.url === '/newer') { r.writeHead(200, h); return createReadStream(q.url === '/older' ? older : newer).pipe(r); }
  if (!/^\/[\w-]+\.js$/.test(q.url)) return r.writeHead(404).end();
  try { r.writeHead(200, { ...h, 'Content-Type': 'text/javascript' }).end(await readFile(web + q.url.slice(1))); } catch { r.end(); }
}).listen(0);
await new Promise((done) => server.once('listening', done));
const browser = await chromium.launch(), base = `http://localhost:${server.address().port}/`;
console.log(`saves: ${[older, newer].map((f) => `${(statSync(f).size / 1048576).toFixed(0)} MB`).join(', ')}`);
for (const [name, slow, worker] of [['worker, full speed', 1, true], ['in the page, 4 times slower', 4, false]]) {
  const p = await browser.newPage();
  await p.goto(base);
  await (await p.context().newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: slow });
  const { processInfo } = await (await browser.newBrowserCDPSession()).send('SystemInfo.getProcessInfo');
  const pid = processInfo.filter((x) => x.type === 'renderer').map((x) => x.id).at(-1);
  const held = (what) => Number(new RegExp(`${what}:\\s+(\\d+)`).exec(readFileSync(`/proc/${pid}/status`, 'utf8'))[1]) / 1024;
  let before = 0;
  await p.exposeFunction('start', () => { writeFileSync(`/proc/${pid}/clear_refs`, '5'); before = held('VmRSS'); });
  await p.exposeFunction('peak', () => `${(held('VmHWM') - before).toFixed(0)} MB`);
  console.log(name, await p.evaluate(async ({ worker, club }) => {
    const { squadReaderOf } = await import('/squadread.js'), { rowsOf, changes, otherCareer } = await import('/squadchange.js');
    const blobs = [await (await fetch('/older')).blob(), await (await fetch('/newer')).blob()];
    const out = {};
    await window.start();
    let longest = 0, last = performance.now(), on = true;
    const beat = () => { const n = performance.now(); longest = Math.max(longest, n - last); last = n; if (on) setTimeout(beat, 0); };
    beat();
    const time = async (k, fn) => { const at = performance.now(), v = await fn(); out[k] = `${Math.round(performance.now() - at)} ms`; return v; };
    const how = worker ? {} : { makeWorker: () => null }, facts = [], people = [];
    let r;
    for (const [i, k] of ['older', 'newer'].entries()) {
      r = squadReaderOf(blobs[i], how);
      await time(`${k} peek`, () => r.peek());
      facts.push(await time(`${k} facts`, () => r.facts()));
      r.end();
    }
    const why = otherCareer(...facts), rows = rowsOf(...facts, { club });
    for (const i of [0, 1]) { r = squadReaderOf(blobs[i], how); people.push(await time(`${i ? 'newer' : 'older'} people (${rows.length})`, () => r.people(rows))); r.end(); }
    const list = changes(...people, { club });
    on = false;
    return { ...out, 'most memory': await window.peak(), 'longest stop of the page': `${Math.round(longest)} ms`, why, list: list.length };
  }, { worker, club: Number(club) }));
  await p.close();
}
await browser.close();
server.close();
