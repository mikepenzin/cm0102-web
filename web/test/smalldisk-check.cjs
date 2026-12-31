// A disk that is really full (review C356): the whole cloud sync (account.js) over the vault (vault.js) in a real browser
// whose profile is on a small disk of its own. This browser has the version before the cloud's of a 40 MB save, and there
// is no room for both: the older one goes and the cloud's comes, however little is free, and another save here stays. After a
// failure that passes the cloud's comes at the second try, and the older one was never taken out for it. A stand-in storage
// that says QuotaExceededError hid that Chromium says "DataError: Failed to write blobs (IOError)".
// And the way up (upCase): a save made on such a disk, which the storage does not take, goes to the cloud whole. The storage
// still has the version before it: the next start brings the cloud's back over that one, and never sends it up (review C552:
// with 0 bytes left the storage could not say which version it had).
// With 0 bytes left Chromium's storage does not open after the next write, and it deletes the storage of the sites it promised
// nothing, at once (lowdisk-check.cjs: 5 minutes after its start on a disk that is only low), whatever the page does (so did the page before this
// check): the other save here is then gone too, which is told and does not fail. A few KB left can do the same, by chance
// (a full disk that the download fills to its last KB); the cloud has the save all the same.
// no-store below keeps the browser's cache off this disk, so that the room left is the same at every run.
// Linux, as root or with sudo (it mounts a disk of its own): NODE_PATH=$(npm root -g) node web/test/smalldisk-check.cjs
// BROWSER=firefox or webkit; ONLY=6 runs that case alone, ONLY=up the way up, ONLY=down a new save of the cloud; WEB=<folder> checks another copy of web/.
const { createServer } = require('node:http');
const { execFileSync } = require('node:child_process');
const { mkdirSync, mkdtempSync, rmSync, statSync, statfsSync, truncateSync } = require('node:fs');
const { readFile } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const playwright = require('playwright');

const WEB = process.env.WEB ? resolve(process.env.WEB) : join(__dirname, '..'), WHICH = process.env.BROWSER || 'chromium', MB = 1 << 20;
const root = (cmd, ...args) => (process.getuid() === 0 ? execFileSync(cmd, args, { stdio: 'pipe' }) : execFileSync('sudo', [cmd, ...args], { stdio: 'pipe' }));

