// web/deploy/server-settings.sh: the server's settings kept in the repository, by site (web/deploy/README.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { publicFilesOf } from '../server.mjs';
const DEPLOY = fileURLToPath(new URL('../deploy/', import.meta.url)), SH = join(DEPLOY, 'server-settings.sh');
const run = (...a) => spawnSync('bash', [SH, ...a], { encoding: 'utf8' });
const withFile = (text, f) => { const d = mkdtempSync(join(tmpdir(), 'cm-set-')); try { writeFileSync(join(d, 's.txt'), text); return f(join(d, 's.txt')); } finally { rmSync(d, { recursive: true }); } };

test('each site gets its own values only, as fly deploy takes them; a setting with no line gets the default', () => {
  withFile('# a remark\n\npreview CM_ASYNCIFY_READS=all\nmain CM_ASYNCIFY_READS=memory\n', (f) => {
    assert.equal(run('preview', '--file', f).stdout, '--env\nCM_ASYNCIFY_READS=all\n--env\nCM_PUBLIC_FILES=off\n');
    assert.equal(run('main', '--file', f).stdout, '--env\nCM_ASYNCIFY_READS=memory\n--env\nCM_PUBLIC_FILES=off\n');
  });
  withFile('preview CM_ASYNCIFY_READS=all\n', (f) => assert.equal(run('main', '--file', f).stdout, '--env\nCM_ASYNCIFY_READS=webkit\n--env\nCM_PUBLIC_FILES=off\n'));
});
test('a line it does not know stops the deploy, and so does a site, a file or a commit that is not there', () => {
  for (const bad of ['live CM_ASYNCIFY_READS=all', 'main CM_ASYNCIFY_READS', 'main a=1', 'main CM_ASYNCIFY_READS=1 B=2', 'main CM_KEY=$(id)', 'main CM_OTHER=1', 'preview CM_OTHER=1']) withFile(`main CM_ASYNCIFY_READS=all\n${bad}\n`, (f) => { const r = run('main', '--file', f); assert.notEqual(r.status, 0, bad); assert.equal(r.stdout, ''); });
  assert.notEqual(run('other', 'HEAD').status, 0);
  assert.notEqual(run('main', '--file', '/nowhere').status, 0);
  assert.notEqual(run('main', 'no-such-commit').status, 0);
  assert.notEqual(run('main').status, 0);
});
test('its defaults are the server\'s', () => {
  const server = /asyncifyReads: process\.env\.CM_ASYNCIFY_READS \?\? '(\w+)'/.exec(readFileSync(join(DEPLOY, '../server.mjs'), 'utf8'))[1];
  assert.match(readFileSync(SH, 'utf8'), new RegExp(`^defaults="CM_ASYNCIFY_READS=${server}$`, 'm'));
  const pub = /publicFilesOf\(process\.env\.CM_PUBLIC_FILES \?\? '(\w+)'\)/.exec(readFileSync(join(DEPLOY, '../server.mjs'), 'utf8'))[1];
  assert.match(readFileSync(SH, 'utf8'), new RegExp(`^CM_PUBLIC_FILES=${pub}"`, 'm'));
});
test('the repository\'s own values: ones the server knows', async () => {
  const known = /const ASYNCIFY_READS = \[([^\]]*)\]/.exec(readFileSync(join(DEPLOY, '../server.mjs'), 'utf8'))[1];
  for (const site of ['main', 'preview']) {
    const line = run(site, '--file', join(DEPLOY, 'server-settings.txt')).stdout.split('\n').find((l) => l.startsWith('CM_ASYNCIFY_READS='));
    assert.ok(line && known.includes(`'${line.split('=')[1]}'`), `${site}: ${line}`);
    const pub = run(site, '--file', join(DEPLOY, 'server-settings.txt')).stdout.split('\n').find((l) => l.startsWith('CM_PUBLIC_FILES=')).split('=')[1];
    assert.ok(pub === 'off' || publicFilesOf(pub, () => {}), `${site}: ${pub}`);
  }
});
test('CM_PUBLIC_FILES is a value these lines take', () => {
  withFile('preview CM_PUBLIC_FILES=files-x.t3.tigrisbucket.io_wav-rgn_100\n', (f) => assert.match(run('preview', '--file', f).stdout, /^CM_PUBLIC_FILES=files-x\.t3\.tigrisbucket\.io_wav-rgn_100$/m));
  withFile('preview CM_PUBLIC_FILES=files-x.t3.tigrisbucket.io_wav_100_admins\n', (f) => assert.match(run('preview', '--file', f).stdout, /^CM_PUBLIC_FILES=files-x\.t3\.tigrisbucket\.io_wav_100_admins$/m));
});
test('the deploy scripts themselves, with stand-ins (the -test.sh files)', () => {
  const here = fileURLToPath(new URL('.', import.meta.url));
  for (const f of readdirSync(here).filter((n) => n.endsWith('-test.sh'))) {
    const r = spawnSync('bash', [join(here, f)], { encoding: 'utf8' });
    assert.equal(r.status, 0, `${f}\n${r.stdout}\n${r.stderr}`);
    assert.doesNotMatch(r.stdout, /^FAIL/m, f);
  }
});
test('preview-image.sh hands them on to fly deploy', () => {
  const d = mkdtempSync(join(tmpdir(), 'cm-set-'));
  try {
    for (const n of ['fly', 'docker']) { writeFileSync(join(d, n), `#!/bin/sh\necho "${n} $*" >> ${d}/said\n`); chmodSync(join(d, n), 0o755); }
    execFileSync('bash', [join(DEPLOY, 'preview-image.sh'), 'deploy', join(d, 'fly'), 'app-p', 'tag1', '--env', 'A=b'], { cwd: d, env: { ...process.env, PATH: `${d}:${process.env.PATH}` } });
    assert.match(readFileSync(join(d, 'said'), 'utf8'), /^fly deploy .*--image registry\.fly\.io\/app-p:tag1 --env A=b$/m);
  } finally { rmSync(d, { recursive: true }); }
});
