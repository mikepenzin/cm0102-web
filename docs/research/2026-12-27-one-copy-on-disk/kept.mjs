// kept.mjs <chrome|firefox> <program> <mount folder> <free GB>: which sizes the browser's storage keeps, whole and in parts, with that much free
// disk, and what is there after a new start of the browser. The mount folder is a file system of its own (disk.sh), so nothing else is filled.
process.removeAllListeners('warning');
import http from 'node:http'; import { spawn, execFileSync } from 'node:child_process'; import { mkdirSync, rmSync, writeFileSync, existsSync } from 'node:fs'; import { join } from 'node:path';
const [kind, bin, mnt, freeGB] = process.argv.slice(2), PORT = 18801, prof = join(mnt, 'profile'), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const free = () => Number(execFileSync('stat', ['-f', '-c', '%a %S', mnt], { encoding: 'utf8' }).split(' ').reduce((a, b) => a * b, 1)) / 2 ** 30;
rmSync(prof, { recursive: true, force: true }); rmSync(join(mnt, 'fill'), { force: true }); mkdirSync(prof);
const over = free() - Number(freeGB); if (over > 0) execFileSync('fallocate', ['-l', String(Math.round(over * 2 ** 30)), join(mnt, 'fill')]);
const chunk = Buffer.alloc(1 << 20); for (let i = 0; i < chunk.length; i++) chunk[i] = (i * 31 + (i >> 8)) & 255;
const PAGE = `<!doctype html><p>x<script type="module">
const say = (o) => fetch('/say', { method: 'POST', body: JSON.stringify(o) }), MB = 1 << 20, P = 4 * MB, BIG = 195, later = location.search === '?later';
const est = async () => { const e = await navigator.storage.estimate(); return { quotaMB: Math.round(e.quota / MB), usedMB: Math.round(e.usage / MB) }; };
const db = await new Promise((ok, bad) => { const r = indexedDB.open('k', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); });
const tx = (m, f) => new Promise((ok, bad) => { const t = db.transaction('f', m), q = f(t.objectStore('f')); t.oncomplete = () => ok(q.result); t.onabort = t.onerror = () => bad(t.error ?? new Error('aborted')); });
const read = async (b) => { let n = 0; for (let at = 0; at < b.size; at += P) n += (await b.slice(at, at + P).arrayBuffer()).byteLength; return n; };
async function parts(n, put) { const r = (await fetch('/f' + n)).body.getReader(); let buf = new Uint8Array(P), at = 0, i = 0; for (;;) { const { done, value } = await r.read(); let v = value; while (v?.length) { const k = Math.min(v.length, P - at); buf.set(v.subarray(0, k), at); at += k; v = v.subarray(k); if (at === P) { await put(i++, buf); buf = new Uint8Array(P); at = 0; } } if (done) break; } if (at) await put(i++, buf.slice(0, at)); return i; }
const ways = {
  cache: { put: async (n) => { const c = await caches.open('w'); await c.put('/w' + n, await fetch('/f' + n)); }, get: async (n) => { const r = await (await caches.open('w')).match('/w' + n); return r ? read(await r.blob()) : 0; } },
  cacheParts: { put: async (n) => { const c = await caches.open('p'); await parts(n, (i, b) => c.put('/p' + n + '?' + i, new Response(b))); }, get: async (n) => { const c = await caches.open('p'); let g = 0; for (let i = 0; i * 4 < n; i++) { const r = await c.match('/p' + n + '?' + i); if (r) g += await read(await r.blob()); } return g; } },
  base: { put: async (n) => { const b = await (await fetch('/f' + n)).blob(); await tx('readwrite', (s) => s.put(b, 'w' + n)); }, get: async (n) => { const b = await tx('readonly', (s) => s.get('w' + n)); return b ? read(b) : 0; } },
  baseParts: { put: (n) => parts(n, (i, b) => tx('readwrite', (s) => s.put(new Blob([b]), 'p' + n + ':' + String(i).padStart(4, '0')))), get: async (n) => { let g = 0; for (let i = 0; i * 4 < n; i++) { const b = await tx('readonly', (s) => s.get('p' + n + ':' + String(i).padStart(4, '0'))); if (b) g += await read(b); } return g; } } };
const NS = ${process.env.SHORT ? '{ cache: [12, 16, 20, BIG], cacheParts: [BIG], base: [], baseParts: [] }' : '{ cache: [5, 10, 20, 38, 50, 75, 100, 150, BIG], cacheParts: [BIG, 467], base: [BIG], baseParts: [BIG] }'};
try { await say({ at: 'start', ...(await est()) });
  for (const [w, { put, get }] of Object.entries(ways)) for (const n of NS[w]) { const o = { way: w, MB: n }, t = performance.now();
    try { if (!later) await put(n); } catch (e) { o.error = e.name + ': ' + e.message; } o.putMs = Math.round(performance.now() - t);
    try { o.keptMB = Math.round((await get(n)) / MB); } catch (e) { o.read = e.name + ': ' + e.message; } o.getMs = Math.round(performance.now() - t) - o.putMs; await say(o); }
  await say({ at: 'end', ...(await est()) });
} catch (e) { await say({ failed: String(e) }); } await say({ done: 1 });
</script>`;
let done; const srv = http.createServer(async (q, a) => {
  const m = /^\/f(\d+)/.exec(q.url);
  if (m) { const n = Number(m[1]); a.writeHead(200, { 'content-length': n << 20, 'content-type': 'application/octet-stream', 'cache-control': 'no-store' }); for (let i = 0; i < n; i++) if (!a.write(chunk)) await new Promise((r) => { a.once('drain', r); a.once('close', r); }); a.end(); return; }
  if (q.url === '/say') { let b = ''; for await (const c of q) b += c; a.end(); const o = JSON.parse(b); if (o.done) done(); else console.log(JSON.stringify({ ...o, freeGB: Number(free().toFixed(2)) })); return; }
  a.writeHead(200, { 'content-type': 'text/html' }); a.end(PAGE); });
await new Promise((r) => srv.listen(PORT, r)); console.log(`== ${kind} ${bin}, ${free().toFixed(2)} GB free`);
if (kind === 'firefox') writeFileSync(join(prof, 'user.js'), 'user_pref("browser.shell.checkDefaultBrowser", false);user_pref("datareporting.policy.dataSubmissionEnabled", false);user_pref("toolkit.telemetry.reportingpolicy.firstRun", false);user_pref("app.update.enabled", false);\n');
for (const later of ['', '?later']) {
  console.log(later ? '-- after a new start' : '-- stored'); const url = `http://127.0.0.1:${PORT}/${later}`, ended = new Promise((r) => { done = r; });
  const args = kind === 'firefox' ? ['--headless', '--no-remote', '--profile', prof, url] : ['--headless=new', '--no-sandbox', '--no-first-run', `--user-data-dir=${prof}`, url];
  const p = spawn(bin, args, { stdio: 'ignore', detached: true, env: { ...process.env, HTTPS_PROXY: '', HTTP_PROXY: '', https_proxy: '', http_proxy: '' } }), out = await Promise.race([ended, sleep(420000).then(() => 'TIME')]); if (out) console.log(out);
  await sleep(1500); try { process.kill(p.pid, 'SIGTERM'); } catch {} await sleep(3000); try { process.kill(-p.pid, 'SIGKILL'); } catch {} await sleep(500); }
srv.close(); process.exit(0);
