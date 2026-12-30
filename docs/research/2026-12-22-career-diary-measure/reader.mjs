// The product's reader (web/savepieces.js) on a save: node --expose-gc reader.mjs <save> [seasons at a time, 3]
// The time and the live memory of the look after a save, with and without the results, and of the players' read.
import { openAsBlob } from 'node:fs';
import { SaveReader } from '../../../web/savepieces.js';
import { keyOf } from '../../../web/diary.js';
const [, , f, n = '3'] = process.argv, blob = await openAsBlob(f), held = () => { gc(); const m = process.memoryUsage(); return m.arrayBuffers + m.heapUsed; };
const real = Blob.prototype.arrayBuffer;
let b0 = 0, peak = 0, last = 0, bytes = 0, gcs = 0;
Blob.prototype.arrayBuffer = async function () { const r = await real.call(this); bytes += r.byteLength; if (Date.now() - last > 300) { const t = performance.now(); peak = Math.max(peak, held() - b0); last = Date.now(); gcs += performance.now() - t; } return r; };
async function step(name, fn) {
  b0 = held(); peak = 0; bytes = 0; gcs = 0; last = 0;
  const t = performance.now(), r = await fn();
  console.log(name.padEnd(44), String(Math.round(performance.now() - t - gcs)).padStart(6), 'ms', String(Math.round(peak / 2 ** 20)).padStart(5), 'MB', String(Math.round(bytes / 2 ** 20)).padStart(5), 'MB read');
  return r;
}
await step('finishes, tables, league titles', async () => (await SaveReader.open(blob)).look({ results: false }));
const r = await SaveReader.open(blob), look = await step('and the results of every season', () => r.look());
const list = look.places.flatMap((p) => p.seasons.map((s) => ({ place: p.place, key: keyOf(s.y, s.mark) }))).reverse();
console.log(list.length, "seasons; trophies not placed:", look.odd.length, JSON.stringify(look.odd.slice(0, 5)), 'tables with a gap:', look.places.flatMap((p) => p.seasons).filter((s) => !s.whole).length);
for (let i = 0; i < list.length; i += Number(n)) await step(`players of ${Math.min(Number(n), list.length - i)} seasons`, () => r.read(list.slice(i, i + Number(n)), { results: false }));
