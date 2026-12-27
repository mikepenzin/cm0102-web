// One copy of the game files on the disk (onecopy.js; docs/research/2026-12-27-one-copy-on-disk.md), in a real browser whose profile is on a
// disk of its own. The real page (loader.js) with the stand-in engine and game files of the real sizes (zeros); a server in front
// counts what is really sent, which the page cannot tell from the browser's HTTP cache.
//   - with room: every file is sent once and kept by the page, the HTTP cache has none of them, the next visit asks for nothing, and
//     the game starts with the server gone;
//   - Chromium with 3 GB free, where the page's cache refuses the two large files: each is sent once, not twice, and the next visit takes
//     from the HTTP cache what it kept of them (Playwright's browser keeps a small one: staff.dat; a player's Chrome both).
// Linux, as root or with sudo: NODE_PATH=$(npm root -g) node web/test/onecopy-check.cjs   (BROWSER=firefox or webkit: the first case)
const { execFileSync, spawn } = require('node:child_process');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const playwright = require('playwright');

const ROOT = path.resolve(__dirname, '../..'), WHICH = process.env.BROWSER || 'chromium', PORT = Number(process.env.PORT || 18755), GB = 2 ** 30, MB = 1e6;
const root = (cmd, ...a) => (process.getuid() === 0 ? execFileSync(cmd, a, { stdio: 'pipe' }) : execFileSync('sudo', [cmd, ...a], { stdio: 'pipe' }));
const BIG = ['Data/language.ldb', 'Data/staff.dat'];

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cm-onecopy-')), game = path.join(tmp, 'game'), disk = path.join(tmp, 'disk'), image = path.join(tmp, 'image');
  const builds = ['build', 'build-asyncify'].map((n) => path.join(tmp, n));
  const rows = fs.readFileSync(path.join(ROOT, 'tools/clean_files/manifest.tsv'), 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split('\t'));
  for (const [, size, file] of rows) { const p = path.join(game, file); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.closeSync(fs.openSync(p, 'w')); fs.truncateSync(p, Number(size)); }
  for (const b of builds) {
    fs.mkdirSync(path.join(b, 'seasons'), { recursive: true });
    for (const t of ['rules', 'names', 'clubs', 'club_records']) fs.writeFileSync(path.join(b, 'seasons', `${t}.tsv`), 'x\n');
    fs.copyFileSync(path.join(__dirname, 'fake-emscripten.js'), path.join(b, 'cm0102_recomp.js'));
    fs.writeFileSync(path.join(b, 'cm0102_recomp.wasm'), Buffer.from([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0]));
    fs.writeFileSync(path.join(b, 'CMakeCache.txt'), 'CM0102_WEB_SUSPEND:STRING=asyncify\n');
  }
  let ok = true, server = null, front = null, ctx = null, mounted = false;
  const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`); ok &&= Boolean(cond); };
  let all = 0, total = 0;                                // the files the page asks for (files.json)
  let sent = [];
  const open = new Set();
  const serve = async () => {
    server = spawn(process.execPath, [path.join(ROOT, 'web/server.mjs')], { stdio: ['ignore', 'pipe', 'inherit'],
      env: { ...process.env, CM_GAME_DIR: game, CM_WEB_BUILD: builds[0], CM_WEB_BUILD_ASYNCIFY: builds[1], PORT: String(PORT + 1), CM_WEB_SKIP_VERIFY: '1' } });
    await new Promise((r) => server.stdout.on('data', (d) => { if (/open http/.test(d)) r(); }));
    front = http.createServer((q, a) => {
      const to = http.request({ port: PORT + 1, host: '127.0.0.1', path: q.url, method: q.method, headers: q.headers }, (r) => { a.writeHead(r.statusCode, r.headers); r.pipe(a); });
      to.on('error', () => a.destroy()); q.pipe(to);
      open.add(q.url); a.on('close', () => open.delete(q.url));
      const file = decodeURIComponent(new URL(q.url, 'http://x').pathname);
      if (file.startsWith('/game/')) sent.push(file.slice(6));
    });
    await new Promise((r) => front.listen(PORT, '127.0.0.1', r));
  };
  // The browser's HTTP cache in this profile (Chromium, Firefox, WebKit), in MB; null: none found.
  const httpCache = (profile) => {
    const dir = ['Default/Cache', 'cache2', 'cache', 'WebKitCache'].map((d) => path.join(disk, profile, d)).find((d) => fs.existsSync(d));
    return dir ? Math.round(Number(execFileSync('du', ['-sb', dir]).toString().split('\t')[0]) / MB) : null;
  };
  const visit = async (profile, { copy = false, control = false, seed = false } = {}) => {
    sent = [];
    ctx = await playwright[WHICH].launchPersistentContext(path.join(disk, profile), { viewport: { width: 1100, height: 760 } });
    const p = ctx.pages()[0] ?? await ctx.newPage(), errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'commit' });
    await p.waitForFunction(() => window.__fake || document.getElementById('go'), null, { timeout: 60000 })
      .catch(async (e) => { console.log(`     no start: ${JSON.stringify(await p.evaluate(() => ({ state: document.readyState, words: document.getElementById('overlay')?.textContent.slice(0, 80), log: document.getElementById('log')?.textContent.slice(-600) })).catch(String))}; asked of the server and not answered: ${[...open].join(' ')}`); throw e; });
    if (await p.locator('#go').count()) await p.click('#go');
    await p.waitForFunction(() => window.__fake, null, { timeout: 180000 });
    if (copy) for (let i = 0; i < 90 && !await p.evaluate(async () => Boolean(await (await caches.open('cm0102-shell')).match('/__copy/current'))); i++) await p.waitForTimeout(500);
    // As a player of the page before has it: a file in the HTTP cache too, here gone from the page's own.
    if (seed) await p.evaluate(async () => {
      const c = await caches.open('cm0102-game-files'), q = (await c.keys()).find((x) => /second_names\.dat/.test(x.url));
      await (await fetch(q.url)).arrayBuffer(); await c.delete(q);
    });
    if (control) await p.evaluate(async () => { await (await fetch('/game/Data/second_names.dat?control')).arrayBuffer(); });
    await p.waitForTimeout(2000);
    const kept = await p.evaluate(async () => (await (await caches.open('cm0102-game-files')).keys()).map((q) => decodeURIComponent(new URL(q.url).pathname)));
    await ctx.close(); ctx = null;
    const times = {}; for (const f of sent) times[f] = (times[f] ?? 0) + 1;
    return { sent: sent.length, twice: Object.keys(times).filter((f) => times[f] > 1), large: sent.filter((f) => BIG.includes(f)), kept: kept.length, piece: kept.filter((f) => !f.startsWith('/game/')), http: httpCache(profile), errors };
  };
  const leave = (gb) => {                                // the disk with this much free
    const fill = path.join(disk, 'fill'); fs.rmSync(fill, { force: true });
    const s = fs.statfsSync(disk), over = s.bavail * s.bsize - gb * GB;
    execFileSync('fallocate', ['-l', String(Math.round(over)), fill]);
  };
  try {
    fs.mkdirSync(disk);
    execFileSync('truncate', ['-s', '12G', image]);     // a file with nothing in it yet: it takes what the browser writes
    execFileSync('mkfs.ext4', ['-q', '-m', '0', image]);
    root('mount', '-o', 'loop,discard', image, disk); mounted = true;
    if (process.getuid() !== 0) root('chown', String(process.getuid()), disk);

    await serve();
    const list = (await (await fetch(`http://127.0.0.1:${PORT}/files.json`)).json()).files;
    all = list.length; total = list.reduce((n, f) => n + f.size, 0);
    leave(8);
    const one = await visit('room'), two = await visit('room', { copy: true });
    check('with room: every file is sent once, and the page keeps them all', one.sent === all && !one.twice.length && one.kept === all && !one.piece.length && !one.errors.length, one);
    check(`the browser's HTTP cache has no second copy (the files: ${Math.round(total / MB)} MB)`, (one.http ?? 0) < 40, `${one.http} MB`);
    check('the next visit asks for no game file', two.sent === 0 && !two.errors.length, two);
    const plain = await visit('room', { control: true });
    // WebKit 26.6 of Playwright kept no plain download there either: its figure above says nothing (27 December 2026).
    if (WHICH === 'webkit') console.log(`     a plain download of 6 MB in WebKit (not checked): ${two.http} MB, then ${plain.http} MB`);
    else check('and that is where the browser keeps a plain download (6 MB)', plain.http - two.http >= 5, `${two.http} MB, then ${plain.http} MB`);
    await visit('room', { seed: true });
    const old = await visit('room');
    const said = `sent ${old.sent}, kept ${old.kept}`;
    if (WHICH === 'webkit') console.log(`     a file that only the HTTP cache has, in WebKit (not checked): ${said}`);
    else check('a file that only the HTTP cache has (a player of the page before): taken from there, not downloaded', old.sent === 0 && old.kept === all && !old.errors.length, said);
    front.closeAllConnections?.(); await new Promise((r) => front.close(r));
    const gone = await visit('room').catch((e) => ({ errors: [e.message.slice(0, 200)] }));
    if (WHICH === 'chromium') check('the server gone: the game starts from the browser', gone.kept === all && !gone.errors.length, gone); else console.log(`     the server gone (not checked in ${WHICH}): ${JSON.stringify(gone).slice(0, 200)}`);
    await ctx?.close().catch(() => {}); ctx = null;
    fs.rmSync(path.join(disk, 'room'), { recursive: true, force: true });
    await new Promise((r) => front.listen(PORT, '127.0.0.1', r));
    if (WHICH === 'chromium') {
      leave(3);
      const a = await visit('low'), b = await visit('low');
      check('3 GB free: the page keeps all but the two large files, each file is sent once', a.sent === all && !a.twice.length && a.kept === all - 2 && !a.errors.length, a);
      check('the next visit: at most the large ones, once each, and none that the HTTP cache still has', b.sent === b.large.length && b.sent < 2 && !b.errors.length, b);
    }
  } finally {
    await ctx?.close().catch(() => {});
    front?.close(); server?.kill();
    if (mounted) { for (let i = 0; i < 5; i++) { try { root('umount', disk); break; } catch { await new Promise((r) => setTimeout(r, 1000)); } } }
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  console.log(ok ? 'one copy check: all ok' : 'one copy check: FAILED');
  process.exit(ok ? 0 : 1);
})();
