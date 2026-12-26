// What a tab of the game holds OUTSIDE the engine's WebAssembly memory, from inside the page: the files of Emscripten's
// memory file system (the game's working files /user/*.tmp, saves not yet in the vault, game files in memory), the
// vault's read cache, the precise JavaScript heap, and the engine's own counters. For runs of the real engine
// (docs/research/2026-12-26-stop-experiments.md); it reads, it changes nothing in the game or its files.
//
// A plain script, no imports. Two lines in a Playwright run (after the run's own init scripts):
//     await context.addInitScript({ path: 'docs/research/2026-12-26-stop-experiments/probe.js' });
//     page.on('console', (m) => { const t = m.text(); if (t.startsWith('PROBE')) console.log(t); });
// It then logs five short lines at each moment that matters, by itself (the end of this file says which). By hand:
//     console.log((await page.evaluate(() => window.__stops.lines('my moment'))).join('\n'));
// Names: only the game's own file names (*.tmp, *.lng) are returned, never a save's name.
(() => {
  const MB = 1048576, mb = (n) => Math.round((n / MB) * 10) / 10;
  const S = (window.__stops = { rows: [], reads: { n: 0, bytes: 0 }, t0: Date.now() });

  // Reads of the browser's storage and cache by the page: each Blob read whole into memory (the vault's pieces are
  // slices of 4 MB at most; a larger one is a whole file).
  const real = Blob.prototype.arrayBuffer;
  S.largestRead = 0;
  Blob.prototype.arrayBuffer = function () { S.reads.n++; S.reads.bytes += this.size; S.largestRead = Math.max(S.largestRead, this.size); return real.call(this); };

  // The vault's read cache (web/vault.js `pieces`): a Map of "<blob id>:<index>" to bytes, private to the vault. It is
  // found by its first entry, then Map's own set is put back. window.__pieces wins when the run serves a vault.js that
  // gives it (vault_pieces.mjs does).
  const realSet = Map.prototype.set;
  Map.prototype.set = function (k, v) {
    if (!S.pieces && typeof k === 'string' && /^\d+:\d+$/.test(k) && v instanceof Uint8Array) { S.pieces = this; Map.prototype.set = realSet; }
    return realSet.call(this, k, v);
  };
  S.cache = () => {
    const map = globalThis.__pieces ?? S.pieces;
    if (!map) return null;                             // no read in pieces yet (or the vault is off)
    let bytes = 0, largest = 0;
    for (const p of map.values()) { bytes += p.length; largest = Math.max(largest, p.length); }
    return { pieces: map.size, MB: mb(bytes), largestMB: mb(largest) };
  };

  // Every file of the memory file system, by where it is and what it is. held: the bytes its node holds in memory (its
  // room, which can be larger than the file: MEMFS grows a file by an eighth at a time); size: the file's own size.
  S.files = (FS = window.Module?.FS) => {
    if (!FS?.lookupPath) return null;
    const classes = {}, work = [];
    const add = (name, size, held) => { const c = (classes[name] ??= { files: 0, MB: 0, heldMB: 0 }); c.files++; c.MB += size; c.heldMB += held; };
    const walk = (dir, depth) => {
      let names = [];
      try { names = FS.readdir(dir).filter((n) => n !== '.' && n !== '..'); } catch { return; }
      for (const n of names) {
        const path = dir === '/' ? `/${n}` : `${dir}/${n}`;
        if (/^\/(dev|proc)(\/|$)/.test(path)) continue;
        let node;
        try { node = FS.lookupPath(path, { follow: false }).node; } catch { continue; }
        if (FS.isDir(node.mode)) { if (depth < 8) walk(path, depth + 1); continue; }
        if (!FS.isFile(node.mode)) continue;
        const size = node.usedBytes ?? 0, held = node.contents?.length ?? 0, away = node.vault === 'out' || node.vault === 'lazy';
        const top = path.split('/')[1], ext = (/\.([a-z0-9]+)$/i.exec(n)?.[1] ?? '').toLowerCase();
        const kind = top === 'user' ? (ext === 'tmp' ? 'working files (*.tmp)' : ext === 'sav' ? 'saves' : ext === 'lng' ? 'language files' : 'other files') : 'files';
        add(`/${top}: ${kind}${away ? ', not in memory' : ''}`, size, held);
        if (top === 'user' && (ext === 'tmp' || ext === 'lng') && !away) work.push([n, size, held]);
      }
    };
    walk('/', 0);
    let held = 0;
    for (const c of Object.values(classes)) { held += c.heldMB; c.MB = mb(c.MB); c.heldMB = mb(c.heldMB); }
    work.sort((a, b) => b[2] - a[2]);
    return { heldMB: mb(held), classes, largest: work.slice(0, 12).map(([n, s, h]) => [n, mb(s), mb(h)]), workFiles: work.length };
  };

  S.engine = (M = window.Module) => {
    const call = (name) => (typeof M?.[name] === 'function' ? M[name]() >>> 0 : null), size = (name) => { const v = call(name); return v === null ? null : mb(v); };
    return { memoryMB: size('_rt_web_memory_size'), guestHeapMB: size('_rt_web_heap_mark'), ownHeapMB: size('_rt_web_host_top'), saveLoadedMB: size('_rt_web_save_loaded'), saving: call('_rt_web_saving') };
  };

  // One row. label: the moment. The reads are those since the row before.
  S.snapshot = (label) => {
    const m = performance.memory, row = {
      label, s: Math.round((Date.now() - S.t0) / 1000),
      jsHeapMB: m ? mb(m.usedJSHeapSize) : null, jsHeapTotalMB: m ? mb(m.totalJSHeapSize) : null,
      engine: S.engine(), files: S.files(), cache: S.cache(),
      storageReads: { n: S.reads.n, MB: mb(S.reads.bytes), largestMB: mb(S.largestRead) },
    };
    S.reads = { n: 0, bytes: 0 }; S.largestRead = 0;
    S.rows.push(row);
    return row;
  };

  // Which parts of the working files the game really uses (for "working files on disk": what would have to stay in
  // memory). trace() wraps the memory file system's own read and write once (every file of it shares them) and notes,
  // for /user/*.tmp, the 64 KB pages read and written, and each time a file's room grew (MEMFS then copies the whole
  // file: the old room and the new one are in memory together). touched() gives the sums since the last touched().
  const T = (S.traced = { on: false, files: new Map(), calls: { r: 0, w: 0 }, bytes: { r: 0, w: 0 }, grew: { times: 0, copied: 0, pair: 0 } });
  S.trace = (FS = window.Module?.FS) => {
    if (T.on || !FS?.lookupPath) return T.on;
    let ops = null;
    const find = (dir, depth) => {
      for (const n of FS.readdir(dir)) {
        if (ops || n === '.' || n === '..') continue;
        const path = dir === '/' ? `/${n}` : `${dir}/${n}`;
        if (/^\/(dev|proc)(\/|$)/.test(path)) continue;
        let node; try { node = FS.lookupPath(path, { follow: false }).node; } catch { continue; }
        if (FS.isDir(node.mode)) { if (depth < 4) find(path, depth + 1); } else if (FS.isFile(node.mode) && typeof (node.vaultOps ?? node.stream_ops)?.write === 'function') ops = node.vaultOps ?? node.stream_ops;
      }
    };
    try { find('/', 0); } catch { /* no folder yet */ }
    if (!ops) return false;
    const of = (node) => { let f = T.files.get(node); if (!f) T.files.set(node, f = { r: new Set(), w: new Set() }); return f; };
    const mark = (set, position, length) => { for (let i = position >>> 16, e = (position + Math.max(1, length) - 1) >>> 16; i <= e; i++) set.add(i); };
    const read = ops.read, write = ops.write;
    ops.read = function (stream, buffer, offset, length, position) {
      const node = stream?.node;
      if (node && /\.tmp$/i.test(node.name ?? '')) { T.calls.r++; T.bytes.r += length; mark(of(node).r, position, length); }
      return read.apply(this, arguments);
    };
    ops.write = function (stream, buffer, offset, length, position) {
      const node = stream?.node, work = node && /\.tmp$/i.test(node.name ?? ''), before = work ? node.contents : null, used = work ? node.usedBytes : 0;
      const n = write.apply(this, arguments);
      if (work) {
        T.calls.w++; T.bytes.w += length; mark(of(node).w, position, length);
        if (before && before.length && node.contents !== before) { T.grew.times++; T.grew.copied += used; T.grew.pair = Math.max(T.grew.pair, before.length + (node.contents?.length ?? 0)); }
      }
      return n;
    };
    T.on = true;
    return true;
  };
  S.touched = () => {
    let r = 0, w = 0, either = 0, total = 0;
    const top = [];
    for (const [node, f] of T.files) {
      const all = new Set([...f.r, ...f.w]).size;
      r += f.r.size; w += f.w.size; either += all; total += node.usedBytes ?? 0;
      top.push([node.name, mb(node.usedBytes ?? 0), mb(all * 65536)]);
    }
    const out = { files: T.files.size, sizeMB: mb(total), readMB: mb(r * 65536), writtenMB: mb(w * 65536), eitherMB: mb(either * 65536),
      calls: { ...T.calls }, readBytesMB: mb(T.bytes.r), writtenBytesMB: mb(T.bytes.w),
      grew: { times: T.grew.times, copiedMB: mb(T.grew.copied), largestOldAndNewMB: mb(T.grew.pair) },
      most: top.sort((x, y) => y[2] - x[2]).slice(0, 6) };
    T.files = new Map(); T.calls = { r: 0, w: 0 }; T.bytes = { r: 0, w: 0 }; T.grew = { times: 0, copied: 0, pair: 0 };
    return out;
  };

  // The peak of the JavaScript heap and of the files in memory while something runs (a load, a save): watch(), then
  // stop() gives { jsHeapPeakMB, filesPeakMB, savingMs }. savingMs: how long the engine said that it was saving
  // (rt_web_saving). It also starts the trace above as soon as the folder is there.
  S.watch = (everyMs = 100) => {
    let js = 0, files = 0, began = 0, saved = 0, k = 0;
    const id = setInterval(() => {
      if (!T.on) S.trace();
      js = Math.max(js, performance.memory?.usedJSHeapSize ?? 0);
      if (k++ % 10 === 0) files = Math.max(files, (S.files()?.heldMB ?? 0));
      const on = S.engine().saving;
      if (on && !began) began = performance.now();
      if (!on && began) { saved += performance.now() - began; began = 0; }
    }, everyMs);
    return { stop() { clearInterval(id); if (began) saved += performance.now() - began; return { jsHeapPeakMB: mb(js), filesPeakMB: files, savingMs: Math.round(saved) }; } };
  };

  // The short form for a log: begin() once the page is there (it watches from then on), lines(label) at each moment
  // that matters. Five lines a moment, numbers and the game's own file names only.
  let watching = null;
  S.begin = () => { watching ??= S.watch(); return true; };
  S.lines = (label) => {
    const peak = watching ? watching.stop() : null;
    watching = S.watch();
    const row = S.snapshot(label), f = row.files, c = (name) => f?.classes[name] ?? { files: 0, MB: 0, heldMB: 0 }, t = S.touched();
    const e = row.engine, away = Object.entries(f?.classes ?? {}).filter(([k]) => / not in memory$/.test(k)).map(([k, v]) => `${k.replace(', not in memory', '')} ${v.files} files ${v.MB} MB`).join('; ');
    const inMem = Object.entries(f?.classes ?? {}).filter(([k]) => !/ not in memory$/.test(k)).map(([k, v]) => `${k} ${v.files} files ${v.MB} MB (room ${v.heldMB})`).join('; ');
    return [
      `PROBE ${label} at ${row.s} s: JS heap ${row.jsHeapMB} MB${peak ? ` (peak since the last row ${peak.jsHeapPeakMB}, files' peak ${peak.filesPeakMB}, saving ${peak.savingMs} ms)` : ''}; engine memory ${e.memoryMB} MB, guest heap ${e.guestHeapMB}, own heap ${e.ownHeapMB}, save loaded ${e.saveLoadedMB}`,
      `PROBE files in memory ${f?.heldMB ?? '?'} MB: ${inMem || 'none'} | not in memory: ${away || 'none'}`,
      `PROBE largest working files (size/room MB): ${(f?.largest ?? []).slice(0, 8).map(([n, s, h]) => `${n} ${s}/${h}`).join(', ') || 'none'}`,
      `PROBE read cache: ${row.cache ? `${row.cache.pieces} pieces, ${row.cache.MB} MB` : 'not seen yet'}; storage reads since the last row: ${row.storageReads.n}, ${row.storageReads.MB} MB, largest ${row.storageReads.largestMB} MB`,
      `PROBE working files since the last row: ${t.files} files of ${t.sizeMB} MB touched; pages read ${t.readMB} MB, written ${t.writtenMB} MB, either ${t.eitherMB} MB; calls r ${t.calls.r} w ${t.calls.w}, bytes r ${t.readBytesMB} MB w ${t.writtenBytesMB} MB; room grown ${t.grew.times} times, ${t.grew.copiedMB} MB copied, largest old+new ${t.grew.largestOldAndNewMB} MB; most touched (size/touched MB): ${t.most.map(([n, s, x]) => `${n} ${s}/${x}`).join(', ') || 'none'}`,
    ];
  };

  // By itself (unless window.__stopsManual is set before this script): it logs its rows to the console, where the run
  // reads them (page.on('console'): the lines that begin with PROBE). The moments: the engine is up; a game is in
  // play (rt_web_in_game: made or loaded); 30 s after that; then every 2 minutes; a save begins; 3 s after it ended.
  if (!window.__stopsManual) {
    const say = (label) => { try { for (const l of S.lines(label)) console.log(l); } catch (e) { console.log(`PROBE failed at ${label}: ${e?.message ?? e}`); } };
    const call = (name) => { try { const M = window.Module; return typeof M?.[name] === 'function' ? M[name]() : null; } catch { return null; } };
    let up = false, inGame = 0, saving = false, last = 0;
    setInterval(() => {
      const now = Date.now();
      if (!up && call('_rt_web_memory_size')) { up = true; S.begin(); say('the engine is up'); last = now; return; }
      if (!up) return;
      const g = call('_rt_web_in_game') ? 1 : 0, sv = Boolean(call('_rt_web_saving'));
      if (g && !inGame) { inGame = now; say('a game is in play'); last = now; }
      else if (inGame > 1 && now - inGame >= 30000) { inGame = 1; say('30 s after'); last = now; }
      if (sv && !saving) { saving = true; say('a save begins'); last = now; }
      else if (!sv && saving) { saving = false; setTimeout(() => { say('3 s after the save'); last = Date.now(); }, 3000); }
      else if (!sv && now - last >= 120000) { say('2 minutes on'); last = now; }
    }, 250);
  }
})();
