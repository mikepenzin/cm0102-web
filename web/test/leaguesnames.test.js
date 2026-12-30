// The modules of "add leagues to a career" name nothing that is not there. Their merge needs whole saves, which are not in git, so no unit test runs all of it: a name lost
// in a change showed only after minutes in the browser (24 December 2026). TypeScript reads them for it; web/app has it after its
// install (node web/build-app.mjs), so CI runs this in its Angular job.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const web = fileURLToPath(new URL('../', import.meta.url)), tsc = `${web}app/node_modules/typescript/bin/tsc`;
test('no unknown name in the modules of Add leagues', { skip: !existsSync(tsc) && 'web/app is not installed' }, () => {
  const files = readdirSync(web).filter((f) => /^(addleagues|leagues)\w*\.js$/.test(f) && f !== 'leaguesworker.js');
  assert.ok(files.includes('leaguesmerge.js'));
  const r = spawnSync(process.execPath, [tsc, '--noEmit', '--allowJs', '--checkJs', '--skipLibCheck', '--target', 'esnext', '--module', 'esnext', '--moduleResolution', 'bundler', ...files], { cwd: web, encoding: 'utf8' });
  assert.doesNotMatch(r.stdout, /^error TS/m, 'TypeScript itself did not run');
  assert.deepEqual(r.stdout.split('\n').filter((l) => /^(addleagues|leagues).*error TS(2304|2552|18004|2305|2724):/.test(l)), []);
});
