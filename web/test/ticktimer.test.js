// The engine's short sleeps in view (web/ui.js, tickTimer; docs/research/idle-memory-growth.md): they wait on one
// repeating timer, so a game that sleeps 240 times a second makes no timer of its own at each sleep.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tickTimer } from '../ui.js';

// A clock and an interval the test moves by hand.
function fakeClock() {
  const c = { t: 0, made: 0, cleared: 0, fn: null, every: null,
    set(f, ms) { c.made++; c.fn = f; c.every = ms; return c.made; },
    clear() { c.cleared++; c.fn = null; },
    async tick(n = 1) { for (let k = 0; k < n; k++) { c.t += c.every; c.fn?.(); await null; await null; } } };
  return c;
}

test('a thousand sleeps: one timer made, each sleep ending at the first tick after its time', async () => {
  const c = fakeClock();
  const sleep = tickTimer({ set: c.set, clear: c.clear, now: () => c.t });
  assert.equal(c.made, 0, 'no timer before the first sleep');
  let woke = 0;
  for (let k = 0; k < 1000; k++) {
    const p = sleep(1).then(() => { woke++; });
    await c.tick();
    await p;
  }
  assert.equal(woke, 1000);
  assert.equal(c.made, 1, 'one repeating timer for all of them');
  assert.equal(c.every, 4);
});

test('a sleep waits for its time: 0 and 1 ms end at the next tick, 10 ms at the third', async () => {
  const c = fakeClock();
  const sleep = tickTimer({ set: c.set, clear: c.clear, now: () => c.t });
  const order = [];
  sleep(10).then(() => order.push(10)); sleep(0).then(() => order.push(0)); sleep(1).then(() => order.push(1));
  await c.tick();
  assert.deepEqual(order, [0, 1]);
  await c.tick();
  assert.deepEqual(order, [0, 1]);
  await c.tick();
  assert.deepEqual(order, [0, 1, 10]);
});

test('no sleep for a second: the timer stops, and the next sleep starts it again', async () => {
  const c = fakeClock();
  const sleep = tickTimer({ set: c.set, clear: c.clear, now: () => c.t, restAfter: 250 });
  const first = sleep(0);
  await c.tick(); await first;
  await c.tick(249);
  assert.equal(c.cleared, 0, 'still running just under a second');
  await c.tick();
  assert.equal(c.cleared, 1);
  let woke = false;
  sleep(0).then(() => { woke = true; });
  assert.equal(c.made, 2);
  await c.tick();
  assert.ok(woke);
});