// In the page: a user folder as Emscripten's, the vault over it, and a cloud that has version 2.
function kit() {
  const enoent = (p) => Object.assign(new Error(`ENOENT ${p}`), { errno: 44, code: 'ENOENT' });
  const folder = () => {
    const nodes = new Map(), dirs = new Set(['/', '/user', '/user/backups']);
    const at = (p) => { const n = nodes.get(p); if (!n) throw enoent(p); return n; };
    const FS = {
      streams: [], cwd: () => '/', nodes, modeStringToFlags: () => 0,
      mkdirTree: (p) => { let cur = ''; for (const part of p.split('/').filter(Boolean)) { cur += `/${part}`; dirs.add(cur); } },
      lookupPath: (p) => (dirs.has(p) ? { node: { path: p } } : { node: at(p) }), getPath: (n) => n.path,
      readFile: (p, o) => { const b = at(p).contents.slice(0, at(p).usedBytes); return o?.encoding === 'utf8' ? new TextDecoder().decode(b) : b; },
      writeFile(p, data) { const n = nodes.get(p) ?? { path: p, stream_ops: { read() {} } }; nodes.set(p, n); n.contents = typeof data === 'string' ? new TextEncoder().encode(data) : data; n.usedBytes = n.contents.length; n.mtime = Date.now(); },
      utime: (p, a, m) => { at(p).mtime = m; },
      unlink: (p) => { at(p); nodes.delete(p); }, rename(a, b) { const n = at(a); nodes.delete(a); nodes.set(b, n); n.path = b; },
      readdir: (d) => ['.', '..', ...new Set([...nodes.keys(), ...dirs].filter((p) => p !== d && p.startsWith(`${d === '/' ? '' : d}/`)).map((p) => p.slice(d.length + (d === '/' ? 0 : 1)).split('/')[0]))],
      stat: (p) => (dirs.has(p) ? { mode: 0o040755, size: 0, mtime: new Date(0) } : { mode: 0o100644, size: at(p).usedBytes, mtime: new Date(at(p).mtime) }),
      isFile: (m) => (m & 0o170000) === 0o100000, isDir: (m) => (m & 0o170000) === 0o040000,
    };
    return FS;
  };
  // Version v of the save: bytes that do not pack, the same at every visit.
  window.version = (v, mb = 40) => {
    const b = new Uint8Array(mb << 20), w = new Uint32Array(b.buffer), d = new DataView(b.buffer);
    for (let i = 0, x = v * 2654435761 >>> 0; i < w.length; i++) { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; w[i] = x; }
    d.setInt32(0, 1, true); d.setInt32(8, 1, true); d.setUint32(12, 0x416ec, true);
    return b;
  };
  const sum = async (b) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16)).join('');
  window.visit = async () => {
    const { createVault } = await import('/vault.js'), { useVault } = await import('/saves.js'), FS = folder(), lines = [];
    const vault = createVault({ FS, stable: 0, log: (l) => lines.push(l) });
    await vault.open(); vault.active = true; await vault.mount(); useVault(vault);
    // Which whole version the browser has: 1, 2, or why it is none of them.
    const has = async () => {
      if (!FS.nodes.has('/user/Career.sav')) return 'none';
      const b = await vault.bytes('/user/Career.sav').catch((e) => e.name);
      return typeof b === 'string' ? b : { [await sum(version(1))]: 1, [await sum(version(2))]: 2 }[await sum(b)] ?? 'mixed';
    };
    const other = () => vault.bytes('/user/Other.sav').then((b) => b.length === 5 << 20, () => false);
    return { FS, vault, lines, has, other };
  };
  window.THEN = 1700000000000;
  window.syncOf = async ({ FS, lines }, known = true) => {
    const { createCloudSync } = await import('/account.js'), two = version(2), real = window.fetch;
    if (known) FS.writeFile('/user/.cloud-sync.json', JSON.stringify({ account: 'a@example.com', store: 's1',
      saves: { 'Other.sav': { etag: '"O"', size: 5 << 20, mtime: THEN }, 'Career.sav': { etag: '"E2"', size: two.length, mtime: THEN + 9000, older: { size: 40 << 20, mtime: THEN } } } }));
    window.fetch = async (url, o) => {
      const u = new URL(url, location.href), json = (x) => new Response(JSON.stringify(x), { headers: { 'content-type': 'application/json' } });
      if (u.pathname === '/api/saves') return json({ saves: [{ name: 'Other.sav', etag: '"O"', rawSize: 5 << 20, saved: THEN }, { name: 'Career.sav', etag: '"E2"', rawSize: two.length, saved: THEN + 9000 }], maxSaves: 30, store: 's1' });
      if (u.searchParams.get('direct') === 'get') return json({ direct: true, url: 'https://store/get', etag: '"E2"', saved: THEN + 9000, rawSize: two.length });
      if (u.href === 'https://store/get') return new Response(new Blob([two]).stream().pipeThrough(new CompressionStream('gzip')));
      return real(url, o);
    };
    return createCloudSync({ FS, sync() {}, log: (l) => lines.push(l), toast() {}, account: 'a@example.com' });
  };
}

