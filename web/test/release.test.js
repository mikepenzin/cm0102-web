// web/deploy/release.sh, run for real in a throwaway checkout: a bare "origin", a clone with the script, and stand-ins
// for cmake, the stage step and fly on the PATH. What it must do: deploy when HEAD is not the last commit deployed,
// skip when it is, whatever git pull brought.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '..', 'deploy', 'release.sh');

function setUp() {
  const tmp = mkdtempSync(join(tmpdir(), 'cm0102-release-'));
  const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } }).trim();
  const origin = join(tmp, 'origin.git'), repo = join(tmp, 'repo'), bin = join(tmp, 'bin'), log = join(tmp, 'fly.log');
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', origin]);
  execFileSync('git', ['clone', '-q', origin, repo]);
  mkdirSync(join(repo, 'web', 'deploy'), { recursive: true });
  copyFileSync(SCRIPT, join(repo, 'web', 'deploy', 'release.sh'));
  copyFileSync(join(dirname(SCRIPT), 'server-settings.sh'), join(repo, 'web', 'deploy', 'server-settings.sh'));
  writeFileSync(join(repo, 'web', 'deploy', 'server-settings.txt'), 'preview CM_ASYNCIFY_READS=all\nmain CM_ASYNCIFY_READS=memory\n');
  copyFileSync(join(dirname(SCRIPT), 'on-github.sh'), join(repo, 'web', 'deploy', 'on-github.sh'));
  // The stage step: makes the folder fly deploy runs in.
  writeFileSync(join(repo, 'web', 'deploy', 'stage.mjs'), "import { mkdirSync, writeFileSync } from 'node:fs'; mkdirSync(new URL('./stage', import.meta.url), { recursive: true }); writeFileSync(new URL('./stage-args', import.meta.url), process.argv.slice(2).join(' '));\n");
  writeFileSync(join(repo, 'web', 'build-app.mjs'), "if (process.env.OLD_NODE) { console.error('build-app: this is Node.js 20'); process.exit(1); }\n");
  writeFileSync(join(repo, 'README'), 'one\n');
  git(repo, 'add', '-A'); git(repo, 'commit', '-qm', 'one'); git(repo, 'push', '-q', 'origin', 'main');
  mkdirSync(join(repo, 'build-web-asyncify'));          // the second engine's build folder (not in git)
  // cmake: nothing to build. fly: notes the commit it deployed, or fails when FLY_FAIL is set.
  mkdirSync(bin);
  writeFileSync(join(bin, 'cmake'), `#!/bin/sh\necho "$*" >> "${join(tmp, 'cmake.log')}"\nexit 0\n`);
  writeFileSync(join(bin, 'fly'), `#!/bin/sh\n[ -n "$FLY_FAIL" ] && exit 1\ngit -C "${repo}" rev-parse HEAD >> "${log}"\necho "$*" >> "${join(tmp, 'fly.args')}"\n`);
  for (const f of ['cmake', 'fly']) chmodSync(join(bin, f), 0o755);
  const run = (args = [], env = {}) => spawnSync('bash', [join(repo, 'web', 'deploy', 'release.sh'), '--no-build', '--game', tmp, ...args],
    { cwd: repo, encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, ...env } });
  const deployed = () => (existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : []);
  // With the engine builds (no --no-build): the cmake lines it ran.
  const runBuild = (args = []) => spawnSync('bash', [join(repo, 'web', 'deploy', 'release.sh'), '--game', tmp, ...args],
    { cwd: repo, encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } });
  const cmakeLines = () => (existsSync(join(tmp, 'cmake.log')) ? readFileSync(join(tmp, 'cmake.log'), 'utf8').trim().split('\n') : []);
  return { tmp, repo, git, run, runBuild, cmakeLines, deployed };
}

test('release.sh: deploys a commit made in the release checkout itself, skips one already deployed', () => {
  const r = setUp();
  try {
    const first = r.run();
    assert.equal(first.status, 0, first.stderr);
    assert.deepEqual(r.deployed(), [r.git(r.repo, 'rev-parse', 'HEAD')], 'nothing deployed yet: the first run deploys');
    const again = r.run();
    assert.equal(again.status, 0, again.stderr);
    assert.equal(r.deployed().length, 1, 'HEAD already deployed: no second deploy');
    assert.match(again.stdout, /already deployed/);
    // A commit made and pushed from the release checkout: git pull brings nothing, yet HEAD is new.
    writeFileSync(join(r.repo, 'README'), 'two\n');
    r.git(r.repo, 'commit', '-qam', 'two'); r.git(r.repo, 'push', '-q', 'origin', 'main');
    const local = r.run();
    assert.equal(local.status, 0, local.stderr);
    assert.deepEqual(r.deployed().at(-1), r.git(r.repo, 'rev-parse', 'HEAD'), 'the new HEAD is deployed though git pull brought nothing');
  } finally { rmSync(r.tmp, { recursive: true, force: true }); }
});

test('release.sh: a failed deploy is not recorded, so the next run deploys again; --force deploys what is deployed', () => {
  const r = setUp();
  try {
    const failed = r.run([], { FLY_FAIL: '1' });
    assert.notEqual(failed.status, 0, 'fly failed: the script fails');
    assert.equal(r.deployed().length, 0);
    const next = r.run();
    assert.equal(next.status, 0, next.stderr);
    assert.equal(r.deployed().length, 1, 'not deployed before: deployed now');
    const forced = r.run(['--force']);
    assert.equal(forced.status, 0, forced.stderr);
    assert.equal(r.deployed().length, 2, '--force: deployed again');
  } finally { rmSync(r.tmp, { recursive: true, force: true }); }
});

