// A stand-in for Emscripten's cm0102_recomp.js in the page check (page-check.cjs): the part of the Module contract
// that web/loader.js and web/saves.js use (locateFile, preRun, FS, IDBFS, ENV, run dependencies,
// onRuntimeInitialized, callMain), with no game behind it. It records what the loader gave it in window.__fake, draws
// one line on the canvas, and writes one saved game into the user folder as a game would.
(() => {
  const M = window.Module;
  const files = new Map(), dirs = new Set(['/']), mounts = [];
  const FILE = 0o100644, DIR = 0o040755;
  const mkdirTree = (p) => {
    let cur = '';
    for (const part of p.split('/').filter(Boolean)) { cur += `/${part}`; dirs.add(cur); }
  };
  const enoent = (p) => Object.assign(new Error(`ENOENT ${p}`), { errno: 44 });
  // This folder is stored nowhere, so each visit's saves are gone at the next one, and the page would say that the browser
  // deleted them (gonesaves.js). Its list is left out, unless the check is about it (window.__noteSaves).
  if (!window.__noteSaves) {
    const { setItem } = Storage.prototype;
    Storage.prototype.setItem = function (k, v) { if (k !== 'cm0102-saves-here') setItem.call(this, k, v); };
  }
  window.__syncs = { load: 0, store: 0, opened: 0 };
  M.FS = {
    mkdirTree,
    mkdir(p) { if (dirs.has(p)) throw Object.assign(new Error(`EEXIST ${p}`), { errno: 20 }); dirs.add(p); },
    unlink(p) { if (!files.delete(p)) throw enoent(p); },
    rename(from, to) {                                   // as Emscripten's: the file takes the new name, over one there
      const f = files.get(from);
      if (!f) throw enoent(from);
      if (!dirs.has(to.slice(0, to.lastIndexOf('/')) || '/')) throw enoent(to);
      files.delete(from);
      files.set(to, f);
    },
    rmdir(p) { if ([...files.keys()].some((f) => f.startsWith(`${p}/`))) throw new Error(`ENOTEMPTY ${p}`); if (!dirs.delete(p)) throw enoent(p); },
    writeFile(path, data, opts) {
      if (!dirs.has(path.slice(0, path.lastIndexOf('/')) || '/')) throw new Error(`no folder for ${path}`);
      files.set(path, { data, size: data.length, own: Boolean(opts?.canOwn), mtime: new Date() });
    },
    readFile(path, opts) {
      if (!files.has(path)) throw enoent(path);
      const { data } = files.get(path);
      if (opts?.encoding === 'utf8' && data instanceof Uint8Array) return new TextDecoder().decode(data);
      return data.slice?.() ?? data;                   // a copy, as the engine's; page-check's file of 3 GB is a length alone
    },
    readdir(dir) {
      if (!dirs.has(dir)) throw enoent(dir);
      const names = new Set(['.', '..']);
      for (const p of [...files.keys(), ...dirs]) if (p.startsWith(`${dir}/`)) names.add(p.slice(dir.length + 1).split('/')[0]);
      return [...names];
    },
    utime(path, atime, mtime) { files.get(path).mtime = new Date(mtime); },
    stat(path) {
      if (files.has(path)) return { mode: FILE, size: files.get(path).size, mtime: files.get(path).mtime };
      if (dirs.has(path)) return { mode: DIR, size: 0, mtime: new Date(0) };
      throw enoent(path);
    },
    isFile: (mode) => (mode & 0o170000) === 0o100000,
    isDir: (mode) => (mode & 0o170000) === 0o040000,
    mount(type, opts, point) {
      if (!type || type.name !== 'IDBFS') throw new Error('mount without IDBFS');
      if (!dirs.has(point)) throw new Error(`mount point ${point} missing`);
      mounts.push(point);
    },
    // As IDBFS: a write keeps its connection in IDBFS.dbs; one the browser closed fails as Chrome's does.
    // The order of the folder's syncs in window.__syncLog: 'read' and 'read done' (IDBFS into memory), 'store' (memory
    // into IDBFS, which removes from IndexedDB what memory lacks). window.__slowRead (ms) makes the read slow, as a
    // large folder's is.
    // Each opens a database first, as the real getDB does: a browser that refuses the page's data fails it (review C273).
    syncfs(populate, cb) {
      let r;
      try { r = window.indexedDB?.open('cm0102-stand-in', 1); } catch (e) { setTimeout(() => cb(e), 5); return; }
      if (!r) { setTimeout(() => cb('Unsupported environment'), 5); return; }
      r.onerror = (e) => { e.preventDefault(); cb(r.error); };
      r.onsuccess = () => { r.result.close(); M.FS.syncfsStored(populate, cb); };
    },
    syncfsStored(populate, cb) {
      window.__syncs[populate ? 'load' : 'store']++;
      (window.__syncLog ??= []).push(populate ? 'read' : 'store');
      // window.__userSeed: { path: bytes } of files the stored user folder holds (a visit before this one).
      if (populate) {
        // window.__userSeedUrls: { path: url } of real files the stored user folder holds (a data set kept across the
        // reloads of the editor check's big-set case), fetched before the read ends.
        const urls = Object.entries(window.__userSeedUrls ?? {});
        Promise.all(urls.map(([path, url]) => fetch(url).then((r) => r.arrayBuffer()).then((b) => {
          mkdirTree(path.slice(0, path.lastIndexOf('/')));
          files.set(path, { data: new Uint8Array(b), size: b.byteLength, own: false, mtime: new Date() });
        }))).then(() => setTimeout(() => {
          for (const [path, size] of Object.entries(window.__userSeed ?? {})) {
            mkdirTree(path.slice(0, path.lastIndexOf('/')));
            files.set(path, { data: new Uint8Array(size), size, own: false, mtime: new Date() });
          }
          // window.__seedSettings: a settings.txt where the player turned Save backups on again after the page's turn. A text: these lines with it.
          // The game's settings, which its box of a first start writes on Ok and on Cancel: a player who has started the game before.
          if (window.__gameCfg) files.set('/user/game.cfg', { data: new Uint8Array(1024), size: 1024, own: false, mtime: new Date() });
          if (window.__seedSettings) files.set('/user/settings.txt', { data: '# The browser turned save_backups off once (older copies took the browser\'s storage).\nsave_backups = on\n' + (typeof window.__seedSettings === 'string' ? window.__seedSettings : ''), size: 120, own: false, mtime: new Date() });
          window.__syncLog.push('read done'); cb(null);
        }, window.__slowRead ?? 5));
        return;
      }
      const dbs = M.IDBFS.dbs;
      if (!populate && dbs['/user']?.closed) {
        setTimeout(() => cb(new DOMException("Failed to execute 'transaction' on 'IDBDatabase': The database connection is closing.", 'InvalidStateError')), 5);
        return;
      }
      if (!populate && !dbs['/user']) { dbs['/user'] = { closed: false, close() { this.closed = true; } }; window.__syncs.opened++; }
      // window.__slowStore (ms): a store as slow as a large folder's on a phone; window.__storeDoneAt says when it ended.
      setTimeout(() => { window.__syncLog.push('store done'); window.__storeDoneAt = Date.now(); cb(null); }, window.__slowStore ?? 5);
    },
  };
  // window.__fsNodes: the folder has nodes, as the real one: the vault's restore (vault.js materialize) sets a file's dates there.
  if (window.__fsNodes) {
    M.FS.lookupPath = (path) => {
      const f = files.get(path);
      if (!f) throw enoent(path);
      return { node: { set mtime(v) { f.mtime = new Date(v); }, set atime(v) { /* not kept */ }, set ctime(v) { /* not kept */ } } };
    };
  }
  // As newer Emscripten: IDBFS is an exported runtime method (web/web.cmake), and FS has no filesystems table.
  M.IDBFS = { name: 'IDBFS', dbs: {} };
  M.ENV = {};
  if (window.__asyncify) {                                // the Asyncify build gives its Asyncify (web/web.cmake)
    M.Asyncify = { asyncPromiseHandlers: null, whenDone() { return new Promise((resolve, reject) => { this.asyncPromiseHandlers = { resolve, reject }; }); } };
  }
  let deps = 0, started = false;
  M.addRunDependency = () => { deps++; };
  M.removeRunDependency = () => { if (--deps === 0) init(); };
  M.callMain = (args) => {
    window.__fakeAt = Date.now();
    const all = [...files].filter(([p]) => p.startsWith('/game/')).map(([, f]) => f);   // the game files (the user folder has the page's own)
    // A check ends the game as the engine would: its last log lines (the engine's stderr), then its exit code.
    window.__fakeEnd = (lines, code = -1) => { for (const l of lines) M.printErr?.(l); M.onExit?.(code); };
    window.__fake = {
      args, files: all.length, bytes: all.reduce((a, f) => a + f.size, 0), owned: all.every((f) => f.own),
      mounts, env: { ...M.ENV }, exe: files.has('/game/cm0102.exe'), rules: files.has('/game/Seasons/rules.tsv'),
      wasmType: window.__wasmType,
    };
    // One saved game, as the game writes it (a save container: version 2, one part), and a save in progress. A save of
    // that name in the user folder already (the cloud check brings one) stays as it is.
    const save = new Uint8Array(0x416ec + 32), dv = new DataView(save.buffer);
    dv.setInt32(0, 2, true);
    dv.setInt32(8, 1, true);
    dv.setUint32(12, 0x416ec, true);
    save.set(new TextEncoder().encode('Harbour City'), 0x416ec);
    if (!window.__noOwnSave && !files.has('/user/Harbour City 2001-07-14.sav')) files.set('/user/Harbour City 2001-07-14.sav', { data: save, size: save.length, own: false, mtime: new Date() });
    files.set('/user/temp_save_file.sav', { data: new Uint8Array(10), size: 10, own: false, mtime: new Date() });
    window.__fakeSave = Array.from(save.subarray(0x416ec - 4));
    const c = M.canvas, g = c.getContext('2d');
    c.width = 800; c.height = 600;
    g.fillStyle = '#123'; g.fillRect(0, 0, 800, 600);
    g.fillStyle = '#fff'; g.font = '20px sans-serif';
    g.fillText(`stand-in engine: ${files.size} files, main(${args.join(' ')})`, 40, 300);
    // window.__asyncify: as the Asyncify build. callMain gives no promise: main comes back at its first sleep, and the game
    // runs on in later calls. What ends it there goes the way of Emscripten's callUserCallback (its finally runs
    // maybeExit, which is onExit(0) after any error) and Asyncify.handleSleep (the error to whenDone's promise, or, with
    // nobody waiting, a rejection nobody handles). __fakeExit: Exit Game. __fakeTrap: a stop in the wasm. __fakeAbort:
    // Emscripten's abort().
    if (window.__asyncify) {
      let exited = false;
      const exit = () => { if (!exited) { exited = true; M.onExit?.(0); } };
      const done = (failed, e) => {
        const h = M.Asyncify.asyncPromiseHandlers;
        M.Asyncify.asyncPromiseHandlers = null;
        if (h) (failed ? h.reject : h.resolve)(e);
        else if (failed) Promise.reject(e);
      };
      window.__fakeExit = () => { exit(); done(false); };
      window.__fakeTrap = (e) => { exit(); done(true, e); };
      window.__fakeAbort = (what) => { M.onAbort?.(what); window.__fakeTrap(new WebAssembly.RuntimeError(`Aborted(${what})`)); };
      return 0;
    }
    // As a JSPI build: main never returns; it parks in emscripten_sleep between frames (the wasm of the page
    // check's JSPI case is a loop of emscripten_sleep(5)).
    if (parked) {
      window.__main = WebAssembly.promising(parked.exports.main)();
      window.__parked = true;
      return window.__main;
    }
    return undefined;
  };
  // A build gets its imports through the loader's instantiateWasm when the loader gives one, as Emscripten does: a JSPI
  // build, its sleep as a WebAssembly.Suspending, and the Asyncify build (the loader hooks its open and read, which this
  // stand-in does not have, so it plays an Asyncify engine built before 8 December 2026: every game file in memory).
  // main parks only in a wasm that has one (the page check's JSPI case).
  let parked = null;
  window.__sleeps = 0;
  const viaLoader = typeof M.instantiateWasm === 'function';
  // The runtime's keyboard calls (rt_web_type, rt_web_key in user32.c), recorded; and SDL's window key listener,
  // which counts the keys it sees (keyboard.js must keep the keys of its field away from it).
  window.__typed = [];
  window.__sdlKeys = 0;
  // Play (play.c): rt_web_play's names in window.__played, and its answer window.__playAnswer (-1: on its way);
  // rt_web_in_game says window.__inGame (a game in play).
  window.__played = [];
  // The attribute colours (columns.c rt_web_attribute_scheme): each scheme the page gives, in window.__schemes.
  window.__schemes = [];
  // The early-access locks of new options (web_options.c rt_web_option_lock): [name, locked] in window.__optionLocks.
  window.__optionLocks = [];
  // The rules of the game in play (web_options.c rt_web_rules_this_game): each word of the page (1 open, 0 locked).
  window.__rulesThisGame = [];
  window.__optionCalls = [];
  window.__options = { display: 'widescreen', text_size: 'normal', sharp_picture: 'on', sound: 'on', attribute_colours: 'bosman', condition_colours: 'on',
    foreign_colours: 'on', match_columns: 'on', attribute_groups: 'on', space_to_continue: 'on', shortcuts: 'on', clickable_names: 'on',
    squad_views: 'on', full_player_search: 'off', faster_days: 'on', save_backups: 'on', changing_rules: 'on', online_play: 'on',
    squad_numbers_99: 'off', uncapped_attributes: 'off', school_wonderkids: 'off', no_club_best: 'off', any_club_finances: 'on', manager_attributes: 'off', hidden_attributes: 'off', all_jobs_together: 'off', chairman_attributes: 'off', board_allows_any_fee: 'off', contract_back: 'off', squad_size_limit: 'off', history_appearances: 'split', pause_minor_injury: 'off', quick_result_button: 'on', auto_save_own_file: 'off', marking_limit: 'off', manager_potential_200: 'off', restricted_tactics: 'off', loans_end_any_time: 'off', no_foreign_limits_in: 'off', basque_clubs_any_player: 'off', bigger_national_squads: 'off', european_squad_30: 'off', load_all_players: 'off', substitutes: 'off', remember_window: 'on', save_folder: '', compare_without_asking: 'off', attribute_display: 'numbers', clear_future_line: 'off', more_offer_amounts: 'off', tactics_positions: 'off', middle_scores: 'off', no_price_complaints: 'off',
    side_bar_text: 'normal', rating_colours: 'off', card_icons: 'normal', assist_icons: 'off', star_players: 'off', position_colours: 'off', key_attributes: 'off', clean_sheets: 'off',
    scout_rating: 'off', plan_injured: 'off', hide_grey: 'off', squad_columns: 'two', goal_difference: 'off', keep_notes: 'off', no_bids_on_loan: 'off', any_squad_status: 'off', facilities_number: 'off', squad_selection_presets: 'on' };
  M.ccall = (name, ret, types, args) => {
    if (name === 'rt_web_type') window.__typed.push(['type', args[0]]);
    else if (name === 'rt_web_key') window.__typed.push(['key', args[0]]);
    else if (name === 'rt_web_play') { window.__played.push(args[0]); return window.__playAnswer ?? -1; }
    else if (name === 'rt_web_attribute_scheme') { window.__schemes.push(args[0]); return args[0] === 'green' || args[0] === 'red' ? 1 : 0; }
    // Settings (web_options.c): the stand-in's options, each change the page asks for in window.__optionCalls.
    else if (name === 'rt_web_options') return Object.entries(window.__options).map(([k, v]) => `${k}=${v}\n`).join('');
    else if (name === 'rt_web_rules_this_game') { window.__rulesThisGame.push(args[0]); return 1; }
    else if (name === 'rt_web_option_lock') { window.__optionLocks.push([args[0], args[1]]); return args[0] in window.__options ? 1 : 0; }
    else if (name === 'rt_web_option') {
      window.__optionCalls.push([args[0], args[1]]);
      if (!(args[0] in window.__options)) return 0;
      window.__options[args[0]] = args[1];
      return 1;
    }
    else throw new Error(`no export ${name}`);
    return null;
  };
  // An engine built before the keyboard calls has neither export (the page check sets __oldEngine for that case).
  if (!window.__oldEngine) {
    M._rt_web_type = M._rt_web_key = M._rt_web_play = M._rt_web_attribute_scheme = M._rt_web_options = M._rt_web_option = M._rt_web_option_lock = M._rt_web_rules_this_game = () => {};
    M._rt_web_in_game = () => (window.__inGame ? 1 : 0);
    M._rt_web_save_loaded = () => window.__saveLoaded ?? 0;     // web.c: the size of the save the game loaded, 0: none
    // The engine's memory, where the real one has it: a global of its script, no view of it on Module (visitend.js gameFacts). Two of five nations have
    // leagues, the day is in October 2003.
    window.wasmMemory = { buffer: new ArrayBuffer(224 * 65536) };   // no WebAssembly.Memory: page-check counts those of the page
    { const v = new DataView(window.wasmMemory.buffer), table = 0xb00000;
      v.setUint32(0xae23a8, table, true); v.setUint32(0xae2350, 5, true); v.setInt16(0xae2c90, 290, true); v.setInt16(0xae2c92, 2003, true);
      for (const i of [0, 3]) v.setUint8(table + i * 0x122 + 0x11c, 2); }
    if (window.__savingFlag) M._rt_web_saving = () => (window.__saving ? 1 : 0);   // season.c: a save being written
    M._rt_web_progress = () => window.__progress ?? -1;          // display.c: the share done of a long job, -1: none
    M._rt_web_typing_row = () => window.__typingRow ?? -1;     // user32.c: the row of a text entry that takes keys, -1: none
  }
  function init() {
    if (started) return;
    started = true;
    addEventListener('keydown', () => { window.__sdlKeys++; });
    M.onRuntimeInitialized();
  }
  fetch(M.locateFile('cm0102_recomp.wasm')).then((r) => {
    window.__wasmType = r.headers.get('content-type');
    for (const f of M.preRun) f();
    if (viaLoader) {
      deps++;
      const sleep = (ms) => { window.__sleeps++; return new Promise((ok) => setTimeout(ok, ms)); };
      const imports = { env: { emscripten_sleep: typeof WebAssembly.Suspending === 'function' ? new WebAssembly.Suspending(sleep) : sleep } };
      M.instantiateWasm(imports, (instance) => { parked = instance?.exports?.main ? instance : null; M.removeRunDependency('wasm'); });
    }
    if (deps === 0) init();
  });
})();