// In the page, after kit: a cloud that takes saves and gives them back, its files in the page's memory (cloud: name -> { etag, saved, bytes }).
function cloudKit() {
  window.sum = async (b) => String(new Uint8Array(await crypto.subtle.digest('SHA-256', b)));
  window.cloud = new Map();
  window.SIZES = { 3: 30, 4: 60, 5: 1, 6: 5 };                     // the saves of upCase: version -> MB
  // The notes of the sync (its file in the user folder) in the browser's storage, as the page's folder keeps them. This small write
  // on a disk with 0 bytes left is what makes Chromium close the site's storage.
  const notesDb = () => new Promise((ok, bad) => { const r = indexedDB.open('folder', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); });
  window.keepNotes = async (v) => {
    try {
      const d = await notesDb(), text = v.FS.readFile('/user/.cloud-sync.json', { encoding: 'utf8' });
      await new Promise((ok, bad) => { const t = d.transaction('f', 'readwrite'); t.objectStore('f').put(text, 'notes'); t.oncomplete = ok; t.onabort = t.onerror = () => bad(t.error); });
      d.close();
      return true;
    } catch { return false; }
  };
  window.keptNotes = async () => { const d = await notesDb(), r = d.transaction('f').objectStore('f').get('notes'); return new Promise((ok) => { r.onsuccess = () => { d.close(); ok(r.result ?? null); }; }); };
  let make = null;
  import('/account.js').then((m) => { make = m.createCloudSync; });
  window.cloudOf = (v) => make({ FS: v.FS, sync() { void keepNotes(v); }, log: (l) => v.lines.push(l), toast() {}, account: 'a@example.com' });
  window.cloudHas = async (v) => cloud.get('New.sav')?.version === v;
  const real = window.fetch, json = (x) => new Response(JSON.stringify(x), { headers: { 'content-type': 'application/json' } });
  let asked = null, came = null, n = Date.now();
  window.fetch = async (u, o) => {
    const path = new URL(u, location.href), name = decodeURIComponent(path.pathname.split('/').pop()), it = cloud.get(name);
    if (path.pathname === '/api/saves') return json({ saves: [...cloud].map(([k, x]) => ({ name: k, etag: x.etag, rawSize: x.bytes.length, saved: x.saved })), maxSaves: 30, store: 's1' });
    if (path.searchParams.get('direct') === 'get') return json({ direct: true, url: `https://store/get/${name}`, etag: it.etag, saved: it.saved, rawSize: it.bytes.length });
    if (path.href.startsWith('https://store/get/')) return new Response(new ReadableStream({ start(c) { c.enqueue(it.bytes); c.close(); } }).pipeThrough(new CompressionStream('gzip')));
    if (path.searchParams.get('direct') === 'put') { asked = JSON.parse(o.body); return json({ direct: true, url: 'https://store/put', headers: {}, key: 'k' }); }
    if (path.href === 'https://store/put') {                  // unpacked piece by piece: nothing more on the disk
      const parts = [], all = o.body.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
      for (let x; !(x = await all.read()).done;) parts.push(x.value);
      came = new Uint8Array(parts.reduce((m, x) => m + x.length, 0));
      for (let i = 0, at = 0; i < parts.length; at += parts[i++].length) came.set(parts[i], at);
      return new Response('');
    }
    if (path.searchParams.get('direct') === 'done') {
      let version = 'mixed';
      for (const [v, mb] of Object.entries(SIZES)) if (await sum(window.version(+v, mb)) === await sum(came)) version = +v;
      const etag = `"E${n++}"`; cloud.set(name, { etag, saved: asked.saved, bytes: came, version }); return json({ etag, size: 1 }); }
    return real(u, o);
  };
}
(async () => {
  const server = createServer(async (req, res) => {
    const path = req.url.replace(/\?.*$/, '');
    if (path === '/') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><title>small disk</title>'); return; }
    try { const body = await readFile(join(WEB, path)); res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' }); res.end(body); } catch { res.writeHead(404); res.end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/`;
  let ok = true, lost = 0;
  const check = (what, cond, detail) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}: ${detail}`); ok &&= Boolean(cond); };

  // The disk, filled to its last block, then free MB given back. count: never more than this disk has.
  const fillUp = (disk, free) => {
    const fill = join(disk, 'fill');
    try { execFileSync('dd', ['if=/dev/zero', `of=${fill}`, 'bs=1M', 'count=1000'], { stdio: 'pipe' }); } catch { /* full */ }
    try { execFileSync('dd', ['if=/dev/zero', `of=${fill}2`, 'bs=4k', 'count=2000'], { stdio: 'pipe' }); } catch { /* full */ }
    if (free) truncateSync(fill, Math.round((statSync(fill).size - free * MB) / 4096) * 4096);
    execFileSync('sync', ['-f', disk]);
  };
  // free: MB left on the disk when the player comes back; null: plenty, and the first Blob is refused with an UnknownError, twice.
  const one = async (free) => {
    const at = mkdtempSync(join(tmpdir(), 'cm-small-')), disk = join(at, 'disk'), image = join(at, 'image');
    const profile = join(disk, 'p');
    mkdirSync(disk);
    execFileSync('truncate', ['-s', '400M', image]);
    let ctx = null, mounted = false;
    const left = () => { const s = statfsSync(disk); return s.bavail * s.bsize; };
    const open = async () => {
      ctx = await playwright[WHICH].launchPersistentContext(profile, WHICH === 'chromium' ? { args: ['--disk-cache-size=1', '--disable-gpu-shader-disk-cache'] } : {});
      const p = await ctx.newPage();
      await p.goto(url);
      await p.evaluate(kit);
      return p;
    };
    try {
      try {
        execFileSync('mkfs.ext4', ['-q', '-m', '0', image]);
        root('mount', '-o', 'loop', image, disk);
      } catch { root('mount', '-t', 'tmpfs', '-o', 'size=400M', 'tmpfs', disk); }      // no loop device here
      mounted = true;
      if (process.getuid() !== 0) root('chown', String(process.getuid()), disk);
      let p = await open();
      await p.evaluate(async () => {
        const v = await visit();
        v.FS.writeFile('/user/Career.sav', version(1)); v.FS.utime('/user/Career.sav', THEN, THEN);
        v.FS.writeFile('/user/Other.sav', version(3).slice(0, 5 << 20)); v.FS.utime('/user/Other.sav', THEN, THEN);
        await v.vault.persist({ force: true });
      });
      await ctx.close();
      p = await open();
      const had = await p.evaluate(async () => { window.v = await visit(); return v.has(); });    // on a disk with 0 bytes left Chromium does not open the storage: it fills up during the visit
      if (free !== null) fillUp(disk, free);
      const before = (left() / MB).toFixed(1), from = Date.now();
      const r = await p.evaluate(async (passing) => {
        const sync = await syncOf(v);
        const { put } = IDBObjectStore.prototype;
        let fails = passing ? 2 : 0;                        // the vault tries a write once more by itself
        IDBObjectStore.prototype.put = function (value, key) { if (value?.blob && fails-- > 0) throw new DOMException('Internal error committing transaction.', 'UnknownError'); return put.call(this, value, key); };
        const jobs = await sync.run({ replace: true }).catch((e) => ({ failed: [String(e)] }));
        return { now: await v.has(), went: v.lines.some((l) => /that one goes/.test(l)), failed: jobs?.failed, lines: v.lines };
      }, free === null);
      const took = ((Date.now() - from) / 1000).toFixed(1);
      await ctx.close();
      p = await open();                                   // what the next visit finds
      const next = await p.evaluate(async () => {
        const v = await visit(), career = await v.has(), other = await v.other();
        if (career !== 2) await (await syncOf(v, false)).run({ replace: true }).catch(() => {});
        return { career, other, synced: await v.has() };
      });
      const emptied = !next.other;                       // what Chromium does by itself, told, and no fault of the page
      const good = had === 1 && (free === null ? r.now === 2 && next.career === 2 && next.other && !r.went : r.went && (emptied || (r.now === 2 && next.career === 2)));
      if (emptied) lost++;
      const detail = `${before} MB free; before ${had}, after ${r.now}${r.went ? ', the older one went first' : ''}, the next visit ${next.career}, its sync ${next.synced}, the other save ${next.other ? 'there' : 'GONE (Chromium started an empty storage)'} (${took} s)`;
      check(free === null ? 'plenty of room, and an UnknownError that passes: the cloud\'s comes at the second try' : `${free} MB free, a save of 40 MB: the older one goes, the cloud's comes`, good, good ? detail : `${detail}\n     ${r.lines.join('\n     ')}`);
    } catch (e) { check(`${free} MB free: ran to its end`, false, e.message.split('\n')[0]); } finally {
      await ctx?.close().catch(() => {});
      if (mounted) root('umount', '-l', disk);
      rmSync(at, { recursive: true, force: true });
    }
  };
  // A save of 60 MB made with free MB left on the disk, over one of 30 MB there: packing it for the cloud writes on that disk too (account.js gzip).
  const upCase = async (free) => {
    const at = mkdtempSync(join(tmpdir(), 'cm-small-')), disk = join(at, 'disk');
    let ctx = null, mounted = false;
    try {
      mkdirSync(disk);
      root('mount', '-t', 'tmpfs', '-o', 'size=900M', 'tmpfs', disk);
      mounted = true;
      if (process.getuid() !== 0) root('chown', String(process.getuid()), disk);
      const launch = () => playwright[WHICH].launchPersistentContext(join(disk, 'p'), WHICH === 'chromium' ? { ...(free === 20 ? { channel: 'chromium' } : {}), args: ['--disk-cache-size=1', '--disable-gpu-shader-disk-cache'] } : {});
      ctx = await launch();
      let p = await ctx.newPage();
      const start = async () => {
        await p.goto(url);
        await p.evaluate(kit);
        await p.evaluate(cloudKit);
        await p.evaluate(require('./xhroverfetch.cjs'));
        await p.evaluate(async () => { window.v = await visit(); });
      };
      await start();
      await p.evaluate(async (free) => {                              // the career as it was, here and in the cloud
        v.FS.writeFile('/user/New.sav', version(3, 30)); v.FS.utime('/user/New.sav', THEN, THEN);
        v.FS.writeFile('/user/Other.sav', version(6, free === 20 ? 25 : 5));
        await v.vault.persist({ force: true });
        await cloudOf(v).run();
      }, free);
      // From one visit to the next: the notes of the sync and the cloud come along, the saves are in the browser's storage.
      const again = async () => {
        await p.evaluate(() => keepNotes(v));
        const had = await p.evaluate(() => ({ files: [...cloud].map(([n, o]) => [n, { etag: o.etag, saved: o.saved, version: o.version }]) }));
        await ctx.close();
        ctx = await launch();
        p = await ctx.newPage();
        await start();
        await p.evaluate(async ({ files }) => { const notes = await keptNotes(); if (notes) v.FS.writeFile('/user/.cloud-sync.json', notes); for (const [n, o] of files) cloud.set(n, { ...o, bytes: version(o.version, SIZES[o.version]) }); }, had);
      };
      fillUp(disk, free);
      const r = await p.evaluate(async () => {                    // and played on
        const sync = cloudOf(v);
        v.FS.unlink('/user/New.sav');                            // as the game writes: a new file under the name
        v.FS.writeFile('/user/New.sav', version(4, 60)); v.FS.utime('/user/New.sav', THEN + 9000, THEN + 9000);
        // A second one: with 0 bytes left its write closes the storage. With 20 MB it is stored, and then Chromium deletes the
        // whole storage of the site, as the 60 MB find no room: by then it is in the cloud.
        v.FS.writeFile('/user/Small.sav', version(5, 1)); v.FS.utime('/user/Small.sav', THEN + 9000, THEN + 9000);
        const jobs = await sync.run();
        window.syncNow = sync;
        return { failed: jobs ? [...jobs.failed] : 'the whole sync', whole: await cloudHas(4), stored: v.vault.stores('/user/New.sav'), small: cloud.get('Small.sav')?.version === 5, emptied: (await v.vault.records().catch(() => [1])).length === 0, lines: v.lines };
      });
      check(`${free} MB free, a save of 60 MB played on: the browser does not keep it, the cloud gets it whole`, r.whole && !r.stored && r.failed.length === 0, `${r.whole ? 'whole' : 'NOT WHOLE'}, ${r.stored ? 'KEPT IN THE BROWSER' : 'not kept'}, failed: ${r.failed}${r.whole && !r.stored && !r.failed.length ? '' : `\n     ${r.lines.join('\n     ')}`}`);
      check(`${free} MB free: the small save made with it is in the cloud too`, r.small, r.small ? 'there' : 'NOT THERE');
      // The whole Chromium: the headless shell does not always delete the storage (review C562). Without that this case tests nothing.
      if (free === 20 && WHICH === 'chromium') check('20 MB free: Chromium deleted the storage of the site meanwhile (else the line above says nothing)', r.emptied, r.emptied ? 'emptied' : 'STILL THERE');
      // A little room comes back: the notes of the sync are stored, the save still is not. The tab closes; the next start.
      if (free < 8) truncateSync(join(disk, 'fill'), statSync(join(disk, 'fill')).size - (8 - free) * MB);
      await p.evaluate(() => syncNow.run());
      for (const f of ['fill', 'fill2']) rmSync(join(disk, f), { force: true });
      await again();
      const next = await p.evaluate(async () => {
        await cloudOf(v).run({ replace: true });
        const here = v.FS.nodes.has('/user/New.sav') ? await sum(await v.vault.bytes('/user/New.sav').catch(() => new Uint8Array(0))) : 'none';
        return { cloud: await cloudHas(4), here: { [await sum(version(3, 30))]: 'the older', [await sum(version(4, 60))]: 'the newer' }[here] ?? here, lines: v.lines };
      });
      check(`${free} MB free, the next start: the newer save stays in the cloud and comes back here`, next.cloud && next.here === 'the newer', next.cloud && next.here === 'the newer' ? 'back' : `the cloud has ${next.cloud ? 'the newer' : 'THE OLDER'}, here ${next.here}\n     ${next.lines.join('\n     ')}`);
    } catch (e) { check(`${free} MB free, a new save: ran to its end`, false, e.message.split('\n')[0]); } finally {
      await ctx?.close().catch(() => {});
      if (mounted) root('umount', '-l', disk);
      rmSync(at, { recursive: true, force: true });
    }
  };
  // A new save of the cloud that does not fit (31 December 2026: 270 MB fetched again at each sync): once, and once more when the player asks after making room.
  const downCase = async (free) => {
    const at = mkdtempSync(join(tmpdir(), 'cm-small-')), disk = join(at, 'disk'), image = join(at, 'image');
    mkdirSync(disk);
    execFileSync('truncate', ['-s', '400M', image]);
    let ctx = null, mounted = false;
    try {
      try { execFileSync('mkfs.ext4', ['-q', '-m', '0', image]); root('mount', '-o', 'loop', image, disk); } catch { root('mount', '-t', 'tmpfs', '-o', 'size=400M', 'tmpfs', disk); }
      mounted = true;
      if (process.getuid() !== 0) root('chown', String(process.getuid()), disk);
      ctx = await playwright[WHICH].launchPersistentContext(join(disk, 'p'), WHICH === 'chromium' ? { args: ['--disk-cache-size=1', '--disable-gpu-shader-disk-cache'] } : {});
      const p = await ctx.newPage();
      await p.goto(url);
      await p.evaluate(kit);
      await p.evaluate(cloudKit);
      await p.evaluate(async () => {
        window.v = await visit();
        await new Promise((ok) => setTimeout(ok, 500));
        window.syncNow = cloudOf(v);
        await syncNow.run();
        window.got = 0;
        const its = window.fetch;
        window.fetch = async (u, o) => { if (!String(u).startsWith('https://store/get/')) return its(u, o); got++; return its(u, o); };
        cloud.set('New.sav', { etag: '"N1"', saved: THEN + 9000, version: 4, bytes: version(4, 60) });
      });
      fillUp(disk, free);
      const r = await p.evaluate(async () => {
        const rooms = [];
        for (let i = 0; i < 6; i++) { const jobs = await syncNow.run(); rooms.push(jobs ? [...(jobs.noRoom ?? jobs.failed)].join() : 'the whole sync'); await new Promise((ok) => setTimeout(ok, i < 3 ? 500 : 5000)); }
        return { got, rooms, room: await navigator.storage.estimate(), here: v.FS.nodes.has('/user/New.sav'), lines: v.lines };
      });
      check(`${free} MB free, a new save of 60 MB in the cloud, six syncs: fetched once`, r.got === 1 && !r.here, `${r.got} times; it waits: ${r.rooms}; the browser says ${Math.round((r.room.quota - r.room.usage) / MB)} MB are left${r.got === 1 ? '' : `\n     ${r.lines.slice(-8).join('\n     ')}`}`);
      for (const f of ['fill', 'fill2']) rmSync(join(disk, f), { force: true });
      const then = await p.evaluate(async () => {
        await syncNow.tryRoom?.();
        return { got, whole: v.FS.nodes.has('/user/New.sav') && await sum(await v.vault.bytes('/user/New.sav')) === await sum(version(4, 60)), lines: v.lines };
      });
      check(`${free} MB free, then room is made and the player asks: it comes, whole`, then.whole && then.got === 2, `${then.whole ? 'whole' : 'NOT WHOLE'}, fetched ${then.got} times${then.whole ? '' : `\n     ${then.lines.slice(-8).join('\n     ')}`}`);
    } catch (e) { check(`${free} MB free, a new save of the cloud: ran to its end`, false, e.message.split('\n')[0]); } finally {
      await ctx?.close().catch(() => {});
      if (mounted) root('umount', '-l', disk);
      rmSync(at, { recursive: true, force: true });
    }
  };
  const cases = [0, 1, 6, 20, 25, null].filter((x) => !process.env.ONLY || String(x) === process.env.ONLY);
  try { for (let i = 0; i < cases.length; i += 2) await Promise.all(cases.slice(i, i + 2).map(one)); if (!process.env.ONLY || process.env.ONLY === 'up') for (const free of [0, 6, 20]) await upCase(free); if (!process.env.ONLY || process.env.ONLY === 'down') for (const free of [6, 25]) await downCase(free); } finally { server.close(); }
  if (lost) console.log(`     Chromium started an empty storage in ${lost} of ${cases.length} cases (0 MB: always)`);
  console.log(ok ? `${WHICH}: small disk check: all ok` : `${WHICH}: small disk check: FAILED`);
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
