// How a visit ends, and what it leaves for the next one (docs/research/2026-12-25-sudden-stops-causes.md, section 7):
// the mark in localStorage (web/lastvisit.js) as the next page finds it before the page's own scripts run, and what
// the game's page then says of it. A real Chromium over the DevTools protocol with an Android phone's emulation, as
// web/test/lastclose-check.mjs does. Cases: a reload, the tab closed, another page opened in the tab (each with the page
// idle or busy, as an engine that gives the page a turn only now and then), the tab crashed or killed, a hang that is
// ended after 10, 30, 60 s, the whole browser killed on screen, and the whole browser killed after the page went to
// the background (a phone's player who swipes the browser away).
//
//   node ends.mjs [a part of a case's name]
//
//   REPO=<a checkout>     the page code to test (default: this repository; a worktree of the live site's commit works)
//   HEADFUL=1             a browser with a window, on a display of its own (needs Xvfb)
//   BUILD=<build-web folder> GAME=<game folder>     the real engine and the game's files instead of the stand-in
//                         engine (as tools/research/idle-memory/idle_probe.mjs starts them). NOT RUN by its author:
//                         the game files were not on that machine. The stand-in was.
//
// One JSON line a case. Ends only the processes it started. No game file, no player's data.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const REPO = process.env.REPO ?? new URL('../../..', import.meta.url).pathname.replace(/\/$/, '');
const REAL = Boolean(process.env.BUILD && process.env.GAME);
const CHROME = existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium'
  : createRequire(`${process.env.NODE_PATH ?? ''}/`)('playwright').chromium.executablePath();
const UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// HEADFUL=1: a browser with a window, on a display of its own (Xvfb): the headless one has no hang monitor to speak of.
const HEADFUL = process.env.HEADFUL === '1';
const DISPLAY = `:${90 + (process.pid % 9)}`;
const xvfb = HEADFUL ? spawn('Xvfb', [DISPLAY, '-screen', '0', '1280x1024x24', '-nolisten', 'tcp'], { stdio: 'ignore' }) : null;
if (xvfb) await sleep(1500);
const site = await (async () => {
  if (!REAL) return (await import(join(REPO, 'web/test/demo-site.mjs'))).startDemoSite({ statsMode: 'optout', withLibrary: false });
  const { createApp } = await import(join(REPO, 'web/server.mjs')), { createStats } = await import(join(REPO, 'web/stats.mjs'));
  const server = createApp({ gameDir: resolve(process.env.GAME), buildDir: resolve(process.env.BUILD), manifestPath: join(REPO, 'tools/clean_files/manifest.tsv'),
    stats: createStats({ log: () => {} }), statsMode: 'optout' });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { BASE: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => server.close(r)) };
})();

