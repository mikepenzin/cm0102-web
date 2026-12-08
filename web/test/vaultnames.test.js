// The vault's lines for the log (vault.js vaultNames): which saves it keeps in the browser's storage (looin4, C69).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vaultNames } from '../vault.js';

const MB = 1 << 20;
test('saves first, a data set as one line, older copies after, at most 20 lines', () => {
  const set = Array.from({ length: 20 }, (_, i) => ({ key: `/user/Databases/2025-26/file${i}.dat`, size: MB }));
  const list = [...set, { key: '/user/backups/Old.sav', size: 50 * MB }, { key: '/user/Montrose.sav', size: 77 * MB },
    { key: '/user/Leeds.sav', size: 60 * MB }];
  const lines = vaultNames(list, (n) => `${Math.round(n / MB)} MB`);
  assert.deepEqual(lines, ['Montrose.sav (77 MB)', 'Leeds.sav (60 MB)', 'Databases/2025-26: 20 files (20 MB)',
    'backups/Old.sav (50 MB)']);
});

test('more than 20: the rest counted', () => {
  const list = Array.from({ length: 25 }, (_, i) => ({ key: `/user/S${i}.sav`, size: MB }));
  const lines = vaultNames(list, () => '1 MB');
  assert.equal(lines.length, 21);
  assert.equal(lines[0], 'S0.sav (1 MB)');
  assert.equal(lines.at(-1), 'and 5 more');
});
