// submenu.js: what of an open menu of the game is under a finger; touch.js: a tap on an item with a submenu is no click.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pointerAt, submenuAt } from '../submenu.js';

// A Display with menus as the game keeps them: area: { owner, open, first, rows }, a row: { at: [x1, y1, x2, y2], popup, action, flags }.
function game({ mode = 1, areas }) {
  const memory = { buffer: new ArrayBuffer(0xe00000) }, v = new DataView(memory.buffer), D = 0xc00000;
  const u = (a, n) => v.setUint32(a, n, true), s = (a, n) => v.setInt16(a, n, true);
  u(0xb74c4c, D); u(D, mode); s(D + 0x12f4f6, areas.length);
  let n = 0;
  areas.forEach(({ owner = 0, open = 1, first = 0, page = 30, rows }, i) => {
    const a = D + i * 0xbf1;
    s(D + 0x12e9a2 + 2 * i, i); u(a + 0xbed, open); s(a + 0x212, owner); s(a + 0xb7a, first); s(a + 0xb78, rows.length); v.setUint8(a + 0xbb0, page);
    rows.forEach(({ at, popup = -1, action = 0, flags = 2 }, k) => {
      const w = D + 0xba95e + n * 0x18c;
      s(a + 0x216 + 2 * k, n++); u(w + 8, action); u(w + 0xc, flags); at.forEach((p, j) => u(w + 0x10 + 4 * j, p)); u(w + 0x24, k); s(w + 0x7c, popup);
    });
  });
  return memory;
}
const parent = { at: [100, 100, 200, 119], popup: 1 }, item = { at: [100, 121, 200, 140], action: 8 };
const menu = { rows: [parent, item] };

test('an item with a submenu, to its last pixel; not the item under it, nor beside the menu', () => {
  const m = game({ areas: [menu] });
  for (const [x, y] of [[150, 110], [100, 100], [200, 119]]) assert.equal(submenuAt({ x, y }, m), true, `${x} ${y}`);
  for (const [x, y] of [[150, 120], [150, 130], [99, 110], [201, 110]]) assert.equal(submenuAt({ x, y }, m), false, `${x} ${y}`);
});

test('no menu open, a closed menu, or a button of the screen that opens a menu: a click as ever', () => {
  assert.equal(submenuAt({ x: 150, y: 110 }, game({ mode: 0, areas: [menu] })), false);
  assert.equal(submenuAt({ x: 150, y: 110 }, game({ areas: [{ ...menu, open: 0 }] })), false);
  assert.equal(submenuAt({ x: 150, y: 110 }, game({ areas: [{ ...menu, owner: -1 }] })), false);
});

test('where two menus overlap the later one counts, as in the game (0x560ea1)', () => {
  assert.equal(submenuAt({ x: 150, y: 110 }, game({ areas: [menu, { rows: [{ at: [90, 90, 210, 130] }] }] })), false);
  assert.equal(submenuAt({ x: 150, y: 130 }, game({ areas: [menu, { rows: [{ at: [90, 90, 210, 130], popup: 2 }] }] })), true);
});

test('rows out of view, a label, and an item that also does something itself are not for it', () => {
  assert.equal(submenuAt({ x: 150, y: 110 }, game({ areas: [{ first: 1, rows: [parent, item] }] })), false);
  assert.equal(submenuAt({ x: 150, y: 130 }, game({ areas: [{ page: 1, rows: [item, { ...item, popup: 1, action: 0 }] }] })), false);
  assert.equal(submenuAt({ x: 150, y: 110 }, game({ areas: [{ rows: [{ ...parent, flags: 1 }] }] })), false);
  assert.equal(submenuAt({ x: 150, y: 110 }, game({ areas: [{ rows: [{ ...parent, action: 5 }] }] })), false);
});

test('no engine, an engine let go, or a memory with nothing to believe: a click as ever', () => {
  assert.equal(submenuAt({ x: 150, y: 110 }), false);
  assert.equal(submenuAt({ x: 150, y: 110 }, { buffer: new ArrayBuffer(8) }), false);
  assert.equal(submenuAt({ x: 150, y: 110 }, { buffer: new ArrayBuffer(0xe00000) }), false);
  assert.equal(submenuAt(null, game({ areas: [menu] })), false);
});

test("the game's pointer of a place on the page: SDL's whole pixels, so the item found is the item the game has", () => {
  const canvas = { clientWidth: 592, clientHeight: 370, getBoundingClientRect: () => ({ left: 98.5, top: 20, width: 592, height: 370 }) }, picture = { w: 1280, h: 800 };
  assert.deepEqual(pointerAt(canvas, picture, 98.5, 20), { x: 0, y: 0 });
  assert.deepEqual(pointerAt(canvas, picture, 180.9, 121.9), { x: 177, y: 218 });          // 121 - 20 = 101 pixels, times 800 / 370
  // Zoomed 2.3 times (touch.js's pinch): SDL's window is the canvas unzoomed, and its place there is a whole pixel first.
  const zoomed = { clientWidth: 592, clientHeight: 370, getBoundingClientRect: () => ({ left: -114.9, top: -131.7, width: 1361.6, height: 851 }) };
  assert.deepEqual(pointerAt(zoomed, picture, 200, 100), { x: 294, y: 216 });              // 314 -> 136 of 592, 231 -> 100 of 370
  assert.equal(pointerAt({ getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) }, picture, 1, 1), null);
});
