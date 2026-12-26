// miss.mjs: a stored Blob whose file is gone from the disk (CUT=<bytes>: cut short), read in several ways. STORE=old: Chromium's older storage form.
// RANGE=1 adds a request for a range of its URL, which closed the whole browser. NODE_PATH=$(npm root -g) node miss.mjs
import http from 'node:http'; import { mkdtempSync, rmSync, readdirSync, statSync, truncateSync } from 'node:fs'; import { join } from 'node:path'; import { tmpdir } from 'node:os'; import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.NODE_PATH}/`)('playwright');
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end('x'); }); await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const args = process.env.STORE === 'old' ? ['--disable-field-trial-config', '--disable-features=IdbSqliteOnDiskRollout,IdbSqliteBackingStore'] : [];
for (const how of [...(process.env.RANGE ? ['range'] : []), 'buffer', 'fetch', 'fetch cancel', 'stream', 'stream then buffer', 'joined buffer']) {
  const dir = mkdtempSync(join(tmpdir(), 'miss_'));
  const open = async () => { const c = await chromium.launchPersistentContext(dir, { args }); const p = await c.newPage(); await p.goto(`http://127.0.0.1:${srv.address().port}/`); return [c, p]; };
  let [c, p] = await open();
  await p.evaluate(async () => { const db = await new Promise((ok) => { const r = indexedDB.open('x', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); }); await new Promise((ok) => { const t = db.transaction('f', 'readwrite'); t.objectStore('f').put({ blob: new Blob([new Uint8Array(4 << 20).fill(5)]) }, 1); t.oncomplete = ok; }); });
  await p.waitForTimeout(800); await c.close();
  let n = 0; for (const f of readdirSync(join(dir, 'Default'), { recursive: true }).map((x) => join(dir, 'Default', x))) if (statSync(f).size === 4 << 20) { if (process.env.CUT) truncateSync(f, Number(process.env.CUT)); else rmSync(f); n++; }
  [c, p] = await open();
  const r = await Promise.race([p.evaluate(async (how) => { const db = await new Promise((ok) => { const r = indexedDB.open('x', 1); r.onsuccess = () => ok(r.result); }); const b = (await new Promise((ok, no) => { const r = db.transaction('f').objectStore('f').get(1); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); })).blob, out = [];
    const T = async (f) => { try { out.push(String(await f())); } catch (e) { out.push(`${e.name}: ${e.message.slice(0, 40)}`); } };
    const buffer = () => b.arrayBuffer().then((x) => x.byteLength), F = (h) => async () => { const u = URL.createObjectURL(b); try { const r = await fetch(u, h); return `${r.status} ${(await r.arrayBuffer()).byteLength}`; } finally { URL.revokeObjectURL(u); } };
    const range = F({ headers: { Range: `bytes=${b.size - 1}-` } }), stream = async () => (await b.stream().getReader().read()).value?.length;
    for (const f of { buffer: [buffer], range: [range], fetch: [F({})], 'fetch cancel': [async () => { const u = URL.createObjectURL(b); try { const r = await fetch(u); await r.body.cancel(); return `${r.status} cancelled`; } finally { URL.revokeObjectURL(u); } }, buffer], stream: [stream], 'buffer twice': [buffer, buffer], 'range then buffer': [range, buffer], 'stream then buffer': [stream, buffer], 'joined buffer': [() => new Blob([b]).arrayBuffer().then((x) => x.byteLength)] }[how]) await T(f);
    await new Promise((ok) => setTimeout(ok, 500)); return out; }, how).catch((e) => `TAB: ${e.message.slice(0, 70)}`), new Promise((ok) => setTimeout(() => ok('hangs 8 s'), 8000))]);
  console.log(process.env.STORE ?? 'new', how, `(${n} gone):`, JSON.stringify(r)); await Promise.race([c.close().catch(() => {}), new Promise((ok) => setTimeout(ok, 2000))]); try { rmSync(dir, { recursive: true, force: true, maxRetries: 9 }); } catch {}
}
process.exit(0);
