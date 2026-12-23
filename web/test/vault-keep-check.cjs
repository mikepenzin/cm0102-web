// The saves in the browser's storage while the game saves over, renames and copies them (vault.js persist; review C293), in
// a real IndexedDB. After each step the storage is read as the next visit would read it.
// Chromium, or BROWSER=firefox, BROWSER=webkit (.github/workflows/vault-browsers.yml).
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/vault-keep-check.cjs
const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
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
  const browser = await playwright[WHICH].launch();
  try {
    // Each case in a storage of its own. run(kit): kit makes the user folder (as Emscripten's MEMFS) and visits of it.
    const run = async (body, arg) => {
      const ctx = await browser.newContext();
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
      });
      try { return await page.evaluate(body, arg); } catch (e) { return `error: ${e.message.split('\n')[0]}`; } finally { await ctx.close(); }
    };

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
        for (const ver of [5, 6]) {
          v.FS.writeFile('/user/temp_save_file.sav', save(ver));
          v.FS.unlink(copy(3)); v.FS.rename(copy(2), copy(3)); v.FS.rename(copy(1), copy(2)); v.FS.rename(X, copy(1));
          v.FS.rename('/user/temp_save_file.sav', X);
          await v.round(true); out.push(kept(await next()));
        }
        return out;
      }, name), [[5, 4, 3, 2], [6, 5, 4, 3]]);
    }

    check('two files that changed places keep their own bytes', await run(async () => {
      const v = await visit();
      v.FS.writeFile('/user/A.sav', save(1)); v.FS.writeFile('/user/B.sav', save(2)); await v.round(true);
      v.FS.rename('/user/A.sav', '/user/T.sav'); v.FS.rename('/user/B.sav', '/user/A.sav'); v.FS.rename('/user/T.sav', '/user/B.sav');
      await v.round();
      return next();
    }), { 'A.sav': 2, 'B.sav': 1 });
  } finally {
    await browser.close();
    server.close();
  }
  console.log(`${WHICH}: ${ok ? 'vault keep check: all ok' : 'vault keep check: FAILED'}`);
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
