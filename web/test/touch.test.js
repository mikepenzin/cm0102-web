// touch.js without a browser: the two-finger start when both fingers arrive in ONE touchstart (Firefox on iPhone
// reports them so), and still when they come one after the other.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const handlers = {};
globalThis.window = globalThis;
globalThis.addEventListener = (type, fn) => { handlers[type] = fn; };
globalThis.document = { addEventListener() {}, createElement: () => ({ style: {}, addEventListener() {}, remove() {} }) };
globalThis.MouseEvent = class { constructor(type, o) { this.type = type; Object.assign(this, o); } };
globalThis.WheelEvent = class { constructor(type, o) { this.type = type; Object.assign(this, o); } };
globalThis.navigator ??= {};

const { mountTouch } = await import('../touch.js');

function setup({ opensSubmenu, ours, takes } = {}) {
  const sent = [], props = {}, buttons = [];
  const canvas = {
    dispatchEvent: (e) => { sent.push(e.type); if (e.type === 'mousedown') buttons.push(e.button); },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 640, height: 400 }),
    style: { setProperty: (k, v) => { props[k] = v; } },
    classList: { add() {}, remove() {} },
  };
  mountTouch({ canvas, stage: { getBoundingClientRect: () => ({ left: 0, top: 0 }) }, zoom: () => true, opensSubmenu, ours, takes });
  const T = (id, x, y) => ({ identifier: id, clientX: x, clientY: y, target: canvas });
  const fire = (type, touches, changed, target = canvas) => handlers[type]({ type, target, touches, changedTouches: changed,
    preventDefault() {}, stopImmediatePropagation() {} });
  return { sent, buttons, props, T, fire, scale: () => Number(props['--zs'] ?? 1) };
}

test('both fingers in one touchstart, then a spread change over PINCH_PX: a pinch zooms', () => {
  const { T, fire, scale, sent } = setup();
  const a = T(1, 300, 200), b = T(2, 340, 200);
  fire('touchstart', [a, b], [a, b]);
  for (let i = 1; i <= 6; i++) { const m = [T(1, 300 - 20 * i, 200), T(2, 340 + 20 * i, 200)]; fire('touchmove', m, m); }
  assert.ok(scale() > 1, `scale ${scale()}`);
  assert.deepEqual(sent.filter((t) => t !== 'mousemove'), [], 'the game gets nothing');
  fire('touchend', [], [a, b]);
});

test('both fingers in one touchstart, moving together: the wheel, as with two starts', () => {
  const { T, fire, scale, sent } = setup();
  const a = T(1, 300, 200), b = T(2, 400, 200);
  fire('touchstart', [a, b], [a, b]);
  for (let i = 1; i <= 6; i++) { const m = [T(1, 300, 200 + 20 * i), T(2, 400, 200 + 20 * i)]; fire('touchmove', m, m); }
  assert.equal(scale(), 1);
  assert.equal(sent.filter((t) => t === 'wheel').length, 3);
  fire('touchend', [], [a, b]);
});

test('two touchstarts one after the other still pinch (as before)', () => {
  const { T, fire, scale } = setup();
  const a = T(1, 300, 200), b = T(2, 340, 200);
  fire('touchstart', [a], [a]);
  fire('touchstart', [a, b], [b]);
  for (let i = 1; i <= 6; i++) { const m = [T(1, 300 - 20 * i, 200), T(2, 340 + 20 * i, 200)]; fire('touchmove', m, m); }
  assert.ok(scale() > 1);
  fire('touchend', [], [a, b]);
});

test('one finger: a tap is still a click', () => {
  const { T, fire, sent } = setup();
  const a = T(1, 300, 200);
  fire('touchstart', [a], [a]);
  fire('touchend', [], [a]);
  assert.ok(sent.includes('mousedown'));
});

test('a thumb resting off the game, then a tap on it: the left click, not the two-finger right click (C84)', () => {
  const { T, fire, sent, buttons } = setup();
  const thumb = { identifier: 9, clientX: 20, clientY: 20, target: {} };
  const a = T(1, 300, 200);
  fire('touchstart', [thumb, a], [a]);
  fire('touchend', [thumb], [a]);
  const down = sent.filter((t) => t === 'mousedown');
  assert.deepEqual(buttons, [0]);
  assert.equal(down.length, 1);
  assert.ok(!sent.includes('wheel'));
});

