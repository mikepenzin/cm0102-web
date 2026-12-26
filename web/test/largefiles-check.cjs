// The large game files stay in the browser (gameparts.js; docs/research/2026-12-26-large-files-kept.md), in a real browser whose profile is
// on a disk of its own with little room, where Chrome's cache takes no file of 12 MB or more: a second visit downloads nothing. The real
// page (loader.js) with the stand-in engine and game files of the real sizes (zeros).
//   - kept in memory by the page (reads=memory) and read from the cache (reads=all);
//   - Add leagues' worker reads them from there too;
//   - CM_GAME_PARTS=off, the way back: as before, the two files come again at every visit, which also shows that the disk is small enough;
//   - a copy that an earlier page kept whole is used, with nothing downloaded and no second copy;
//   - a save that finds no room: the large files leave the storage, the save goes in, and the next visits do not store them again.
// Linux, as root or with sudo: NODE_PATH=$(npm root -g) node web/test/largefiles-check.cjs   (BROWSER=firefox: all but the "off" case)
const { execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const playwright = require('playwright');

const ROOT = path.resolve(__dirname, '../..'), WHICH = process.env.BROWSER || 'chromium', PORT = Number(process.env.PORT || 18755), GB = 2 ** 30;
const root = (cmd, ...a) => (process.getuid() === 0 ? execFileSync(cmd, a, { stdio: 'pipe' }) : execFileSync('sudo', [cmd, ...a], { stdio: 'pipe' }));
const BIG = ['Data/language.ldb', 'Data/staff.dat'];

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cm-large-')), game = path.join(tmp, 'game'), disk = path.join(tmp, 'disk'), image = path.join(tmp, 'image');
  const builds = ['build', 'build-asyncify'].map((n) => path.join(tmp, n));
  const rows = fs.readFileSync(path.join(ROOT, 'tools/clean_files/manifest.tsv'), 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split('\t'));
  for (const [, size, file] of rows) { const p = path.join(game, file); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.closeSync(fs.openSync(p, 'w')); fs.truncateSync(p, Number(size)); }
  const bigBytes = rows.filter((r) => BIG.includes(r[2])).reduce((n, r) => n + Number(r[1]), 0);
  for (const b of builds) {
    fs.mkdirSync(path.join(b, 'seasons'), { recursive: true });
    for (const t of ['rules', 'names', 'clubs', 'club_records']) fs.writeFileSync(path.join(b, 'seasons', `${t}.tsv`), 'x\n');
    fs.copyFileSync(path.join(__dirname, 'fake-emscripten.js'), path.join(b, 'cm0102_recomp.js'));
    fs.writeFileSync(path.join(b, 'cm0102_recomp.wasm'), Buffer.from([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0]));
    fs.writeFileSync(path.join(b, 'CMakeCache.txt'), 'CM0102_WEB_SUSPEND:STRING=asyncify\n');
  }
  let ok = true, server = null, ctx = null, mounted = false;
  const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`); ok &&= Boolean(cond); };
  const serve = async (reads, parts) => {
    server?.kill();
    server = spawn(process.execPath, [path.join(ROOT, 'web/server.mjs')], { stdio: ['ignore', 'pipe', 'inherit'],
      env: { ...process.env, CM_GAME_DIR: game, CM_WEB_BUILD: builds[0], CM_WEB_BUILD_ASYNCIFY: builds[1], PORT: String(PORT), CM_WEB_SKIP_VERIFY: '1', CM_ASYNCIFY_READS: reads, ...(parts ? { CM_GAME_PARTS: parts } : {}) } });
    await new Promise((r) => server.stdout.on('data', (d) => { if (/open http/.test(d)) r(); }));
  };
  // One visit: which large files the server was asked for, what the browser keeps of them, and what does (page) of the page.
  const visit = async (profile, does = null, init = null) => {
    ctx = await playwright[WHICH].launchPersistentContext(path.join(disk, profile), { viewport: { width: 1100, height: 760 } });
    if (init) await ctx.addInitScript(init);
    const p = ctx.pages()[0] ?? await ctx.newPage(), asked = [], errors = [];
    p.on('request', (r) => { const u = new URL(r.url()); if (u.pathname.startsWith('/game/')) asked.push(u.pathname.slice(6)); });
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(`http://127.0.0.1:${PORT}/`);
    const go = await p.waitForFunction(() => window.__fake || document.getElementById('go'), null, { timeout: 60000 });
    if (await p.locator('#go').count()) await p.click('#go');
    await go.dispose();
    await p.waitForFunction(() => window.__fake, null, { timeout: 180000 });
    // The files as the engine's file system has them (this stand-in's reads are not hooked: they came into memory).
    const sizes = await p.evaluate((big) => big.map((f) => window.Module.FS.stat(`/game/${f}`).size), BIG);
    const did = does ? await does(p) : null;
    await p.waitForTimeout(1500);                        // the old files' removal after the start
    const kept = await p.evaluate(async (big) => {
      const out = { whole: 0, parts: 0, bytes: 0, largest: 0 }, c = await caches.open('cm0102-game-files');
      for (const q of await c.keys()) { const u = new URL(q.url); if (!big.some((f) => u.pathname === `/game/${f}`)) continue; const n = (await (await c.match(q)).blob()).size; out[u.searchParams.has('part') ? 'parts' : 'whole']++; out.bytes += n; out.largest = Math.max(out.largest, n); }
      return out;
    }, BIG);
    const log = await p.textContent('#log');
    await ctx.close(); ctx = null;
    return { asked: asked.filter((f) => BIG.includes(f)), others: asked.filter((f) => !BIG.includes(f)).length, kept, sizes, errors, did, log };
  };
  const brief = (v) => ({ asked: v.asked, others: v.others, kept: v.kept, errors: v.errors });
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

    for (const reads of ['memory', 'all']) {
      leave(2.5);
      await serve(reads);
      const one = await visit(reads), two = await visit(reads, (p) => p.evaluate(async (big) => {
        // Add leagues' worker (leaguesworker.js) reads both files before it starts its engine: here a script that only says so.
        const info = await (await fetch('/files.json')).json(), files = info.files.filter((f) => big.includes(f.path)).map((f) => ({ path: f.path, size: f.size, url: new URL(`/game/${f.path}?v=${encodeURIComponent(f.v ?? '')}`, location.href).href }));
        const js = URL.createObjectURL(new Blob(['self.postMessage({ read: true })'], { type: 'text/javascript' })), w = new Worker('/leaguesworker.js');
        return new Promise((ok) => { w.onmessage = ({ data }) => { if (data.read || data.error) { w.terminate(); ok(data.error ?? 'read'); } }; w.onerror = (e) => ok(e.message); w.postMessage({ engine: { js, wasm: '' }, files, settings: '', want: [], env: {} }); });
      }, BIG));
      check(`2.5 GB free, reads=${reads}: the first visit keeps both large files, in parts`, one.asked.length === 2 && one.kept.bytes === bigBytes && one.kept.whole === 0 && one.kept.largest <= 4 << 20 && !one.errors.length, brief(one));
      check(`2.5 GB free, reads=${reads}: the second visit downloads nothing, and the game has the files whole`, two.asked.length + two.others === 0 && two.kept.bytes === bigBytes && String(two.sizes) === String(one.sizes) && !two.errors.length, brief(two));
      check('Add leagues reads both from the browser too', two.did === 'read' && two.asked.length === 0, two.did);
      if (reads === 'all') check('the files were taken from the cache', /large game files come into memory|stay in the browser's cache/.test(two.log), two.log.split('\n').filter((l) => /game files/.test(l)).join(' | ').slice(0, 300));
      fs.rmSync(path.join(disk, reads), { recursive: true });
    }
    if (WHICH === 'chromium') {
      leave(2.5);
      await serve('memory', 'off');
      const one = await visit('off'), two = await visit('off');
      check('the way back (CM_GAME_PARTS=off): as before, the browser refuses both and every visit downloads them', one.kept.bytes === 0 && two.asked.length === 2 && !two.errors.length, brief(two));
      await serve('memory');
      const three = await visit('off'), four = await visit('off');
      check('on again: kept from then on', three.kept.bytes === bigBytes && four.asked.length === 0, brief(four));
      await serve('memory', 'off');
      const five = await visit('off');
      check('off after parts were kept: they are read, nothing is downloaded', five.asked.length === 0 && five.kept.bytes === bigBytes, brief(five));
      fs.rmSync(path.join(disk, 'off'), { recursive: true });
    }
    // With room: a copy an earlier page kept whole.
    fs.rmSync(path.join(disk, 'fill'));
    await serve('all', 'off');
    const old = await visit('whole');
    await serve('all');
    const now = await visit('whole');
    check('a copy kept whole by an earlier page: nothing is downloaded, and no parts are stored beside it', old.kept.whole === 2 && old.kept.parts === 0 && now.asked.length === 0 && now.kept.whole === 2 && now.kept.parts === 0, brief(now));
    // A save that finds no room while the large files are there.
    for (const profile of ['whole', 'parts']) {
      const save = await visit(profile, async (p) => {
        // The stand-in's folder write (IDBFS), refused while a large game file is in the cache; the vault's own: vault-check.cjs.
        await p.evaluate(() => {
          const FS = window.Module.FS, real = FS.syncfs.bind(FS);
          window.__writes = [];
          FS.syncfs = async (populate, cb) => {
            const there = (await (await caches.open('cm0102-game-files')).keys()).some((q) => /language\.ldb/.test(q.url));
            window.__writes.push(there ? 'no room' : 'stored');
            if (there) cb(new DOMException('The disk is full', 'QuotaExceededError')); else real(populate, cb);
          };
          FS.writeFile('/user/Career.sav', new Uint8Array(6 << 20));
        });
        await p.waitForFunction(() => window.__writes.includes('stored'), null, { timeout: 60000 }).catch(() => {});
        return p.evaluate(() => window.__writes.slice(0, 2).join(', '));
      });
      check(`a save finds no room, the large files kept ${profile}: they leave the storage and it goes in at the second try`, save.did === 'no room, stored' && save.kept.bytes === 0 && /game files left it/.test(save.log) && !save.errors.length, { writes: save.did, ...brief(save) });
      const next = await visit(profile), last = await visit(profile);
      check(`the next visits (${profile}): the large files are not stored again, and come into memory`, next.asked.length === 2 && next.kept.bytes === 0 && last.asked.length === 2 && last.kept.bytes === 0 && String(last.sizes) === String(save.sizes) && !next.errors.length, brief(last));
    }
  } finally {
    await ctx?.close().catch(() => {});
    server?.kill();
    if (mounted) { for (let i = 0; i < 5; i++) { try { root('umount', disk); break; } catch { await new Promise((r) => setTimeout(r, 1000)); } } }
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  console.log(ok ? 'large files check: all ok' : 'large files check: FAILED');
  process.exit(ok ? 0 : 1);
})();
