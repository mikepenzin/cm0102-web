// The words under the list of problems of a blocked browser (blockedtext.js): a memory-only block says nothing of the
// browser's version (a TV box with Chrome 158 went hunting for newer Chrome, 11 December 2026); a JSPI block still does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MEMORY_KEY, blockedNote, memoryOnly } from '../blockedtext.js';

const memory = { key: MEMORY_KEY, vars: { size: 1856, error: 'WebAssembly.Memory.grow(): Unable to grow instance memory' } };
const jspi = { key: 'The engine needs JSPI, a WebAssembly feature that this browser lacks, and this server has no engine for other browsers. Chrome 137 or later has it, and Safari 27 (iOS and iPadOS 27, in every browser of an iPhone or iPad).' };
const english = (n) => n.key;

test('memoryOnly: every problem is the memory one', () => {
  assert.equal(memoryOnly([memory]), true);
  assert.equal(memoryOnly([jspi, memory]), false);
  assert.equal(memoryOnly([jspi]), false);
  assert.equal(memoryOnly([]), false);
});

test('a memory-only block has no Chrome 137 line; a JSPI block, and a mixed one, still have it', () => {
  const only = blockedNote([memory], null);
  assert.doesNotMatch(only.key, /Chrome 137|Safari 27/);
  assert.match(only.key, /can't give a browser page that much memory/);
  for (const problems of [[jspi], [jspi, memory]]) assert.match(blockedNote(problems, null).key, /Chrome 137/);
});

test('an iPhone or iPad keeps its own words, memory only or not', () => {
  assert.match(blockedNote([memory], 'iPhone').key, /iPhone|\{device\}/);
  assert.equal(blockedNote([memory], 'iPad').vars.device, 'iPad');
  assert.equal(blockedNote([memory], 'iPad').vars.system, 'iPadOS');
});
