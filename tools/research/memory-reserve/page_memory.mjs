// The engine's memory in Chromium (docs/web-port/memory-reserve.md, section 2): the real engine through the page (web/server.mjs
// on this machine), a new game by the runtime's test script, then holiday; at each stage the engine's non-zero 64 KB pages
// per region and the renderer's /proc numbers (Linux). ALL=1: every league. The loader's check memory is seen through a
// wrap of WebAssembly.Memory.
// Usage: NODE_PATH=$(npm root -g) [ALL=1] [SEARCH=1] node page_memory.mjs <build-web folder> <game folder> <out.json> [minutes of holiday]
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
const REPO = new URL('../../..', import.meta.url).pathname.replace(/\/$/, '');
const { createApp } = await import(`${REPO}/web/server.mjs`);
const { createStats } = await import(`${REPO}/web/stats.mjs`);
const require = createRequire(`${process.env.NODE_PATH ?? ''}/`);
const { chromium } = require('playwright');
const build = resolve(process.argv[2]), game = resolve(process.argv[3]), out = process.argv[4], holidayMin = Number(process.argv[5] ?? 20);
const server = createApp({ gameDir: game, buildDir: build, manifestPath: join(REPO, 'tools/clean_files/manifest.tsv'),
  stats: createStats({ log: () => {} }), statsMode: 'optout' });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
const W = (x) => Math.floor(x * 1280 / 800), H = (y) => Math.floor(y * 800 / 600);
const c = (ms, x, y) => `${ms} click ${W(x)} ${H(y)}`;
const NEW = ['wait screen:0x823950 600000', c(8200, 522, 272), c(8500, 662, 524), 'wait setup', c(2500, 277, 177), 'wait leagues',
  ...(process.env.ALL ? [c(2500, 592, 155), c(4500, 705, 572), 'wait screen:0x81e8d0', c(3000, 217, 285), c(5000, 705, 572), 'wait typing 1500000'] : [c(2500, 705, 572), 'wait typing']), '1000 type Test', c(3000, 560, 310), '4000 type Smoke', c(7000, 705, 572), 'wait screen:0x821900',
  c(1000, 705, 572), 'wait screen:0x822260', c(1000, 155, process.env.ALL ? 190 : 163), 'wait screen:0x454900', c(1000, 722, 14), 'wait screen:0x822aa0',
  c(1000, 705, 572), 'wait screen:0x81ff10', c(1000, 705, 572), 'wait first-news 1500000', ...(process.env.SEARCH ? ['20000 click ' + W(45) + ' ' + H(165), 'wait popup', '1000 click 239 349', 'wait screen:0x808690', '60000 click ' + W(359) + ' ' + H(573), 'wait screen:0x7881e0'] : []), '60000 click ' + W(45) + ' ' + H(165), 'wait popup',
  '1000 click 199 474', 'wait screen:0x6b2d80', c(1000, 705, 572)].join('; ');
