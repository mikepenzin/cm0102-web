// The memory of a tab that sits idle (docs/research/idle-memory-growth.md): the real engine through the page
// (web/server.mjs on this machine), to a stage, then N minutes without a click. Each minute: every Chromium process's
// RssAnon and PSS (/proc), the renderer's mappings (smaps) and the page's JS heap. With TRACE=1, Chromium's
// memory-infra dumps (detailed) at the start, in the middle and at the end, and the allocators that grew.
//
//   NODE_PATH=$(npm root -g) [ENV...] node idle_probe.mjs <build-web folder> <game folder> <out.json>
//
// ENV: MIN=10 (minutes idle)  STAGE=game|start|page (first news | the settings screen of a first start | Start not clicked)
//   ENGINE=asyncify (?engine=asyncify; needs <build-web>-asyncify beside the build folder)
//   HEADED=1 (a real window: run under xvfb-run)  CHANNEL=chrome (the system's Chrome instead of Playwright's Chromium)
//   HIDDEN=1 (another tab in front for the idle time; with HEADED the tab is really hidden)
//   TRACE=1 (memory-infra dumps)  DUMPEVERY=<minutes> (default: half of MIN)  GC=1 (at the end: a forced collection, then one more sample and dump)
//   Chromium's own output (V8's --trace-gc with JSFLAGS) comes with DEBUG=pw:browser*  ARGS="--flag --flag" (more Chromium flags)  JSFLAGS="--no-wasm-tier-up" (V8 flags)
//   PATCH=<name>[,<name>] (page-side experiments, see PATCHES below)
//   OLDSLEEP=1 (?ticksleep=0: the engine's own sleep, a new timer each time, as before the fix in web/loader.js)
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
const REPO = new URL('../../..', import.meta.url).pathname.replace(/\/$/, '');
const { createApp } = await import(`${REPO}/web/server.mjs`);
const { createStats } = await import(`${REPO}/web/stats.mjs`);
const require = createRequire(`${process.env.NODE_PATH ?? ''}/`);
const { chromium } = require('playwright');
const build = resolve(process.argv[2]), game = resolve(process.argv[3]), out = process.argv[4];
const E = process.env, MIN = Number(E.MIN ?? 10), STAGE = E.STAGE ?? 'game', DUMPEVERY = Number(E.DUMPEVERY ?? Math.max(1, Math.floor(MIN / 2)));
const asyncifyDir = existsSync(`${build}-asyncify`) ? `${build}-asyncify` : null;
const server = createApp({ gameDir: game, buildDir: build, asyncifyDir, manifestPath: join(REPO, 'tools/clean_files/manifest.tsv'),
  stats: createStats({ log: () => {} }), statsMode: 'optout' });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
const W = (x) => Math.floor(x * 1280 / 800), H = (y) => Math.floor(y * 800 / 600);
const c = (ms, x, y) => `${ms} click ${W(x)} ${H(y)}`;
// The runtime's test script (user32.c): a new game, England, Arsenal, widescreen, to the first news. STAGE=start stops
// at the settings screen of a first start.
const NEW = STAGE === 'start' ? 'wait screen:0x823950 600000' : ['wait screen:0x823950 600000', c(8200, 522, 272), c(8500, 662, 524), 'wait setup', c(2500, 277, 177), 'wait leagues',
  c(2500, 705, 572), 'wait typing', '1000 type Test', c(3000, 560, 310), '4000 type Smoke', c(7000, 705, 572), 'wait screen:0x821900',
  c(1000, 705, 572), 'wait screen:0x822260', c(1000, 155, 163), 'wait screen:0x454900', c(1000, 722, 14), 'wait screen:0x822aa0',
  c(1000, 705, 572), 'wait screen:0x81ff10', c(1000, 705, 572), 'wait first-news 1500000'].join('; ');

