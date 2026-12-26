// How a report of a sudden stop says that its page has the last note (loader.js, stats.mjs). Made-up reports only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStats } from '../stats.mjs';

test('a sudden stop from a page with the last note says so in the list (Admin tells it from a version that counts normal closes too, C581)', async () => {
  const s = createStats({ log: () => {} }), UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';
  const report = (n, log, where = 'sudden stop') => s.report({ anon: `0000000${n}-2222-4333-8444-555555555555`, message: 'sudden stop: the last visit stopped while in the game', where, log }, null, UA);
  await report(1, ['page: the last visit was last alive 0 min ago', 'page: the last note says: here']);
  await report(2, ['page: the last visit was last alive 0 min ago']);
  await report(3, ['page: the last note says: here'], 'error');
  const { reports } = await s.summary();
  assert.deepEqual(reports.map((r) => [r.id.slice(2, 10), r.noted]).sort(), [['00000001', true], ['00000002', undefined], ['00000003', undefined]]);
});
