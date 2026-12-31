// The game's picture when its canvas can no longer give a 2D context (drawing.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { twoCanvases } from '../drawing.js';

// A canvas as browsers have it: the first kind of context it gives is the only one. gives: the kinds the browser can make.
function canvasOf(gives = ['webgl', '2d']) {
  let had = null;
  const put = [], c = { width: 300, height: 150, style: {}, put, after(x) { c.next = x; }, setAttribute() {},
    getContext(type) { if (!gives.includes(type) || (had && had !== type)) return null; had = type; return { type, createImageData: (width, height) => ({ width, height }), putImageData: (...a) => put.push(a) }; } };
  return c;
}
const world = (first, second) => { const said = []; let made = 0; twoCanvases(first, { log: (l) => said.push(l), make: () => { made++; return second; } }); return { said, made: () => made }; };

test('a canvas that WebGL took and lost: the 2D picture goes on a second canvas of the same size, made once', () => {
  const first = canvasOf(), second = canvasOf(), w = world(first, second);
  assert.equal(first.getContext('webgl').type, 'webgl');
  const c = first.getContext('2d'), image = c.createImageData(344, 215);
  c.putImageData(image, 0, 0);
  assert.equal(first.next, second); assert.deepEqual([second.width, second.height], [344, 215]); assert.deepEqual(second.put, [[image, 0, 0]]);
  assert.equal(first.getContext('2d'), c); assert.equal(w.made(), 1); assert.equal(w.said.length, 1);
  c.putImageData(c.createImageData(500, 300), 0, 0);       // the player turned the phone
  assert.deepEqual([second.width, second.height], [500, 300]);
});
test('every other browser: the canvas gives its own contexts, and no second one is made', () => {
  for (const gives of [['webgl', '2d'], ['2d']]) {
    const first = canvasOf(gives), w = world(first, canvasOf());
    assert.equal(first.getContext('webgl')?.type, gives.includes('webgl') ? 'webgl' : undefined);
    if (!gives.includes('webgl')) assert.equal(first.getContext('2d').type, '2d');
    assert.equal(w.made(), 0);
  }
});
test('a browser that gives no 2D context at all: an error that the page knows, each time', () => {
  const first = canvasOf(['webgl']); world(first, canvasOf([]));
  first.getContext('webgl');
  for (let i = 0; i < 2; i++) assert.throws(() => first.getContext('2d'), (e) => e.noPicture === true);
});
