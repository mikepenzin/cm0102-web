// web/deploy/server-settings.sh: the server's settings kept in the repository, by site (web/deploy/README.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const DEPLOY = fileURLToPath(new URL('../deploy/', import.meta.url)), SH = join(DEPLOY, 'server-settings.sh');
const run = (...a) => spawnSync('bash', [SH, ...a], { encoding: 'utf8' });
const withFile = (text, f) => { const d = mkdtempSync(join(tmpdir(), 'cm-set-')); try { writeFileSync(join(d, 's.txt'), text); return f(join(d, 's.txt')); } finally { rmSync(d, { recursive: true }); } };

test('each site gets its own values only, as fly deploy takes them', () => withFile('# a remark\n\npreview A_B=all\nmain A_B=webkit\nmain C=1\n', (f) => {
  assert.equal(run('preview', f).stdout, '--env\nA_B=all\n');
  assert.equal(run('main', f).stdout, '--env\nA_B=webkit\n--env\nC=1\n');
}));
test('a line it does not know stops the deploy, and so does a site or a file that is not there', () => {
  for (const bad of ['live A=1', 'main A', 'main a=1', 'main A=1 B=2', 'main CM_KEY=$(id)']) withFile(`main X=1\n${bad}\n`, (f) => { const r = run('main', f); assert.notEqual(r.status, 0, bad); assert.equal(r.stdout, ''); });
  assert.notEqual(run('other').status, 0);
  assert.notEqual(run('main', '/nowhere').status, 0);
});
test('the repository\'s own values: ones the server knows', async () => {
  const known = /const ASYNCIFY_READS = \[([^\]]*)\]/.exec(readFileSync(join(DEPLOY, '../server.mjs'), 'utf8'))[1];
  for (const site of ['main', 'preview']) {
    const line = run(site).stdout.split('\n').find((l) => l.startsWith('CM_ASYNCIFY_READS='));
    assert.ok(line && known.includes(`'${line.split('=')[1]}'`), `${site}: ${line}`);
  }
});
test('every deploy of cloud-deploy.sh passes them, but the way back', () => {
  const sh = readFileSync(join(DEPLOY, 'cloud-deploy.sh'), 'utf8');
  const deploys = sh.split('\n').filter((l) => /("\$fly" deploy|preview-image\.sh" deploy) /.test(l));
  assert.equal(deploys.length, 4);
  assert.equal(deploys.filter((l) => l.includes('"${settings[@]}"')).length, 3);
});
test('preview-image.sh hands them on to fly deploy', () => {
  const d = mkdtempSync(join(tmpdir(), 'cm-set-'));
  try {
    for (const n of ['fly', 'docker']) { writeFileSync(join(d, n), `#!/bin/sh\necho "${n} $*" >> ${d}/said\n`); chmodSync(join(d, n), 0o755); }
    execFileSync('bash', [join(DEPLOY, 'preview-image.sh'), 'deploy', join(d, 'fly'), 'app-p', 'tag1', '--env', 'A=b'], { cwd: d, env: { ...process.env, PATH: `${d}:${process.env.PATH}` } });
    assert.match(readFileSync(join(d, 'said'), 'utf8'), /^fly deploy .*--image registry\.fly\.io\/app-p:tag1 --env A=b$/m);
  } finally { rmSync(d, { recursive: true }); }
});