async function launch(dir) {
  rmSync(join(dir, 'DevToolsActivePort'), { force: true });
  const p = spawn(CHROME, [...(HEADFUL ? [] : ['--headless=new']), '--no-sandbox', '--no-first-run', '--no-proxy-server', '--remote-debugging-port=0', `--user-data-dir=${dir}`, 'about:blank'], { stdio: 'ignore', detached: true, env: HEADFUL ? { ...process.env, DISPLAY } : process.env });
  const kill = () => { try { process.kill(-p.pid, 'SIGKILL'); } catch { /* gone */ } };
  try {
    let at = [];
    for (let i = 0; i < 150 && !at[1]; i++) { await sleep(100); try { at = readFileSync(join(dir, 'DevToolsActivePort'), 'utf8').split('\n'); } catch { /* not yet */ } }
    const ws = new WebSocket(`ws://127.0.0.1:${at[0]}${at[1]}`);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('no browser')); });
    let n = 0;
    const waiting = new Map(), heard = [];
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data), w = waiting.get(m.id);
      if (!m.id) { for (const f of heard) f(m); return; }
      waiting.delete(m.id);
      if (m.error) w.j(new Error(m.error.message)); else w.r(m.result);
    };
    ws.onclose = () => { for (const w of waiting.values()) w.j(new Error('the browser is gone')); waiting.clear(); };
    const send = (method, params = {}, sessionId = undefined) => new Promise((r, j) => { waiting.set(++n, { r, j }); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });
    const tab = async (url = null) => {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const s = (m, a) => send(m, a, sessionId);
      await s('Page.enable');
      // The mark as each new document finds it, before the page's own scripts (the game's page takes it off at once).
      await s('Page.addScriptToEvaluateOnNewDocument', { source: `window.__markAtStart = (() => { try { const m = JSON.parse(localStorage.getItem('cm0102-visit') ?? 'null');
        return m ? { there: true, away: Boolean(m.away), age: Date.now() - Math.max(m.at || 0, m.seenAt || 0), id: m.id } : { there: false }; } catch (e) { return { error: String(e) }; } })();` });
      await s('Emulation.setUserAgentOverride', { userAgent: UA, platform: 'Linux armv81', userAgentMetadata: { platform: 'Android', platformVersion: '15', architecture: '', model: 'Phone', mobile: true } });
      await s('Emulation.setDeviceMetricsOverride', { width: 412, height: 915, deviceScaleFactor: 1, mobile: true });
      const dialogs = [];
      heard.push((m) => { if (m.sessionId === sessionId && m.method === 'Page.javascriptDialogOpening') { dialogs.push(m.params.type); s('Page.handleJavaScriptDialog', { accept: true }).catch(() => {}); } });
      if (url) await s('Page.navigate', { url });
      const ev = async (expression) => (await s('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true })).result?.value;
      return { targetId, s, ev, dialogs, front: () => send('Target.activateTarget', { targetId }) };
    };
    const renderers = async () => (await send('SystemInfo.getProcessInfo')).processInfo.filter((x) => x.type === 'renderer').map((x) => x.id);
    const killTabs = async () => { for (const id of await renderers()) { try { process.kill(id, 'SIGKILL'); } catch { /* gone */ } } };
    return { send, tab, kill, killTabs, renderers };
  } catch (e) { kill(); throw e; }
}
const until = async (t, expression, ms = 30000) => {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(150)) { const v = await t.ev(expression).catch(() => null); if (v) return v; }
  return null;
};
const play = async (t) => {
  const on = await until(t, `(() => { if (document.querySelector('#whatsnew[open]')) document.getElementById('whatsnew-ok')?.click();
    const go = document.getElementById('go'); if (go && !window.__went) { window.__went = true; go.click(); }
    return (${REAL} || Boolean(window.__fake)) && JSON.parse(localStorage.getItem('cm0102-visit') ?? 'null')?.step === 'in the game'; })()`, REAL ? 600000 : 30000);
  if (!on) throw new Error('the game did not start');
  for (const type of ['mousePressed', 'mouseReleased']) await t.s('Input.dispatchMouseEvent', { type, x: 200, y: 600, button: 'left', clickCount: 1 });
};
const told = async (t) => {
  const log = await until(t, `(() => { const l = document.getElementById('log')?.textContent ?? ''; return /already in this browser/.test(l) ? l : null; })()`);
  if (!log) return 'the next visit did not start';
  return /the last visit stopped without the page closing/.test(log) ? 'a sudden stop' : /the last visit was closed in the background/.test(log) ? 'closed in the background' : /the last visit was closed, while/.test(log) ? 'closed' : 'nothing';
};
// The page's main thread kept busy: turns of `busy` ms with `gap` ms between them (an engine at work that gives the page a
// turn only now and then; gap 0 and busy 600000: a hang).
const busyPage = (t, busy, gap) => t.ev(`(() => { const turn = () => { const end = performance.now() + ${busy}; while (performance.now() < end); setTimeout(turn, ${gap}); }; setTimeout(turn, 0); return true; })()`);
const KEPT = 7000;