// A thumb resting off the game (the bar, the letterbox): its events go to its own target, not the canvas.
const other = {};
const thumbOf = () => ({ identifier: 9, clientX: 20, clientY: 20, target: other });

test('a thumb resting off the game: the second and third taps on the game still click', () => {
  const { T, fire, buttons } = setup();
  const thumb = thumbOf();
  fire('touchstart', [thumb], [thumb], other);
  for (let i = 0; i < 3; i++) {
    const a = T(1 + i, 300, 200);
    fire('touchstart', [thumb, a], [a]);
    fire('touchend', [thumb], [a]);
  }
  assert.deepEqual(buttons, [0, 0, 0]);
});

test('a thumb lifted while a finger is down on the game: that tap still clicks', () => {
  const { T, fire, buttons } = setup();
  const thumb = thumbOf(), a = T(1, 300, 200);
  fire('touchstart', [thumb], [thumb], other);
  fire('touchstart', [thumb, a], [a]);
  fire('touchend', [a], [thumb], other);              // the thumb lifts first
  fire('touchend', [], [a]);
  assert.deepEqual(buttons, [0]);
});

test('a finger on the game plus a resting thumb is one finger: a drag is a drag, no wheel, no pinch', () => {
  const { T, fire, sent, buttons, scale } = setup();
  const thumb = thumbOf(), a = T(1, 300, 200);
  fire('touchstart', [thumb], [thumb], other);
  fire('touchstart', [thumb, a], [a]);
  for (let i = 1; i <= 5; i++) {
    fire('touchmove', [thumb, T(1, 300, 200 + 30 * i)], [T(1, 300, 200 + 30 * i)]);
    fire('touchmove', [thumbOf(), T(1, 300, 200 + 30 * i)], [thumbOf()], other);   // the thumb's own move
  }
  fire('touchend', [thumb], [T(1, 300, 350)]);
  assert.deepEqual(buttons, [0]);
  assert.ok(!sent.includes('wheel'));
  assert.equal(scale(), 1);
});

test('a long press with a thumb resting: still the right button', async () => {
  const { T, fire, buttons } = setup();
  const thumb = thumbOf(), a = T(1, 300, 200);
  fire('touchstart', [thumb], [thumb], other);
  fire('touchstart', [thumb, a], [a]);
  await new Promise((r) => setTimeout(r, 520));
  fire('touchend', [thumb], [a]);
  assert.deepEqual(buttons, [2]);
});

test('two fingers on the game and a resting thumb: the pinch and the two-finger tap work', () => {
  let r = setup();
  const thumb = thumbOf();
  const a = r.T(1, 300, 200), b = r.T(2, 340, 200);
  r.fire('touchstart', [thumb], [thumb], other);
  r.fire('touchstart', [thumb, a], [a]);
  r.fire('touchstart', [thumb, a, b], [b]);
  for (let i = 1; i <= 6; i++) { const m = [r.T(1, 300 - 20 * i, 200), r.T(2, 340 + 20 * i, 200)]; r.fire('touchmove', [thumb, ...m], m); }
  assert.ok(r.scale() > 1);
  r = setup();
  const c = r.T(1, 300, 200), d = r.T(2, 340, 200);
  r.fire('touchstart', [thumb], [thumb], other);
  r.fire('touchstart', [thumb, c], [c]);
  r.fire('touchstart', [thumb, c, d], [d]);
  r.fire('touchend', [thumb, c], [d]);
  r.fire('touchend', [thumb], [c]);
  assert.deepEqual(r.buttons, [2]);
});

test('a tap on an item of a menu that has a submenu: the pointer rests there and no button is pressed', () => {
  const asked = [], { T, fire, sent } = setup({ opensSubmenu: (x, y) => { asked.push([x, y]); return true; } });
  fire('touchstart', [T(1, 300, 200)], [T(1, 300, 200)]);
  fire('touchend', [], [T(1, 300, 200)]);
  assert.deepEqual(asked, [[300, 200]], 'asked once, at the lift');
  assert.ok(sent.length && sent.every((t) => t === 'mousemove'), sent.join());
});

