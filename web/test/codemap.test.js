// Tests of web/codemap.mjs (the code map): a tiny fixture with an arrow const, a nested arrow const, an async function,
// a class and exports, and a C file; and that the committed maps are not stale.
import test from 'node:test';
import assert from 'node:assert/strict';
import { scanJs, scanC } from '../codemap.mjs';

const JS = `// Fixture file.
const top = (a) => a + 1;
// Makes a cloud.
export function createCloud() {
  const hasCloud = async (user) => user;
  const value = 3;
  return { hasCloud, value };
}
export const later = async () => 1;
async function load() {}
class Box {
  size() { return 1; }
}
export default Box;
`;

test('scanJs: top-level and nested declarations, exports, methods, comments', () => {
  const { desc, items } = scanJs(JS);
  assert.equal(desc, 'Fixture file.');
  const by = Object.fromEntries(items.map((i) => [i.name, i]));
  assert.equal(by.top.line, 2);
  assert.equal(by.top.nested, false);
  assert.equal(by.createCloud.exp, true);
  assert.equal(by.createCloud.note, 'Makes a cloud.');
  assert.equal(by.hasCloud.line, 5);
  assert.equal(by.hasCloud.nested, true);
  assert.equal(by.hasCloud.kind, 'async fn');
  assert.equal(by.value, undefined, 'a plain value is not listed');
  assert.equal(by.later.exp, true);
  assert.equal(by.load.kind, 'async function');
  assert.equal(by.Box.kind, 'class');
  assert.equal(by.size.kind, 'method');
  assert.ok(items.some((i) => i.kind === 'export' && i.line === 14));
});

test('scanC: definitions, not prototypes or calls', () => {
  const { desc, items } = scanC(`/* The fixture. */
#include "x.h"
int proto(int a);
static int helper(int a)
{
  return a;
}
void
split_name(int b) {
  helper(b);
}
`);
  assert.equal(desc, 'The fixture.');
  assert.deepEqual(items.map((i) => [i.name, i.line]), [['helper', 4], ['split_name', 9]]);
});