// Page-side experiments, each before any page script runs.
const PATCHES = {
  // every sleep of the engine lasts at least 250 ms: 4 suspend/resume rounds a second instead of ~80 to 1000
  slowsleep: () => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, (ms ?? 0) <= 4 && window.__engineUp ? 250 : ms, ...a); },
  // count the engine's sleeps (setTimeout of 0..4 ms) and the frames the canvas presents
  count: () => {
    window.__n = { timeouts: 0, short: 0, raf: 0, draws: 0, tex: 0, msgs: 0 };
    const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => { window.__n.timeouts++; if ((ms ?? 0) <= 4) window.__n.short++; return st(f, ms, ...a); };
    const raf = window.requestAnimationFrame; window.requestAnimationFrame = (f) => { window.__n.raf++; return raf(f); };
    const gc = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...a) {
      const ctx = gc.call(this, kind, ...a);
      if (ctx && !ctx.__counted && /webgl/.test(kind)) {
        ctx.__counted = true; window.__n.kind = kind;
        for (const [k, key] of [['drawArrays', 'draws'], ['drawElements', 'draws'], ['texSubImage2D', 'tex'], ['texImage2D', 'tex']]) {
          const real = ctx[k]; ctx[k] = function (...b) { window.__n[key]++; return real.apply(this, b); };
        }
      } else if (ctx && !ctx.__counted) { ctx.__counted = true; window.__n.kind = kind; }
      return ctx;
    };
  },
  // the proposed fix's idea: the engine's short sleeps wait on one repeating timer, not on a new timer each
  interval: () => {
    const st = window.setTimeout; let waiting = [], id = null, empty = 0;
    const tick = () => {
      if (!waiting.length) { if (++empty > 250) { clearInterval(id); id = null; } return; }
      empty = 0; const now = performance.now(), due = waiting.filter((w) => now - w.at >= w.ms); if (!due.length) return;
      waiting = waiting.filter((w) => now - w.at < w.ms); for (const w of due) w.f();
    };
    window.setTimeout = (f, ms, ...a) => {
      if (!window.__engineUp || (ms ?? 0) > 4 || a.length) return st(f, ms, ...a);
      waiting.push({ f, ms: ms ?? 0, at: performance.now() }); if (id === null) { empty = 0; id = setInterval(tick, 4); }
      return 0;
    };
  },
  // the busy sign does not animate (ui.js mountBusy: an animation set back four times a second, and its spinner)
  nobusy: () => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...a) { return this.id === 'busy' ? { set currentTime(v) {} } : animate.apply(this, a); };
    addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '#busy .spin { animation: none !important; }'; document.head.append(st); });
  },
  // SDL's sound never asks the page for samples (its ScriptProcessorNode gets no events)
  noaudio: () => {
    const real = AudioContext.prototype.createScriptProcessor;
    AudioContext.prototype.createScriptProcessor = function (...a) { const n = real.apply(this, a); Object.defineProperty(n, 'onaudioprocess', { set() {}, get() { return null; } }); return n; };
  },
  // no console output from the page or the engine
  noconsole: () => { for (const k of ['log', 'info', 'warn', 'error', 'debug']) console[k] = () => {}; },
};

