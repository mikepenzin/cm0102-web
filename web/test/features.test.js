// Every key of features.js has a row in web/README.md, "Features and their checks", and the checks it names are in the
// repository (a row may name a check still on its own branch: "(branch `...`)"). So a new feature cannot land without
// a check that shows it on screen, and a check that is deleted leaves its row pointing at nothing.
// Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FEATURES } from '../features.js';

const WEB = join(dirname(fileURLToPath(import.meta.url)), '..');
const readme = readFileSync(join(WEB, 'README.md'), 'utf8');
const section = readme.split('## Features and their checks')[1]?.split('\n## ')[0] ?? '';
const rows = new Map(section.split('\n').filter((l) => /^\| `[a-z0-9-]+` \|/.test(l))
  .map((l) => [/^\| `([a-z0-9-]+)`/.exec(l)[1], l]));

test('README has the section Features and their checks', () => assert.ok(section.length > 0));

test('every key of features.js has a row, and every row a key', () => {
  const keys = FEATURES.map((f) => f.key);
  assert.deepEqual(keys.filter((k) => !rows.has(k)), [], 'keys with no row');
  assert.deepEqual([...rows.keys()].filter((k) => !keys.includes(k)), [], 'rows with no key');
});

test('every row names a check, and each check is in the repository', () => {
  for (const [key, line] of rows) {
    const cell = line.split('|').at(-2);
    const paths = [...cell.matchAll(/`((?:test|tests\/smoke)\/[\w.-]+\.(?:mjs|cjs|py))/g)].map((m) => m[1]);
    assert.ok(paths.length > 0, `${key}: no check named`);
    for (const p of paths) {
      const file = p.startsWith('test/') ? join(WEB, p) : join(WEB, '..', p);
      const onBranch = new RegExp(`${p.replace(/[.]/g, '\\.')}\` \\(branch`).test(cell);
      assert.ok(onBranch || existsSync(file), `${key}: ${p} is not in the repository`);
    }
  }
});
