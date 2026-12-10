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

function setup() {
  const sent = [], props = {}, buttons = [];
  const canvas = {
    dispatchEvent: (e) => { sent.push(e.type); if (e.type === 'mousedown') buttons.push(e.button); },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 640, height: 400 }),
    style: { setProperty: (k, v) => { props[k] = v; } },
    classList: { add() {}, remove() {} },
  };
  mountTouch({ canvas, stage: { getBoundingClientRect: () => ({ left: 0, top: 0 }) }, zoom: () => true });
  const T = (id, x, y) => ({ identifier: id, clientX: x, clientY: y, target: canvas });
  const fire = (type, touches, changed) => handlers[type]({ type, target: canvas, touches, changedTouches: changed,
    preventDefault() {}, stopImmediatePropagation() {} });
  return { sent, buttons, props, T, fire, scale: () => Number(props['--zs'] ?? 1) };
}

test('both fingers in one touchstart, then a spread change over PINCH_PX: a pinch zooms', () => {
  const { T, fire, scale, sent } = setup();
  const a = T(1, 300, 200), b = T(2, 340, 200);
  fire('touchstart', [a, b], [a, b]);
  for (let i = 1; i <= 6; i++) fire('touchmove', [T(1, 300 - 20 * i, 200), T(2, 340 + 20 * i, 200)], []);
  assert.ok(scale() > 1, `scale ${scale()}`);
  assert.deepEqual(sent.filter((t) => t !== 'mousemove'), [], 'the game gets nothing');
  fire('touchend', [], [a, b]);
});

test('both fingers in one touchstart, moving together: the wheel, as with two starts', () => {
  const { T, fire, scale, sent } = setup();
  const a = T(1, 300, 200), b = T(2, 400, 200);
  fire('touchstart', [a, b], [a, b]);
  for (let i = 1; i <= 6; i++) fire('touchmove', [T(1, 300, 200 + 20 * i), T(2, 400, 200 + 20 * i)], []);
  assert.equal(scale(), 1);
  assert.equal(sent.filter((t) => t === 'wheel').length, 3);
  fire('touchend', [], [a, b]);
});

test('two touchstarts one after the other still pinch (as before)', () => {
  const { T, fire, scale } = setup();
  const a = T(1, 300, 200), b = T(2, 340, 200);
  fire('touchstart', [a], [a]);
  fire('touchstart', [a, b], [b]);
  for (let i = 1; i <= 6; i++) fire('touchmove', [T(1, 300 - 20 * i, 200), T(2, 340 + 20 * i, 200)], []);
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
