// The vault's read cache (web/vault.js: PIECE 4 MB, KEEP_PIECES 12, "48 MB"): what it holds after a save was read, and
// what a smaller one costs in reads of the browser's storage. Experiment 2 of docs/research/2026-12-26-stop-experiments.md.
//
// Chromium with a real IndexedDB and a small folder like Emscripten's MEMFS, as web/test/vault-check.cjs. No engine, no
// game files, no real save: the "save" is SIZE MB of made-up bytes, so the ORDER of the reads is not the game's. Two
// orders are read: the whole file from its start to its end, and a model of a load ("members": before each of 138
// members the file's first 64 KB, then the member; one member of 30% of the file, three of 10%, the rest equal). The
// real order comes from a run of the real engine (probe.js beside this file).
//
//   NODE_PATH=$(npm root -g) node vault_pieces.mjs [size in MB, default 120] [pieces kept, default 12,3,1]
//
// About 10 s for each number of pieces. It changes nothing in web/: the page here gets vault.js with two lines changed
// on the way (the number of pieces kept, and the cache made visible to the measurement).
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { join, basename } from 'node:path';

const require = createRequire(`${process.env.NODE_PATH ?? ''}/`);
const { chromium } = require('playwright');
const WEB = new URL('../../../web/', import.meta.url).pathname;
const SIZE_MB = Number(process.argv[2] ?? 120), KEEPS = (process.argv[3] ?? '12,3,1').split(',').map(Number);
const MB = 1048576;

// vault.js with the number of pieces kept changed and the cache visible. Each change must hit exactly one line.
function patched(keep) {
  let text = readFileSync(join(WEB, 'vault.js'), 'utf8');
  const swap = (from, to) => {
    if (text.split(from).length !== 2) throw new Error(`vault.js changed: "${from}" is not there exactly once`);
    text = text.replace(from, to);
  };
  swap('const KEEP_PIECES = 12;', `const KEEP_PIECES = ${keep};`);
  swap('const pieces = new Map();', 'const pieces = (globalThis.__pieces = new Map());');
  return text;
}
const server = createServer((q, r) => {
  const url = new URL(q.url, 'http://x');
  if (url.pathname === '/') { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<!doctype html><title>vault pieces</title>'); return; }
  try {
    const name = basename(url.pathname);
    const body = name === 'vault.js' && url.searchParams.has('keep') ? patched(Number(url.searchParams.get('keep'))) : readFileSync(join(WEB, name));
    r.writeHead(200, { 'content-type': 'text/javascript' }); r.end(body);
  } catch (e) { r.writeHead(404); r.end(String(e.message)); }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const BASE = `http://127.0.0.1:${server.address().port}/`;

// The renderer of this run's browser: the process with the mark in its parents' command line and the most memory.
const MARK = `--vault-pieces=${process.pid}`;
const parent = (pid) => { try { return Number(readFileSync(`/proc/${pid}/stat`, 'utf8').replace(/^.*\) /, '').split(' ')[1]); } catch { return 0; } };
const mine = (pid) => { for (let p = Number(pid), k = 0; p > 1 && k < 6; p = parent(p), k++) { try { if (readFileSync(`/proc/${p}/cmdline`, 'utf8').includes(MARK)) return true; } catch { return false; } } return false; };
function rendererAnon() {
  let most = 0;
  for (const pid of readdirSync('/proc').filter((d) => /^\d+$/.test(d))) {
    try {
      const cmd = readFileSync(`/proc/${pid}/cmdline`, 'utf8');
      if (!/--type=renderer/.test(cmd) || !mine(pid)) continue;
      most = Math.max(most, Number(/RssAnon:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))?.[1] ?? 0) / 1024);
    } catch { /* gone */ }
  }
  return most;
}

