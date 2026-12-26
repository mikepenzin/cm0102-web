// seedmany.mjs <profile> <port> <file:count>...: stored saves in 4 MB parts, as the vault keeps them. Own test saves.
import { createReadStream, readFileSync } from 'node:fs'; import http from 'node:http'; import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.NODE_PATH}/`)('playwright');
const [profile, port, ...files] = process.argv.slice(2), sets = files.map((f) => f.split(':'));
const srv = http.createServer((q, r) => { const m = /^\/f(\d+)/.exec(q.url); if (m) { r.writeHead(200); createReadStream(sets[m[1]][0]).pipe(r); } else { r.writeHead(200, { 'content-type': 'text/html' }); r.end('seed'); } });
await new Promise((ok) => srv.listen(Number(port), '127.0.0.1', ok));
const ctx = await chromium.launchPersistentContext(profile, {}), p = await ctx.newPage(); await p.goto(`http://127.0.0.1:${port}/seed`);
for (const [k, [, count]] of sets.entries()) console.log(await p.evaluate(async ([k, count]) => {
  const all = new Uint8Array(await (await fetch(`/f${k}`)).arrayBuffer()), P = 4 << 20, parts = Math.ceil(all.length / P);
  const db = await new Promise((ok, no) => { const r = indexedDB.open('cm0102-vault'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onupgradeneeded = () => { r.transaction.abort(); }; });
  const put = (v, key) => new Promise((ok, no) => { const t = db.transaction('files', 'readwrite'); t.objectStore('files').put(v, key); t.oncomplete = ok; t.onabort = () => no(t.error); });
  for (let n = 0; n < count; n++) { const id = `seed${k}x${n}`; for (let i = 0; i < parts; i++) await put({ part: true, blob: new Blob([all.subarray(i * P, (i + 1) * P)]) }, `~part:${id}:${String(i).padStart(6, '0')}`);
    await put({ size: all.length, mtime: Date.now() - (k * 100 + n + 5) * 3600e3, partsId: id, parts }, `/user/Test ${k}-${n}.sav`); }
  return `${count} of ${all.length}`; }, [k, Number(count)]));
await ctx.close(); srv.close();