test('release.sh: with no build-web-asyncify it stops before any build and deploys nothing; --jspi-only deploys', () => {
  const r = setUp();
  try {
    rmSync(join(r.repo, 'build-web-asyncify'), { recursive: true });
    const stopped = r.run();
    assert.notEqual(stopped.status, 0, 'no Asyncify build: the script stops');
    assert.match(stopped.stderr, /no build-web-asyncify/);
    assert.match(stopped.stderr, /--jspi-only/);
    assert.equal(r.deployed().length, 0, 'nothing deployed');
    const jspi = r.run(['--jspi-only']);
    assert.equal(jspi.status, 0, jspi.stderr);
    assert.equal(r.deployed().length, 1, '--jspi-only: deployed on purpose');
  } finally { rmSync(r.tmp, { recursive: true, force: true }); }
});

test('release.sh: --force builds both engines from scratch; a plain run builds only what changed', () => {
  const r = setUp();
  try {
    const plain = r.runBuild();
    assert.equal(plain.status, 0, plain.stderr);
    assert.deepEqual(r.cmakeLines(), ['--build build-web --target cm0102_recomp seasons_rules', '--build build-web-asyncify --target cm0102_recomp']);
    const forced = r.runBuild(['--force']);
    assert.equal(forced.status, 0, forced.stderr);
    assert.deepEqual(r.cmakeLines().slice(2), ['--build build-web --target cm0102_recomp seasons_rules --clean-first',
      '--build build-web-asyncify --target cm0102_recomp --clean-first']);
    assert.match(forced.stdout, /from scratch/);
    assert.equal(r.deployed().length, 2);
    const noBuild = r.run(['--force']);
    assert.equal(noBuild.status, 0, noBuild.stderr);
    assert.equal(r.cmakeLines().length, 4, '--no-build with --force: no build');
  } finally { rmSync(r.tmp, { recursive: true, force: true }); }
});

// A fix that must go out while the Angular screens cannot be built (review C300).
test('release.sh: a Node.js that cannot build the Angular screens stops it before the engines; --no-app goes on without building them', () => {
  const r = setUp();
  try {
    const old = r.run([], { OLD_NODE: '1' });
    assert.notEqual(old.status, 0);
    assert.match(old.stderr, /Node\.js 20/);
    assert.doesNotMatch(old.stdout, /== engine/);
    assert.equal(r.deployed().length, 0);
    const noApp = r.run(['--no-app'], { OLD_NODE: '1' });
    assert.equal(noApp.status, 0, noApp.stderr);
    assert.match(readFileSync(join(r.repo, 'web/deploy/stage-args'), 'utf8'), / --live-app https:\/\/cm0102\.app$/);
    assert.equal(r.deployed().length, 1);
  } finally { rmSync(r.tmp, { recursive: true, force: true }); }
});

test('cloud-deploy.sh takes --no-app too, but not with --promote, which builds nothing', () => {
  const run = (...args) => spawnSync('bash', [join(dirname(SCRIPT), 'cloud-deploy.sh'), ...args], { encoding: 'utf8' });
  const help = run('--no-app', '--help');
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /--no-app/);
  const promote = run('--promote', '--no-app');
  assert.equal(promote.status, 2);
  assert.match(promote.stderr, /--no-app/);
});

test('release.sh: gives the main site its settings of the commit, and a bad line stops before the build (review C597)', () => {
  const r = setUp();
  try {
    const file = join(r.repo, 'web', 'deploy', 'server-settings.txt'), args = () => readFileSync(join(r.tmp, 'fly.args'), 'utf8').trim().split('\n').at(-1);
    writeFileSync(file, 'main CM_ASYNCIFY_READS=all\n');            // in the folder only
    const first = r.run(['--', '--wg=false']);
    assert.equal(first.status, 0, first.stderr);
    assert.equal(args(), 'deploy --env CM_ASYNCIFY_READS=memory --wg=false');
    writeFileSync(file, 'main nonsense\n');
    r.git(r.repo, 'commit', '-qam', 'bad'); r.git(r.repo, 'push', '-q', 'origin', 'main');
    const bad = r.runBuild();
    assert.notEqual(bad.status, 0);
    assert.equal(r.deployed().length, 1);
    assert.deepEqual(r.cmakeLines(), []);
  } finally { rmSync(r.tmp, { recursive: true, force: true }); }
});

// The site links to its commit as its source code (/source): one that is not on GitHub is not deployed.
test('release.sh: a commit that is not pushed is refused, on any pushed branch it is deployed', () => {
  const r = setUp();
  try {
    writeFileSync(join(r.repo, 'README'), 'not pushed\n');
    r.git(r.repo, 'commit', '-qam', 'not pushed');
    const no = r.run();
    assert.notEqual(no.status, 0);
    assert.match(no.stderr, /no branch on GitHub holds/);
    assert.deepEqual(r.deployed(), []);
    r.git(r.repo, 'push', '-q', 'origin', 'HEAD:refs/heads/fix');
    const yes = r.run();
    assert.equal(yes.status, 0, yes.stderr);
    assert.deepEqual(r.deployed(), [r.git(r.repo, 'rev-parse', 'HEAD')]);
  } finally { rmSync(r.tmp, { recursive: true, force: true }); }
});
