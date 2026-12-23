// The server's image holds SERVER_FILES and PAGE_FILES only (deploy/stage.mjs): a module that a server file imports and
// neither list names works here and stops the deployed server at its start.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGE_FILES, SERVER_FILES } from '../server.mjs';

test('every module a server file imports goes into the image', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..'), listed = new Set([...SERVER_FILES, ...PAGE_FILES]);
  const missing = [];
  for (const name of SERVER_FILES.filter((x) => /\.m?js$/.test(x))) {
    const text = readFileSync(join(root, name), 'utf8');
    for (const [, spec] of text.matchAll(/(?:^import\s[^;]*?from\s*|^import\s*|\bimport\()\s*['"](\.[^'"]+)['"]/gm)) {
      const file = normalize(join(dirname(name), spec));
      if (existsSync(join(root, file)) && !listed.has(file)) missing.push(`${name} imports ${file}`);
    }
  }
  assert.deepEqual(missing, []);
});
