// The cloud sync of the data sets (datasets.js createSetSync) over the browser's storage (vault.js), in a real IndexedDB:
// a tab that closes before a data set's files are stored must not cost the newer one in the cloud. The server is a
// stand-in in the page; each visit has a folder of its own, filled from the storage as the page does it.
// Chromium, or BROWSER=firefox, BROWSER=webkit (run-all.mjs runs both where Playwright has them).
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/setsync-check.cjs
const { createServer } = require('node:http');
const { mkdtemp, readFile, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const playwright = require('playwright');

const WEB = join(__dirname, '..');
const WHICH = process.env.BROWSER || 'chromium';

(async () => {
  const { fakeDataSet } = await import('./fakes.mjs');
  const files = Object.fromEntries(Object.entries(fakeDataSet({ history: 100 })).map(([f, b]) => [f, Buffer.from(b).toString('base64')]));
  const server = createServer(async (req, res) => {
    if (req.url === '/') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><title>sets</title>'); return; }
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
  const run = async (body) => {
    const dir = await mkdtemp(join(tmpdir(), 'cm-sets-'));
    const ctx = await playwright[WHICH].launchPersistentContext(dir), page = await ctx.newPage();
    if (process.env.LOG) page.on('console', (m) => console.log('     ', m.text()));
    await page.goto(url);
    await page.evaluate(require('./xhroverfetch.cjs'));
    await page.evaluate((base64) => {
      const base = Object.fromEntries(Object.entries(base64).map(([f, b]) => [f, Uint8Array.from(atob(b), (c) => c.charCodeAt(0))]));
      const enoent = (p) => Object.assign(new Error(`ENOENT ${p}`), { errno: 44 });
      const folder = () => {
        const nodes = new Map(), dirs = new Set(['/', '/user', '/user/backups']);
        const read = (s, buffer, offset, length, position) => { const c = s.node.contents, n = Math.max(0, Math.min(length, s.node.usedBytes - position)); buffer.set(c.subarray(position, position + n), offset); return n; };
        return {
          streams: [], cwd: () => '/', nodes,
          mkdirTree: (p) => { let cur = ''; for (const part of p.split('/').filter(Boolean)) { cur += `/${part}`; dirs.add(cur); } },
          mkdir(p) { if (dirs.has(p)) throw new Error(`EEXIST ${p}`); dirs.add(p); }, rmdir(p) { dirs.delete(p); },
          modeStringToFlags: (m) => (m.includes('w') ? 577 : 0),
          lookupPath(p) { if (nodes.has(p)) return { node: nodes.get(p) }; if (dirs.has(p)) return { node: { path: p } }; throw enoent(p); },
          getPath: (n) => n.path,
          // As Emscripten's: a write opens the file anew (vault.js wraps open; here a new node stands for it).
          writeFile(p, d) { const data = typeof d === 'string' ? new TextEncoder().encode(d) : new Uint8Array(d); nodes.set(p, { path: p, stream_ops: { read }, contents: data, usedBytes: data.length, mtime: Date.now() }); },
          readFile(p, o) { const n = nodes.get(p); if (!n) throw enoent(p); const b = n.contents.slice(0, n.usedBytes); return o?.encoding === 'utf8' ? new TextDecoder().decode(b) : b; },
          utime(p, a, m) { nodes.get(p).mtime = m; },
          unlink(p) { if (!nodes.delete(p)) throw enoent(p); },
          rename(a, b) { const n = nodes.get(a); if (!n) throw enoent(a); nodes.delete(a); nodes.set(b, n); n.path = b; },
          readdir(d) { const names = new Set(['.', '..']); for (const p of [...nodes.keys(), ...dirs].sort()) if (p !== d && p.startsWith(`${d === '/' ? '' : d}/`)) names.add(p.slice(d.length + 1).split('/')[0]); return [...names]; },
          stat(p) { if (nodes.has(p)) return { mode: 0o100644, size: nodes.get(p).usedBytes, mtime: new Date(nodes.get(p).mtime) }; if (dirs.has(p)) return { mode: 0o040755, size: 0, mtime: new Date(0) }; throw enoent(p); },
          isFile: (m) => (m & 0o170000) === 0o100000, isDir: (m) => (m & 0o170000) === 0o040000,
        };
      };
      // The cloud: { name: { etag, zip, saved, rawSize } }.
      const cloud = window.cloud = new Map(); let n = 0;
      const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
      window.put = async (name, zip, saved, rawSize) => { cloud.set(name, { etag: `"E${++n}"`, zip, saved, rawSize }); return cloud.get(name).etag; };
      window.fetch = async (u, o = {}) => {
        if (window.offline) throw new TypeError('Failed to fetch');
        u = new URL(u, location.href); const name = decodeURIComponent(u.pathname.split('/')[3] ?? ''), c = cloud.get(name), method = o.method ?? 'GET';
        if (u.pathname === '/api/datasets') return json({ store: 's', sets: [...cloud].map(([k, v]) => ({ name: k, etag: v.etag, rawSize: v.rawSize, saved: v.saved })) });
        if (u.searchParams.has('direct')) return json({ direct: false });
        if (method === 'GET') return c ? new Response(c.zip, { headers: { etag: c.etag, 'x-saved': String(c.saved) } }) : json({}, 404);
        const zip = new Uint8Array(await new Response(o.body).arrayBuffer()), base = o.headers['x-base-etag'];
        if (window.beforePut) await window.beforePut(name);
        if (base === 'none' ? cloud.has(name) : base !== cloud.get(name)?.etag) return json({ error: 'conflict' }, 409);
        if (!c && cloud.size >= (window.places ?? 5)) return json({ error: 'the cloud is full' }, 507);
        const { dataSetsInZip } = await import('/datasets.js'), [s] = await dataSetsInZip(zip, name);
        const etag = await window.put(name, zip, Number(o.headers['x-save-time']), Object.values(s.files).reduce((a, b) => a + b.length, 0));
        if (window.answerLost) throw new TypeError('Failed to fetch');
        return json({ etag });
      };
      // A set's version, in the last byte of two of its files: 'n' whole, 'n/m' a mix.
      const TWO = ['nation.dat', 'staff_history.dat'];
      const mark = (v) => Object.fromEntries(Object.entries(base).map(([f, b]) => { const c = b.slice(); if (TWO.includes(f)) c[c.length - 1] = v; return [f, c]; }));
      const seen = (fs) => { const v = TWO.map((f) => fs[f][fs[f].length - 1]); return v[0] === v[1] ? v[0] : v.join('/'); };
      window.cloudHas = async () => { const { dataSetsInZip } = await import('/datasets.js'), out = {}; for (const [k, c] of [...cloud].sort()) out[k] = seen((await dataSetsInZip(c.zip, k))[0].files); return out; };
      window.elsewhere = async (name, v, ahead = 5) => {         // another device sends version v; ahead: of this one's clock
        const { dataSetZip, writeDataSet } = await import('/datasets.js'), { useVault } = await import('/saves.js'), FS = folder(), at = Date.now() + ahead;
        useVault(null);                                          // its own folder, not this browser's storage
        writeDataSet(FS, '/user', name, mark(v), { time: at });
        await window.put(name, await dataSetZip(FS, '/user', name), at, Object.values(base).reduce((a, b) => a + b.length, 0));
      };
      // A visit. The sync's state is in the folder's own store, which the page writes apart from the vault: kept here.
      window.visit = async () => {
        const { createVault } = await import('/vault.js'), { useVault } = await import('/saves.js'), D = await import('/datasets.js');
        const FS = folder(), vault = createVault({ FS, stable: 60000 });
        await vault.open(); vault.active = true; await vault.mount(); useVault(vault);
        if (window.kept) FS.writeFile('/user/.cloud-sets.json', window.kept);
        const sync = D.createSetSync({ FS, root: '/user', sync: () => { window.kept = FS.readFile('/user/.cloud-sets.json', { encoding: 'utf8' }); }, log: (l) => console.log(l), toast: (l) => { console.log(l); (window.said ??= []).push(l); }, account: 'a' });
        return { FS, vault, sync, round: () => vault.persist({ force: true }).then(() => 'ok', (e) => e.name),
          edit: async (name, v) => { await new Promise((r) => setTimeout(r, 5)); D.writeDataSet(FS, '/user', name, mark(v)); },
          has: async () => { const out = {}; for (const s of D.listDataSets(FS, '/user')) { const fs = {}; for (const f of TWO) fs[f] = await vault.bytes(`/user/Databases/${s.name}/${f}`); out[s.name] = seen(fs); } return Object.fromEntries(Object.entries(out).sort()); } };
      };
      // The storage takes no more than n further files.
      const P = IDBObjectStore.prototype, put = P.put;
      window.takes = (k) => { let left = k; P.put = function (value, key) { if (value?.blob && left-- <= 0) throw new DOMException('no room', 'QuotaExceededError'); return put.call(this, value, key); }; };
      window.takesAll = () => { P.put = put; };
      window.TWO = TWO;
    }, files);
    try { return await page.evaluate(body); } catch (e) { return `error: ${e.message.split('\n')[0]}`; } finally { await ctx.close(); await rm(dir, { recursive: true, force: true }); }
  };

  try {
    // First the usual way: an edit goes up, the next visit's edit too, with no copies.
    check('edited, stored and sent; edited again at the next visit: no copies', await run(async () => {
      let v = await visit(); await v.edit('Mine', 1); await v.sync.run(); await v.round();
      v = await visit(); await v.sync.run(); await v.edit('Mine', 2); await v.sync.run(); await v.round();
      v = await visit(); await v.sync.run(); return [await v.has(), await cloudHas()];
    }), [{ Mine: 2 }, { Mine: 2 }]);

    check('no room for an edit that went up, the tab closed: the cloud\'s comes back, the older one never goes over it', await run(async () => {
      let v = await visit(); await v.edit('Mine', 1); await v.round(); await v.sync.run(); await v.round();
      takes(0); await v.edit('Mine', 2); await v.sync.run(); await v.round(); const up = await cloudHas();
      takesAll(); v = await visit(); const start = await v.has(); await v.sync.run();
      return [up, start, await v.has(), await cloudHas()];
    }), [{ Mine: 2 }, { Mine: 1 }, { Mine: 2 }, { Mine: 2 }]);

    check('half of its files found room: the mix is not sent', await run(async () => {
      let v = await visit(); await v.edit('Mine', 1); await v.round(); await v.sync.run(); await v.round();
      const order = [...v.FS.nodes.keys()].filter((p) => p.includes('/Mine/') && !/\/\./.test(p)).sort(), at = TWO.map((f) => order.findIndex((p) => p.endsWith(`/${f}`))).sort((a, b) => a - b);
      takes(at[0] + 1); await v.edit('Mine', 2); await v.sync.run(); await v.round();
      takesAll(); v = await visit(); const start = await v.has(); await v.sync.run();
      return [/\//.test(start.Mine), await v.has(), await cloudHas()];
    }), [true, { Mine: 2 }, { Mine: 2 }]);

    check('another device\'s newer version came, and the tab closed before it was stored: it comes again', await run(async () => {
      let v = await visit(); await v.edit('Mine', 1); await v.round(); await v.sync.run(); await v.round();
      await elsewhere('Mine', 5); takes(0); v = await visit(); await v.sync.run(); const came = await v.has();
      takesAll(); v = await visit(); const start = await v.has(); await v.sync.run();
      return [came, start, await v.has(), await cloudHas()];
    }), [{ Mine: 5 }, { Mine: 1 }, { Mine: 5 }, { Mine: 5 }]);

    check('the answer of the upload never came', await run(async () => {
      let v = await visit(); await v.edit('Mine', 1); await v.round(); await v.sync.run(); await v.round();
      takes(0); window.answerLost = true; await v.edit('Mine', 2); await v.sync.run(); window.answerLost = false;
      takesAll(); v = await visit(); await v.sync.run();
      return [await v.has(), await cloudHas()];
    }), [{ Mine: 2 }, { Mine: 2 }]);

    check('edited from the older one with no connection: both are kept', await run(async () => {
      let v = await visit(); await v.edit('Mine', 1); await v.round(); await v.sync.run(); await v.round();
      takes(0); await v.edit('Mine', 2); await v.sync.run();
      takesAll(); window.offline = true; v = await visit(); await v.sync.run(); await v.edit('Mine', 3); await v.sync.run(); await v.round();
      window.offline = false; v = await visit(); await v.sync.run(); const got = [await v.has(), await cloudHas()]; await v.round();
      v = await visit(); await v.sync.run();
      return [...got, await cloudHas()];
    }), [{ 'Mine (other device)': 2, Mine: 3 }, { 'Mine (other device)': 2, Mine: 3 }, { 'Mine (other device)': 2, Mine: 3 }]);

    check('an edit that found no room and no connection, stored later: it is not lost to the older one in the cloud', await run(async () => {
      let v = await visit(); await v.edit('Mine', 1); await v.round(); await v.sync.run(); await v.round();
      takes(0); window.answerLost = false; await v.edit('Mine', 2);
      const real = window.fetch; window.fetch = (u, o = {}) => ((o.method ?? 'GET') === 'GET' ? real(u, o) : Promise.reject(new TypeError('Failed to fetch')));
      await v.sync.run(); window.fetch = real; takesAll(); await v.round();
      v = await visit(); const start = await v.has(); await v.sync.run();
      return [start, (await v.has()).Mine, (await cloudHas()).Mine];
    }), [{ Mine: 2 }, 2, 2]);

    // v1 stored and sent; v2 found no room, and its upload fails; the tab closes.
    check('an edit that was neither stored nor sent leaves no mark: the next edit makes no copy (C299)', await run(async () => {
      let v = await visit(); await v.edit('Mine', 1); await v.round(); await v.sync.run(); await v.round();
      takes(0); await v.edit('Mine', 2);
      const real = window.fetch; window.fetch = (u, o = {}) => ((o.method ?? 'GET') === 'GET' ? real(u, o) : Promise.reject(new TypeError('Failed to fetch')));
      await v.sync.run(); window.fetch = real; takesAll();
      v = await visit(); await v.sync.run(); await v.edit('Mine', 3); await v.sync.run(); await v.round();
      return [await v.has(), await cloudHas(), window.said ?? []];
    }), [{ Mine: 3 }, { Mine: 3 }, []]);

    check('the same, the next edit made with no connection: no copy either', await run(async () => {
      let v = await visit(); await v.edit('Mine', 1); await v.round(); await v.sync.run(); await v.round();
      takes(0); await v.edit('Mine', 2);
      const real = window.fetch; window.fetch = (u, o = {}) => ((o.method ?? 'GET') === 'GET' ? real(u, o) : Promise.reject(new TypeError('Failed to fetch')));
      await v.sync.run(); window.fetch = real; takesAll();
      window.offline = true; v = await visit(); await v.sync.run(); await v.edit('Mine', 3); await v.sync.run(); await v.round();
      window.offline = false; v = await visit(); await v.sync.run();
      return [await v.has(), await cloudHas(), window.said ?? []];
    }), [{ Mine: 3 }, { Mine: 3 }, []]);

    // v2 is in the cloud only, v3 made here from v1. No room for the copy of v2, and the tab closes while that goes up.
    const cut = (places) => `(async () => {
      let v = await visit(); await v.edit('Mine', 1); await v.round(); await v.sync.run(); await v.round();
      takes(0); await v.edit('Mine', 2); await v.sync.run();
      takesAll(); window.offline = true; v = await visit(); await v.sync.run(); await v.edit('Mine', 3); await v.sync.run(); await v.round();
      window.offline = false; takes(0); v = await visit();
      ${places ? `window.places = ${places}; await v.sync.run(); const mid = await cloudHas(); delete window.places;`
    : `await new Promise((ok) => { window.beforePut = () => { ok(); return new Promise(() => {}); }; v.sync.run(); }); delete window.beforePut; const mid = await cloudHas();`}
      takesAll(); v = await visit(); await v.sync.run(); await v.round();
      return [mid, await v.has(), await cloudHas()];
    })()`;
    const both = { 'Mine (other device)': 2, Mine: 3 };
    check('the tab closed while the copy of the cloud\'s version went up: that version is not lost (C500)', await run(cut()), [{ Mine: 2 }, both, both]);
    check('no room for the copy here nor in the cloud: nothing goes over the cloud\'s version until there is', await run(cut(1)), [{ Mine: 2 }, both, both]);

    check('another device whose clock is ahead: an edit made here with no connection is not replaced (C501)', await run(async () => {
      let v = await visit(); await v.edit('Mine', 1); await v.round(); await v.sync.run(); await v.round();
      await elsewhere('Mine', 7, 3600000); takes(0); v = await visit(); await v.sync.run();
      takesAll(); window.offline = true; v = await visit(); await v.sync.run(); await v.edit('Mine', 3); await v.sync.run(); await v.round();
      window.offline = false; v = await visit(); await v.sync.run(); await v.round();
      return [await v.has(), await cloudHas()];
    }), [{ 'Mine (other device)': 7, Mine: 3 }, { 'Mine (other device)': 7, Mine: 3 }]);

    for (const [who, ahead] of [['the one here', -60000], ['the other one', 60000]]) {
      check(`changed on two devices, ${who} the later: both are kept, and the player is told (C502)`, await run(`(async () => {
        let v = await visit(); await v.edit('Mine', 1); await v.round(); await v.sync.run(); await v.round();
        await elsewhere('Mine', 7, ${ahead}); await v.edit('Mine', 3); await v.sync.run(); await v.round();
        const got = [await v.has(), await cloudHas()]; v = await visit(); await v.sync.run(); await v.sync.run();
        return [...got, await cloudHas(), window.said];
      })()`), [{ 'Mine (other device)': 7, Mine: 3 }, { 'Mine (other device)': 7, Mine: 3 }, { 'Mine (other device)': 7, Mine: 3 },
        ['Mine was also changed on another device. That version is kept as Mine (other device).']]);
    }

    check('changed on two devices, cut before the one here went up: done at the next start, with one copy', await run(async () => {
      let v = await visit(); await v.edit('Mine', 1); await v.round(); await v.sync.run(); await v.round();
      await elsewhere('Mine', 7, -60000); await v.edit('Mine', 3); await v.round();
      window.beforePut = (n) => { if (n === 'Mine') throw new TypeError('Failed to fetch'); }; await v.sync.run(); delete window.beforePut; await v.round();
      const mid = await cloudHas(); v = await visit(); await v.sync.run();
      return [mid, await v.has(), await cloudHas()];
    }), [{ 'Mine (other device)': 7, Mine: 7 }, { 'Mine (other device)': 7, Mine: 3 }, { 'Mine (other device)': 7, Mine: 3 }]);

    check('a third version comes to the cloud meanwhile: it is not written over', await run(async () => {
      let v = await visit(); await v.edit('Mine', 1); await v.round(); await v.sync.run(); await v.round();
      await elsewhere('Mine', 7, -60000); await v.edit('Mine', 3);
      window.beforePut = async (n) => { if (n === 'Mine') { delete window.beforePut; await elsewhere('Mine', 8, -50000); } };
      await v.sync.run(); const mid = (await cloudHas()).Mine; await v.sync.run();
      return [mid, Object.values(await cloudHas()).sort(), Object.values(await v.has()).sort()];
    }), [8, [3, 7, 8], [3, 7, 8]]);

    check('the same content on both devices: no copy, no message, whichever is the later', await run(async () => {
      const out = [];
      for (const ahead of [-60000, 60000]) {
        cloud.clear(); delete window.kept; const name = `Set ${out.length}`;
        let v = await visit(); await v.edit(name, 1); await v.round(); await v.sync.run(); await v.round();
        await elsewhere(name, 4, ahead); await v.edit(name, 4); await v.sync.run(); await v.round();
        const etag = cloud.get(name).etag; v = await visit(); await v.sync.run();
        out.push(Object.keys(await cloudHas()).filter((n) => n.startsWith(name)).length, Object.keys(await v.has()).filter((n) => n.startsWith(name)).length, etag === cloud.get(name).etag, v.sync.status(name));
      }
      return [...out, window.said ?? []];
    }), [1, 1, true, 'cloud', 1, 1, true, 'cloud', []]);

    check('the first sync of a device that has another version under the name: both are kept', await run(async () => {
      await elsewhere('Mine', 7, -60000); const v = await visit(); await v.edit('Mine', 3); await v.sync.run();
      return [await v.has(), await cloudHas()];
    }), [{ 'Mine (other device)': 7, Mine: 3 }, { 'Mine (other device)': 7, Mine: 3 }]);

    check('two edits with no room for either, both sent: the last one comes back', await run(async () => {
      let v = await visit(); await v.edit('Mine', 1); await v.round(); await v.sync.run(); await v.round();
      takes(0); await v.edit('Mine', 2); await v.sync.run(); takes(3); await v.edit('Mine', 3); await v.sync.run(); await v.round();
      takesAll(); v = await visit(); await v.sync.run(); await v.round();
      return [await v.has(), await cloudHas(), Boolean(JSON.parse(window.kept).sets.Mine.unstored)];
    }), [{ Mine: 3 }, { Mine: 3 }, false]);

    // Room for some files of v2 only, and the cloud never gets it: a mix. The whole version in the cloud must stay.
    for (const [what, off] of [['its upload fails', 'puts'], ['there is no connection', 'all'], ['a round of the storage came first', 'round']])
      check(`half stored, and never sent (${what}): the mix does not go over the only whole version (C503)`, await run(`(async () => {
        let v = await visit(); await v.edit('Mine', 1); await v.round(); await v.sync.run(); await v.round();
        const order = [...v.FS.nodes.keys()].filter((p) => p.includes('/Mine/') && !/\\/\\./.test(p)).sort(), at = TWO.map((f) => order.findIndex((p) => p.endsWith('/' + f))).sort((a, b) => a - b);
        takes(at[0] + 1); await v.edit('Mine', 2); if (${off === 'round'}) await v.round();
        const real = window.fetch; window.fetch = (u, o = {}) => (${off === 'all'} || (o.method ?? 'GET') !== 'GET' ? Promise.reject(new TypeError('Failed to fetch')) : real(u, o));
        await v.sync.run(); window.fetch = real; takesAll();
        v = await visit(); const mixed = /\\//.test((await v.has()).Mine); await v.sync.run(); await v.round();
        return [mixed, Object.values(await cloudHas()).includes(1), Object.values(await v.has()).includes(1), Object.keys(await cloudHas()).length];
      })()`), [true, true, true, 2]);

    check('the copy went up but had no room here, and the tab closed: no second copy of it (C504)', await run(async () => {
      let v = await visit(); await v.edit('Mine', 1); await v.round(); await v.sync.run(); await v.round();
      await elsewhere('Mine', 7, -60000); await v.edit('Mine', 3); await v.round(); takes(0);
      await new Promise((ok) => { window.beforePut = (n) => { if (n !== 'Mine') return undefined; ok(); return new Promise(() => {}); }; v.sync.run(); }); delete window.beforePut;
      const mid = await cloudHas(); takesAll(); v = await visit(); await v.sync.run(); await v.round(); await v.sync.run();
      return [mid, await v.has(), await cloudHas()];
    }), [{ 'Mine (other device)': 7, Mine: 7 }, { 'Mine (other device)': 7, Mine: 3 }, { 'Mine (other device)': 7, Mine: 3 }]);

    check('a new set, half stored and never sent, then with a connection: one set, as it is here', await run(async () => {
      let v = await visit(); await v.edit('New', 1); window.offline = true; await v.sync.run(); await v.round(); window.offline = false;
      v = await visit(); await v.sync.run(); return [await v.has(), await cloudHas(), Object.keys(JSON.parse(window.kept).sets.New).sort()];
    }), [{ New: 1 }, { New: 1 }, ['etag', 'mtime', 'size']]);
  } finally { server.close(); }
  console.log(`${WHICH}: ${ok ? 'set sync check: all ok' : 'set sync check: FAILED'}`);
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
