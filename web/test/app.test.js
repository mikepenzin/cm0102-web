// Tests of the Angular screens' source and build script, which need no build and no Angular (web/README.md, "Angular
// screens"): the page's modules they import, the pinned versions, web/build-app.mjs, and how the server names and serves
// the built files. The tests of the build's output are web/test/app-build.mjs. Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildApp, nodeFits } from '../build-app.mjs';
import { MOVED, movedFiles } from '../appfiles.mjs';
import { appIn, createApp } from '../server.mjs';
import { budgetOf, screensIn, sizesOf } from './app-size.mjs';

const WEB = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(WEB, 'app');
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const sources = (dir = join(APP, 'src')) => readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts')).map((f) => join(dir, f));

// The modules a script names: import … from '…', import '…', export … from '…' and import('…'). Not import type … from '…',
// of which nothing is left in the built file.
const importsOf = (code) => [...code.replace(/^import type [^;]*;/gm, '').matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)(['"])([^'"\n]+)\1/g)].map((m) => m[2]);

// Every module the page has loaded by itself once loader.js runs: its static imports, and theirs.
function pageGraph() {
  const seen = new Set(), todo = ['loader.js'];
  while (todo.length) {
    const f = todo.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    const code = readFileSync(join(WEB, f), 'utf8');
    for (const m of code.matchAll(/^(?:import|export)\s[^;]*?\bfrom\s*['"]\.\/([\w.-]+)['"]|^import\s*['"]\.\/([\w.-]+)['"]/gm)) todo.push(m[1] ?? m[2]);
  }
  return seen;
}

test('the imports are found in every form', () => {
  assert.deepEqual(importsOf(`import { a } from '/a.js';\nimport type { T } from '/t.js';\nimport * as b from "/b.js"; import '/c.js'; export { d } from '/d.js';
    const e = import('/e.js'); import {\n  f,\n} from '/f.js';`), ['/a.js', '/b.js', '/c.js', '/d.js', '/e.js', '/f.js']);
});

// One copy of each module of the page, with its state (the language, the account): a screen imports it by its address,
// the build leaves the import alone, and loader.js has loaded it by then, so an old tab cannot mix two releases.
test('a page module a screen imports is one loader.js has loaded, and the build leaves it out', () => {
  const external = new Set(json(join(APP, 'angular.json')).projects.app.architect.build.options.externalDependencies);
  const graph = pageGraph(), used = new Set();
  assert.ok(graph.size > 50 && graph.has('i18n.js'), `loader.js's imports: ${graph.size}`);
  for (const file of sources()) {
    for (const name of importsOf(readFileSync(file, 'utf8'))) {
      if (!name.startsWith('/')) {
        assert.doesNotMatch(name, /^(\.\.\/)+[\w-]+\.js$/, `${file}: ${name}: a module of the page is imported by its address, /name.js`);
        continue;
      }
      used.add(name);
      assert.ok(external.has(name), `${file}: ${name} is not in externalDependencies of web/app/angular.json: the build would put a second copy into the screens`);
      assert.ok(graph.has(name.slice(1)), `${file}: ${name} is not among the modules loader.js imports: it would be fetched when the screen opens, maybe of another release`);
      assert.notEqual(name, '/loader.js', `${file}: loader.js runs the page: it is never imported`);
    }
  }
  assert.deepEqual([...external].filter((n) => !used.has(n)), [], 'no address in externalDependencies that no screen imports');
});

test('a screen takes its words from texts.ts: from /i18n.js itself they would stay in the old language', () => {
  const direct = sources().filter((f) => importsOf(readFileSync(f, 'utf8')).includes('/i18n.js'));
  assert.deepEqual(direct.map((f) => f.slice(APP.length)), ['/src/texts.ts']);
});

test('exact versions, and no zone.js (it wraps every timer and promise of the page, the engine\'s too)', () => {
  const pkg = json(join(APP, 'package.json')), all = { ...pkg.dependencies, ...pkg.devDependencies };
  for (const [name, v] of Object.entries(all)) assert.match(v, /^\d+\.\d+\.\d+$/, `${name} ${v}`);
  const lock = json(join(APP, 'package-lock.json')).packages;
  assert.deepEqual({ ...lock[''].dependencies, ...lock[''].devDependencies }, all, 'package-lock.json goes with package.json');
  assert.equal(lock['node_modules/zone.js'], undefined);
});

test('the real build has no sample screen: only the configuration for the checks swaps it in, and writes elsewhere', () => {
  const build = json(join(APP, 'angular.json')).projects.app.architect.build;
  for (const f of ['screens.ts', 'extra.ts', 'main.ts']) assert.doesNotMatch(readFileSync(join(APP, 'src', f), 'utf8'), /import\([^)]*sample/, f);
  assert.deepEqual(build.configurations.check.fileReplacements, [{ replace: 'src/extra.ts', with: 'src/extra.check.ts' }]);
  assert.equal(build.options.fileReplacements, undefined);
  assert.equal(build.options.outputPath.base, 'dist');
  assert.equal(build.configurations.check.outputPath.base, 'dist-check');
  assert.equal(build.defaultConfiguration, undefined, 'ng build alone is the build of the site');
});

// ---- web/build-app.mjs ----

test('the Node.js Angular takes', () => {
  for (const [v, fits] of [['22.22.2', false], ['22.22.3', true], ['22.30.0', true], ['23.11.0', false], ['24.14.9', false], ['24.15.0', true],
    ['25.9.0', false], ['26.0.0', true], ['27.1.0', true], ['20.19.0', false]]) assert.equal(nodeFits(v), fits, v);
  assert.equal(json(join(APP, 'package.json')).engines.node, '^22.22.3 || ^24.15.0 || >=26.0.0', 'the same rule');
});

// A stand-in of npm and ng: npm makes node_modules, ng writes a build. Each notes its call.
function standIn() {
  const dir = mkdtempSync(join(tmpdir(), 'cm0102-build-app-')), calls = [], envs = [];
  writeFileSync(join(dir, 'package-lock.json'), '{"v":1}');
  writeFileSync(join(dir, 'angular.json'), '{}');
  const run = (cmd, args, env) => {
    calls.push([cmd, ...args].join(' ')); envs.push(env);
    if (args.includes('ci')) mkdirSync(join(dir, 'node_modules'), { recursive: true });
    else {
      const out = join(dir, args.includes('check') ? 'dist-check' : 'dist');
      mkdirSync(out, { recursive: true });
      writeFileSync(join(out, 'main-ABCD1234.js'), 'x');
    }
  };
  return { dir, calls, envs, run };
}

test('build-app installs only when the lock changed, runs no package script, and builds what was asked', () => {
  const { dir, calls, run } = standIn();
  try {
    buildApp({ dir, run, log: () => {} });
    assert.equal(calls.length, 2);
    assert.match(calls[0], /^npm ci .*--ignore-scripts/);
    assert.match(calls[1], /ng(\.js)? build --define \S+$/);
    buildApp({ dir, run, log: () => {}, check: true });
    assert.equal(calls.length, 3, 'the same lock: nothing installed');
    assert.match(calls[2], /build --define \S+ --configuration check$/);
    writeFileSync(join(dir, 'package-lock.json'), '{"v":2}');
    buildApp({ dir, run, log: () => {} });
    assert.equal(calls.length, 5, 'another lock: installed again');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('build-app says what is wrong: the Node.js, an install that broke off, a build without its entry', () => {
  const { dir, calls, run } = standIn();
  try {
    assert.throws(() => buildApp({ dir, run, log: () => {}, node: '22.4.0' }), /Node\.js 22\.4\.0.*22\.22\.3.*--no-app/s);
    assert.equal(calls.length, 0);
    assert.throws(() => buildApp({ dir, log: () => {}, run: () => { throw new Error('npm: no connection'); } }), /no connection/);
    buildApp({ dir, run, log: () => {} });
    assert.match(calls[0], / ci /, 'a broken install is not taken for one');
    assert.throws(() => buildApp({ dir, log: () => {}, run: () => rmSync(join(dir, 'dist'), { recursive: true, force: true }) }), /no main-\*\.js/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// Angular's build joins small files in a last step, after it named the entry (review C301): what decides that step must be
// in the entry's text, or one name could stand for two files that browsers keep for a year.
test('the build itself is in the entry, so another build gives it another name; the machine\'s own settings do not count', () => {
  const { dir, calls, envs, run } = standIn(), was = process.env.NG_BUILD_OPTIMIZE_CHUNKS;
  process.env.NG_BUILD_OPTIMIZE_CHUNKS = '0';
  const built = () => { buildApp({ dir, run, log: () => {} }); return /--define (CM_BUILD='[0-9a-f]{12}')/.exec(calls.at(-1))?.[1]; };
  try {
    const one = built();
    assert.ok(one, calls.at(-1));
    assert.equal(built(), one, 'the same build, the same text');
    writeFileSync(join(dir, 'package-lock.json'), '{"v":2}');
    const two = built();
    assert.notEqual(two, one, 'another Angular');
    writeFileSync(join(dir, 'angular.json'), '{"optimization":false}');
    assert.notEqual(built(), two, 'other settings');
    for (const env of envs) assert.deepEqual(Object.keys(env).filter((k) => /^NG_/.test(k)), ['NG_CLI_ANALYTICS']);
  } finally {
    if (was === undefined) delete process.env.NG_BUILD_OPTIMIZE_CHUNKS; else process.env.NG_BUILD_OPTIMIZE_CHUNKS = was;
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---- The server ----

async function site(appDir) {
  const tmp = mkdtempSync(join(tmpdir(), 'cm0102-app-'));
  const gameDir = join(tmp, 'game'), buildDir = join(tmp, 'build');
  mkdirSync(gameDir); mkdirSync(buildDir);
  writeFileSync(join(tmp, 'manifest.tsv'), '');
  const server = createApp({ gameDir, buildDir, manifestPath: join(tmp, 'manifest.tsv'), releaseCacheMs: 0, appDir: appDir === undefined ? join(tmp, 'app') : appDir });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { tmp, app: join(tmp, 'app'), base: `http://127.0.0.1:${server.address().port}`,
    close: () => { server.close(); server.closeAllConnections(); rmSync(tmp, { recursive: true, force: true }); } };
}
const info = async (base) => (await fetch(`${base}/files.json`)).json();

test('not built: the server runs, files.json says so, and /app/ has nothing', async () => {
  const s = await site();
  try {
    const f = await info(s.base);
    assert.equal(f.app, null);
    assert.deepEqual(f.appFiles, []);
    const r = await fetch(`${s.base}/app/main-ABCD1234.js`);
    assert.equal(r.status, 404);
    assert.equal(r.headers.get('cache-control'), 'no-cache');
  } finally { s.close(); }
});

test('built: files.json names the entry and the files, each served for good; nothing else of the folder is', async () => {
  const s = await site();
  try {
    const before = await info(s.base);
    mkdirSync(s.app);
    writeFileSync(join(s.app, 'main-ABCD1234.js'), 'export const openScreen = 1;');
    writeFileSync(join(s.app, 'chunk-EFGH5678.js'), 'export {};');
    writeFileSync(join(s.app, 'browser-stats.json'), '{}');
    writeFileSync(join(s.app, '3rdpartylicenses.txt'), 'MIT');
    const f = await info(s.base);                       // read again at each files.json: no restart
    assert.equal(f.app, '/app/main-ABCD1234.js');
    assert.deepEqual(f.appFiles, ['/app/chunk-EFGH5678.js', '/app/main-ABCD1234.js']);
    assert.equal(f.shell.some((u) => u.startsWith('/app/')), false, 'not in shell: that is copied before the game runs');
    assert.notEqual(f.release, before.release, 'a build with a screen is another release');
    assert.equal(f.play, before.play, 'online games go on');
    for (const u of f.appFiles) {
      const r = await fetch(s.base + u);
      assert.equal(r.status, 200, u);
      assert.match(r.headers.get('content-type'), /^text\/javascript/);
      assert.match(r.headers.get('cache-control'), /immutable/);
    }
    const lic = await fetch(`${s.base}/app/3rdpartylicenses.txt`);
    assert.equal(await lic.text(), 'MIT');
    assert.equal(lic.headers.get('cache-control'), 'no-cache', 'its name does not change with its contents');
    for (const u of ['/app/browser-stats.json', '/app/', '/app/main-OLD.js', '/app/..%2fpackage.json']) {
      const r = await fetch(s.base + u);
      assert.equal(r.status, 404, u);
      assert.equal(r.headers.get('cache-control'), 'no-cache', u);
    }
    assert.equal((await fetch(`${s.base}/app/%2e%2e/package.json`)).status, 404);
  } finally { s.close(); }
});

test('the files of a moved window (appfiles.mjs): the entry, its own file and what they import, not another screen\'s', () => {
  const dir = mkdtempSync(join(tmpdir(), 'cm0102-moved-'));
  try {
    const code = { 'main-AAAAAAAA.js': 'import"./chunk-BBBBBBBB.js";const s={a:()=>import("./a-CCCCCCCC.js"),b:()=>import("./b-DDDDDDDD.js")}', 'chunk-BBBBBBBB.js': '',
      'a-CCCCCCCC.js': 'import"./part-EEEEEEEE.js"', 'part-EEEEEEEE.js': '', 'b-DDDDDDDD.js': 'import"./chunk-BBBBBBBB.js"' };
    for (const [f, c] of Object.entries(code)) writeFileSync(join(dir, f), c);
    const app = appIn(dir);
    assert.deepEqual(movedFiles(app, ['a']), ['a-CCCCCCCC.js', 'chunk-BBBBBBBB.js', 'main-AAAAAAAA.js', 'part-EEEEEEEE.js']);
    assert.deepEqual(movedFiles(app, ['b']), ['b-DDDDDDDD.js', 'chunk-BBBBBBBB.js', 'main-AAAAAAAA.js']);
    assert.deepEqual(movedFiles(app, []), []);
    assert.deepEqual(movedFiles(app, ['gone']), [], 'and no error for every visitor');
    assert.deepEqual(movedFiles(appIn(null), ['a']), []);
  } finally { rmSync(dir, { recursive: true }); }
  const screens = screensIn(readFileSync(join(APP, 'src/screens.ts'), 'utf8'));
  assert.deepEqual(MOVED.filter((name) => !screens.includes(name)), [], 'each is a screen there is');
  // A screen the page never had as a plain window: a new one is added here, one that moved goes into MOVED.
  const NEW = ['careers', 'hub-planner-tab', 'hub-progress', 'install', 'leagues', 'poll'];
  assert.deepEqual(screens.filter((name) => !NEW.includes(name)).sort(), [...MOVED].sort(), 'and each window that moved is in it');
});

test('a release: other file names are another one, the same names are the same one, whatever their time', async () => {
  const s = await site();
  try {
    mkdirSync(s.app);
    writeFileSync(join(s.app, 'main-ABCD1234.js'), 'x');
    const one = (await info(s.base)).release;
    rmSync(join(s.app, 'main-ABCD1234.js'));
    await new Promise((r) => setTimeout(r, 15));
    writeFileSync(join(s.app, 'main-ABCD1234.js'), 'x');
    assert.equal((await info(s.base)).release, one);
    writeFileSync(join(s.app, 'diary-ABCD1234.js'), 'x');
    assert.notEqual((await info(s.base)).release, one);
    assert.equal((await (await fetch(`${s.base}/version.json`)).json()).release, (await info(s.base)).release);
  } finally { s.close(); }
});

test('two entries in the folder (ng build --watch leaves the old one): the newer', async () => {
  const { utimesSync } = await import('node:fs');
  const dir = mkdtempSync(join(tmpdir(), 'cm0102-app-two-'));
  try {
    writeFileSync(join(dir, 'main-ZZZZZZZZ.js'), 'old');
    writeFileSync(join(dir, 'main-AAAAAAAA.js'), 'new');
    utimesSync(join(dir, 'main-ZZZZZZZZ.js'), new Date(1e12), new Date(1e12));
    assert.equal(appIn(dir).main, 'main-AAAAAAAA.js');
    assert.equal(appIn(join(dir, 'nowhere')).main, null);
    assert.equal(appIn(null).main, null);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('nothing of web/app is tracked that a build makes', () => {
  const ignored = readFileSync(join(WEB, '..', '.gitignore'), 'utf8').split('\n');
  for (const p of ['web/app/node_modules/', 'web/app/.angular/', 'web/app/dist/', 'web/app/dist-check/']) assert.ok(ignored.includes(p), p);
  assert.ok(existsSync(join(APP, '.npmrc')));
});

// ---- The budget (web/test/app-size.mjs). ----

test('the size of a screen: what its first opening fetches, what is shared, what is its own', () => {
  const kb = { 'main-AAAAAAA1.js': 1, 'angular.js': 60, 'tabs.js': 20, 'a-AAAAAAA1.js': 5, 'a-part.js': 3, 'a-rare.js': 40, 'b-AAAAAAA1.js': 30 };
  const code = {
    'main-AAAAAAA1.js': 'import{x as y}from"./angular.js";const s={a:()=>import("./a-AAAAAAA1.js"),b:()=>import(`./b-AAAAAAA1.js`)}',
    'angular.js': 'import*as i from"/i18n.js";', 'tabs.js': 'import"./angular.js";', 'a-part.js': '', 'a-rare.js': 'import"./angular.js"',
    'a-AAAAAAA1.js': 'import{a}from"./angular.js";import{b}from"./tabs.js";import{c}from"./a-part.js";const r=()=>import("./a-rare.js")',
    'b-AAAAAAA1.js': 'import{b}from"./tabs.js";"from \'./nowhere.js\'"',
  };
  const two = sizesOf(code, 'main-AAAAAAA1.js', (f) => kb[f]);
  assert.deepEqual(two, { shared: 81, screens: [{ name: 'a', first: 89, own: 8 }, { name: 'b', first: 111, own: 30 }] });
  assert.deepEqual(budgetOf(two).filter(([, n, limit]) => n > limit), [["b's own files", 30, 25]]);
  assert.deepEqual(budgetOf(two, { b: 6 }).filter(([, n, limit]) => n > limit), [], 'b takes the place of a plain screen of 6 kB');
  // The tabs of one window (hub-…): what only they use together is theirs, each with all of it; what another window uses too is shared.
  const hub = Object.fromEntries(Object.entries({ ...code, 'main-AAAAAAA1.js': code['main-AAAAAAA1.js'].replace('./a-', './hub-a-').replace('./b-', './hub-b-') }).map(([f, c]) => [f.replace(/^([ab])-A/, 'hub-$1-A'), c]));
  assert.deepEqual(sizesOf(hub, 'main-AAAAAAA1.js', (f) => kb[f.replace('hub-', '')]), { shared: 61, screens: [{ name: 'hub-a', first: 89, own: 28 }, { name: 'hub-b', first: 111, own: 50 }] });
  const three = { ...hub, 'main-AAAAAAA1.js': `${hub['main-AAAAAAA1.js']};import("./c-AAAAAAA1.js")`, 'c-AAAAAAA1.js': 'import"./tabs.js"' };
  assert.equal(sizesOf(three, 'main-AAAAAAA1.js', (f) => kb[f.replace('hub-', '')] ?? 0).shared, 81);
  // The table of screens in a file that main imports (review C309), and a screen that is not in the build.
  const moved = { ...code, 'main-AAAAAAA1.js': 'import"./angular.js"', 'angular.js': `${code['angular.js'] ?? ''};${code['main-AAAAAAA1.js'].replace(/import"[^"]*";?/g, '')}` };
  assert.deepEqual(sizesOf(moved, 'main-AAAAAAA1.js', (f) => kb[f]).screens.map((s) => s.name), ['a', 'b']);
  assert.throws(() => sizesOf(code, 'main-AAAAAAA1.js', (f) => kb[f], ['a', 'b', 'diary']), /not found in the build: diary/);
  assert.deepEqual(screensIn("  sample: () => import('./sample/sample').then((m) => m.Sample),\n  'a-b': () => import(\"./a-b\")"), ['sample', 'a-b']);
  // One screen: only its first opening counts.
  code['main-AAAAAAA1.js'] = 'import"./angular.js";import("./a-AAAAAAA1.js")';
  assert.deepEqual(budgetOf(sizesOf(code, 'main-AAAAAAA1.js', (f) => kb[f])), [['the first opening of a', 89, 125]]);
});
