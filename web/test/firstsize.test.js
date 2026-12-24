// The Database size of a first start by the kind of device (firstsize.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FIRST_SIZE, deviceKind, firstSize } from '../firstsize.js';

const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36';
const PIXEL = 'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36';
const TABLET = 'Mozilla/5.0 (Linux; Android 16; SM-X910) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36';

test('the kind of device: a phone, a tablet, a computer, a weak computer', () => {
  assert.equal(deviceKind({ ua: PIXEL, memory: 8 }), 'phone');
  assert.equal(deviceKind({ ua: TABLET, memory: 8 }), 'phone');
  assert.equal(deviceKind({ ua: MAC, apple: 'iPad' }), 'phone');
  assert.equal(deviceKind({ ua: 'x', apple: 'iPhone', refused: true }), 'phone');
  assert.equal(deviceKind({ ua: MAC }), 'computer');                 // Safari and Firefox do not tell the memory
  assert.equal(deviceKind({ ua: WINDOWS, memory: 8 }), 'computer');
  assert.equal(deviceKind({ ua: WINDOWS, memory: 4 }), 'weak');
  assert.equal(deviceKind({ ua: WINDOWS, memory: 32, refused: true }), 'weak');
});

test('the size is the one value of its kind, and Normal for each of them', () => {
  assert.deepEqual(FIRST_SIZE, { computer: 'normal', phone: 'normal', weak: 'normal' });   // a change: Help's sentence too
  const sizes = { computer: 'maximum', phone: 'normal', weak: 'minimum' };
  assert.equal(firstSize({ ua: WINDOWS, memory: 8 }, sizes), 'maximum');
  assert.equal(firstSize({ ua: PIXEL }, sizes), 'normal');
  assert.equal(firstSize({ ua: WINDOWS, memory: 2 }, sizes), 'minimum');
});

test('the engine knows each size by its name', () => {
  const c = readFileSync(new URL('../../src/recomp_rt/win/first_database.c', import.meta.url), 'utf8');
  for (const size of ['minimum', 'normal', 'maximum']) assert.ok(c.includes(`!strcmp(v, "${size}")`), size);
});