const busyGrid = [[0, 0], [100, 5], [500, 5], [2000, 5], [10000, 5]];
const CASES = [
  ...busyGrid.map(([busy, gap]) => [`a reload, the page busy ${busy} ms at a time`, async (b, t) => {
    if (busy) await busyPage(t, busy, gap);
    await sleep(300); const at = Date.now(); t.s('Page.reload').catch(() => {}); await sleep(Math.max(2500, busy + 2500)); return { t, took: Date.now() - at, dialogs: t.dialogs };
  }]),
  ...busyGrid.map(([busy, gap]) => [`the tab closed, the page busy ${busy} ms at a time`, async (b, t) => {
    if (busy) await busyPage(t, busy, gap);
    await sleep(300); b.send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); await sleep(Math.max(2500, busy + 2500)); return { dialogs: t.dialogs };
  }]),
  ...busyGrid.map(([busy, gap]) => [`the tab closed as a player closes it (Page.close), the page busy ${busy} ms at a time`, async (b, t) => {
    if (busy) await busyPage(t, busy, gap);
    await sleep(300); t.s('Page.close').catch(() => {}); await sleep(Math.max(2500, busy + 2500)); return { dialogs: t.dialogs };
  }]),
  ...busyGrid.map(([busy, gap]) => [`another page of the site opened in the tab, the page busy ${busy} ms at a time`, async (b, t) => {
    if (busy) await busyPage(t, busy, gap);
    await sleep(300); t.s('Page.navigate', { url: `${site.BASE}/privacy.html` }).catch(() => {}); await sleep(Math.max(2500, busy + 2500)); return { dialogs: t.dialogs };
  }]),
  ['the tab crashed on screen (Page.crash)', async (b, t) => { t.s('Page.crash').catch(() => {}); await sleep(800); return {}; }],
  ['the tab killed on screen', async (b) => { await b.killTabs(); await sleep(500); return {}; }],
  ...[10, 30, 60].map((s) => [`the page hung for ${s} s, then its process killed (a player who gives up)`, async (b, t) => {
    await sleep(KEPT); const ids = await b.renderers(); await busyPage(t, 600000, 0).catch(() => {}); await sleep(s * 1000);
    for (const id of ids) { try { process.kill(id, 'SIGKILL'); } catch { /* gone */ } } await sleep(500); return {};
  }]),
  // A hang (the page never gets a turn again), and the player closes the tab or reloads it. The next visit is opened 45 s
  // later: a page that still hangs then still holds the game, and the next visit says nothing of it.
  ...[['closed', (b, t) => b.send('Target.closeTarget', { targetId: t.targetId })], ['closed as a player closes it (Page.close)', (b, t) => t.s('Page.close')], ['reloaded', (b, t) => t.s('Page.reload')]]
    .map(([how, act]) => [`the page hangs, and 10 s later the tab is ${how}`, async (b, t) => {
      await sleep(KEPT); busyPage(t, 600000, 0).catch(() => {}); await sleep(10000); act(b, t).catch(() => {}); await sleep(45000);
      return { dialogs: t.dialogs };
    }]),
  ...[8, 20, 45, 75, 130].map((s) => [`the whole browser killed on screen ${s} s after the game began`, async (b) => { await sleep(s * 1000); b.kill(); return { again: true, killedAt: Date.now() }; }]),
  // The way a phone's player leaves: the page goes to the background (another tab in front here), and the whole browser is
  // ended some time after it (the browser swiped away). What the next visit says depends on what reached the disk.
  ...[0.3, 2, 6, 15, 45].map((s) => [`the page went to the background, the whole browser killed ${s} s after`, async (b, t) => {
    await sleep(12000); await (await b.tab()).front(); await until(t, 'document.hidden', 5000);
    await sleep(s * 1000); b.kill(); return { again: true, killedAt: Date.now() };
  }]),
].filter(([what]) => what.includes(process.argv[2] ?? ''));

const rows = [];
async function one([what, end]) {
  const dir = mkdtempSync(join(tmpdir(), 'cm0102-ends-'));
  let b = null;
  try {
    b = await launch(dir);
    const t = await b.tab(site.BASE);
    await play(t);
    const r = await end(b, t) ?? {};
    if (r.again) { await sleep(300); b = await launch(dir); }
    const next = r.t ?? await b.tab(site.BASE);
    const said = await told(next);
    const mark = await next.ev('window.__markAtStart') ?? { error: 'not read' };
    // The mark's age when the visit ended (the whole-browser cases know when that was; the others: when the next page read it).
    const loadedAt = await next.ev('performance.timeOrigin');
    const atEnd = mark.there && r.killedAt ? mark.age - (loadedAt - r.killedAt) : null;
    rows.push({ what, 'the mark the next page found': mark.there ? (mark.away ? 'there, away' : 'there, on screen') : mark.error ?? 'none', ...(atEnd !== null ? { 'its age at the end, s': Math.round(atEnd / 100) / 10 } : mark.there ? { 'its age when read, s': Math.round(mark.age / 100) / 10 } : {}),
      'next visit says': said, ...(r.dialogs?.length ? { dialogs: r.dialogs.join(',') } : {}) });
  } catch (e) { rows.push({ what, error: e.message }); } finally {
    b?.kill();
    await sleep(200);
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}
await Promise.all([1, 2, 3, 4].map(async () => { while (CASES.length) await one(CASES.shift()); }));
await site.close();
try { xvfb?.kill('SIGKILL'); } catch { /* gone */ }
for (const r of rows.sort((a, b) => a.what.localeCompare(b.what, 'en', { numeric: true }))) console.log(JSON.stringify(r));
process.exit(0);
