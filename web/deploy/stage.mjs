// Stages the web app for hosting (web/deploy/README.md): one folder with the server, the page, the browser build of
// the engine, the season tables and the clean game files, each also brotli-compressed when that saves space, plus
// the Dockerfile and fly.toml. `fly deploy` in that folder puts it on Fly.io.
//
//   node web/deploy/stage.mjs --game ~/cm0102-game [--build build-web] [--asyncify build-web-asyncify] [--out web/deploy/stage]
//     [--jspi-only] [--no-deps] [--no-app | --live-app https://cm0102.app] [--try]
//   node web/deploy/stage.mjs --source        only asks whether the files here are those of the commit; stages nothing
//
// It stops when they are not (sourceProblem): the site links to its commit as its source code. --try stages all the same, to
// look at the image on this computer, never for a deploy.
//
// --asyncify is the folder of the Asyncify build, for browsers without JSPI (Safari before 27, every iPad and iPhone
// browser before iPadOS and iOS 27: web/README.md, "Other browsers"). The stage stops when it holds no engine: a deploy
// without it locked those players out with "The engine needs JSPI" (a player's report of 29 November 2026, an iPad on
// iPadOS 26 that played the day before). --jspi-only stages without it on purpose.
//
// It stops when a game file is missing or is not the clean file (size and SHA-256 against
// tools/clean_files/manifest.tsv), or when the engine is not built. A fly.toml already in the stage folder stays
// (fly launch wrote the app name into it). A file that did not change since the last stage is left as it is, with its
// time and its brotli copy (packs.mjs; the ones made before are kept in CM_PACKS, else web/deploy/packs), so a deploy rebuilds and uploads only the layers whose files changed (Dockerfile).
//
// The server's dependencies (web/package-lock.json: @napi-rs/canvas, the year card's link preview) are installed here,
// on the host, into deps/node_modules (the Dockerfile copies them to /app/node_modules): the image build needs no
// network (a cloud session's proxy and its CA do not reach into docker build: the preview deploy of 10 December 2026
// failed at npm ci). npm ci checks every package against the lock's integrity hashes; --os=linux --cpu=x64 takes the
// image's builds (node:22-slim on Fly: linux x64 glibc), whatever the host (a Mac too); the musl build, which npm
// takes as well, is dropped. Installed again only when the lock changes (deps/.lock-sha256).
//
// The Angular screens (web/app, web/README.md "Angular screens") are built here too, on the host, for the same reason: the
// command line runs web/build-app.mjs first (npm ci in web/app when its lock changed, then ng build), and web/app/dist goes
// beside the page. It stops when they are not built, as without the Asyncify engine: players would lose those screens.
// --no-app stages without them on purpose. --live-app builds nothing and takes the ones that site serves now, for a fix that
// cannot wait for a broken build (--no-app of release.sh and cloud-deploy.sh). The exported stage() builds nothing.
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync,
  statSync, utimesSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildApp } from '../build-app.mjs';
import { PACKING, packAll, tidyPacks } from './packs.mjs';
import { APP_LICENCES, PAGE_FILES, SERVER_FILES, appIn, findGameDirs, inventory, verify } from '../server.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');

// The dependencies into <out>/deps: { installed } (false: the lock is as last time). npm: the command, as an array.
export function stageDeps(out, { npm = ['npm'], web = join(ROOT, 'web') } = {}) {
  const dir = join(out, 'deps'), modules = join(dir, 'node_modules'), stamp = join(dir, '.lock-sha256');
  const lock = readFileSync(join(web, 'package-lock.json'));
  const sha = createHash('sha256').update(lock).digest('hex');
  if (existsSync(stamp) && readFileSync(stamp, 'utf8') === sha && existsSync(modules)) return { installed: false };
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  copyFileSync(join(web, 'package.json'), join(dir, 'package.json'));
  writeFileSync(join(dir, 'package-lock.json'), lock);
  execFileSync(npm[0], [...npm.slice(1), 'ci', '--omit=dev', '--no-audit', '--no-fund', '--ignore-scripts', '--os=linux', '--cpu=x64'], { cwd: dir, stdio: 'inherit' });
  const scoped = join(modules, '@napi-rs');
  if (existsSync(scoped)) for (const n of readdirSync(scoped)) if (/-musl$/.test(n)) rmSync(join(scoped, n), { recursive: true, force: true });
  if (lock.includes('"node_modules/@napi-rs/canvas"') && !existsSync(join(scoped, 'canvas-linux-x64-gnu'))) {
    throw new Error('the dependencies have no linux-x64-gnu build of @napi-rs/canvas: the image could not draw the year card');
  }
  writeFileSync(stamp, sha);
  return { installed: true };
}

