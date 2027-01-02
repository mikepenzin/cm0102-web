// The last stored version of a save stays in the browser's storage until the new one is whole in it (vault.js persist;
// reviews C292, C293), in a real IndexedDB. After each step the storage is read as the next visit would read it.
// Chromium, or BROWSER=firefox, BROWSER=webkit (run-all.mjs runs both where Playwright has them).
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/vault-keep-check.cjs
const { createServer } = require('node:http');
const { mkdir, mkdtemp, readdir, readFile, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const playwright = require('playwright');

const WEB = join(__dirname, '..');
const WHICH = process.env.BROWSER || 'chromium';

(async () => {
  const server = createServer(async (req, res) => {
    if (req.url === '/') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><title>vault</title>'); return; }
    try {
      const body = await readFile(join(WEB, req.url.replace(/^\//, '').replace(/\?.*$/, '')));
      res.writeHead(200, { 'content-type': 'text/javascript' }); res.end(body);
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const url = `http://127.0.0.1:${server.address().port}/`;
  let ok = true;
  const check = (what, got, want) => {
    const good = JSON.stringify(got) === JSON.stringify(want);
    console.log(`${good ? 'ok  ' : 'FAIL'} ${what}: ${JSON.stringify(got)}${good ? '' : `, not ${JSON.stringify(want)}`}`);
    ok &&= good;
  };
  try {
    // Each case in a storage of its own. run(kit): kit makes the user folder (as Emscripten's MEMFS) and visits of it.
    const run = async (body, arg) => {
      // A profile on the disk: Playwright's usual context is a private window, where WebKit's IndexedDB takes no Blob.
      const dir = await mkdtemp(join(tmpdir(), 'cm-keep-'));
      const ctx = await playwright[WHICH].launchPersistentContext(dir);
      const page = await ctx.newPage();
      await page.goto(url);
      await page.evaluate(() => {
        const MB = 1 << 20;
        const enoent = (p) => Object.assign(new Error(`ENOENT ${p}`), { errno: 44 });
        window.folder = () => {
          const nodes = new Map(), dirs = new Set(['/', '/user', '/user/backups']);
          const read = (stream, buffer, offset, length, position) => {
            const c = stream.node.contents, n = Math.max(0, Math.min(length, stream.node.usedBytes - position));
            buffer.set(c.subarray(position, position + n), offset);
            return n;
          };
          return {
            streams: [], cwd: () => '/', nodes,
            mkdirTree: (p) => { let cur = ''; for (const part of p.split('/').filter(Boolean)) { cur += `/${part}`; dirs.add(cur); } },
            modeStringToFlags: (m) => (m.includes('w') ? 577 : 0),
            lookupPath(p) { if (nodes.has(p)) return { node: nodes.get(p) }; if (dirs.has(p)) return { node: { path: p } }; throw enoent(p); },
            getPath: (n) => n.path,
            writeFile(p, data) { const n = nodes.get(p) ?? { path: p, stream_ops: { read } }; nodes.set(p, n); n.contents = data; n.usedBytes = data.length; n.mtime = Date.now(); },
            unlink(p) { if (!nodes.delete(p)) throw enoent(p); },
            rename(a, b) { const n = nodes.get(a); if (!n) throw enoent(a); nodes.delete(a); nodes.set(b, n); n.path = b; },
            readdir(d) {
              const names = new Set(['.', '..']);
              for (const p of [...nodes.keys(), ...dirs].sort()) if (p !== d && p.startsWith(`${d === '/' ? '' : d}/`)) names.add(p.slice(d.length + 1).split('/')[0]);
              return [...names];
            },
            stat(p) {
              if (nodes.has(p)) return { mode: 0o100644, size: nodes.get(p).usedBytes, mtime: new Date(nodes.get(p).mtime) };
              if (dirs.has(p)) return { mode: 0o040755, size: 0, mtime: new Date(0) };
              throw enoent(p);
            },
            isFile: (m) => (m & 0o170000) === 0o100000, isDir: (m) => (m & 0o170000) === 0o040000,
          };
        };
        // A save of n MB whose every byte is its version: a mix of two versions shows.
        window.save = (v, n = 5) => new Uint8Array(n * MB + 77).fill(v);
        // A visit: a folder with the vault's files in it. state.saving: the engine is in a save (rt_web_saving).
        window.visit = async (options = {}) => {
          const { createVault } = await import('/vault.js');
          const FS = window.folder(), state = { saving: false, lines: [] };
          const vault = createVault({ FS, stable: 60000, saving: () => state.saving, log: (l) => state.lines.push(l), ...options });
          await vault.open(); vault.active = true; await vault.mount();
          return { FS, vault, state, round: (force = false) => vault.persist({ force }).then(() => 'ok', (e) => { state.lines.push(`${e.name}: ${e.message}`); return e.name; }) };
        };
        // What the next visit finds: { "name": version }; "mixed" for a file that is not one whole version.
        window.next = async () => {
          const { createVault } = await import('/vault.js');
          const FS = window.folder(), vault = createVault({ FS });
          await vault.open(); vault.active = true; await vault.mount();
          const out = {};
          for (const p of [...FS.nodes.keys()].sort()) {
            const b = await vault.bytes(p).catch((e) => e.name);
            out[p.slice(6)] = typeof b === 'string' ? b : b.every((x) => x === b[0]) && b.length === FS.nodes.get(p).usedBytes ? b[0] : 'mixed';
          }
          vault.stop?.();
          return out;
        };
        // A storage with room for n MB of files: a put past it fails as a full one does. (DevTools' own limit does not hold
        // for IndexedDB, Chromium 141.) Counted from the first call on, so the first call comes before the first file.
        window.room = (n) => {
          const P = IDBObjectStore.prototype;
          if (!window.held) {
            const held = window.held = new Map(), put = P.put, del = P.delete;
            P.put = function (value, key) {
              const size = value?.blob?.size ?? 0, all = [...held].reduce((sum, [k, x]) => sum + (k === key ? 0 : x), size);
              if (size && all > window.most * MB) throw new DOMException('no room', 'QuotaExceededError');
              held.set(key, size);
              return put.call(this, value, key);
            };
            P.delete = function (key) {
              for (const k of [...held.keys()]) if (key instanceof IDBKeyRange ? key.includes(k) : k === key) held.delete(k);
              return del.call(this, key);
            };
          }
          window.most = n;
        };
        // The game's save, Save Safely on: temp_save_file.sav, the old one deleted, the rename.
        window.safely = (FS, path, data) => { FS.writeFile('/user/temp_save_file.sav', data); if (FS.nodes.has(path)) FS.unlink(path); FS.rename('/user/temp_save_file.sav', path); };
      });
      try { return await page.evaluate(body, arg); } catch (e) { return `error: ${e.message.split('\n')[0]}`; } finally { await ctx.close(); await rm(dir, { recursive: true, force: true }); }
    };

    check('the browser deletes the storage under the open page: the lost saves are told once, one still in memory is stored again', await run(async () => {
      const lost = [], v = await visit({ onLost: (l) => lost.push(l) }), out = [];
      for (const n of ['A', 'B', 'C']) v.FS.writeFile(`/user/${n}.sav`, save(1));
      await v.round(true);
      v.FS.writeFile('/user/B.sav', save(2)); await v.round(true);
      v.FS.nodes.get('/user/C.sav').vault = 'in';                                 // C is loaded: its bytes are in memory
      v.FS.nodes.get('/user/C.sav').contents = save(1);
      v.FS.nodes.get('/user/C.sav').usedBytes = save(1).length;
      out.push(lost.length);
      await new Promise((ok, no) => { const r = indexedDB.deleteDatabase('cm0102-vault'); r.onsuccess = ok; r.onerror = no; });
      await v.round(); await v.round(); await v.round(true);
      out.push(lost.map((l) => l.join()).join(' | '), v.vault.isLost('/user/A.sav'), v.vault.isLost('/user/C.sav'), await next());
      return out;
    }), [0, '/user/A.sav,/user/B.sav', true, false, { 'C.sav': 1 }]);

    check('and with no room to store it again: the page is told of the one in memory, and of no version before (review C363)', await run(async () => {
      const told = [], v = await visit({ onLost: (l, held) => told.push([l.join(), held.join()]) }), out = [];
      for (const n of ['A', 'C']) v.FS.writeFile(`/user/${n}.sav`, save(1));
      await v.round(true);
      const c = v.FS.nodes.get('/user/C.sav');
      c.vault = 'in'; c.contents = save(1); c.usedBytes = save(1).length;
      await new Promise((ok, no) => { const r = indexedDB.deleteDatabase('cm0102-vault'); r.onsuccess = ok; r.onerror = no; });
      const { put } = IDBObjectStore.prototype;
      IDBObjectStore.prototype.put = () => { throw new DOMException('no room', 'QuotaExceededError'); };
      out.push(await v.vault.persist({ force: true }).then(() => 'stored', (e) => e.name));
      IDBObjectStore.prototype.put = put;
      out.push(told, v.vault.stores('/user/C.sav'), v.vault.hasOlder('/user/C.sav'));
      safely(v.FS, '/user/A.sav', save(2));
      out.push(v.vault.hasOlder('/user/A.sav'));
      await v.round(true);
      out.push(told.length, await next());
      return out;
    }), ['QuotaExceededError', [['/user/A.sav', '/user/C.sav']], false, false, false, 1, { 'A.sav': 2, 'C.sav': 1 }]);

    check('Save Safely on: a round too early for the new file leaves the old one', await run(async () => {
      const v = await visit(), X = '/user/X.sav', out = [];
      v.FS.writeFile(X, save(1)); await v.round(true);
      safely(v.FS, X, save(2)); await v.round();
      out.push((await next())['X.sav']);
      await v.round(true);
      out.push((await next())['X.sav']);
      return out;
    }), [1, 2]);

    check('Save Safely off: the old save stays while the game writes, also in a forced round, and with the file open', await run(async () => {
      const v = await visit(), X = '/user/X.sav', out = [];
      v.FS.writeFile(X, save(1)); await v.round(true);
      v.state.saving = true;
      v.FS.unlink(X); await v.round(); out.push((await next())['X.sav']);          // 0x82e62d: deleted first
      await v.round(true); out.push((await next())['X.sav']);
      v.FS.writeFile(X, save(9, 1));                                              // half of the new one
      v.FS.streams.push({ node: v.FS.nodes.get(X) });
      await v.round(true); out.push((await next())['X.sav']);
      v.FS.streams.length = 0;
      v.FS.writeFile(X, save(2)); v.state.saving = false;
      await v.round(true); out.push((await next())['X.sav']);
      return out;
    }), [1, 1, 1, 2]);

    check('the new file changes while it is stored: the old one stays until a round stores the last', await run(async () => {
      const v = await visit(), X = '/user/X.sav', out = [];
      v.FS.writeFile(X, save(1, 12)); await v.round(true);
      safely(v.FS, X, save(2, 12));
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...a) { IDBObjectStore.prototype.put = put; v.FS.writeFile(X, save(3, 12)); v.FS.nodes.get(X).mtime += 5; return put.apply(this, a); };
      await v.round(true); out.push((await next())['X.sav']);
      await v.round(true); out.push((await next())['X.sav']);
      return out;
    }), [1, 3]);

    check('replaced twice within a round, and a first save of a name', await run(async () => {
      const v = await visit(), X = '/user/X.sav', out = [];
      v.FS.writeFile(X, save(1)); await v.round(true);
      safely(v.FS, X, save(2)); safely(v.FS, X, save(3)); v.FS.writeFile('/user/New.sav', save(7));
      await v.round(); out.push(await next());
      await v.round(true); out.push(await next());
      return out;
    }), [{ 'X.sav': 1 }, { 'New.sav': 7, 'X.sav': 3 }]);

    check('the storage refuses the new one: the old one stays, and the next round that can stores the new', await run(async () => {
      const v = await visit(), X = '/user/X.sav', out = [];
      v.FS.writeFile(X, save(1)); await v.round(true);
      safely(v.FS, X, save(2));
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = () => { throw new DOMException('no', 'DataError'); };
      out.push(await v.round(true));
      IDBObjectStore.prototype.put = put;
      out.push((await next())['X.sav'], v.vault.hasOlder?.(X));
      await v.round(true); out.push((await next())['X.sav'], v.vault.hasOlder?.(X));
      return out;
    }), ['DataError', 1, true, 2, false]);

    // account.js planSync knows the version before again at the next start by these two.
    // With 0 bytes left Chromium closes the storage, and a read of it then fails or finds nothing (review C552): "no version
    // before" is then not true, and the next start would send that one over the newer save in the cloud.
    for (const how of ['fails', 'finds nothing']) check(`no room, and a read of the storage ${how}: older still knows the version before`, await run(async (how) => {
      const v = await visit(), X = '/user/X.sav', P = IDBObjectStore.prototype, { put, get } = P;
      v.FS.writeFile(X, save(1, 5)); v.FS.nodes.get(X).mtime = 1700000000123; await v.round(true);
      safely(v.FS, X, save(2, 6));
      P.put = () => { throw new DOMException('no', 'QuotaExceededError'); };
      await v.round(true);
      P.get = function () { if (how === 'fails') throw new DOMException('closed', 'QuotaExceededError'); return get.call(this, 'nothing'); };
      try { return await v.vault.older(X).catch((e) => e.name); } finally { Object.assign(P, { put, get }); }
    }, how), { size: 5 * 1048576 + 77, mtime: 1700000000123 });

    check('no room: older gives the size and the time that the next visit finds for the version before', await run(async () => {
      const v = await visit(), X = '/user/X.sav', put = IDBObjectStore.prototype.put;
      v.FS.writeFile(X, save(1, 5)); v.FS.nodes.get(X).mtime = 1700000000123; await v.round(true);
      const stored = await v.vault.older(X);
      safely(v.FS, X, save(2, 6));
      IDBObjectStore.prototype.put = () => { throw new DOMException('no', 'QuotaExceededError'); };
      await v.round(true);
      IDBObjectStore.prototype.put = put;
      const { createVault } = await import('/vault.js'), FS = window.folder(), n = createVault({ FS });
      await n.open(); n.active = true; await n.mount();
      const st = FS.stat(X), then = { size: st.size, mtime: +st.mtime }, now = await v.vault.older(X);
      return [stored, now, then];
    }), [null, { size: 5 * 1048576 + 77, mtime: 1700000000123 }, { size: 5 * 1048576 + 77, mtime: 1700000000123 }]);

    // Review C296: the first file that found no room ended the round, and each round wrote it again from the start.
    check('a save with no room: the others are stored, it is written again only after a growing wait, and at once when room is made', await run(async () => {
      const v = await visit({ stable: 0 }), out = [], P = IDBObjectStore.prototype;
      room(20);
      v.FS.writeFile('/user/Big.sav', save(1, 12)); v.FS.writeFile('/user/Old.sav', save(1, 3)); await v.round(true);
      safely(v.FS, '/user/Big.sav', save(2, 12)); v.FS.writeFile('/user/Z.sav', save(3, 2));
      out.push(await v.round(), await next());
      let tries = 0; const put = P.put, real = Date.now;
      P.put = function (value, key) { if (/^~part/.test(String(key)) && value?.blob) tries++; return put.call(this, value, key); };
      const start = real(); let at = start; Date.now = () => at;
      const failed = [];
      for (let i = 0; i < 150; i++) { at = start + 20 + i * 2000; failed.push(await v.round()); }          // 5 minutes of rounds, 2 s each
      out.push(tries > 0 && tries <= 24, new Set(failed).size === 1 && failed[0]);
      v.FS.unlink('/user/Old.sav'); v.FS.unlink('/user/Z.sav'); window.most = 40; at += 100;
      out.push(await v.round(), await next());
      Date.now = real; P.put = put;
      return out;
    }), ['QuotaExceededError', { 'Big.sav': 1, 'Old.sav': 1, 'Z.sav': 3 }, true, 'QuotaExceededError', 'ok', { 'Big.sav': 2 }]);

    check('a save the player deletes goes: stored; just saved over; in the page while the engine stopped in a save', await run(async () => {
      const v = await visit(), out = [];
      for (const n of ['A', 'B', 'C']) v.FS.writeFile(`/user/${n}.sav`, save(1));
      await v.round(true);
      v.FS.unlink('/user/A.sav'); await v.round(); out.push(Object.keys(await next()).join());
      safely(v.FS, '/user/B.sav', save(2)); await v.round(); v.FS.unlink('/user/B.sav'); await v.round(); out.push(Object.keys(await next()).join());
      v.state.saving = true;
      v.FS.unlink('/user/C.sav'); v.vault.dropped?.('/user/C.sav'); await v.round(); out.push(Object.keys(await next()).join());
      // A save deleted before it was stored, then a new one of the name: the deletion was the old one's.
      v.state.saving = false;
      v.FS.writeFile('/user/D.sav', save(1)); v.FS.unlink('/user/D.sav'); v.vault.dropped?.('/user/D.sav'); await v.round();
      v.FS.writeFile('/user/D.sav', save(2)); await v.round(true);
      v.state.saving = true; v.FS.unlink('/user/D.sav'); await v.round(); out.push(Object.keys(await next()).join());
      return out;
    }), ['B.sav,C.sav', 'C.sav', '', 'D.sav']);

    check('a renamed save: under its new name only, and a new file under the old name is its own', await run(async () => {
      const v = await visit(), out = [];
      v.FS.writeFile('/user/A.sav', save(1)); await v.round(true);
      v.FS.rename('/user/A.sav', '/user/B.sav'); await v.round(); out.push(await next());
      v.FS.rename('/user/B.sav', '/user/C.sav'); v.FS.writeFile('/user/B.sav', save(2)); await v.round(true); out.push(await next());
      return out;
    }), [{ 'B.sav': 1 }, { 'B.sav': 2, 'C.sav': 1 }]);

    for (const name of ['X', 'career']) {
      check(`older copies (${name}): the first save of a visit moves each on, none twice`, await run(async (n) => {
        const X = `/user/${n}.sav`, copy = (k) => `/user/backups/${n}.${k}.sav`, out = [];
        const before = await visit();
        before.FS.writeFile(X, save(4)); for (const k of [1, 2, 3]) before.FS.writeFile(copy(k), save(4 - k));
        await before.round(true); before.vault.stop?.();
        const v = await visit();                                                  // the files in the order of their names
        const kept = (x) => [x[`${n}.sav`], ...[1, 2, 3].map((k) => x[`backups/${n}.${k}.sav`])];
        for (const [i, ver] of [[0, 5], [1, 6]]) {
          v.FS.writeFile('/user/temp_save_file.sav', save(ver));
          v.FS.unlink(copy(3)); v.FS.rename(copy(2), copy(3)); v.FS.rename(copy(1), copy(2)); v.FS.rename(X, copy(1));
          v.FS.rename('/user/temp_save_file.sav', X);
          if (!i) { await v.round(); out.push(kept(await next())); }              // too early for the new one: the old is there under both names
          await v.round(true); out.push(kept(await next()));
        }
        return out;
      }, name), [[4, 4, 3, 2], [5, 4, 3, 2], [6, 5, 4, 3]]);
    }

    check('two files that changed places keep their own bytes', await run(async () => {
      const v = await visit();
      v.FS.writeFile('/user/A.sav', save(1)); v.FS.writeFile('/user/B.sav', save(2)); await v.round(true);
      v.FS.rename('/user/A.sav', '/user/T.sav'); v.FS.rename('/user/B.sav', '/user/A.sav'); v.FS.rename('/user/T.sav', '/user/B.sav');
      await v.round();
      return next();
    }), { 'A.sav': 2, 'B.sav': 1 });

    check('a page that ends in the middle of a round: one whole version, and no leftovers after the next start', await run(async () => {
      const v = await visit(), X = '/user/X.sav', out = [];
      v.FS.writeFile(X, save(1, 12)); await v.round(true);
      safely(v.FS, X, save(2, 12));
      let n = 0;
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...a) { if (++n > 2) return new Promise(() => {}); return put.apply(this, a); };   // the page is gone after two parts
      v.vault.persist({ force: true });
      await new Promise((r) => setTimeout(r, 700));
      IDBObjectStore.prototype.put = put;
      out.push(await next());
      const db = await new Promise((yes) => { const q = indexedDB.open('cm0102-vault'); q.onsuccess = () => yes(q.result); });
      const keys = await new Promise((yes) => { const q = db.transaction(['files']).objectStore('files').getAllKeys(); q.onsuccess = () => yes(q.result); });
      out.push(keys.filter((k) => k.startsWith('~part:')).length);
      return out;
    }), [{ 'X.sav': 1 }, 4]);

    check('no room for a second copy: the old one stays, nothing of the new one is left over, and a save the player deletes makes room', await run(async () => {
      room(1000);
      const v = await visit(), X = '/user/X.sav', out = [];
      v.FS.writeFile('/user/Other.sav', save(8, 15)); v.FS.writeFile(X, save(1, 10)); await v.round(true);
      room(32);
      safely(v.FS, X, save(2, 11));
      for (const force of [false, true, true]) out.push(await v.round(force), (await next())['X.sav']);
      out.push(v.vault.hasOlder?.(X), [...held.values()].reduce((a, b) => a + b, 0) >> 20);
      v.FS.unlink('/user/Other.sav');
      out.push(await v.round(true), await next(), v.vault.hasOlder?.(X), [...held.values()].reduce((a, b) => a + b, 0) >> 20);
      return out;
    }), ['ok', 1, 'QuotaExceededError', 1, 'QuotaExceededError', 1, true, 25, 'ok', { 'X.sav': 2 }, false, 11]);

    // account.js downInstead asks this before the older save goes: only a real lack of room may cost it.
    check('canBeRoom: yes when a small record goes in or is refused for room, no for another failure; nothing of it stays', await run(async () => {
      room(1000);
      const v = await visit(), out = [], { put } = IDBObjectStore.prototype;
      v.FS.writeFile('/user/X.sav', save(1, 10)); await v.round(true);
      const count = () => new Promise((ok, no) => { const q = indexedDB.open('cm0102-vault'); q.onerror = () => no(q.error); q.onsuccess = () => { const c = q.result.transaction(['files']).objectStore('files').count(); c.onsuccess = () => { q.result.close(); ok(c.result); }; }; });
      const before = await count();
      out.push(await v.vault.canBeRoom());
      for (const e of [new DOMException('', 'QuotaExceededError'), new DOMException('Unable to store record in object store', 'UnknownError')]) {
        IDBObjectStore.prototype.put = () => { throw e; };
        out.push(await v.vault.canBeRoom());
      }
      IDBObjectStore.prototype.put = put;
      out.push(await count() === before, (await next())['X.sav']);
      return out;
    }), [true, true, false, true, 1]);

    // A packed file (disk.js): read back whole, gone once it is done with, and nothing of it in the browser's temporary folder. WebKit left a whole copy there.
    {
      const dir = await mkdtemp(join(tmpdir(), 'cm-keep-')), temp = join(dir, 'temp');
      await mkdir(temp);
      const ctx = await playwright[WHICH].launchPersistentContext(join(dir, 'profile'), { env: { ...process.env, TMPDIR: temp } });
      const page = await ctx.newPage();
      await page.goto(url);
      const got = await page.evaluate(async () => {
        const { toDisk } = await import('/disk.js'), out = [];
        for (let i = 1; i <= 3; i++) {
          const f = await toDisk(new Blob([new Uint8Array(9 << 20).fill(i)]).stream()), b = new Uint8Array(await f.blob.arrayBuffer());
          out.push(f.onDisk && b.length === 9 << 20 && b.every((x) => x === i));
          await f.done();
        }
        const d = await new Promise((ok) => { const r = indexedDB.open('cm0102-tmp'); r.onsuccess = () => ok(r.result); });
        out.push(d.objectStoreNames.length ? await new Promise((ok) => { const r = d.transaction(['parts']).objectStore('parts').count(); r.onsuccess = () => ok(r.result); }) : 0);
        return out;
      });
      const left = (await readdir(temp, { recursive: true })).filter((f) => /FileSystemWritable/.test(f));
      await ctx.close();
      check('a packed file: on the disk, read back whole, and nothing of it stays, in the browser\'s temporary folder either', [got, left.length], [[true, true, true, 0], 0]);
      await rm(dir, { recursive: true, force: true });
    }
  } finally {
    server.close();
  }
  console.log(`${WHICH}: ${ok ? 'vault keep check: all ok' : 'vault keep check: FAILED'}`);
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