async function run(keep) {
  const browser = await chromium.launch({ args: ['--enable-precise-memory-info', MARK] });
  try {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await page.goto(BASE);
    const gc = async () => { await cdp.send('HeapProfiler.collectGarbage'); await new Promise((r) => setTimeout(r, 400)); };
    const mem = async () => { await gc(); return { anon: rendererAnon(), js: await page.evaluate(() => performance.memory.usedJSHeapSize / 1048576) }; };
    // The folder, the vault and the stored "save".
    await page.evaluate(async ({ keep, size }) => {
      const { createVault, PIECE } = await import(`/vault.js?keep=${keep}`);
      const nodes = new Map(), dirs = new Set(['/', '/user']);
      const enoent = (p) => Object.assign(new Error(`ENOENT ${p}`), { errno: 44 });
      const memRead = (stream, buffer, offset, length, position) => {
        const c = stream.node.contents, n = Math.max(0, Math.min(length, stream.node.usedBytes - position));
        buffer.set(c.subarray(position, position + n), offset);
        return n;
      };
      const FS = {
        streams: [], cwd: () => '/',
        mkdirTree: (p) => { let cur = ''; for (const part of p.split('/').filter(Boolean)) { cur += `/${part}`; dirs.add(cur); } },
        modeStringToFlags: (m) => (m.includes('w') ? 577 : 0),
        lookupPath(p) { if (nodes.has(p)) return { node: nodes.get(p) }; if (dirs.has(p)) return { node: { path: p } }; throw enoent(p); },
        getPath: (n) => n.path,
        writeFile(p, data) { const n = nodes.get(p) ?? { path: p, stream_ops: { read: memRead } }; nodes.set(p, n); n.contents = data; n.usedBytes = data.length; n.mtime = Date.now(); },
        readFile(p) { const n = nodes.get(p); if (!n) throw enoent(p); return n.contents.slice(0, n.usedBytes); },
        unlink(p) { if (!nodes.delete(p)) throw enoent(p); },
        rename(a, b) { const n = nodes.get(a); if (!n) throw enoent(a); nodes.delete(a); nodes.set(b, n); n.path = b; },
        readdir(d) {
          if (!dirs.has(d)) throw enoent(d);
          const names = new Set(['.', '..']);
          for (const p of [...nodes.keys(), ...dirs]) if (p.startsWith(`${d}/`)) names.add(p.slice(d.length + 1).split('/')[0]);
          return [...names];
        },
        stat(p) {
          if (nodes.has(p)) return { mode: 0o100644, size: nodes.get(p).usedBytes, mtime: new Date(nodes.get(p).mtime) };
          if (dirs.has(p)) return { mode: 0o040755, size: 0, mtime: new Date(0) };
          throw enoent(p);
        },
        isFile: (m) => (m & 0o170000) === 0o100000, isDir: (m) => (m & 0o170000) === 0o040000,
      };
      const vault = createVault({ FS, stable: 0 });
      await vault.open(); vault.active = true; await vault.mount();
      const name = '/user/Stand-in.sav';
      // Each 64 KB block begins with its own number, so a read can be checked; the rest is noise that does not pack.
      const bytes = new Uint8Array(size);
      for (let at = 0; at < size; at += 65536) crypto.getRandomValues(bytes.subarray(at, Math.min(size, at + 65536)));
      const view = new DataView(bytes.buffer);
      for (let at = 0; at + 4 <= size; at += 65536) view.setUint32(at, at / 65536, true);
      FS.writeFile(name, bytes);
      await vault.persist();
      const node = FS.lookupPath(name).node;
      const reads = { n: 0, bytes: 0, ms: 0 };
      const real = Blob.prototype.arrayBuffer;
      Blob.prototype.arrayBuffer = async function () { const t = performance.now(); try { return await real.call(this); } finally { reads.n++; reads.bytes += this.size; reads.ms += performance.now() - t; } };
      const read = async (position, length) => {
        const wait = vault.readForGame(node, position, length);
        if (wait) await wait;
        const buf = new Uint8Array(length), n = node.stream_ops.read({ node }, buf, 0, length, position);
        if (position % 65536 === 0 && n >= 4 && new DataView(buf.buffer).getUint32(0, true) !== position / 65536) throw new Error(`wrong bytes at ${position}`);
        return n;
      };
      const span = async (from, to) => { for (let at = from; at < to; at += 65536) await read(at, Math.min(65536, to - at)); };
      // order(fn): one pass of reads with the storage reads counted. The game opens the file, reads and closes it.
      const order = async (fn) => {
        Object.assign(reads, { n: 0, bytes: 0, ms: 0 });
        const w = vault.openForGame(node, 0);
        if (w) await w;
        const t = performance.now();
        await fn();
        const ms = performance.now() - t;
        vault.settle(node);
        return { ms: Math.round(ms), reads: reads.n, readMB: +(reads.bytes / 1048576).toFixed(0), msPerRead: reads.n ? +(reads.ms / reads.n).toFixed(1) : 0 };
      };
      const members = () => {                      // the model: 138 members, the first 64 KB of the file before each
        const sizes = [0.30, 0.10, 0.10, 0.10, ...Array(134).fill(0.40 / 134)].map((f) => Math.floor(f * size / 65536) * 65536);
        let at = 65536;
        return sizes.map((s) => { const m = [at, Math.min(size, at + s)]; at = m[1]; return m; });
      };
      window.__run = {
        state: () => ({ stored: node.vault, inMemory: node.contents.length, piece: PIECE }),
        held: () => { let b = 0; for (const p of globalThis.__pieces.values()) b += p.length; return { pieces: globalThis.__pieces.size, MB: +(b / 1048576).toFixed(1) }; },
        clear: () => globalThis.__pieces.clear(),
        whole: () => order(() => span(0, size)),
        members: () => order(async () => { for (const [from, to] of members()) { await read(0, 65536); await span(from, to); } }),
      };
    }, { keep, size: SIZE_MB * MB });
    const state = await page.evaluate(() => window.__run.state());
    if (state.stored !== 'out' || state.inMemory !== 0) throw new Error(`the stand-in save is not a placeholder: ${JSON.stringify(state)}`);
    const before = await mem();
    const whole = await page.evaluate(() => window.__run.whole());
    const held = await page.evaluate(() => window.__run.held());
    const after = await mem();
    const model = await page.evaluate(() => { window.__run.clear(); return window.__run.members(); });
    // A phone's processor, roughly: Chromium's own slow-down of the page's thread by 4 (the storage's process is not slowed).
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const slow = await page.evaluate(() => { window.__run.clear(); return window.__run.whole(); });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await page.evaluate(() => window.__run.clear());
    const empty = await mem();
    return { keep, whole, held, model, slow, heldAnon: +(after.anon - empty.anon).toFixed(0), heldJs: +(after.js - empty.js).toFixed(0), anonBefore: +before.anon.toFixed(0), version: browser.version() };
  } finally { await browser.close(); }
}

const rows = [];
for (const keep of KEEPS) rows.push(await run(keep));
server.close();
console.log(`Chromium ${rows[0].version}, a stand-in save of ${SIZE_MB} MB in a real IndexedDB, pieces of 4 MB.`);
console.log('pieces kept | held after the read: pieces, MB (tab +MB, JS heap +MB) | whole file: storage reads, MB, s, ms a read | model of a load: reads, MB, s | whole file, processor 4 times slower: s, ms a read');
for (const r of rows) {
  console.log(`${String(r.keep).padStart(11)} | ${r.held.pieces}, ${r.held.MB} MB (+${r.heldAnon}, +${r.heldJs}) | ${r.whole.reads}, ${r.whole.readMB} MB, ${(r.whole.ms / 1000).toFixed(1)} s, ${r.whole.msPerRead} ms | ${r.model.reads}, ${r.model.readMB} MB, ${(r.model.ms / 1000).toFixed(1)} s | ${(r.slow.ms / 1000).toFixed(1)} s, ${r.slow.msPerRead} ms`);
}
