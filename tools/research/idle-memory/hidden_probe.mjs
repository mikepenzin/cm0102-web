// The memory of a tab that is really hidden (docs/research/idle-memory-growth.md). Playwright makes every tab believe
// it is in view (its focus emulation), so this probe drives Chrome by hand over the DevTools protocol: the real engine
// to the first news, then another tab in front, and N minutes. Each minute the renderer's RssAnon; at the start and the
// end a memory-infra dump; then the tab in front again, a forced collection, and the last numbers.
//
//   [MIN=10] [OLDSLEEP=1] [HEADLESS=1] xvfb-run -a node hidden_probe.mjs <chrome binary> <build-web folder> <game folder> <out.json>
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, readdirSync, mkdtempSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
const REPO = new URL('../../..', import.meta.url).pathname.replace(/\/$/, '');
const { createApp } = await import(`${REPO}/web/server.mjs`);
const { createStats } = await import(`${REPO}/web/stats.mjs`);
const [chrome, build, game, out] = [process.argv[2], resolve(process.argv[3]), resolve(process.argv[4]), process.argv[5]];
const E = process.env, MIN = Number(E.MIN ?? 10), MB = 1048576;
const server = createApp({ gameDir: game, buildDir: build, manifestPath: join(REPO, 'tools/clean_files/manifest.tsv'), stats: createStats({ log: () => {} }), statsMode: 'optout' });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
const W = (x) => Math.floor(x * 1280 / 800), H = (y) => Math.floor(y * 800 / 600), c = (ms, x, y) => `${ms} click ${W(x)} ${H(y)}`;
const NEW = ['wait screen:0x823950 600000', c(8200, 522, 272), c(8500, 662, 524), 'wait setup', c(2500, 277, 177), 'wait leagues',
  c(2500, 705, 572), 'wait typing', '1000 type Test', c(3000, 560, 310), '4000 type Smoke', c(7000, 705, 572), 'wait screen:0x821900',
  c(1000, 705, 572), 'wait screen:0x822260', c(1000, 155, 163), 'wait screen:0x454900', c(1000, 722, 14), 'wait screen:0x822aa0',
  c(1000, 705, 572), 'wait screen:0x81ff10', c(1000, 705, 572), 'wait first-news 1500000'].join('; ');
const init = `(() => { let mod; const s = ${JSON.stringify(NEW)};
  Object.defineProperty(window, 'Module', { configurable: true, get: () => mod, set: (m) => { mod = m;
    if (m && Array.isArray(m.preRun)) m.preRun.push(() => { m.ENV.RECOMP_SCRIPT = s; m.ENV.RECOMP_NO_BOX = '1'; }); } });
  window.__n = { timeouts: 0, msgs: 0 };
  const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => { window.__n.timeouts++; return st(f, ms, ...a); };
  const pm = Worker.prototype.postMessage; Worker.prototype.postMessage = function (...a) { window.__n.msgs++; return pm.apply(this, a); };
  try { localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); localStorage.setItem('cm0102-stats', 'off'); } catch {} })();`;

