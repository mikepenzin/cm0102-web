// The memory of the game's tab in its first minute, with the real engine (docs/research/2026-12-26-first-minute-memory.md).
// The page is web/server.mjs on this machine; Chromium runs with a profile on disk, so a second visit is a real second
// visit (a new browser process, the game files and the engine's compiled code from the profile). Every 100 ms each
// Chromium process's memory (/proc/<pid>/status: anonymous + shared memory, what a system must keep), once a second the
// tab's own mappings by kind (smaps), and beside them the page's log and its download breadcrumb (the phase).
//
//   NODE_PATH=$(npm root -g) [ENV...] node first_minute.mjs <builds folder> <game folder> <profile folder> <out.json>
//
// The builds folder holds build-web and build-web-asyncify (web/deploy/cloud-engine.sh). ENV:
//   ENGINE=jspi|asyncify   DO=first (nothing kept yet, to the start screen) | start (the same profile) |
//   seed (SAVE=<file> into the browser's storage) | load (the Load Game screen's first save) | new (a new game)
//   READS=memory|webkit|all (the server's CM_ASYNCIFY_READS; webkit)   AFTER=30 (seconds measured after the stage)
//   NOJSPI=1 (a browser without JSPI: the page picks the Asyncify engine by itself)   STALL=<ms of each 2 s> (a slow disk)
//   PHONE=1 (an Android phone's emulation)   JSFLAGS, ARGS (Chromium's flags)   RATE=<MB a second> (the connection)   PATCH=notrial,conn1,noclone,pieces<n> (page-side experiments, below)
//   GC=1 (at the end a forced collection and a signal of low memory)   CACHE=1 (what the cache holds at the end)
//   BARE=1: Chromium without Playwright. Playwright turns on the network inspector, which keeps copies of the bodies that a
//   page downloads (hundreds of MB in the tab), so every run that DOWNLOADS must be bare (26 December 2026). The page then
//   gets the steps from a script of this server, and presses Start by itself. CLOUD: signed in first. Not with seed, GC, DUMP, FILES, CACHE.
//   PROBE=<probe.js of docs/research/2026-12-26-stop-experiments>   GAMEENV=NAME=value,... (the engine's ENV)   THEN=<steps after the stage>   RULES=on|off (changing_rules)
//   FILES=1 (the files that the engine's file system holds in the page's memory at the end)
//   FIREFOX=<the path of a real Firefox> (with BARE)   INPAGE=<a script for the page> (with BARE; /__save gives it SAVE)
//   PLAYED=1 (the profile has played a game: its start goes straight to the start menu, without the first screen)
//   LIVE=1 (with BARE: the page's log as it comes)
//   CPU=<n> (the page's own thread n times slower, not with BARE)   UNTIL=<a pattern of the log: stop 8 s after it, AFTER s at the latest>
//   DUMP=1 (Chromium's own memory dump, by allocator, at the stage and at the end; it adds memory itself)
// Own test games only. The log is kept in the out file; no save, no picture.
import { createRequire } from 'node:module';
import { mkdirSync, openSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
const REPO = process.env.REPO ?? new URL('../../..', import.meta.url).pathname.replace(/\/$/, '');
const { createApp } = await import(`${REPO}/web/server.mjs`), { createStats } = await import(`${REPO}/web/stats.mjs`);
const { chromium, devices } = createRequire(`${process.env.NODE_PATH ?? ''}/`)('playwright');
const [builds, game, profile, out] = process.argv.slice(2).map((x) => resolve(x)), E = process.env;
const ENGINE = E.ENGINE ?? 'jspi', DO = E.DO ?? 'start', AFTER = Number(E.AFTER ?? 30), PORT = Number(E.PORT ?? 18700), MB = 1048576;
mkdirSync(profile, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
if (E.READS) process.env.CM_ASYNCIFY_READS = E.READS;
// CLOUD=<save file> (CLOUDN=<how many of it>): the page's account and cloud saves with the checks' own stand-ins (web/test/fakes.mjs): a player who
// is signed in, and those saves in the cloud only.
let cloud = null, cloudReady = null;
if (E.CLOUD) {
  const { fakeGoogle, fakeS3 } = await import(`${REPO}/web/test/fakes.mjs`), { createCloud } = await import(`${REPO}/web/cloud.mjs`), { createS3 } = await import(`${REPO}/web/s3.mjs`), { gzipSync } = await import('node:zlib');
  const f = await fakeS3(), g = await fakeGoogle(), s3 = createS3({ endpoint: f.endpoint, bucket: f.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  cloud = createCloud({ s3, clientId: g.clientId, clientSecret: g.clientSecret, sessionSecret: 'z'.repeat(40), cloudUsers: ['player@example.com'], maxSaves: 10, google: g.google, log: () => {}, price: '$5 a month', isAdmin: () => false, storeTtl: 0 });
  g.user = { sub: '4000004', email: 'player@example.com', email_verified: true, name: 'Alex Player' };
  const raw = readFileSync(E.CLOUD), packed = gzipSync(raw); console.log('the cloud save', raw.length, 'packed', packed.length);
  for (let i = 1; i <= Number(E.CLOUDN ?? 1); i++) await s3.put(`saves/4000004/${Buffer.from(`Cloud ${i}.sav`).toString('base64url')}.gz`, packed, { type: 'application/gzip', metadata: { 'raw-size': raw.length, saved: Date.now() - i * 60000 } });
}
const server = createApp({ ...(cloud ? { cloud } : {}), gameDir: game, buildDir: join(builds, 'build-web'), asyncifyDir: join(builds, 'build-web-asyncify'), asyncifyReads: E.READS ?? 'webkit',
  manifestPath: join(REPO, 'tools/clean_files/manifest.tsv'), stats: createStats({ log: () => {} }), statsMode: 'optout', yearInvite: false });
await new Promise((r) => server.listen(PORT + (E.BARE ? 1000 : 0), '127.0.0.1', r));

const FIRST = E.PLAYED ? 'wait setup 600000; ' : 'wait screen:0x823950 600000; 8200 click 835 362; 8500 click 1059 698; wait setup; ';
const NEW = `${FIRST}2500 click 443 236; wait leagues; 2500 click 1128 762; wait typing 3600000; 1000 type Test; 3000 click 896 413; 4000 type Smoke; `
  + '7000 click 1128 762; wait screen:0x821900; 1000 click 1128 762; wait screen:0x822260; 1000 click 248 217; wait screen:0x454900; 1000 click 1155 18; '
  + 'wait screen:0x822aa0; 1000 click 1128 762; wait screen:0x81ff10; 1000 click 1128 762; wait first-news 3600000';
const LOAD = `${FIRST}2500 click 443 322; 6000 click 712 342; 8000 click 1128 762`;            // the first save of the list
const HOLIDAY = '; ' + (E.THEN ?? '');                                                        // more steps after the stage (a holiday)
const STEPS = ({ new: NEW, load: LOAD }[DO] ?? 'wait screen:0x823950 600000') + (E.THEN ? HOLIDAY : '');

const flags = [E.JSFLAGS].filter(Boolean).join(' ');
const ctx = E.BARE ? null : await chromium.launchPersistentContext(profile, { args: ['--enable-precise-memory-info', ...(E.ARGS ? E.ARGS.split(/\s+/) : []), ...(flags ? [`--js-flags=${flags}`] : [])],
  ...(E.PHONE ? { ...devices['Pixel 7 landscape'], deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 860 } }) });
const t0 = Date.now(), at = () => Date.now() - t0;

const parent = (pid) => { try { return Number(readFileSync(`/proc/${pid}/stat`, 'utf8').replace(/^.*\) /, '').split(' ')[1]); } catch { return 0; } };
const mine = (pid) => { for (let p = Number(pid), k = 0; p > 1 && k < 8; p = parent(p), k++) if (p === process.pid) return true; return false; };
let known = new Map(), lookAt = 0;
function look() {
  for (const pid of readdirSync('/proc').filter((d) => /^\d+$/.test(d) && !known.has(d))) {
    let cmd = ''; try { cmd = readFileSync(`/proc/${pid}/cmdline`, 'utf8'); } catch { continue; }
    if (!cmd) continue;
    if (/--type=zygote/.test(cmd)) continue;             // a tab's process begins as a copy of this one: looked at again
    const type = /--type=([\w-]+)/.exec(cmd)?.[1] ?? 'browser';
    if (E.FIREFOX) { const a = cmd.split(/[\0 ]/).filter(Boolean); if (a.at(-1) === 'forkserver') continue; known.set(pid, a[0]?.startsWith(E.FIREFOX) && mine(pid) ? (/-contentproc/.test(cmd) ? (a.at(-1) === 'tab' ? 'renderer' : a.at(-1)) : 'browser') : null); continue; }
    known.set(pid, /chrom|headless/i.test(cmd) && mine(pid) && type !== 'zygote' && !/crashpad_handler/.test(cmd.split("\0")[0]) ? (type === 'utility' ? `utility:${/--utility-sub-type=(\w+)/.exec(cmd)?.[1]}` : type) : null);
  }
}
const samples = [], maps = [], lines = [], phases = [];
const kinds = (pid) => {                                // the tab's own mappings by kind, MB held (not shared with a file)
  const got = {}; let m = null, sm = '';
  try { sm = readFileSync(`/proc/${pid}/smaps`, 'utf8'); } catch { return null; }
  const end = () => { if (m && m.anon + m.shm > 0) { got[m.kind] = (got[m.kind] ?? 0) + (m.anon + m.shm) / 1024; } };
  for (const l of sm.split('\n')) {
    const h = /^([0-9a-f]+)-([0-9a-f]+) (\S+) \S+ \S+ \S+\s*(.*)$/.exec(l);
    if (h) { end(); const size = (parseInt(h[2], 16) - parseInt(h[1], 16)) / MB, name = h[4].replace(/^.*\//, '').replace(/ \(deleted\)/, '');
      m = { anon: 0, shm: 0, kind: name ? (/^\[anon/.test(name) ? name : /^(\[stack|\[heap)/.test(name) ? name : /memfd|shm|org\.chromium/.test(h[4]) ? 'shared memory' : 'files') : h[3].includes('x') ? 'code' : size === 896 || (size > 896 && size <= 4096) ? `block ${size.toFixed(0)} MB` : 'unnamed' }; continue; }
    const a = /^Anonymous:\s+(\d+)/.exec(l); if (a && m) { m.anon = Number(a[1]); continue; }
    const r = /^Rss:\s+(\d+)/.exec(l); if (r && m) m.rss = Number(r[1]);
    if (/^VmFlags/.test(l) && m?.kind === 'shared memory') m.shm = m.rss - m.anon;
  }
  end();
  return Object.fromEntries(Object.entries(got).filter(([, v]) => v >= 1).map(([k, v]) => [k, Math.round(v)]));
};
let on = true, mapAt = 0;
const sampler = (async () => {
  while (on) {
    const t = at(); if (t - lookAt > 500) { look(); lookAt = t; }
    const s = { t };
    let tab = null;
    for (const [pid, type] of known) { if (!type) continue; try {
      const st = readFileSync(`/proc/${pid}/status`, 'utf8'), kv = (k) => Number((new RegExp(`${k}:\\s+(\\d+)`).exec(st) ?? [0, 0])[1]) / 1024, v = kv('RssAnon') + kv('RssShmem');
      if (type === 'renderer') { if (!tab || v > tab.v) tab = { pid, v }; }
      s[type] = Math.round((type === 'renderer' ? Math.max(s[type] ?? 0, v) : (s[type] ?? 0) + v)); s.all = Math.round((s.all ?? 0) + v);
    } catch { known.set(pid, null); } }
    samples.push(s);
    if (tab && t - mapAt >= 1000) { mapAt = t; maps.push({ t, tab: Math.round(tab.v), ...kinds(tab.pid) }); }
    await sleep(100);
  }
})();

// What runs in the page before its own scripts. bare: it sends its lines to /__fm and presses Start by itself.
const pageSide = ({ steps, more, rules, nojspi, cloud }) => {
    if (!window.__fm) {
      if (nojspi) { delete WebAssembly.Suspending; delete WebAssembly.promising; }
      window.__fm = (kind, x) => { fetch('/__fm', { method: 'POST', body: JSON.stringify({ kind, ...x }) }).catch(() => {}); };
      const say = console.log; console.log = (...a) => { if (typeof a[0] === 'string' && a[0].startsWith('PROBE')) window.__fm('probe', { probe: a[0] }); say(...a); };
      if (cloud && !sessionStorage.getItem('signed')) { sessionStorage.setItem('signed', '1'); window.stop(); location.replace('/auth/google/start?mode=page'); return; }
      if (cloud) setInterval(() => { if (document.querySelector('#whatsnew[open]')) document.getElementById('whatsnew-ok')?.click(); }, 200);
      let gone = false; setInterval(() => { const g = document.getElementById('go'); if (!gone && g && g.offsetParent) { gone = true; window.__fm('phase', { go: true, js: 0, phase: null }); g.click(); } }, 300);
    }
    localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); localStorage.setItem('cm0102-stats', 'off');
    let m;
    Object.defineProperty(window, 'Module', { configurable: true, get: () => m, set: (v) => { m = v;
// Right before the game starts, so that the settings of an earlier visit, read back meanwhile, do not win.
      if (rules && v) { const was = v.onRuntimeInitialized; v.onRuntimeInitialized = () => { const main = v.callMain; v.callMain = (a) => { let t = ''; try { t = v.FS.readFile('/user/settings.txt', { encoding: 'utf8' }); } catch { /* none yet */ } v.FS.writeFile('/user/settings.txt', `${t.replace(/^\s*changing_rules\s*=.*$/m, '')}\nchanging_rules = ${rules}\n`); return main(a); }; was?.(); }; }
      if (Array.isArray(v?.preRun)) v.preRun.push(() => Object.assign(v.ENV, { RECOMP_SCRIPT: steps, RECOMP_NO_BOX: '1', ...more })); } });
    // The page's log line by line, and once in 250 ms its JavaScript heap (with the buffers) and the download's phase.
    let said = 0;
    const heap = () => Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576);
    const tell = () => { const l = document.getElementById('log')?.textContent ?? '', a = l.split('\n'); if (a.length < said) said = 0;
      for (; said < a.length; said++) if (a[said]) window.__fm('log', { js: heap(), line: a[said].slice(0, 220) }); };
    addEventListener('DOMContentLoaded', () => { const l = document.getElementById('log'); if (l) new MutationObserver(tell).observe(l, { childList: true, characterData: true, subtree: true }); });
    let last = '';
    setInterval(() => { let d = null; try { const v = JSON.parse(localStorage.getItem('cm0102-visit') ?? 'null'); d = v?.download?.phase ?? v?.step; } catch { /* none */ }
      window.__fm('phase', { js: heap(), phase: d ?? null }); last = d; }, 250);
  };
const staged0 = () => lines.some((l) => /page: \d+ files in/.test(l.line));
let died = null, staged = null, went = 0;
const dumps = [];
try {
  const PATCHES = { notrial: [['trialCompile: !appleMobile()', 'trialCompile: false']], conn1: [[/const CONNECTIONS = \d+/, 'const CONNECTIONS = 1']], conn2: [[/const CONNECTIONS = \d+/, 'const CONNECTIONS = 2']],
    // the large files straight into the cache, not read a second time in the page (the bar then moves file by file)
    noclone: [['cache.put(url, r.clone()).then(() => null', 'cache.put(url, r).then(() => null'], [/const reader = r\.body\.getReader\(\);\n( +)for \(;;\) \{\n( +)const \{ done, value \} = await reader\.read\(\);\n +if \(done\) break;\n +got \+= value\.length;/, 'got = f.size; onBytes(f.size, false, f); for (;;) { const value = [], done = true; if (done) break;']] };
  const wanted = (E.PATCH ?? '').split(',').filter(Boolean).flatMap((k) => PATCHES[k] ?? []);
  if (E.BARE) {
    const http = await import('node:http'), net = await import('node:net'), { spawn } = await import('node:child_process');
    const inner = `http://127.0.0.1:${PORT + 1000}`, pieces = /pieces(\d+)/.exec(E.PATCH ?? '')?.[1];
    const inject = `(${pageSide})(${JSON.stringify({ steps: STEPS, rules: E.RULES ?? null, nojspi: Boolean(E.NOJSPI), cloud: Boolean(E.CLOUD), more: Object.fromEntries((E.GAMEENV ?? '').split(',').filter(Boolean).map((x) => x.split('='))) })});\n${E.PROBE ? readFileSync(E.PROBE, 'utf8') : ''}\n${E.INPAGE ? readFileSync(E.INPAGE, 'utf8') : ''}`;
    const front = http.createServer(async (q, a) => {
      const path = new URL(q.url, inner).pathname;
      if (path === '/__fm') { let t = ''; for await (const c of q) t += c; a.end(); const x = JSON.parse(t); if (E.LIVE && x.kind === 'log') console.log(at(), x.line); if (x.probe) console.log(Math.round(at() / 100) / 10, x.probe); else (x.kind === 'log' ? lines : phases).push({ t: at(), ...x }); return; }
      if (path === '/__save') { a.writeHead(200, { 'cache-control': 'no-store' }); a.end(readFileSync(E.SAVE)); return; }
      if (path === '/__inject.js') { a.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' }); a.end(inject); return; }
      if (path === '/' || (path === '/loader.js' && wanted.length) || (path === '/vault.js' && pieces)) {
        const g = await fetch(inner + q.url, { headers: { host: q.headers.host } }); let t = await g.text();
        const to = path === '/' ? [['<head>', '<head><script src="/__inject.js"></script>']] : path === '/loader.js' ? wanted : [['KEEP_PIECES = 12', `KEEP_PIECES = ${pieces}`]];
        for (const [from, by] of to) { const c = t.replace(from, by); if (c === t) console.log('PATCH did not take:', String(from).slice(0, 60)); t = c; }
        const h = Object.fromEntries([...g.headers].filter(([k]) => !/^(content-length|content-encoding|transfer-encoding|connection|etag|keep-alive)$/.test(k))); h['cache-control'] = 'no-store';
        a.writeHead(g.status, h); a.end(t); return;
      }
      if (path === '/api/report') { q.resume(); a.writeHead(204); a.end(); return; }
      server.emit('request', q, a);
    });
    await new Promise((ok) => front.listen(PORT + 2000, '127.0.0.1', ok));
    // The connection: one speed for all connections together.
    let owed = Date.now(); const rate = Number(E.RATE ?? 0) * MB;
    const wire = net.createServer({ allowHalfOpen: true }, (c) => { const s = net.connect({ port: PORT + 2000, host: '127.0.0.1', allowHalfOpen: true }); c.pipe(s); c.on('error', () => s.destroy()); s.on('error', () => c.destroy()); s.on('end', () => c.end());
      s.on('data', async (d) => { s.pause(); if (rate) { owed = Math.max(owed, Date.now() - 50) + (d.length / rate) * 1000; const w = owed - Date.now(); if (w > 4) await sleep(w); } if (c.destroyed) return; if (c.write(d)) s.resume(); else c.once('drain', () => s.resume()); }); });
    await new Promise((ok) => wire.listen(PORT, '127.0.0.1', ok));
    if (E.FIREFOX) writeFileSync(join(profile, 'user.js'), Object.entries({ 'browser.shell.checkDefaultBrowser': false, 'datareporting.policy.dataSubmissionEnabled': false, 'toolkit.telemetry.enabled': false, 'app.update.enabled': false, 'browser.aboutwelcome.enabled': false, 'media.autoplay.default': 0,
      'network.captive-portal-service.enabled': false, 'network.connectivity-service.enabled': false, 'network.proxy.type': 0, 'browser.sessionstore.resume_from_crash': false, 'webgl.force-enabled': true }).map(([k, v]) => `user_pref(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join('\n'));
    var child = E.FIREFOX ? spawn(E.FIREFOX, ['--headless', '--no-remote', '--profile', profile, '--window-size=1280,950', `http://127.0.0.1:${PORT}/`], { stdio: ['ignore', 'ignore', E.ERR ? openSync(E.ERR, 'w') : 'ignore'], env: { ...process.env, MOZ_DISABLE_CONTENT_SANDBOX: '1', HOME: profile } })
      : spawn(E.EXE ?? chromium.executablePath(), ['--headless=new', '--no-sandbox', '--no-first-run', '--enable-precise-memory-info', '--window-size=1280,950', '--autoplay-policy=no-user-gesture-required', `--user-data-dir=${profile}`,
      ...(E.ARGS ? E.ARGS.split(/\s+/) : []), ...(flags ? [`--js-flags=${flags}`] : []), `http://127.0.0.1:${PORT}/${E.NOJSPI ? '' : `?engine=${ENGINE}`}`], { stdio: ['ignore', 'ignore', E.ERR ? openSync(E.ERR, 'w') : 'ignore'] });
    const stage = { load: /recomp: the save is a game of/, new: /script reached first-news/ }[DO] ?? /recomp: rules table|script reached screen:0x823950/;
    // The tab is gone when nothing has come from the page for 15 s after it spoke.
    const gone = () => { const last = phases.at(-1)?.t; return last !== undefined && at() - last > (samples.at(-1)?.renderer < 100 && last > 5000 ? 2000 : 15000); };
    const until = Date.now() + Number(E.LIMIT ?? 900) * 1000;
    while (!died && Date.now() < until && !lines.some((l) => stage.test(l.line))) { if (gone()) died = phases.at(-1).t; await sleep(200); }
    staged = lines.find((l) => stage.test(l.line))?.t ?? null; went = phases.find((x) => x.go)?.t ?? 0;
    const done = E.UNTIL && new RegExp(E.UNTIL);
    for (const end = Date.now() + (staged || !done ? AFTER * 1000 : 0); !died && Date.now() < end;) { if (done && lines.some((l) => done.test(l.line))) { await sleep(12000); break; } if (gone()) died = phases.at(-1).t; await sleep(200); }
  } else {
  await ctx.route('**/api/report', (r) => r.fulfill({ status: 204, body: '' }));
  if (wanted.length) await ctx.route('**/loader.js*', async (r) => { const a = await r.fetch(); let b = await a.text(); for (const [from, to] of wanted) { const c = b.replace(from, to); if (c === b) console.log('PATCH did not take:', String(from).slice(0, 60)); b = c; } await r.fulfill({ response: a, body: b }); });
  const pieces = /pieces(\d+)/.exec(E.PATCH ?? '')?.[1];
  if (pieces) await ctx.route('**/vault.js*', async (r) => { const a = await r.fetch(), b = await a.text(), c = b.replace('KEEP_PIECES = 12', `KEEP_PIECES = ${pieces}`); if (b === c) console.log('PATCH did not take: pieces'); await r.fulfill({ response: a, body: c }); });
  await ctx.exposeBinding('__fm', (_, kind, x) => { (kind === 'log' ? lines : phases).push({ t: at(), ...x }); });
  await ctx.addInitScript(pageSide, { steps: STEPS, rules: E.RULES ?? null, more: Object.fromEntries((E.GAMEENV ?? '').split(',').filter(Boolean).map((x) => x.split('='))) });
  if (E.PROBE) await ctx.addInitScript({ path: E.PROBE });
  const p = ctx.pages()[0] ?? await ctx.newPage();
  if (E.PROBE) p.on('console', (m) => { const t = m.text(); if (t.startsWith('PROBE')) console.log(Math.round(at() / 100) / 10, t); });
  p.on('crash', () => { died = at(); });
  const cdp0 = await ctx.newCDPSession(p);
  if (E.CPU) await cdp0.send('Emulation.setCPUThrottlingRate', { rate: Number(E.CPU) });
  if (E.RATE) { await cdp0.send('Network.enable'); await cdp0.send('Network.emulateNetworkConditions', { offline: false, latency: 20, downloadThroughput: Number(E.RATE) * MB, uploadThroughput: 5 * MB }); }
  if (E.NOJSPI) await p.addInitScript(() => { delete WebAssembly.Suspending; delete WebAssembly.promising; });
  if (E.STALL) (async () => {                            // a slow disk: the process that writes the browser's cache stands still for so many ms of each 2 s
    while (on) { const pid = [...known].find(([, t]) => t === `utility:${E.STALLS ?? 'storage'}`)?.[0]; if (pid && !staged0()) { process.kill(Number(pid), 'SIGSTOP'); await sleep(Number(E.STALL)); process.kill(Number(pid), 'SIGCONT'); await sleep(Math.max(50, 2000 - Number(E.STALL))); } else await sleep(100); }
  })();
  await p.goto(`http://127.0.0.1:${PORT}/${E.NOJSPI ? '' : `?engine=${ENGINE}`}`);
  await p.waitForSelector('#go, #canvas[data-engine="1"]', { timeout: 600000 });
  // The What's new box of a player who is signed in stands before the start box.
  const news = async () => { for (let i = 0; i < 20; i++) { if (await p.locator('#whatsnew[open]').isVisible().catch(() => false)) await p.click('#whatsnew-ok').catch(() => {}); await sleep(150); } await p.waitForSelector('#go, #canvas[data-engine="1"]', { timeout: 60000 }); };
  if (E.CLOUD) await news();
  if (E.CLOUD && await p.locator('#go-signin').isVisible().catch(() => false)) {
    await p.click('#go-signin'); await p.waitForSelector('#account-signin'); await Promise.all([p.waitForNavigation(), p.click('#account-signin')]); await news();
  }
  let clicked = at();
  if (E.CLOUD && DO !== 'first') {                         // a profile whose game starts at once: signed in with the cookie of the server's own sign-in, in a tab of its own, then the visit
    await p.goto('about:blank'); const q = await ctx.newPage(); await q.route('**/loader.js*', (r) => r.abort()); await q.goto(`http://127.0.0.1:${PORT}/auth/google/start?mode=page`).catch(() => {}); await q.close(); await sleep(1500);
    clicked = at(); await p.goto(`http://127.0.0.1:${PORT}/?engine=${ENGINE}`); await news();
  }
  if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
  const stage = { load: /recomp: the save is a game of/, new: /script reached first-news/ }[DO] ?? /recomp: rules table|script reached screen:0x823950/;
  const until = Date.now() + Number(E.LIMIT ?? 900) * 1000;
  while (!died && Date.now() < until && !lines.some((l) => l.t >= clicked && stage.test(l.line))) await sleep(200);
  staged = lines.find((l) => l.t >= clicked && stage.test(l.line))?.t ?? null; went = clicked;
  if (DO === 'seed' && !died) {
    const b = readFileSync(E.SAVE), N = 8 << 20;
    await sleep(3000);
    await p.evaluate(() => { const FS = window.Module.FS; FS.writeFile('/user/settings.txt', 'display = widescreen\nchanging_rules = on\nfaster_days = on\n'); });
    for (let k = 0; k < b.length; k += N) await p.evaluate(([x, k]) => { const FS = window.Module.FS, u = Uint8Array.from(atob(x), (c) => c.charCodeAt(0)); const h = FS.open('/user/a.sav', k ? 'r+' : 'w+'); FS.write(h, u, 0, u.length, k); FS.close(h); }, [b.subarray(k, k + N).toString('base64'), k]);
    await sleep(30000);
    console.log('seeded', b.length, await p.evaluate(async () => { const { savesInStorage } = await import('/vault.js'); return (await savesInStorage()).map((x) => `${x.name} ${x.size}`).join(); }));
  } else if (!died) { const done = E.UNTIL && new RegExp(E.UNTIL); if (done && !staged) console.log('the stage was not reached'); else for (const end = Date.now() + AFTER * 1000; !died && Date.now() < end;) { if (done && lines.some((l) => done.test(l.line))) { await sleep(8000); break; } await sleep(200); } }
  const allocators = async (label) => {
    const b = await ctx.browser()?.newBrowserCDPSession().catch(() => null) ?? cdp0;
    const events = []; b.on('Tracing.dataCollected', (e) => events.push(...e.value));
    await b.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { recordMode: 'recordUntilFull', includedCategories: ['disabled-by-default-memory-infra'], excludedCategories: ['*'], memoryDumpConfig: { triggers: [{ mode: 'detailed', periodic_interval_ms: 86400000 }] } } });
    await b.send('Tracing.requestMemoryDump', { levelOfDetail: 'detailed' });
    const done = new Promise((r) => b.once('Tracing.tracingComplete', r)); await b.send('Tracing.end'); await done;
    for (const e of events.filter((x) => x.ph === 'v' && x.args?.dumps?.allocators)) { const a = e.args.dumps.allocators, o = {};
      for (const [k, v] of Object.entries(a)) { const s = parseInt(v.attrs?.effective_size?.value ?? v.attrs?.size?.value ?? '0', 16) / MB; if (s >= 2) o[k] = Math.round(s); }
      if (Object.keys(o).length) dumps.push({ label, pid: e.pid, o }); }
  };
  if (E.GC && !died) {                                    // how much of the end's memory is only garbage: after a forced collection, then after the browser's own signal of low memory
    const mbNow = () => samples.at(-1).renderer; console.log('the tab before', mbNow());
    if (E.DUMP) await allocators('before');
    await cdp0.send('HeapProfiler.enable'); await cdp0.send('HeapProfiler.collectGarbage'); await sleep(3000); console.log('after a collection', mbNow());
    const b = await ctx.browser()?.newBrowserCDPSession().catch(() => null) ?? cdp0; await b.send('Memory.simulatePressureNotification', { level: 'critical' }).catch((e) => console.log(e.message)); await sleep(5000); console.log('after the signal', mbNow());
    if (E.DUMP) await allocators('after');
  }
  if (E.FILES && !died) console.log('the files in the page\'s memory', JSON.stringify(await p.evaluate(() => { const FS = window.Module.FS, out = {}, big = []; let room = 0;
    const walk = (d) => { for (const n of FS.readdir(d)) { if (n === '.' || n === '..') continue; const q = `${d}/${n}`, node = FS.lookupPath(q).node; if (FS.isDir(node.mode)) { walk(q); continue; }
      const b = node.contents?.length ?? 0, k = `${d.split('/').slice(0, 2).join('/')} ${/[^.]*$/.exec(n)[0].toLowerCase()}`; out[k] = (out[k] ?? 0) + b; room += b - Math.min(b, node.usedBytes); if (b > 4e6) big.push(`${n} ${Math.round(node.usedBytes / 1e6)} of ${Math.round(b / 1e6)}`); } };
    walk('/user'); walk('/game'); return { MB: Object.fromEntries(Object.entries(out).filter(([, v]) => v > 1e6).map(([k, v]) => [k, Math.round(v / 1048576)])), unused: Math.round(room / 1048576), big: big.slice(0, 20) }; })));
  if (E.CACHE && !died) {                                 // the measuring ends here; then what the browser's cache holds, file by file
    on = false; await sampler;
    var kept = await p.evaluate(async () => { let n = 0, bytes = 0, bad = []; const info = await (await fetch('/files.json')).json(), want = new Map(info.files.map((f) => [f.path, f.size]));
      for (const name of await caches.keys()) { const c = await caches.open(name); for (const q of await c.keys()) { const path = decodeURIComponent(new URL(q.url).pathname.replace(/^\/game\//, '')); if (!want.has(path)) continue; const s = (await (await c.match(q)).blob()).size; n++; bytes += s; if (s !== want.get(path)) bad.push(`${path} ${s} of ${want.get(path)}`); } }
      return { files: n, of: want.size, MB: Math.round(bytes / 1048576), bad: bad.slice(0, 9) }; }).catch((e) => String(e));
    console.log('the cache holds', JSON.stringify(kept));
  }
  if (E.SHOT) await p.screenshot({ path: E.SHOT }).catch(() => {});
  if (E.DUMP && !E.GC && !died) await allocators('end');
  }
} catch (e) { console.log('stopped:', e.message.split('\n')[0]); } finally { on = false; await sampler; await ctx?.close().catch(() => {}); child?.kill(); await sleep(E.FIREFOX ? 6000 : E.BARE ? 1500 : 0); server.closeAllConnections?.(); server.close(); }

const from = went ?? 0, during = samples.filter((s) => s.t >= from), top = (k) => during.reduce((a, s) => ((s[k] ?? 0) > (a[k] ?? 0) ? s : a), {});
const pk = top('renderer'), all = top('all'), phaseAt = (t) => phases.filter((p) => p.t <= t).at(-1), lineAt = (t) => lines.filter((l) => l.t <= t).at(-1)?.line;
const js = phases.reduce((a, p) => (p.js > (a.js ?? 0) ? p : a), {});
const near = maps.reduce((a, m) => (!a || Math.abs(m.t - pk.t) < Math.abs(a.t - pk.t) ? m : a), null);
const sum = { do: DO, engine: ENGINE, reads: E.READS, phone: E.PHONE, patch: E.PATCH, flags: E.JSFLAGS, died, 'stage s': staged === null ? null : Math.round((staged - from) / 100) / 10,
  'tab at most MB': pk.renderer, 'at s': Math.round((pk.t - from) / 100) / 10, phase: phaseAt(pk.t)?.phase, line: lineAt(pk.t), 'all processes at most MB': all.all, 'at s (all)': Math.round((all.t - from) / 100) / 10,
  'JavaScript heap at most MB': js.js, 'js phase': js.phase, 'at the end MB': during.at(-1)?.renderer, 'kinds near the peak': near };
writeFileSync(out, JSON.stringify({ sum, from, samples, maps, phases: phases.filter((p, i) => !i || p.phase !== phases[i - 1].phase || i % 4 === 0), lines, dumps }));
console.log(JSON.stringify(sum));
process.exit(died ? 3 : staged === null ? 2 : 0);
