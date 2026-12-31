// For C594.
// A stored save whose file the browser lost on the disk: what does the vault say at the next start?  WEB=<web> [STORE=old] [CUT=1: the file is cut short instead] node lostfile.mjs
import http from 'node:http'; import { mkdtempSync, rmSync, readFileSync, readdirSync, statSync, truncateSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { basename, join } from 'node:path'; import { createRequire } from 'node:module';
process.on('unhandledRejection', (e) => { console.log('ERROR', e.message.split('\n')[0]); process.exit(1); });
const { chromium } = createRequire(`${process.env.NODE_PATH}/`)('playwright'); const WEB = process.env.WEB, dir = mkdtempSync(join(tmpdir(), 'lost_'));
const page = `<!doctype html><script type=module>
const { createVault, savesInStorage } = await import('/vault.js');
const nodes = new Map(), dirs = new Set(['/', '/user']), no = (p) => { throw Object.assign(new Error('ENOENT ' + p), { errno: 44 }); };
const FS = { streams: [], mkdirTree: (p) => dirs.add(p), getPath: (n) => n.path, isFile: () => true, readFile: (p) => nodes.get(p).contents,
  lookupPath: (p) => (nodes.has(p) ? { node: nodes.get(p) } : dirs.has(p) ? { node: { path: p } } : no(p)),
  writeFile(p, data) { const n = nodes.get(p) ?? { path: p, stream_ops: {} }; nodes.set(p, n); Object.assign(n, { contents: data, usedBytes: data.length, mtime: Date.now() }); },
  unlink: (p) => nodes.delete(p), readdir: (d) => [...nodes.keys()].map((p) => p.slice(6)), stat: (p) => (nodes.has(p) ? { mode: 1 } : no(p)) };
const logs = []; const vault = createVault({ FS, stable: 0, log: (l) => logs.push(l) }); await vault.open(); vault.active = true;
window.put = async (name, mb) => { const b = new Blob([new Uint8Array(mb << 20).fill(7)]); await vault.adoptStream('/user/' + name, b.stream(), 1); };
window.mount = async () => { const m = await vault.mount(); return { files: m.files, shown: [...nodes.keys()], unreadable: vault.unreadable().map((x) => x.key + ': ' + x.why), logs }; };
window.read = async (name) => { const o = {}; for (const [k, f] of [['bytes', async () => (await vault.bytes('/user/' + name)).length], ['head', async () => (await (vault.file ?? vault.blob)('/user/' + name)).slice(0, 100).arrayBuffer().then((x) => x.byteLength)], ['stream', async () => { const r = (await (vault.file ?? vault.blob)('/user/' + name)).stream().getReader(); let n = 0; for (;;) { const { done, value } = await r.read(); if (done) return n; n += value.length; } }]]) { try { o[k] = 'ok, ' + await f() + ' bytes'; } catch (e) { o[k] = e.name + ': ' + e.message; } } return o; };
window.ready = true;
</script>`;
const server = http.createServer((q, r) => { if (q.url === '/') { r.writeHead(200, { 'content-type': 'text/html' }); r.end(page); return; } try { r.writeHead(200, { 'content-type': 'text/javascript' }); r.end(readFileSync(join(WEB, basename(q.url)))); } catch { r.end(); } });
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const args = process.env.STORE === 'old' ? ['--disable-field-trial-config', '--disable-features=IdbSqliteOnDiskRollout,IdbSqliteBackingStore'] : [];
const open = async () => { const c = await chromium.launchPersistentContext(join(dir, 'p'), { args }); const p = await c.newPage(); await p.goto(`http://127.0.0.1:${server.address().port}/`); await p.waitForFunction(() => window.ready); return { c, p }; };
let { c, p } = await open(); await p.evaluate(async () => { if (false) 0; await put('Good.sav', 1); await put('Lost.sav', 10); }); await p.waitForTimeout(1500); await c.close();
const all = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? all(join(d, e.name)) : [join(d, e.name)]));
const big = all(join(dir, 'p', 'Default')).filter((f) => { const s = statSync(f).size; return s === 4 << 20 || s === 2 << 20; });
console.log('files of the 10 MB save on the disk:', big.length); const FIRST = big.filter((f) => statSync(f).size === 4 << 20);
for (const f of FIRST) process.env.CUT ? truncateSync(f, Number(process.env.LEFT ?? 0)) : rmSync(f);
({ c, p } = await open()); const m = await p.evaluate(() => mount()); console.log('shown:', m.shown.join(', '), '| named as lost:', m.unreadable.join(' ') || 'none'); console.log('read:', JSON.stringify(await p.evaluate(() => read('Lost.sav')))); await c.close();
server.close(); server.closeAllConnections(); rmSync(dir, { recursive: true, force: true });
