// A tab's process with a cap on its memory (docs/research/2026-12-25-sudden-stops-causes.md, section 7): the game's
// page with the stand-in engine in a real Chromium with an Android phone's emulation; the tab's process goes into a
// memory cgroup (Linux, version 1) with a cap of N MB over what it has; a WebAssembly memory of the engine's size
// (896 MB at the start, 4 GB at most) is made and left untouched, then written 16 MB at a time until the system kills
// the process. And the same with a small JavaScript heap (--js-flags), filled. It shows whether memory that is only
// reserved counts against the cap, where the kill comes, and what the next visit says of it. It cannot show the real
// engine's size (its code, its tables) or a phone's own rules: for the real engine see capped.sh beside this file.
//
//   node memory.mjs [reserved | 300 | 700 | 1500 | heap]       (as root; /sys/fs/cgroup/memory writable)
//   REPO=<a checkout>     the page code to test (default: this repository)
//
// Ends only the processes it started. No game file, no player's data.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const REPO = process.env.REPO ?? new URL('../../..', import.meta.url).pathname.replace(/\/$/, '');
const { startDemoSite } = await import(join(REPO, 'web/test/demo-site.mjs'));
const CHROME = existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium'
  : createRequire(`${process.env.NODE_PATH ?? ''}/`)('playwright').chromium.executablePath();
const UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const site = await startDemoSite({ statsMode: 'optout', withLibrary: false });
const MB = 1 << 20;

async function launch(dir, flags = []) {
  rmSync(join(dir, 'DevToolsActivePort'), { force: true });
  const p = spawn(CHROME, ['--headless=new', '--no-sandbox', '--no-first-run', '--no-proxy-server', '--remote-debugging-port=0', `--user-data-dir=${dir}`, ...flags, 'about:blank'], { stdio: 'ignore', detached: true });
  const kill = () => { try { process.kill(-p.pid, 'SIGKILL'); } catch { /* gone */ } };
  let at = [];
  for (let i = 0; i < 150 && !at[1]; i++) { await sleep(100); try { at = readFileSync(join(dir, 'DevToolsActivePort'), 'utf8').split('\n'); } catch { /* not yet */ } }
  const ws = new WebSocket(`ws://127.0.0.1:${at[0]}${at[1]}`);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('no browser')); });
  let n = 0;
  const waiting = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data), w = waiting.get(m.id); if (!m.id) return; waiting.delete(m.id); if (m.error) w.j(new Error(m.error.message)); else w.r(m.result); };
  const send = (method, params = {}, sessionId = undefined) => new Promise((r, j) => { waiting.set(++n, { r, j }); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });
  const tab = async (url = null) => {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const s = (m, a) => send(m, a, sessionId);
    await s('Page.enable');
    await s('Page.addScriptToEvaluateOnNewDocument', { source: `window.__markAtStart = (() => { try { const m = JSON.parse(localStorage.getItem('cm0102-visit') ?? 'null');
      return m ? { there: true, away: Boolean(m.away), age: Date.now() - Math.max(m.at || 0, m.seenAt || 0) } : { there: false }; } catch (e) { return { error: String(e) }; } })();` });
    await s('Emulation.setUserAgentOverride', { userAgent: UA, platform: 'Linux armv81', userAgentMetadata: { platform: 'Android', platformVersion: '15', architecture: '', model: 'Phone', mobile: true } });
    await s('Emulation.setDeviceMetricsOverride', { width: 412, height: 915, deviceScaleFactor: 1, mobile: true });
    if (url) await s('Page.navigate', { url });
    const ev = async (expression) => (await s('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true })).result?.value;
    return { targetId, s, ev };
  };
  const renderers = async () => (await send('SystemInfo.getProcessInfo')).processInfo.filter((x) => x.type === 'renderer').map((x) => x.id);
  return { send, tab, kill, renderers };
}
const until = async (t, expression, ms = 30000) => {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(150)) { const v = await t.ev(expression).catch(() => null); if (v) return v; }
  return null;
};
const play = async (t) => {
  const on = await until(t, `(() => { if (document.querySelector('#whatsnew[open]')) document.getElementById('whatsnew-ok')?.click();
    const go = document.getElementById('go'); if (go && !window.__went) { window.__went = true; go.click(); }
    return Boolean(window.__fake) && JSON.parse(localStorage.getItem('cm0102-visit') ?? 'null')?.step === 'in the game'; })()`);
  if (!on) throw new Error('the game did not start');
};
const rss = (pid) => { try { return Math.round(Number(/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))[1]) / 1024); } catch { return null; } };
const alive = (pid) => existsSync(`/proc/${pid}/status`);
// What the next visit says of the last one, and the lines of its log about the stop.
const next = async (b) => {
  const t = await b.tab(site.BASE);
  const log = await until(t, `(() => { const l = document.getElementById('log')?.textContent ?? ''; return /already in this browser/.test(l) ? l : null; })()`) ?? '';
  return { says: /the last visit stopped without the page closing/.test(log) ? 'a sudden stop' : /closed in the background/.test(log) ? 'closed in the background' : 'nothing',
    mark: await t.ev('window.__markAtStart'), lines: log.split('\n').filter((l) => /last visit|last heartbeat|last breadcrumb/.test(l)).map((l) => l.slice(0, 230)) };
};