// The Angular screens a site serves now, into the folder out: gives out back, or null when the site has none or does not
// answer. Some of them missing stops the deploy: half a set would open nothing.
export async function liveApp(site, out, { log = console.log, pause = 5000 } = {}) {
  const without = (why) => { log(`!! ${why}: this deploy goes out WITHOUT the Angular screens. Players who open one read that it could not be loaded.`); return null; };
  let info;
  for (let left = 3; !info; left--) {                  // three times: one failed answer must not take the screens away
    try {
      const r = await fetch(`${site}/files.json`, { signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error(`files.json gave ${r.status}`);
      info = await r.json();
    } catch (err) {
      if (left <= 1) return without(`${site} does not answer (${err.message})`);
      await new Promise((r) => setTimeout(r, pause));
    }
  }
  if (!info.app) return without(`${site} has no Angular screens`);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const url of [...info.appFiles, `/app/${APP_LICENCES}`]) {
    const name = /^\/app\/([\w-]+\.(?:js|txt))$/.exec(url)?.[1];
    if (!name) throw new Error(`${site}: ${url} is not a name of the Angular screens`);
    const r = await fetch(site + url, { signal: AbortSignal.timeout(60000) });
    if (!r.ok) throw new Error(`${site}${url} gave ${r.status}: the live Angular screens did not come whole; try again`);
    writeFileSync(join(out, name), Buffer.from(await r.arrayBuffer()));
  }
  log(`!! the Angular screens were NOT built: the ${info.appFiles.length} files ${site} serves now go out again`);
  return out;
}

// Why the files in root are not those of its commit, or null when they are. The site names that commit as the source code of
// what it serves (/source, GPL-3.0): release.sh asks before its builds (--source), and the stage itself before it starts.
// A new file that git does not ignore counts too: the commit may include or import it, and could not be built without it.
export function sourceProblem(root) {
  const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  let changed;
  try {
    git('rev-parse', 'HEAD');
    changed = git('status', '--porcelain', '--untracked-files=all');
  } catch { return 'no git, or no commit, in this folder: the site could not name its source code (/source).'; }
  if (!changed) return null;
  return `these files are not as in the commit, which the site names as its source code (/source):\n${changed}Commit them and push (a new file, ??: git add it first), or put them away (git stash -u), then run this again.`;
}

// The commit of the files staged from root, or null when they are not that commit's (sourceProblem).
export function commitOf(root) {
  return sourceProblem(root) ? null : execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
}

function args(argv) {
  const out = { build: join(ROOT, 'build-web'), asyncify: join(ROOT, 'build-web-asyncify'), out: join(HERE, 'stage'),
    manifest: join(ROOT, 'tools/clean_files/manifest.tsv'), app: join(ROOT, 'web/app/dist'),
    packs: resolve(process.env.CM_PACKS || join(HERE, 'packs')) };
  for (let i = 0; i < argv.length; i += 2) {
    if (argv[i] === '--try') { out.try = true; i--; continue; }
    if (argv[i] === '--jspi-only') { out.jspiOnly = true; i--; continue; }
    if (argv[i] === '--no-deps') { out.deps = false; i--; continue; }
    if (argv[i] === '--no-app') { out.app = null; i--; continue; }
    if (argv[i] === '--live-app' && /^https?:\/\//.test(argv[i + 1] ?? '')) { out.liveApp = argv[i + 1]; continue; }
    const key = argv[i].replace(/^--/, '');
    if (!['game', 'build', 'asyncify', 'out', 'manifest'].includes(key) || argv[i + 1] === undefined) throw new Error(`unknown argument ${argv[i]}`);
    out[key] = resolve(argv[i + 1]);
  }
  if (!out.game) throw new Error('--game <folder with cm0102.exe and Data> is needed');
  return out;
}

const mb = (n) => `${(n / 1048576).toFixed(1)} MB`;

// Copies from to to, unless to is that file already (the same size and modification time). An unchanged file keeps
// its time, so Fly's builder sees it unchanged and does not rebuild or upload its layer again (Dockerfile).
function update(from, to) {
  const s = statSync(from);
  if (existsSync(to)) {
    const d = statSync(to);
    if (d.size === s.size && Math.abs(d.mtimeMs - s.mtimeMs) < 2) return false;   // utimes rounds through seconds
  }
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
  // The half: a time set in seconds can come out a hair early, in the ms before (half of them do), and the time is the version of an engine and of a
  // season table (server.mjs), so players would load them again.
  utimesSync(to, s.atime, (Math.floor(s.mtimeMs) + 0.5) / 1000);
  return true;
}

// Writes text to path, unless path holds that text already.
function updateText(path, text) {
  if (existsSync(path) && readFileSync(path, 'utf8') === text) return false;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
  return true;
}

function walk(dir) {
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return []; }
  return entries.flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
}

export async function stage(opts) {
  if (!existsSync(join(opts.game, 'cm0102.exe'))) {
    if (!existsSync(opts.game)) throw new Error(`${opts.game} does not exist. Use --game with the folder that holds cm0102.exe and Data (web/README.md, step 3).`);
    const found = findGameDirs(opts.game).filter((d) => d !== opts.game);
    throw new Error(found.length ? `${opts.game} has no cm0102.exe, but ${found[0]} has: use --game "${found[0]}"`
      : `${opts.game} has no cm0102.exe, and no folder under it has one (web/README.md, step 3).`);
  }
  const inv = inventory({ gameDir: opts.game, buildDir: opts.build, asyncifyDir: opts.asyncify ?? null, manifestPath: opts.manifest });
  if (inv.missing.length) throw new Error(`${inv.missing.length} files are missing or of another size, first: ${inv.missing.slice(0, 5).map((m) => m.path).join(', ')}`);
  if (!inv.engine.js || !inv.engine.wasm) throw new Error(`the engine is not built in ${opts.build} (web/README.md, step 2)`);
  const second = inv.engines.find((e) => e.base === '/engine/asyncify/');
  if (second && second.suspend !== 'asyncify') throw new Error(`${opts.asyncify} holds a ${second.suspend ?? 'unknown'} build, not an Asyncify one (web/README.md, "Other browsers")`);
  if (!second && !opts.jspiOnly) {
    throw new Error(`no Asyncify engine in ${opts.asyncify}: Safari and every iPad and iPhone browser before iPadOS and iOS 27 `
      + 'could not play. Build it (web/README.md, "Other browsers"), or stage with --jspi-only to leave those players out on purpose.');
  }
  const app = appIn(opts.app ?? null);
  if (opts.app && !app.main) throw new Error(`no built screens in ${opts.app}: build them (node web/build-app.mjs), or stage with --no-app to leave them out on purpose`);
  const bad = await verify(inv, opts.manifest);
  if (bad.length) throw new Error(`${bad.length} files are not the clean files, first: ${bad.slice(0, 5).join(', ')}`);

  // How the folder's packed copies were made (packs.mjs PACKING): another way, or a stage stopped before its end (the mark is gone
  // only at the end), has every copy looked at again.
  const unfinished = join(opts.out, 'packing.unfinished'), packing = join(opts.out, 'web/packing.txt');
  const asBefore = !existsSync(unfinished) && existsSync(packing) && readFileSync(packing, 'utf8') === `${PACKING}\n`;
  mkdirSync(opts.out, { recursive: true });
  writeFileSync(unfinished, '');
  const want = new Set(), changed = new Set(), served = [];
  const put = (from, to, serve) => {
    want.add(to);
    if (update(from, to)) changed.add(to);
    if (serve) served.push(to);
  };
  for (const name of [...SERVER_FILES, ...PAGE_FILES]) put(join(ROOT, 'web', name), join(opts.out, 'web', name), false);
  // The Angular screens' scripts and licences.
  const packed = new Set();
  for (const name of [...app.files, ...(app.main && existsSync(join(opts.app, APP_LICENCES)) ? [APP_LICENCES] : [])]) {
    const to = join(opts.out, 'web/app/dist', name);
    put(join(opts.app, name), to, false);
    packed.add(to);
  }
  put(opts.manifest, join(opts.out, 'tools/clean_files/manifest.tsv'), false);
  put(join(ROOT, 'LICENSE'), join(opts.out, 'LICENSE'), false);          // served at /licence
  for (const f of inv.files) {
    const to = f.path.startsWith('Seasons/') ? join(opts.out, 'build-web/seasons', f.path.slice(8)) : join(opts.out, 'game', f.path);
    put(f.disk, to, true);
  }
  const unlisted = inv.unlisted.map((f) => join(opts.out, 'game', f.path));       // served, but not of a first visit's download
  inv.unlisted.forEach((f, i) => put(f.disk, unlisted[i], false));
  // Each engine with its kind (CMakeCache.txt, which the server reads). The Asyncify folder is always there, empty
  // without that build, because the Dockerfile copies it.
  const texts = [[join(opts.out, 'Dockerfile'), readFileSync(join(HERE, 'Dockerfile'), 'utf8')],
    [join(opts.out, 'build-web-asyncify/.keep'), '']];
  // The release of the engines (docs/web-port/bosman-base.txt, preview.mjs): each cloud save keeps it, so a site of an
  // older release never opens a save the preview made. In the image, so a promote takes it along.
  if (inv.game) texts.push([join(opts.out, 'build-web/game.txt'), `${inv.game}\n`]);
  const commit = opts.commit === undefined ? commitOf(ROOT) : opts.commit;
  if (commit) texts.push([join(opts.out, 'web/commit.txt'), `${commit}\n`]);
  for (const [e, folder] of [[inv.engines[0], 'build-web'], [second, 'build-web-asyncify']]) {
    if (!e) continue;
    for (const ext of ['js', 'wasm']) put(e[ext].disk, join(opts.out, folder, `cm0102_recomp.${ext}`), true);
    texts.push([join(opts.out, folder, 'CMakeCache.txt'), `CM0102_WEB_SUSPEND:STRING=${e.suspend ?? 'jspi'}\n`]);
  }
  for (const [to, text] of texts) {
    want.add(to);
    if (updateText(to, text)) changed.add(to);
  }
  const flyToml = join(opts.out, 'fly.toml');
  const keptToml = existsSync(flyToml);
  if (!keptToml) copyFileSync(join(HERE, 'fly.toml'), flyToml);
  want.add(flyToml);

  // A brotli copy for each new or changed file; an unchanged file keeps the copy it has (or has none, when it did
  // not compress).
  const all = [...served, ...unlisted, ...packed], now = Date.now();
  const { made: compressed, reused } = await packAll(asBefore ? all.filter((f) => changed.has(f)) : all, { packs: opts.packs, ...(opts.pack ? { pack: opts.pack } : {}) });
  const packTime = Date.now() - now;
  let raw = 0, sent = 0;
  for (const file of all) {
    const br = `${file}.br`;
    if (existsSync(br)) want.add(br);
    if (packed.has(file) || unlisted.includes(file)) continue;                    // not of a first visit's download, which these numbers are
    raw += statSync(file).size;
    sent += existsSync(br) ? statSync(br).size : statSync(file).size;
  }
  // For the server's files.json, so that the next cloud deploy can take the packed copies as the site sends them (cloud-deploy.sh).
  updateText(packing, `${PACKING}\n`);
  want.add(packing);
  // What the stage no longer makes (a file gone from the list, an old .br, a stray file) leaves the folder.
  let removed = 0;
  for (const sub of ['web', 'tools', 'game', 'build-web', 'build-web-asyncify']) {
    for (const p of walk(join(opts.out, sub))) if (!want.has(p)) { rmSync(p); removed++; }
  }
  // The server's dependencies (stageDeps); without them (--no-deps) an empty folder, which the Dockerfile copies all the
  // same, and the server runs without the year card's link preview.
  let deps = { installed: false, skipped: true };
  // An earlier stage's installed modules and stamp go first: reusing the folder must not keep the native canvas module.
  if (opts.deps === false) { rmSync(join(opts.out, 'deps'), { recursive: true, force: true }); mkdirSync(join(opts.out, 'deps/node_modules'), { recursive: true }); writeFileSync(join(opts.out, 'deps/node_modules/.keep'), ''); }
  else deps = stageDeps(opts.out, { npm: opts.npm });
  if (opts.packs) tidyPacks(opts.packs);
  rmSync(unfinished);
  // A fly.toml from before the health check and the 512 MB machine (web/deploy/README.md, "Size of the machine").
  const oldToml = keptToml && !readFileSync(flyToml, 'utf8').includes('/healthz');
  return { commit, game: inv.game, files: served.length, changed: changed.size, compressed, reused, packTime, removed, raw, sent, keptToml, oldToml, out: opts.out,
    asyncify: Boolean(second), deps, app: app.files.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === '--source') {
    const why = sourceProblem(ROOT);
    if (why) console.error(why);
    process.exit(why ? 1 : 0);
  }
  let took = null;                                     // the live site's screens, only as long as the stage copies them
  try {
    const opts = args(process.argv.slice(2)), why = sourceProblem(ROOT);
    if (why && !opts.try) throw new Error(`${why}\n(--try stages all the same, to look at it on this computer.)`);
    if (opts.liveApp) opts.app = await liveApp(opts.liveApp, took = mkdtempSync(join(tmpdir(), 'cm0102-live-app-')));
    else if (opts.app) buildApp();
    console.log(`staging ${opts.game} and ${opts.build} into ${opts.out}…`);
    const r = await stage(opts);
    console.log(`${r.files} files, ${mb(r.raw)}; a first visit downloads ${mb(r.sent)} (brotli)`);
    console.log(`since the last stage: ${r.changed} files changed, ${r.compressed} packed in ${Math.round(r.packTime / 1000)} s, ${r.reused} packed copies taken from before, ${r.removed} removed`);
    console.log(r.asyncify ? 'with the Asyncify engine: Safari and iPad browsers can play'
      : `no Asyncify engine in ${opts.asyncify}: only browsers with JSPI (Chrome 137 and later) can play`);
    console.log(r.app ? `the Angular screens: ${r.app} files` : 'WITHOUT the Angular screens');
    if (!r.commit && !opts.try) throw new Error(`a file changed while this ran: do not deploy this folder.\n${sourceProblem(ROOT) ?? ''}`);
    console.log(r.commit ? `the source code of this version: commit ${r.commit}`
      : 'NOT FOR A DEPLOY (--try): the files are not those of a commit, and /source links to the repository\'s front page');
    console.log(r.deps.skipped ? 'no dependencies (--no-deps): the server runs without the year card\'s link preview'
      : r.deps.installed ? 'dependencies installed (npm ci, linux x64) into deps/node_modules' : 'dependencies as last time (the lock is unchanged)');
    console.log(r.keptToml ? 'kept the fly.toml of the stage folder' : 'new fly.toml: run fly launch once (web/deploy/README.md)');
    if (r.oldToml) console.log('your fly.toml has no health check and may have a 256 MB machine: web/deploy/README.md, "Size of the machine"');
    if (!opts.try) console.log(`next: cd ${r.out} && fly deploy`);
  } catch (err) {
    console.error(`stage: ${err.message}`);
    process.exitCode = 1;
  } finally { if (took) rmSync(took, { recursive: true, force: true }); }
}
