// What an error report says of the page (report.js pageInfo): size, device memory, touch, and the release the page runs,
// so a report can be matched to a build. No personal data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageInfo } from '../report.js';

test('pageInfo: size, memory, touch and the release of the page', () => {
  assert.equal(pageInfo({ width: 1200, height: 800, memory: 8, touch: true, release: '0.8.1-abc' }), '1200x800, 8 GB of memory, touch, page 0.8.1-abc');
  assert.equal(pageInfo({ width: 390, height: 700, release: '0.8.1' }), '390x700, memory not told, page 0.8.1', 'Safari tells no memory');
  assert.equal(pageInfo({ width: 390, height: 700 }), '390x700, memory not told, page not told', 'a page that did not read its release');
});
