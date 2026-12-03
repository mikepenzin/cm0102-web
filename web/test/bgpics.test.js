// Background pictures for the game (bgpics.js): the RGN file of a picture, and the pics.cfg that puts pictures in the
// game's pool (docs/superpowers/specs/2026-12-03-own-backgrounds-design.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { decodeRgn } from '../rgn.mjs';
import { coverCrop, picsCfgWith, rgnOf, screenOf, startShares } from '../bgpics.js';

test('rgnOf: the header the game reads (800x600, 565) and the pixels, read back the same', () => {
  const w = 4, h = 2, rgba = new Uint8ClampedArray(w * h * 4);
  const colours = [[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 255], [0, 0, 0], [128, 64, 32], [8, 4, 248], [200, 200, 0]];
  colours.forEach(([r, g, b], i) => rgba.set([r, g, b, 255], i * 4));
  const out = rgnOf(rgba, w, h);
  assert.equal(out.length, 48 + w * h * 2);
  const dv = new DataView(out.buffer);
  assert.deepEqual([0, 1, 2, 7, 8, 9, 10].map((k) => dv.getUint32(k * 4, true)), [w, h, w * h * 2, 16, 0xf800, 0x7e0, 0x1f]);
  const back = decodeRgn(out);
  assert.equal(back.w, w); assert.equal(back.h, h);
  colours.forEach(([r, g, b], i) => {
    const got = back.rgb.subarray(i * 3, i * 3 + 3);
    assert.ok(Math.abs(got[0] - r) <= 8 && Math.abs(got[1] - g) <= 4 && Math.abs(got[2] - b) <= 8, `pixel ${i}: ${[...got]} for ${[r, g, b]}`);
  });
});

test('rgnOf: the same header fields as a picture of the game, where one is at hand', () => {
  const game = process.env.CM_GAME_DIR && `${process.env.CM_GAME_DIR}/Pictures/214525.RGN`;
  if (!game || !existsSync(game)) return;
  const orig = new Uint8Array(readFileSync(game));
  const ours = rgnOf(new Uint8ClampedArray(800 * 600 * 4), 800, 600);
  assert.deepEqual([...ours.subarray(0, 48)], [...orig.subarray(0, 48)]);
});

test('screenOf: the picture size of each display mode', () => {
  assert.deepEqual(screenOf('classic'), { w: 800, h: 600 });
  assert.deepEqual(screenOf('widescreen'), { w: 1280, h: 800 });
});

test('coverCrop: the middle of the picture in the screen\'s shape', () => {
  assert.deepEqual(coverCrop(1600, 1200, 800, 600), { sx: 0, sy: 0, sw: 1600, sh: 1200 });
  assert.deepEqual(coverCrop(2000, 1000, 800, 600), { sx: 333, sy: 0, sw: 1333, sh: 1000 }, 'too wide: the sides go');
  assert.deepEqual(coverCrop(1000, 2000, 1280, 800), { sx: 0, sy: 687, sw: 1000, sh: 625 }, 'too tall: the top and bottom go');
});

const GAME_CFG = '# NOTE: All definitions must match database long names exactly\r\n\r\n[CLUBS]\r\n\r\n[NATIONS]\r\n'
  + 'England: boro3.rgn, boro5.rgn, holywell03.RGN\r\n\r\n[COMPS]\r\n\r\n[TRAINING]\r\nMisc: training1.rgn, training2.rgn\r\n\r\n'
  + '[TROPHY]\r\nMisc: trophy1.rgn\r\n';

test('picsCfgWith: the pool becomes the given pictures; the other sections stay; LF ends, so no name loses its file', () => {
  const out = picsCfgWith(GAME_CFG, ['bg01.rgn', 'bg02.rgn']);
  assert.ok(!out.includes('\r'), 'LF only: a CR would stay on the last name of a line and its file would not open');
  assert.match(out, /\[NATIONS\]\nEngland: bg01\.rgn, bg02\.rgn\n/);
  assert.ok(!/boro3/.test(out), 'the game\'s pool is replaced');
  assert.match(out, /\[TRAINING\]\nMisc: training1\.rgn, training2\.rgn\n/);
  assert.match(out, /\[TROPHY\]\nMisc: trophy1\.rgn\n/);
});

test('picsCfgWith: the game\'s pool kept and the pictures added (mine and the game\'s)', () => {
  const out = picsCfgWith(GAME_CFG, ['bg01.rgn'], { keepGame: true });
  assert.match(out, /\[NATIONS\]\nEngland: boro3\.rgn, boro5\.rgn, holywell03\.RGN, bg01\.rgn\n/);
});

test('picsCfgWith: a pics.cfg with no NATIONS line gets one', () => {
  assert.match(picsCfgWith('[TROPHY]\nMisc: trophy1.rgn\n', ['bg01.rgn']), /\[NATIONS\]\nEngland: bg01\.rgn\n/);
  assert.equal(picsCfgWith(GAME_CFG, []), GAME_CFG.replace(/\r/g, ''), 'no pictures: the game\'s, with LF ends');
});

test('startShares: my pictures and a set share the places at a start, half each; what one lacks the other fills', () => {
  assert.deepEqual(startShares(12, 20, 12), [6, 6], '12 own pictures leave the set its half');
  assert.deepEqual(startShares(3, 20, 12), [3, 9]);
  assert.deepEqual(startShares(12, 2, 12), [10, 2]);
  assert.deepEqual(startShares(12, 0, 12), [12, 0], 'my pictures only');
  assert.deepEqual(startShares(0, 30, 12), [0, 12], 'a set only');
  assert.deepEqual(startShares(2, 1, 12), [2, 1]);
  assert.deepEqual(startShares(7, 7, 11), [6, 5], 'an odd number of places: the extra one is mine');
});
