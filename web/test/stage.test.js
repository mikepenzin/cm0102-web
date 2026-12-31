// Tests of web/deploy/stage.mjs: the staged folder, its brotli copies, the kept fly.toml, the refusals, and the staged
// server running as the Dockerfile starts it. Run: cd web && npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { brotliDecompressSync } from 'node:zlib';
import { commitOf, liveApp, sourceProblem, stage, stageDeps } from '../deploy/stage.mjs';

let tmp, opts;
const sha = (b) => createHash('sha256').update(b).digest('hex');

before(() => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-stage-test-'));
  const game = join(tmp, 'game'), build = join(tmp, 'build-web');
  mkdirSync(join(game, 'Data'), { recursive: true });
  mkdirSync(join(build, 'seasons'), { recursive: true });
  const exe = Buffer.from('MZ'.padEnd(20000, 'this compresses well '));
  const staff = randomBytes(5000);                       // does not compress: no .br is kept
  writeFileSync(join(game, 'cm0102.exe'), exe);
  writeFileSync(join(game, 'Data', 'staff.dat'), staff);
  writeFileSync(join(game, 'extra.txt'), 'not in the manifest, not staged');
  const manifest = join(tmp, 'manifest.tsv');
  writeFileSync(manifest, `# sha256\tsize\tpath\n${sha(exe)}\t${exe.length}\tcm0102.exe\n${sha(staff)}\t${staff.length}\tData/staff.dat\n`);
  writeFileSync(join(build, 'cm0102_recomp.js'), '// engine glue '.repeat(500));
  writeFileSync(join(build, 'cm0102_recomp.wasm'), Buffer.concat([Buffer.from([0, 0x61, 0x73, 0x6d]), Buffer.alloc(8000)]));
  for (const t of ['rules', 'names', 'clubs', 'club_records']) writeFileSync(join(build, 'seasons', `${t}.tsv`), `${t}\n`);
  writeFileSync(join(build, 'CMakeCache.txt'), 'CM0102_WEB_SUSPEND:STRING=jspi\n');
  // Without an Asyncify build the stage stops unless told (--jspi-only): these tests stage the JSPI engine alone.
  opts = { game, build, out: join(tmp, 'stage'), manifest, jspiOnly: true, deps: false };
});

after(() => rmSync(tmp, { recursive: true, force: true }));

test('the staged folder: server, page, engine, tables, clean files, brotli copies, Docker and Fly files', async () => {
  const r = await stage(opts);
  const o = opts.out;
  for (const p of ['web/server.mjs', 'web/index.html', 'web/loader.js', 'web/saves.js', 'web/keyboard.js', 'web/layout.js', 'web/touch.js', 'web/ui.js', 'web/sw.js',
    'web/manifest.webmanifest', 'web/icon-180.png', 'tools/clean_files/manifest.tsv', 'game/cm0102.exe',
    'game/Data/staff.dat', 'build-web/cm0102_recomp.js', 'build-web/cm0102_recomp.wasm', 'build-web/seasons/rules.tsv',
    'Dockerfile', 'fly.toml', 'LICENSE', 'web/source.html', 'web/third-party-licences.txt']) assert.ok(existsSync(join(o, p)), p);
  assert.equal(existsSync(join(o, 'game/extra.txt')), false, 'only manifest files');
  assert.ok(existsSync(join(o, 'game/cm0102.exe.br')), 'a file that compresses gets a .br');
  assert.equal(existsSync(join(o, 'game/Data/staff.dat.br')), false, 'a file that does not, gets none');
  assert.match(readFileSync(join(o, 'build-web/CMakeCache.txt'), 'utf8'), /CM0102_WEB_SUSPEND:STRING=jspi/);
  assert.ok(r.sent < r.raw);
  assert.ok(existsSync(join(o, 'build-web-asyncify/.keep')), 'the Asyncify folder is there for the Dockerfile, empty');
  assert.equal(existsSync(join(o, 'build-web-asyncify/cm0102_recomp.wasm')), false);
  assert.equal(r.asyncify, false);
});