test('a tap on any other item is the click it was, sent at the lift with no wait', () => {
  const { T, fire, sent } = setup({ opensSubmenu: () => false });
  fire('touchstart', [T(1, 300, 200)], [T(1, 300, 200)]);
  fire('touchend', [], [T(1, 300, 200)]);
  assert.deepEqual(sent, ['mousemove', 'mousemove', 'mousedown']);
});

test('a long press and a two-finger tap on such an item are the right button, as before', async () => {
  const { T, fire, buttons } = setup({ opensSubmenu: () => true });
  fire('touchstart', [T(1, 300, 200)], [T(1, 300, 200)]);
  await new Promise((r) => setTimeout(r, 500));
  fire('touchend', [], [T(1, 300, 200)]);
  const two = [T(2, 300, 200), T(3, 340, 200)];
  fire('touchstart', two, two);
  fire('touchend', [], two);
  assert.deepEqual(buttons, [2, 2]);
});

// The 2D match (matchview.js) lies over the game: a touch that begins on it is its own until the last finger lifts.
const pitch = () => { const taken = []; return { taken, ours: (x) => x >= 300, takes: (x, y) => { taken.push([x, y]); return x >= 300; } }; };
test('a long press on the 2D match: the game gets nothing, no ring, no large view', async () => {
  const p = pitch(), { T, fire, sent } = setup(p);
  fire('touchstart', [T(1, 320, 200)], [T(1, 320, 200)]);
  await new Promise((r) => setTimeout(r, 520));
  fire('touchend', [], [T(1, 320, 200)]);
  assert.deepEqual(sent, []);
  assert.deepEqual(p.taken, [], 'a long press is not a tap');
});

test('a drag off the 2D match is not the game\'s; a drag onto it stays the game\'s, with its release', async () => {
  const off = setup(pitch());
  off.fire('touchstart', [off.T(1, 320, 200)], [off.T(1, 320, 200)]);
  for (const x of [280, 200, 100]) off.fire('touchmove', [off.T(1, x, 200)], [off.T(1, x, 200)]);
  off.fire('touchend', [], [off.T(1, 100, 200)]);
  await new Promise((r) => setTimeout(r, 150));
  assert.deepEqual(off.sent, []);
  const p = pitch(), on = setup(p);
  on.fire('touchstart', [on.T(1, 100, 200)], [on.T(1, 100, 200)]);
  for (const x of [200, 280, 400]) on.fire('touchmove', [on.T(1, x, 200)], [on.T(1, x, 200)]);
  on.fire('touchend', [], [on.T(1, 400, 200)]);
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(on.sent.filter((t) => t === 'mousedown').length, 1);
  assert.equal(on.sent.filter((t) => t === 'mouseup').length, 1);
  assert.deepEqual(p.taken, []);
});

test('two fingers on the 2D match: a pinch zooms the picture, no wheel and no right click reach the game', () => {
  let r = setup(pitch());
  const two = [r.T(1, 350, 200), r.T(2, 390, 200)];
  r.fire('touchstart', two, two);
  for (let i = 1; i <= 6; i++) { const m = [r.T(1, 350 - 20 * i, 200), r.T(2, 390 + 20 * i, 200)]; r.fire('touchmove', m, m); }
  r.fire('touchend', [], two);
  assert.ok(r.scale() > 1, 'the pinch stays');
  assert.deepEqual(r.sent, []);
  r = setup(pitch());
  r.fire('touchstart', two, two);
  for (let i = 1; i <= 6; i++) { const m = [r.T(1, 350, 200 + 20 * i), r.T(2, 390, 200 + 20 * i)]; r.fire('touchmove', m, m); }
  r.fire('touchend', [], two);
  r.fire('touchstart', two, two);
  r.fire('touchend', [], two);
  assert.deepEqual(r.sent, []);
});

test('a tap on the 2D match is its own, and the next touch beside it is the game\'s again', () => {
  const p = pitch(), { T, fire, sent, buttons } = setup(p);
  fire('touchstart', [T(1, 320, 200)], [T(1, 320, 200)]);
  fire('touchend', [], [T(1, 320, 200)]);
  assert.deepEqual([sent, p.taken], [[], [[320, 200]]]);
  fire('touchstart', [T(2, 100, 200)], [T(2, 100, 200)]);
  fire('touchend', [], [T(2, 100, 200)]);
  assert.deepEqual(buttons, [0]);
});