const args = ['--enable-features=WebAssemblyExperimentalJSPI', '--enable-precise-memory-info', ...(E.ARGS ? E.ARGS.split(/\s+/) : []), ...(E.JSFLAGS ? [`--js-flags=${E.JSFLAGS}`] : [])];
const MARK = `--idle-probe=${process.pid}`;                          // finds this run's browser among others on the machine
const browser = await chromium.launch({ headless: !E.HEADED, channel: E.CHANNEL || undefined, args: [...args, MARK] });
const MB = 1048576;
const parent = (pid) => { try { return Number(readFileSync(`/proc/${pid}/stat`, 'utf8').replace(/^.*\) /, '').split(' ')[1]); } catch { return 0; } };
function mine(pid) {
  for (let p = Number(pid), k = 0; p > 1 && k < 6; p = parent(p), k++) { try { if (readFileSync(`/proc/${p}/cmdline`, 'utf8').includes(MARK)) return true; } catch { return false; } }
  return false;
}
function procs() {
  const res = [];
  for (const pid of readdirSync('/proc').filter((d) => /^\d+$/.test(d))) {
    try {
      const cmd = readFileSync(`/proc/${pid}/cmdline`, 'utf8');
      if (!/chrom/i.test(cmd) || !/--user-data-dir|--type=/.test(cmd) || !mine(pid)) continue;
      const type = /--type=([\w-]+)/.exec(cmd)?.[1] ?? 'browser';
      if (type === 'zygote' || /crashpad_handler/.test(cmd)) continue;
      const st = readFileSync(`/proc/${pid}/status`, 'utf8'), roll = readFileSync(`/proc/${pid}/smaps_rollup`, 'utf8');
      const kv = (s, k) => Math.round(Number((s.match(new RegExp(`${k}:\\s+(\\d+)`)) ?? [0, 0])[1]) / 102.4) / 10;
      res.push({ pid: Number(pid), type: type === 'utility' ? `utility:${/--utility-sub-type=([\w.]+)/.exec(cmd)?.[1] ?? ''}` : type,
        RssAnon: kv(st, 'RssAnon'), RssFile: kv(st, 'RssFile'), RssShmem: kv(st, 'RssShmem'), Pss: kv(roll, 'Pss'), Swap: kv(st, 'VmSwap') });
    } catch { /* gone */ }
  }
  return res;
}
// The renderer's mappings: resident MB by start address, with what they are.
function mappings(pid) {
  const maps = new Map(); let cur = null;
  let sm = ''; try { sm = readFileSync(`/proc/${pid}/smaps`, 'utf8'); } catch { return maps; }
  for (const line of sm.split('\n')) {
    const m = /^([0-9a-f]+)-([0-9a-f]+) (\S+) \S+ \S+ \S+\s*(.*)$/.exec(line);
    if (m) { cur = { start: m[1], sizeMB: (parseInt(m[2], 16) - parseInt(m[1], 16)) / MB, perm: m[3], name: m[4] || 'anon', rss: 0 }; maps.set(`${m[1]} ${m[3]} ${cur.name}`, cur); continue; }
    const f = /^Rss:\s+(\d+) kB/.exec(line); if (f && cur) cur.rss = Number(f[1]) / 1024;
  }
  return maps;
}
// Resident MB by kind of mapping (permission and name, addresses dropped), and the single mappings that grew most.
function mapDiff(a, b) {
  const kinds = {}, single = [];
  const kindOf = (m) => `${m.perm} ${m.name.replace(/\/.*\//, '').replace(/\d{3,}/g, '#')}${m.sizeMB >= 1024 ? ' (>=1 GB reserve)' : ''}`;
  for (const [k, m] of b) {
    const d = m.rss - (a.get(k)?.rss ?? 0);
    kinds[kindOf(m)] = (kinds[kindOf(m)] ?? 0) + d;
    if (Math.abs(d) >= 1) single.push({ at: m.start, perm: m.perm, name: m.name, sizeMB: Math.round(m.sizeMB), from: +(a.get(k)?.rss ?? 0).toFixed(1), to: +m.rss.toFixed(1) });
  }
  for (const [k, m] of a) if (!b.has(k)) kinds[kindOf(m)] = (kinds[kindOf(m)] ?? 0) - m.rss;
  return { kinds: Object.fromEntries(Object.entries(kinds).filter(([, v]) => Math.abs(v) >= 0.5).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).map(([k, v]) => [k, +v.toFixed(1)])),
    single: single.sort((x, y) => Math.abs(y.to - y.from) - Math.abs(x.to - x.from)).slice(0, 12) };
}

const result = { env: Object.fromEntries(['MIN', 'STAGE', 'ENGINE', 'HEADED', 'CHANNEL', 'HIDDEN', 'TRACE', 'ARGS', 'JSFLAGS', 'PATCH', 'OLDSLEEP'].filter((k) => E[k]).map((k) => [k, E[k]])),
  version: browser.version(), samples: [] };