test('a second stage keeps the fly.toml that fly launch wrote', async () => {
  writeFileSync(join(opts.out, 'fly.toml'), 'app = "mine"\n');
  const r = await stage(opts);
  assert.equal(r.keptToml, true);
  assert.equal(readFileSync(join(opts.out, 'fly.toml'), 'utf8'), 'app = "mine"\n');
  assert.equal(r.oldToml, true, 'one from before the health check: the stage says so');
});

test('a later stage changes only what changed: the same files keep their time, a new engine is the only copy', async () => {
  const { statSync, utimesSync } = await import('node:fs');
  const o = opts.out, time = (p) => statSync(join(o, p)).mtimeMs;
  const before = { exe: time('game/cm0102.exe'), exeBr: time('game/cm0102.exe.br'), page: time('web/loader.js'),
    docker: time('Dockerfile') };
  let r = await stage(opts);
  assert.deepEqual([r.changed, r.compressed, r.removed], [0, 0, 0], 'nothing changed, nothing is touched');
  assert.deepEqual({ exe: time('game/cm0102.exe'), exeBr: time('game/cm0102.exe.br'), page: time('web/loader.js'),
    docker: time('Dockerfile') }, before, 'unchanged files keep their time, so their Docker layers stay cached');
  const wasm = join(opts.build, 'cm0102_recomp.wasm');
  writeFileSync(wasm, Buffer.concat([Buffer.from([0, 0x61, 0x73, 0x6d]), Buffer.alloc(9000)]));   // a new engine
  utimesSync(wasm, new Date(), new Date(Date.now() + 5000));
  writeFileSync(join(o, 'game', 'stray.dat'), 'left from an older stage');
  r = await stage(opts);
  assert.equal(r.changed, 1, 'only the engine');
  assert.equal(r.compressed, 1);
  assert.equal(r.removed, 1, 'the stray file');
  assert.equal(existsSync(join(o, 'game', 'stray.dat')), false);
  assert.equal(time('game/cm0102.exe.br'), before.exeBr, 'the game files are not compressed again');
  assert.equal(statSync(join(o, 'build-web/cm0102_recomp.wasm')).size, 9004);
  const docker = readFileSync(join(o, 'Dockerfile'), 'utf8');
  assert.ok(docker.indexOf('COPY game/') < docker.indexOf('COPY build-web/') && docker.indexOf('COPY build-web/') < docker.indexOf('COPY web/'),
    'the layers go from the game files to the page');
});

