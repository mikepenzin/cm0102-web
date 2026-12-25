// The words under the list of problems of a blocked browser (blockedtext.js): a memory-only block says nothing of the
// browser's version (a TV box with Chrome 158 went hunting for newer Chrome, 11 December 2026); a JSPI block still does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MEMORY_KEY, blockedNote, isComputer, memoryOnly } from '../blockedtext.js';

const memory = { key: MEMORY_KEY, vars: { size: 896, error: 'WebAssembly.Memory.grow(): Unable to grow instance memory' } };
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

const UA = {
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15',
  chromebook: 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36',
  linux: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36',
  ubuntuFirefox: 'Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:160.0) Gecko/20100101 Firefox/160.0',
};
const NOT = {
  phone: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36',
  tvBox: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36',
  tv: 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
};

test('a computer that is short of memory is told what to do, not that the game runs on a computer', () => {
  // A Windows PC of 4 GB had played for 110 minutes, was then refused the memory seven times in two minutes, and read
  // "a TV box or an older phone often can't ... The game runs on a computer" (nine reports, 22 and 23 December 2026).
  for (const [name, ua] of Object.entries(UA)) assert.equal(isComputer(ua, 0), true, name);
  for (const [name, ua] of Object.entries(NOT)) assert.equal(isComputer(ua, 5), false, name);
  assert.equal(isComputer(UA.mac, 5), false, 'an iPad that asks for the Mac\'s pages');
  assert.equal(isComputer(UA.linux, 5), false, 'a large Android tablet, or a phone with Desktop site on, asks for the pages of a computer (C546)');
  assert.equal(isComputer(UA.chromebook, 10), true, 'a Chromebook with a touch screen');
  assert.equal(isComputer(UA.windows, 10), true, 'a Windows laptop with a touch screen');
  const said = blockedNote([memory], null, true);
  assert.match(said.key, /Close other programs and browser tabs/);
  assert.match(said.key, /may have too little memory for the game: it runs on a device with more memory/);
  assert.doesNotMatch(said.key, /TV box|runs on a computer/);
  assert.match(blockedNote([jspi, memory], null, true).key, /Chrome 137/, 'a missing feature is no question of memory');
  assert.match(blockedNote([memory], null, false).key, /TV box/, 'a TV box or a phone keeps its words');
});
