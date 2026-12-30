// The server's image holds SERVER_FILES and PAGE_FILES only (deploy/stage.mjs): a module that a server file imports and
// neither list names works here and stops the deployed server at its start.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGE_FILES, SERVER_FILES } from '../server.mjs';

function unlisted(files, lists) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..'), listed = new Set(lists), missing = [];
  for (const name of files.filter((x) => /\.m?js$/.test(x))) {
    const text = readFileSync(join(root, name), 'utf8');
    for (const [, spec] of text.matchAll(/(?:^import\s[^;]*?from\s*|^import\s*|\bimport\()\s*['"](\.[^'"]+)['"]/gm)) {
      const file = normalize(join(dirname(name), spec));
      if (existsSync(join(root, file)) && !listed.has(file)) missing.push(`${name} imports ${file}`);
    }
  }
  return missing;
}

test('every module a server file imports goes into the image', () => {
  assert.deepEqual(unlisted(SERVER_FILES, [...SERVER_FILES, ...PAGE_FILES]), []);
});

test('every module a page file imports is served: without it the page does not start', () => {
  assert.deepEqual(unlisted(PAGE_FILES, PAGE_FILES), []);
});