test('the staged server runs as the Dockerfile starts it, and sends brotli', async () => {
  const o = opts.out;
  const port = 8000 + Math.floor(Math.random() * 900);
  const server = spawn(process.execPath, [join(o, 'web/server.mjs')], { env: { ...process.env, HOST: '127.0.0.1', PORT: String(port),
    CM_GAME_DIR: join(o, 'game'), CM_WEB_BUILD: join(o, 'build-web'), CM_WEB_SKIP_VERIFY: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    await new Promise((resolveUp, reject) => {
      server.stdout.on('data', (d) => { if (/open http/.test(d)) resolveUp(); });
      server.on('exit', (c) => reject(new Error(`server ended ${c}`)));
    });
    const info = await (await fetch(`http://127.0.0.1:${port}/files.json`)).json();
    assert.equal(info.engine, true);
    assert.deepEqual(info.missing, []);
    const body = await new Promise((resolveGet) => http.get(`http://127.0.0.1:${port}/game/cm0102.exe`,
      { headers: { 'accept-encoding': 'br' } }, (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolveGet({ enc: res.headers['content-encoding'], data: Buffer.concat(chunks) }));
      }));
    assert.equal(body.enc, 'br');
    assert.ok(brotliDecompressSync(body.data).toString().startsWith('MZthis compresses well'));
  } finally {
    server.kill();
  }
});

// The Angular screens (web/build-app.mjs builds them into web/app/dist; the stage's command line calls it): the scripts and
// the licences go beside the page, packed as small as they go; the build's own statistics do not.
test('the built screens are staged beside the page, and only what the server serves of them', async () => {
  const app = join(tmp, 'app-dist'), o = opts.out;
  mkdirSync(app, { recursive: true });
  writeFileSync(join(app, 'main-ABCD1234.js'), 'export const openScreen = () => {}; '.repeat(200));
  writeFileSync(join(app, 'diary-EFGH5678.js'), 'export const Diary = class {}; '.repeat(200));
  writeFileSync(join(app, '3rdpartylicenses.txt'), 'MIT '.repeat(500));
  writeFileSync(join(app, 'browser-stats.json'), '{}');
  const r = await stage({ ...opts, app });
  assert.equal(r.app, 2);
  for (const f of ['main-ABCD1234.js', 'main-ABCD1234.js.br', 'diary-EFGH5678.js', '3rdpartylicenses.txt']) assert.ok(existsSync(join(o, 'web/app/dist', f)), f);
  assert.equal(existsSync(join(o, 'web/app/dist/browser-stats.json')), false);
  assert.equal(brotliDecompressSync(readFileSync(join(o, 'web/app/dist/main-ABCD1234.js.br'))).toString(), readFileSync(join(app, 'main-ABCD1234.js'), 'utf8'));
  assert.equal((await stage({ ...opts, app })).compressed, 0, 'again: nothing packed again');   // changed: server.test.js, beside this one, touches a page file's time
  // Another build: the old names leave the folder, with their packed copies.
  rmSync(join(app, 'diary-EFGH5678.js'));
  writeFileSync(join(app, 'diary-IJKL9012.js'), 'export const Diary = class { }; '.repeat(200));
  await stage({ ...opts, app });
  assert.deepEqual(['diary-EFGH5678.js', 'diary-EFGH5678.js.br', 'diary-IJKL9012.js', 'diary-IJKL9012.js.br'].map((f) => existsSync(join(o, 'web/app/dist', f))), [false, false, true, true]);
  // The staged server hands them out.
  const { inventory } = await import(join(o, 'web/server.mjs'));
  assert.equal(inventory({ gameDir: join(o, 'game'), buildDir: join(o, 'build-web'), appDir: join(o, 'web/app/dist') }).app.main, 'main-ABCD1234.js');
});

// --live-app: a deploy that does not build them (review C300) keeps the ones the live site has.
test('the live site\'s screens, taken as they are: its files, none when it has none or does not answer, never half of them', async () => {
  const live = join(tmp, 'live-dist'), took = join(tmp, 'took'), lines = [];
  mkdirSync(live, { recursive: true });
  writeFileSync(join(live, 'main-LIVE1234.js'), 'export const openScreen = 1;');
  writeFileSync(join(live, 'diary-LIVE5678.js'), 'export {};');
  writeFileSync(join(live, '3rdpartylicenses.txt'), 'MIT');
  let gone = null, appDir = live;
  const { createServer } = await import('node:http');
  const files = { '/files.json': () => JSON.stringify({ app: appDir && '/app/main-LIVE1234.js', appFiles: appDir ? ['/app/diary-LIVE5678.js', '/app/main-LIVE1234.js'] : [] }) };
  const server = createServer((q, res) => {
    if (q.url === gone) { res.writeHead(404); res.end(); return; }
    if (files[q.url]) { const body = files[q.url](); if (body === null) res.writeHead(503); res.end(body ?? ''); return; }
    res.end(readFileSync(join(live, q.url.slice('/app/'.length))));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const site = `http://127.0.0.1:${server.address().port}`, take = () => liveApp(site, took, { log: (t) => lines.push(t), pause: 1 });
  try {
    assert.equal(await take(), took);
    assert.deepEqual(readdirSync(took).sort(), ['3rdpartylicenses.txt', 'diary-LIVE5678.js', 'main-LIVE1234.js']);
    const r = await stage({ ...opts, app: took });
    assert.equal(r.app, 2);
    // One failed answer of files.json is not a site without screens (a machine waking up).
    let busy = 1;
    const list = files['/files.json'];
    files['/files.json'] = () => (busy-- > 0 ? null : list());
    assert.equal(await take(), took);
    gone = '/app/diary-LIVE5678.js';
    await assert.rejects(take(), /diary-LIVE5678\.js.*404/s);
    files['/files.json'] = () => JSON.stringify({ app: '/app/main-LIVE1234.js', appFiles: ['/app/../../x.js'] });
    await assert.rejects(take(), /not a name/);
    appDir = null; files['/files.json'] = () => JSON.stringify({ app: null, appFiles: [] });
    lines.length = 0;
    assert.equal(await take(), null);
    assert.match(lines.join(), /WITHOUT the Angular screens/);
  } finally { server.close(); server.closeAllConnections(); }
  lines.length = 0;
  assert.equal(await take(), null, 'the site is down: the fix goes out all the same');
  assert.match(lines.join(), /does not answer.*WITHOUT the Angular screens/s);
});

test('a folder without a built entry is refused; without the screens at all (--no-app) the stage goes on', async () => {
  const app = join(tmp, 'app-empty');
  mkdirSync(app, { recursive: true });
  await assert.rejects(stage({ ...opts, app }), /no built screens in .*build-app\.mjs.*--no-app/s);
  const r = await stage({ ...opts, app: null });
  assert.equal(r.app, 0);
  assert.equal(existsSync(join(opts.out, 'web/app/dist/main-ABCD1234.js')), false, 'and an earlier stage\'s are gone');
});

test('the Asyncify build is staged beside the JSPI one, and a JSPI build in its place is refused', async () => {
  const asyncify = join(tmp, 'build-web-asyncify');
  mkdirSync(asyncify, { recursive: true });
  writeFileSync(join(asyncify, 'cm0102_recomp.js'), '// asyncify glue '.repeat(500));
  writeFileSync(join(asyncify, 'cm0102_recomp.wasm'), Buffer.concat([Buffer.from([0, 0x61, 0x73, 0x6d]), Buffer.alloc(12000)]));
  writeFileSync(join(asyncify, 'CMakeCache.txt'), 'CM0102_WEB_SUSPEND:STRING=jspi\n');
  await assert.rejects(stage({ ...opts, asyncify }), /holds a jspi build, not an Asyncify one/);
  writeFileSync(join(asyncify, 'CMakeCache.txt'), 'CM0102_WEB_SUSPEND:STRING=asyncify\n');
  const r = await stage({ ...opts, asyncify });
  assert.equal(r.asyncify, true);
  const o = opts.out;
  assert.ok(existsSync(join(o, 'build-web-asyncify/cm0102_recomp.wasm.br')), 'brotli, as the other engine');
  assert.match(readFileSync(join(o, 'build-web-asyncify/CMakeCache.txt'), 'utf8'), /STRING=asyncify/);
  assert.match(readFileSync(join(o, 'build-web/CMakeCache.txt'), 'utf8'), /STRING=jspi/, 'the main build stays the JSPI one');
  // A stage without it again: its files leave the folder, the folder stays.
  const again = await stage(opts);
  assert.equal(again.asyncify, false);
  assert.equal(existsSync(join(o, 'build-web-asyncify/cm0102_recomp.wasm')), false);
  assert.ok(existsSync(join(o, 'build-web-asyncify/.keep')));
});

test('the stage refuses to go without the Asyncify engine unless told: Safari and iPads before 27 could not play', async () => {
  await assert.rejects(stage({ ...opts, jspiOnly: false, asyncify: join(tmp, 'no-such-build') }), /no Asyncify engine in .*--jspi-only/s);
});

// The source code of the version served (/source): the commit of the files staged, never one that they differ from.
test('the image names the commit it was staged from, and no commit when the files differ from it', async () => {
  const repo = join(tmp, 'commit-repo'), git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: repo, encoding: 'utf8' }).trim();
  mkdirSync(repo);
  git('init', '-q'); writeFileSync(join(repo, 'a'), 'one'); git('add', 'a'); git('commit', '-qm', 'one');
  const head = git('rev-parse', 'HEAD');
  git('config', 'status.showUntrackedFiles', 'no');         // somebody's own setting hides nothing
  writeFileSync(join(repo, 'new'), 'not in git');
  assert.equal(commitOf(repo), null, 'a new file nobody added (review C391)');
  writeFileSync(join(repo, '.git/info/exclude'), 'new\n');  // the stage folder and builds: ignored, no part of the source
  assert.equal(commitOf(repo), head);
  writeFileSync(join(repo, 'a'), 'changed');
  assert.equal(commitOf(repo), null, 'a changed file');
  assert.match(sourceProblem(repo), /^ M a$/m, 'and says which');
  assert.equal(commitOf(join(tmp, 'game')), null, 'no git');
  assert.match(sourceProblem(join(tmp, 'game')), /no git/);
  git('checkout', '-q', 'a');
  assert.equal(sourceProblem(repo), null);
  await stage({ ...opts, commit: head });
  assert.equal(readFileSync(join(opts.out, 'web/commit.txt'), 'utf8'), `${head}\n`);
  await stage({ ...opts, commit: null });
  assert.equal(existsSync(join(opts.out, 'web/commit.txt')), false, 'an earlier stage\'s commit goes');
  assert.match(readFileSync(join(opts.out, 'Dockerfile'), 'utf8'), /^COPY LICENSE \/app\/LICENSE$/m);
});

test('the stage refuses a game file that is not the clean file, and a missing engine', async () => {
  const staff = join(opts.game, 'Data', 'staff.dat');
  const good = readFileSync(staff);
  const bad = Buffer.from(good);
  bad[0] ^= 0xff;                                          // the same size, another file
  writeFileSync(staff, bad);
  await assert.rejects(stage(opts), /not the clean files.*Data\/staff\.dat/);
  writeFileSync(staff, good);
  rmSync(join(opts.build, 'cm0102_recomp.wasm'));
  await assert.rejects(stage(opts), /engine is not built/);
});

test('the stage names the folder problem: no folder, or the files one level deeper', async () => {
  await assert.rejects(stage({ ...opts, game: join(tmp, 'nowhere') }), /nowhere does not exist/);
  await assert.rejects(stage({ ...opts, game: tmp }), (err) => err.message.includes(`but ${join(tmp, 'game')} has`));
});

// The server's dependencies (stageDeps): installed on the host into deps/node_modules for the image (linux x64), so the
// image build needs no network; again only when the lock changes; the musl build dropped. A stand-in npm writes what npm
// ci would, and notes its arguments.
test('the dependencies: npm ci for linux x64 on the host, into deps/, again only when the lock changes', () => {
  const web = join(tmp, 'deps-web'), out = join(tmp, 'deps-stage'), calls = join(tmp, 'npm-calls.txt');
  mkdirSync(web, { recursive: true });
  writeFileSync(join(web, 'package.json'), '{"dependencies":{"@napi-rs/canvas":"1.1.1"}}');
  writeFileSync(join(web, 'package-lock.json'), '{"packages":{"node_modules/@napi-rs/canvas":{}}}');
  const fake = join(tmp, 'fake-npm.mjs');
  writeFileSync(fake, `import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
appendFileSync(${JSON.stringify(calls)}, process.argv.slice(2).join(' ') + '\\n');
for (const p of ['canvas', 'canvas-linux-x64-gnu', 'canvas-linux-x64-musl']) { mkdirSync('node_modules/@napi-rs/' + p, { recursive: true }); writeFileSync('node_modules/@napi-rs/' + p + '/package.json', '{}'); }
`);
  const npm = [process.execPath, fake];
  assert.deepEqual(stageDeps(out, { npm, web }), { installed: true });
  assert.match(readFileSync(calls, 'utf8'), /^ci --omit=dev --no-audit --no-fund --ignore-scripts --os=linux --cpu=x64$/m, 'the image\'s platform, the lock\'s versions');
  assert.ok(existsSync(join(out, 'deps/node_modules/@napi-rs/canvas-linux-x64-gnu/package.json')));
  assert.equal(existsSync(join(out, 'deps/node_modules/@napi-rs/canvas-linux-x64-musl')), false, 'the musl build dropped');
  assert.deepEqual(stageDeps(out, { npm, web }), { installed: false }, 'the same lock: nothing to do');
  assert.equal(readFileSync(calls, 'utf8').trim().split('\n').length, 1);
  writeFileSync(join(web, 'package-lock.json'), '{"packages":{"node_modules/@napi-rs/canvas":{"v":2}}}');
  assert.deepEqual(stageDeps(out, { npm, web }), { installed: true }, 'a new lock: installed again');
  // A host whose npm took no linux build: refused, rather than an image without the year card's drawing.
  const bad = join(tmp, 'bad-npm.mjs');
  writeFileSync(bad, "import { mkdirSync } from 'node:fs'; mkdirSync('node_modules/@napi-rs/canvas-darwin-arm64', { recursive: true });\n");
  writeFileSync(join(web, 'package-lock.json'), '{"packages":{"node_modules/@napi-rs/canvas":{"v":3}}}');
  assert.throws(() => stageDeps(out, { npm: [process.execPath, bad], web }), /no linux-x64-gnu build/);
});

// --no-deps into a stage folder that had dependencies: the old ones go (the image would carry the native canvas module and
// the year card's preview would stay on), the empty folder is there for the COPY, and the next normal stage installs again.
test('--no-deps removes the dependencies of an earlier stage; a later normal stage installs again', async () => {
  const fake = join(tmp, 'fake-npm-stage.mjs');
  writeFileSync(fake, `import { mkdirSync, writeFileSync } from 'node:fs';
for (const p of ['canvas', 'canvas-linux-x64-gnu']) { mkdirSync('node_modules/@napi-rs/' + p, { recursive: true }); writeFileSync('node_modules/@napi-rs/' + p + '/package.json', '{}'); }
`);
  // An earlier test took the engine's file away to see the refusal: put it back.
  writeFileSync(join(opts.build, 'cm0102_recomp.wasm'), Buffer.concat([Buffer.from([0, 0x61, 0x73, 0x6d]), Buffer.alloc(8000)]));
  const o = { ...opts, out: join(tmp, 'stage-nodeps'), deps: undefined, npm: [process.execPath, fake] };
  assert.equal((await stage(o)).deps.installed, true);
  const deps = join(o.out, 'deps'), canvas = join(deps, 'node_modules/@napi-rs/canvas');
  assert.ok(existsSync(canvas) && existsSync(join(deps, '.lock-sha256')), 'installed by the normal stage');
  const r = await stage({ ...o, deps: false });
  assert.equal(r.deps.skipped, true);
  assert.equal(existsSync(canvas), false, 'the old native module is gone');
  assert.equal(existsSync(join(deps, '.lock-sha256')), false, 'and its stamp');
  assert.equal(existsSync(join(deps, 'package.json')), false, 'and the rest of the old deps folder');
  assert.ok(existsSync(join(deps, 'node_modules')), 'the empty folder stays for the Dockerfile COPY');
  assert.equal((await stage(o)).deps.installed, true, 'a normal stage after it installs again');
  assert.ok(existsSync(canvas));
});

test('stageDeps runs npm ci with --ignore-scripts (nothing of a package runs on the staging machine)', () => {
  const web = join(tmp, 'ign-web'), out = join(tmp, 'ign-stage'), calls = join(tmp, 'ign-calls.txt');
  mkdirSync(web, { recursive: true });
  writeFileSync(join(web, 'package.json'), '{}');
  writeFileSync(join(web, 'package-lock.json'), '{"packages":{}}');
  const fake = join(tmp, 'ign-npm.mjs');
  writeFileSync(fake, `import { appendFileSync } from 'node:fs'; appendFileSync(${JSON.stringify(calls)}, process.argv.slice(2).join(' '));`);
  stageDeps(out, { npm: [process.execPath, fake], web });
  assert.match(readFileSync(calls, 'utf8'), /--ignore-scripts/);
});

test('the Dockerfile copies the staged dependencies and runs no npm (no network in the image build)', () => {
  const docker = readFileSync(join(opts.out, 'Dockerfile'), 'utf8');
  assert.match(docker, /^COPY deps\/node_modules\/ \/app\/node_modules\/$/m);
  assert.doesNotMatch(docker, /^RUN .*npm/m);
  assert.ok(docker.indexOf('COPY deps/node_modules/') < docker.indexOf('COPY web/'), 'its own layer, before the page');
  assert.ok(existsSync(join(opts.out, 'deps/node_modules')), 'without dependencies (--no-deps) the folder is there, empty, for the COPY');
});