const save = () => writeFileSync(out, JSON.stringify(result, null, 1));
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  await ctx.addInitScript((s) => {
    let mod;
    Object.defineProperty(window, 'Module', { configurable: true, get: () => mod, set: (m) => {
      mod = m;
      if (m && Array.isArray(m.preRun)) m.preRun.push(() => { m.ENV.RECOMP_SCRIPT = s; m.ENV.RECOMP_NO_BOX = '1'; window.__engineUp = true; });
    } });
    localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); localStorage.setItem('cm0102-stats', 'off');
  }, NEW);
  for (const name of (E.PATCH ?? '').split(',').filter(Boolean)) await ctx.addInitScript(PATCHES[name]);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('page error:', String(e.message).slice(0, 300)));
  const logText = () => p.evaluate(() => document.getElementById('log')?.textContent ?? '');
  const query = [E.ENGINE && `engine=${E.ENGINE}`, E.OLDSLEEP && 'ticksleep=0'].filter(Boolean).join('&');
  await p.goto(`${BASE}/${query ? `?${query}` : ''}`);
  if (STAGE !== 'page') {
    await p.waitForSelector('#go, #canvas[data-engine="1"], #whatsnew[open]', { timeout: 600000 });
    if (await p.locator('#whatsnew[open]').isVisible().catch(() => false)) await p.click('#whatsnew-ok');
    await p.waitForSelector('#go, #canvas[data-engine="1"]', { timeout: 600000 });
    if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
    const mark = STAGE === 'start' ? /script reached screen:0x823950/ : /script reached first-news/;
    await p.waitForFunction((src) => new RegExp(src).test(document.getElementById('log')?.textContent ?? ''), mark.source, { timeout: 1800000 });
  }
  await new Promise((r) => setTimeout(r, 20000));                    // the stage settles
  result.engineLine = (await logText()).split('\n').find((l) => /page: engine/.test(l)) ?? null;
  let other = null;
  if (E.HIDDEN) { other = await ctx.newPage(); await other.goto('about:blank'); await other.bringToFront(); }
  result.hidden = await p.evaluate(() => document.visibilityState);

  // memory-infra: detailed dumps asked for by hand, read at the end
  let cdp = null; const dumps = [];
  if (E.TRACE) {
    cdp = await browser.newBrowserCDPSession();
    await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { recordMode: 'recordUntilFull',
      includedCategories: ['disabled-by-default-memory-infra'], excludedCategories: ['*'],
      memoryDumpConfig: { triggers: [{ mode: 'detailed', periodic_interval_ms: 86400000 }] } } });
  }
  const dump = async (label) => { if (cdp) { const r = await cdp.send('Tracing.requestMemoryDump', { levelOfDetail: 'detailed' }); dumps.push({ label, guid: r.dumpGuid, ok: r.success }); } };

  const all0 = procs();
  const rpid = all0.filter((x) => x.type === 'renderer').sort((a, b) => b.RssAnon - a.RssAnon)[0].pid;
  result.rendererPid = rpid;
  const maps0 = mappings(rpid); let mapsMid = null;
  const sample = async (min) => {
    const page = await p.evaluate(() => ({ js: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 104857.6) / 10, log: (document.getElementById('log')?.textContent ?? '').length,
      n: window.__n ? { ...window.__n } : undefined, hidden: document.hidden,
      anims: document.getAnimations().filter((a) => a.playState === 'running').map((a) => `${a.effect?.target?.id || a.effect?.target?.className || a.effect?.target?.tagName}:${a.animationName ?? 'script'}`).join(' '),
      rest: document.getElementById('busy')?.classList.contains('rest') })).catch(() => null);
    const s = { min, procs: procs(), page };
    result.samples.push(s);
    const r = s.procs.find((x) => x.pid === rpid), g = s.procs.find((x) => x.type === 'gpu-process'), b = s.procs.find((x) => x.type === 'browser');
    console.log(`${String(min).padStart(3)} min  renderer RssAnon ${r?.RssAnon} Pss ${r?.Pss} Shmem ${r?.RssShmem} | gpu ${g?.RssAnon ?? '-'} | browser ${b?.RssAnon} | js ${page?.js} log ${page?.log}${page?.n ? ' n ' + JSON.stringify(page.n) : ''} | busy ${page?.rest ? 'rests' : 'goes'}; running: ${page?.anims || 'none'}`);
    save();
  };
  await dump('0'); await sample(0);
  for (let k = 1; k <= MIN; k++) {
    await new Promise((r) => setTimeout(r, 60000));
    await sample(k);
    if (k === Math.floor(MIN / 2)) mapsMid = mappings(rpid);
    if (k % DUMPEVERY === 0 && k < MIN) await dump(String(k));
  }
  await dump(String(MIN));
  const mapsEnd = mappings(rpid);
  if (E.GC) {
    const pc = await ctx.newCDPSession(p);
    await pc.send('HeapProfiler.collectGarbage'); await new Promise((r) => setTimeout(r, 15000));
    await sample(MIN + 0.3); await dump('after forced collection');
  }
  await new Promise((r) => setTimeout(r, 3000));
  result.maps = { firstHalf: mapDiff(maps0, mapsMid ?? maps0), secondHalf: mapDiff(mapsMid ?? maps0, mapsEnd), whole: mapDiff(maps0, mapsEnd) };
  if (other) { await p.bringToFront(); await new Promise((r) => setTimeout(r, 30000)); await sample(MIN + 0.5); }

  if (cdp) {
    const events = [];
    cdp.on('Tracing.dataCollected', (d) => { for (const e of d.value) if (e.ph === 'v' || e.ph === 'V') events.push(e); });
    const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
    await cdp.send('Tracing.end'); await done;
    // allocator sizes of each dump, by process; the renderer's diff between the first and last dump
    const size = (a) => parseInt(a?.attrs?.size?.value ?? '0', 16) / MB;
    const byDump = {};
    // The trace's dumps in the order of their time: the first is the one Chromium makes at the start of the trace,
    // then ours in the order asked (the guid a request returns counts dumps outside the trace too).
    const at = {};
    for (const e of events) if (e.id) at[e.id] = Math.min(at[e.id] ?? Infinity, e.ts);
    Object.keys(at).sort((x, y) => at[x] - at[y]).slice(1).forEach((id, k) => { if (dumps[k]) dumps[k].guid = id; });
    for (const e of events) {
      const al = e.args?.dumps?.allocators; if (!al) continue;
      const d = (byDump[e.id] ??= {}), t = (d[e.pid] ??= {});
      for (const [name, a] of Object.entries(al)) if (a.attrs?.size) t[name] = +(size(a)).toFixed(2);
      if (e.args.dumps.process_totals) t.__totals = e.args.dumps.process_totals;
    }
    const KEYS = ['blink_gc', 'blink_gc/main/allocated_objects', 'blink_objects/blink_gc/main/DOMTimer', 'blink_objects/blink_gc/main/ScheduledAction', 'blink_objects/blink_gc/main/AudioProcessingEvent', 'v8', 'v8/main/heap', 'malloc', 'partition_alloc', 'partition_alloc/partitions/array_buffer', 'gpu', 'cc', 'skia', 'webgl'];
    const pick = (t) => Object.fromEntries(KEYS.map((k) => [k, +Object.entries(t).filter(([n]) => n === k || n.startsWith(`${k} (`)).reduce((a, [, v]) => a + v, 0).toFixed(1)]));
    result.timeline = dumps.map((d) => ({ label: d.label, ...pick(byDump[d.guid]?.[rpid] ?? {}) }));
    for (const t of result.timeline) console.log('dump', JSON.stringify(t));
    const lastDump = dumps.filter((d) => /^\d+$/.test(d.label)).pop();
    const first = byDump[dumps[0].guid]?.[rpid] ?? {}, mid = byDump[dumps[1]?.guid]?.[rpid] ?? {}, last = byDump[lastDump.guid]?.[rpid] ?? {};
    const grew = (a, b) => Object.fromEntries(Object.keys({ ...a, ...b }).filter((k) => k !== '__totals').map((k) => [k, +((b[k] ?? 0) - (a[k] ?? 0)).toFixed(2)])
      .filter(([, v]) => Math.abs(v) >= 0.3).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 60));
    const top = (t) => Object.fromEntries(Object.entries(t).filter(([k, v]) => k !== '__totals' && !k.includes('/') && v >= 0.5).sort((x, y) => y[1] - x[1]));
    result.trace = { dumps, rendererTop: { first: top(first), last: top(last) }, rendererGrew: { firstHalf: grew(first, mid), secondHalf: grew(mid, last), whole: grew(first, last) },
      others: Object.fromEntries(Object.keys(byDump[dumps[0].guid] ?? {}).filter((pid) => Number(pid) !== rpid).map((pid) => [pid, grew(byDump[dumps[0].guid][pid], byDump[dumps[dumps.length - 1].guid]?.[pid] ?? {})])) };
    writeFileSync(out.replace(/\.json$/, '.dumps.json'), JSON.stringify(byDump));
  }
  save();
  writeFileSync(out.replace(/\.json$/, '.log'), await logText());
} finally { await browser.close().catch(() => {}); server.close(); }