const dir = mkdtempSync(join(tmpdir(), 'hidden-probe-'));
const proc = spawn(chrome, [`--user-data-dir=${dir}`, '--remote-debugging-port=0', '--no-sandbox', '--no-first-run', '--no-default-browser-check',
  '--enable-features=WebAssemblyExperimentalJSPI', '--enable-precise-memory-info', '--window-size=1320,960', ...(E.HEADLESS ? ['--headless=new'] : []), 'about:blank'], { stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (let k = 0; k < 100 && !existsSync(join(dir, 'DevToolsActivePort')); k++) await wait(200);
const [port, path] = readFileSync(join(dir, 'DevToolsActivePort'), 'utf8').trim().split('\n');
const ws = new WebSocket(`ws://127.0.0.1:${port}${path}`);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let next = 0; const pending = new Map(), events = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { const p = pending.get(d.id); pending.delete(d.id); d.error ? p.reject(new Error(d.error.message)) : p.resolve(d.result); } else events.push(d); };
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => { const id = ++next; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
const result = { env: { MIN, OLDSLEEP: E.OLDSLEEP, HEADLESS: E.HEADLESS }, samples: [] };
try {
  result.version = (await send('Browser.getVersion')).product;
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const page = (method, params) => send(method, params, sessionId);
  const js = async (expression) => (await page('Runtime.evaluate', { expression, returnByValue: true })).result.value;
  await page('Page.enable'); await page('Page.addScriptToEvaluateOnNewDocument', { source: init });
  await page('Page.navigate', { url: `${BASE}/${E.OLDSLEEP ? '?ticksleep=0' : ''}` });
  const until = async (expression, ms = 1800000) => { for (const t0 = Date.now(); Date.now() - t0 < ms; await wait(500)) if (await js(expression).catch(() => false)) return; throw new Error(`timeout: ${expression}`); };
  await until(`Boolean(document.querySelector('#go, #canvas[data-engine="1"], #whatsnew[open]'))`);
  await js(`document.querySelector('#whatsnew[open]') && document.getElementById('whatsnew-ok').click()`);
  await until(`Boolean(document.querySelector('#go:not([hidden]), #canvas[data-engine="1"]'))`);
  await js(`document.querySelector('#go')?.click()`);
  await until(`/script reached first-news/.test(document.getElementById('log')?.textContent ?? '')`);
  await wait(20000);

  const parent = (pid) => { try { return Number(readFileSync(`/proc/${pid}/stat`, 'utf8').replace(/^.*\) /, '').split(' ')[1]); } catch { return 0; } };
  const mine = (pid) => { for (let p = Number(pid), k = 0; p > 1 && k < 6; p = parent(p), k++) if (p === proc.pid) return true; return false; };
  const renderers = () => readdirSync('/proc').filter((d) => /^\d+$/.test(d) && mine(d)).map((pid) => {
    try {
      if (!/--type=renderer/.test(readFileSync(`/proc/${pid}/cmdline`, 'utf8'))) return null;
      const st = readFileSync(`/proc/${pid}/status`, 'utf8');
      return { pid: Number(pid), RssAnon: Math.round(Number(/RssAnon:\s+(\d+)/.exec(st)[1]) / 102.4) / 10 };
    } catch { return null; }
  }).filter(Boolean).sort((a, b) => b.RssAnon - a.RssAnon);
  const rpid = renderers()[0].pid;
  await send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['disabled-by-default-memory-infra'], excludedCategories: ['*'],
    memoryDumpConfig: { triggers: [{ mode: 'detailed', periodic_interval_ms: 86400000 }] } } });
  const dumps = [];
  const dump = async (label) => { await send('Tracing.requestMemoryDump', { levelOfDetail: 'detailed' }); dumps.push({ label }); };
  const sample = async (label) => {
    const s = { label, RssAnon: renderers().find((r) => r.pid === rpid)?.RssAnon, hidden: await js('document.hidden'), n: await js('({ ...window.__n })'),
      days: await js(`(document.getElementById('log')?.textContent ?? '').length`) };
    result.samples.push(s); console.log(JSON.stringify(s)); writeFileSync(out, JSON.stringify(result, null, 1));
  };
  await sample('in view'); await dump('in view');
  const other = await send('Target.createTarget', { url: 'about:blank' });       // a new tab in front: the game's tab is hidden
  await wait(3000);
  for (let k = 0; k <= MIN; k++) { await sample(`hidden +${k} min`); if (k < MIN) await wait(60000); }
  await dump('hidden, end');
  await send('Target.closeTarget', { targetId: other.targetId }); await send('Target.activateTarget', { targetId }); await wait(5000);
  await sample('in view again');
  await page('HeapProfiler.collectGarbage'); await wait(15000);
  await sample('after a forced collection'); await dump('after a forced collection'); await wait(3000);
  const done = new Promise((r) => { const t = setInterval(() => { if (events.some((e) => e.method === 'Tracing.tracingComplete')) { clearInterval(t); r(); } }, 200); });
  await send('Tracing.end'); await done;
  const KEYS = ['blink_gc', 'blink_objects/blink_gc/main/DOMTimer', 'blink_objects/blink_gc/main/MessageEvent', 'blink_objects/blink_gc/main/AudioProcessingEvent', 'v8', 'malloc', 'partition_alloc'];
  // The trace's dumps in the order of their time: the first is the one Chromium makes at the start of the trace, then
  // ours in the order asked (the guid a request returns counts dumps outside the trace too).
  const by = {}, at = {};
  for (const e of events) if (e.method === 'Tracing.dataCollected') for (const v of e.params.value) {
    if (v.ph === 'v' && v.id) at[v.id] = Math.min(at[v.id] ?? Infinity, v.ts);
    if (v.pid !== rpid || !v.args?.dumps?.allocators) continue;
    for (const [name, a] of Object.entries(v.args.dumps.allocators)) if (a.attrs?.size) ((by[v.id] ??= {})[name] = parseInt(a.attrs.size.value, 16) / MB);
  }
  Object.keys(at).sort((x, y) => at[x] - at[y]).slice(1).forEach((id, k) => { if (dumps[k]) dumps[k].id = id; });
  const sum = (t, k) => +Object.entries(t).filter(([n]) => n === k || n.startsWith(`${k} (`)).reduce((a, [, v]) => a + v, 0).toFixed(1);
  result.dumps = dumps.map((d) => ({ label: d.label, ...Object.fromEntries(KEYS.map((k) => [k, sum(by[d.id] ?? {}, k)])) }));
  const a = by[dumps[0].id] ?? {}, b = by[dumps[1].id] ?? {};
  result.grewWhileHidden = Object.fromEntries(Object.keys(b).map((k) => [k, +(b[k] - (a[k] ?? 0)).toFixed(1)]).filter(([k, v]) => Math.abs(v) >= 0.5 && (!k.includes('/') || k.startsWith('blink_objects/')))
    .sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 16).map(([k, v]) => [k.slice(0, 90), v]));
  for (const d of result.dumps) console.log(JSON.stringify(d));
  console.log(JSON.stringify(result.grewWhileHidden));
  writeFileSync(out, JSON.stringify(result, null, 1));
} finally { try { await send('Browser.close'); } catch {} proc.kill(); server.close(); }