const MB = 1048576;
const browser = await chromium.launch({ args: ['--enable-features=WebAssemblyExperimentalJSPI'] });
const stages = [];
function renderers() {
  const res = [];
  for (const pid of readdirSync('/proc').filter((d) => /^\d+$/.test(d))) {
    try { const cmd = readFileSync(`/proc/${pid}/cmdline`, 'utf8'); if (/--type=renderer/.test(cmd) && !/extension/.test(cmd)) res.push(Number(pid)); } catch {}
  }
  return res;
}
function procInfo() {
  const r = [];
  for (const pid of renderers()) {
    let st = '', sm = '';
    try { st = readFileSync(`/proc/${pid}/status`, 'utf8'); sm = readFileSync(`/proc/${pid}/smaps`, 'utf8'); } catch { continue; }
    const kv = (k) => Number((st.match(new RegExp(`${k}:\\s+(\\d+)`)) ?? [0, 0])[1]) / 1024;
    // the largest mappings (the wasm reservations are 8-10 GB)
    const maps = []; let cur = null;
    for (const line of sm.split('\n')) {
      const m = /^([0-9a-f]+)-([0-9a-f]+) (\S+)/.exec(line);
      if (m) { cur = { size: (parseInt(m[2], 16) - parseInt(m[1], 16)) / MB, perm: m[3] }; maps.push(cur); continue; }
      const f = /^(Rss|Private_Dirty|Anonymous):\s+(\d+) kB/.exec(line); if (f && cur) cur[f[1]] = Number(f[2]) / 1024;
    }
    const big = maps.filter((m) => m.size >= 4000).map((m) => ({ sizeMB: Math.round(m.size), rssMB: Math.round(m.Rss ?? 0), perm: m.perm }));
    r.push({ pid, VmRSS: kv('VmRSS'), RssAnon: kv('RssAnon'), VmSize: kv('VmSize'), big });
  }
  return r.filter((x) => x.big.length);
}
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  await ctx.addInitScript((s) => {
    window.__mems = []; window.__memGone = []; const fr = new FinalizationRegistry((k) => window.__memGone.push({ k, at: performance.now() }));
    const keep = (r) => { try { const inst = r.instance ?? r; const m = inst.exports?.memory; if (m) window.__engineMem = m; } catch {} return r; };
    const is = WebAssembly.instantiateStreaming, i = WebAssembly.instantiate;
    WebAssembly.instantiateStreaming = (...a) => is.apply(WebAssembly, a).then(keep);
    WebAssembly.instantiate = (...a) => i.apply(WebAssembly, a).then(keep);
    const M = WebAssembly.Memory;
    WebAssembly.Memory = function (d) { const m = new M(d); window.__mems.push({ ref: new WeakRef(m), at: performance.now(), init: d.initial }); fr.register(m, window.__mems.length - 1); return m; };
    WebAssembly.Memory.prototype = M.prototype;
    let mod;
    Object.defineProperty(window, 'Module', { configurable: true, get: () => mod, set: (m) => {
      mod = m;
      if (m && Array.isArray(m.preRun)) m.preRun.push(() => { m.ENV.RECOMP_SCRIPT = s; m.ENV.RECOMP_NO_BOX = '1'; });
    } });
    localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); localStorage.setItem('cm0102-stats', 'off');
  }, NEW);
  const p = await ctx.newPage();
  const snap = async (name) => {
    const m = await p.evaluate(() => {
      const mem = window.__engineMem; if (!mem) return null;
      const buf = mem.buffer, n = buf.byteLength / 65536, words = new Uint32Array(buf), pages = new Uint8Array(n);
      for (let pg = 0; pg < n; pg++) { const b = pg * 16384; for (let k = 0; k < 16384; k++) if (words[b + k] !== 0) { pages[pg] = 1; break; } }
      // runs of non-zero pages by 1 MB granule for the report
      const regions = {};
      const R = [['low page..PE image (0-0x10000000)', 0, 0x10000000], ['game stack (0x10000000-0x11000000)', 0x10000000, 0x11000000],
        ['gap 0x11000000-0x21000000', 0x11000000, 0x21000000], ['host data/stack/malloc (0x21000000-0x50000000)', 0x21000000, 0x50000000],
        ['player-search zone (0x50000000-0x60000000)', 0x50000000, 0x60000000], ['static block (0x60000000-0x62000000)', 0x60000000, 0x62000000],
        ['gap 0x62000000-0x70000000', 0x62000000, 0x70000000], ['guest heap (0x70000000-)', 0x70000000, 0x100000000]]; window.__dummy = 0;
      for (const [k, a, b] of R) { let c = 0; for (let pg = a / 65536; pg < Math.min(n, b / 65536); pg++) c += pages[pg]; regions[k] = +(c / 16).toFixed(1); }
      // first/last non-zero page of each region
      const span = (a, b) => { let lo = -1, hi = -1; for (let pg = a / 65536; pg < Math.min(n, b / 65536); pg++) if (pages[pg]) { if (lo < 0) lo = pg; hi = pg; } return lo < 0 ? null : ['0x' + (lo * 65536).toString(16), '0x' + ((hi + 1) * 65536).toString(16)]; };
      const spans = {}; for (const [k, a, b] of R) spans[k] = span(a, b);
      let nz = 0; for (const v of pages) nz += v;
      return { memoryMB: buf.byteLength / 1048576, nonZeroMB: nz / 16, regions, spans, otherMems: window.__mems.map((x) => ({ at: Math.round(x.at), init: x.init, alive: Boolean(x.ref.deref()), mb: x.ref.deref() ? x.ref.deref().buffer.byteLength / 1048576 : null })), gone: window.__memGone.map((g) => ({ k: g.k, at: Math.round(g.at) })), now: Math.round(performance.now()) };
    });
    const log = await p.evaluate(() => document.getElementById('log')?.textContent ?? '');
    const heap = [...log.matchAll(/recomp: (web memory[^\n]*|heap[^\n]*|season[^\n]*report[^\n]*)/g)].map((x) => x[1]).slice(-4);
    const crumb = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('cm0102-visit'))?.crumb ?? null; } catch { return null; } });
    const s = { name, t: new Date().toISOString(), mem: m, proc: procInfo(), crumb, heap };
    stages.push(s); console.log(JSON.stringify(s)); writeFileSync(out, JSON.stringify(stages, null, 1));
  };
  await p.goto(BASE);
  await snap('page loaded (before Start)');
  await p.waitForSelector('#go, #canvas[data-engine="1"], #whatsnew[open]', { timeout: 600000 });
  if (await p.locator('#whatsnew[open]').isVisible().catch(() => false)) await p.click('#whatsnew-ok');
  await p.waitForSelector('#go, #canvas[data-engine="1"]', { timeout: 600000 });
  if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
  await p.waitForFunction(() => window.__engineMem, null, { timeout: 900000 });
  await snap('engine instantiated');
  await p.waitForFunction(() => /settings screen|screen:0x823950|script reached screen:0x823950/.test(document.getElementById('log')?.textContent ?? ''), null, { timeout: 900000 }).catch(() => {});
  await new Promise((r) => setTimeout(r, 5000));
  await snap('first-start settings screen');
  await p.waitForFunction(() => /script reached first-news/.test(document.getElementById('log')?.textContent ?? ''), null, { timeout: 1800000 });
  await new Promise((r) => setTimeout(r, 5000));
  await snap('new game, first news');
  if (process.env.SEARCH) { await p.waitForFunction(() => /script reached screen:0x808690/.test(document.getElementById('log')?.textContent ?? ''), null, { timeout: 900000 }).catch(() => {}); await new Promise((r) => setTimeout(r, 30000)); await snap('player search open'); }
  for (let k = 1; k <= holidayMin; k++) {
    await new Promise((r) => setTimeout(r, 60000));
    if (k % 5 === 0 || k === holidayMin) await snap(`holiday +${k} min`);
  }
  const log = await p.evaluate(() => document.getElementById('log')?.textContent ?? '');
  writeFileSync(out.replace(/\.json$/, '.log'), log);
} finally { await browser.close(); server.close(); }