// cap: MB that the tab's process may take from now on (what it had before stays with the old group); make: MB of the memory
// at its start; touch: MB written in the end (0: none).
async function capped({ cap, make = 896, touch = 2048 }) {
  const dir = mkdtempSync(join(tmpdir(), 'cm0102-mem-')), group = `/sys/fs/cgroup/memory/cm0102-exp-${process.pid}-${cap}`;
  const b = await launch(dir);
  try {
    const t = await b.tab(site.BASE);
    await play(t);
    await sleep(6000);                                 // a heartbeat and a breadcrumb are written
    const pids = await b.renderers();
    mkdirSync(group);
    writeFileSync(join(group, 'memory.limit_in_bytes'), String(cap * MB));
    for (const pid of pids) writeFileSync(join(group, 'cgroup.procs'), String(pid));
    const before = Math.max(...pids.map(rss));
    await t.ev(`(() => { window.__m = new WebAssembly.Memory({ initial: ${make * 16}, maximum: 65536 }); return window.__m.buffer.byteLength; })()`);
    await sleep(1500);
    const made = Math.max(...pids.map(rss)), usedMade = Math.round(Number(readFileSync(join(group, 'memory.usage_in_bytes'), 'utf8')) / MB);
    // Written 16 MB at a time, ten times a second: one byte in each 4 KB page; grown when the start size is full.
    if (touch) t.ev(`(() => { let at = 0; const step = () => { const b = new Uint8Array(window.__m.buffer);
      if (at + ${16 * MB} > b.length) { try { window.__m.grow(1024); } catch { localStorage.setItem('cm-exp-refused', String(at / ${MB})); return; } return setTimeout(step, 0); }
      for (let i = at; i < at + ${16 * MB}; i += 4096) b[i] = 1; at += ${16 * MB}; localStorage.setItem('cm-exp-touched', String(at / ${MB}));
      if (at < ${touch * MB}) setTimeout(step, 100); }; step(); return true; })()`).catch(() => {});
    let peak = made;
    for (let i = 0; i < 600 && pids.every(alive); i++) {
      await sleep(100); peak = Math.max(peak, ...pids.map(rss).filter(Boolean));
      // A dead tab never answers: no longer than a second for it.
      if (touch && Number(await Promise.race([t.ev("localStorage.getItem('cm-exp-touched')").catch(() => 0), sleep(1000).then(() => 0)])) >= touch) break;
      if (!touch && i > 30) break;
    }
    const died = !pids.every(alive);
    await sleep(800);
    const v = await next(b);
    const touched = Number(await (await b.tab(`${site.BASE}/privacy.html`)).ev("new Promise((ok) => setTimeout(() => ok(localStorage.getItem('cm-exp-touched')), 500))")) || 0;
    const oom = /oom_kill (\d+)/.exec(readFileSync(join(group, 'memory.oom_control'), 'utf8'))?.[1] ?? '?';
    return { case: `cap ${cap} MB more, a memory of ${make} MB made${touch ? ', then written' : ', not written'}`, 'process MB before': before, 'after the memory was made': made, 'charged to the cap then, MB': usedMade,
      'written MB': touched, 'process MB at most': peak, 'the tab died': died, 'kills by the system': oom, 'next visit': v.says, 'mark age s': v.mark?.there ? Math.round(v.mark.age / 100) / 10 : null, lines: v.lines };
  } finally {
    b.kill(); await sleep(500);
    try { rmdirSync(group); } catch { /* still held: left for the system */ }
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

// A small JavaScript heap, filled until V8 gives up: what the breadcrumb of the page says before it.
async function smallHeap(limit) {
  const dir = mkdtempSync(join(tmpdir(), 'cm0102-mem-'));
  const b = await launch(dir, [`--js-flags=--max-old-space-size=${limit}`]);
  try {
    const t = await b.tab(site.BASE);
    await play(t);
    await sleep(6000);
    const pids = await b.renderers();
    t.ev(`(() => { window.__leak = []; const step = () => { for (let i = 0; i < 40; i++) window.__leak.push(new Array(25000).fill(0).map((_, j) => ({ j }))); setTimeout(step, 250); }; step(); return true; })()`).catch(() => {});
    const from = Date.now();
    for (let i = 0; i < 900 && pids.every(alive); i++) await sleep(100);
    const died = !pids.every(alive), after = Math.round((Date.now() - from) / 100) / 10;
    await sleep(800);
    const v = await next(b);
    return { case: `a JavaScript heap of ${limit} MB at most, filled`, 'the tab died': died, 'after s': after, 'next visit': v.says, 'mark age s': v.mark?.there ? Math.round(v.mark.age / 100) / 10 : null, lines: v.lines };
  } finally { b.kill(); await sleep(300); rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

const want = process.argv[2] ?? '';
const runs = [
  ['reserved', () => capped({ cap: 300, touch: 0 })],
  ['300', () => capped({ cap: 300 })],
  ['700', () => capped({ cap: 700 })],
  ['1500', () => capped({ cap: 1500, touch: 1024 })],
  ['heap', () => smallHeap(256)],
].filter(([name]) => name.includes(want));
for (const [, run] of runs) { try { console.log(JSON.stringify(await run(), null, 1)); } catch (e) { console.log(JSON.stringify({ error: e.message })); } }
await site.close();
process.exit(0);
