// screencast-writer.mjs (the 4K recorder's frame writer): bounded queue, one frame per 1/30 s, loud failures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Writable } from 'node:stream';
import { spawn } from 'node:child_process';
import { createFrameWriter, exited } from './screencast-writer.mjs';

const FRAME = Buffer.alloc(1000, 7);
// An encoder that takes `ms` per frame (a Writable with a small queue); `stats` has the most it ever queued.
function slow(ms, hwm = 4000) {
  const stats = { frames: 0, maxQueued: 0 };
  const w = new Writable({ highWaterMark: hwm, write(chunk, enc, cb) { stats.frames++; setTimeout(cb, ms); } });
  const orig = w.write.bind(w);
  w.write = (c, ...a) => { const r = orig(c, ...a); stats.maxQueued = Math.max(stats.maxQueued, w.writableLength); return r; };
  return { w, stats };
}
const clock = () => { const c = { t: 0, now: () => c.t }; return c; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('a slow encoder: the queue stays bounded, and the film has one frame per 1/30 s once it drains', async () => {
  const { w, stats } = slow(10);                               // ~100 frames/s: slower than nothing, faster than 30 fps
  const c = clock(), fw = createFrameWriter({ stream: w, now: c.now });
  fw.setFrame(FRAME);
  // A burst: 3 s of the clock passes between two ticks, so 90 frames fall due at once.
  c.t = 3000; fw.tick();
  assert.ok(stats.maxQueued <= 4000 + FRAME.length, `queued ${stats.maxQueued} bytes, over the queue's limit`);
  assert.ok(fw.written < 90, 'not every repeat was queued at once');
  c.t = 4000;
  await fw.finish();
  assert.equal(stats.frames, 120, 'frames == elapsed seconds x 30');
  assert.ok(stats.maxQueued <= 4000 + FRAME.length);
});

test('the encoder cannot keep up beyond the cap: finish() rejects with a clear error, memory stays bounded', async () => {
  const { w, stats } = slow(1000);                             // 1 frame/s
  const c = clock(), fw = createFrameWriter({ stream: w, now: c.now, maxLagFrames: 60 });
  fw.setFrame(FRAME);
  for (c.t = 0; c.t <= 5000; c.t += 15) fw.tick();             // 5 s of the clock: 150 frames due, ~5 written
  assert.ok(fw.error, 'failed');
  assert.match(fw.error.message, /cannot keep up.*behind the clock/);
  assert.ok(stats.maxQueued <= 4000 + FRAME.length);
  await assert.rejects(fw.finish(), /cannot keep up/);
});

test('an early exit of the encoder (error on stdin, non-zero exit) rejects finish()', async () => {
  let fail;
  const done = new Promise((_, rej) => { fail = rej; });
  const w = new Writable({ write(c, e, cb) { cb(); } });
  const c = clock(), fw = createFrameWriter({ stream: w, done, now: c.now });
  fw.setFrame(FRAME); c.t = 100; fw.tick();
  fail(new Error('ffmpeg exited with code 1'));
  await sleep(5);
  await assert.rejects(fw.finish(), /code 1/);
  // an 'error' on the stream alone (EPIPE)
  const w2 = new Writable({ write(c, e, cb) { cb(); } }), fw2 = createFrameWriter({ stream: w2, now: c.now });
  w2.destroy(Object.assign(new Error('write EPIPE'), { code: 'EPIPE' }));
  await sleep(5);
  await assert.rejects(fw2.finish(), /EPIPE/);
  // exits with 0 before the end of the film
  const w3 = new Writable({ write(c, e, cb) { cb(); } }), fw3 = createFrameWriter({ stream: w3, done: Promise.resolve(), now: c.now });
  await sleep(5);
  await assert.rejects(fw3.finish(), /exited before/);
});

test('a real child process that exits early (exit 3) fails; one that reads everything succeeds', async () => {
  const bad = spawn('sh', ['-c', 'exit 3'], { stdio: ['pipe', 'ignore', 'ignore'] });
  const c = clock(), fw = createFrameWriter({ stream: bad.stdin, done: exited(bad, 'sh'), now: c.now });
  fw.setFrame(FRAME);
  for (c.t = 0; c.t < 500; c.t += 15) { fw.tick(); await sleep(2); }
  await assert.rejects(fw.finish(), /sh exited with code 3|EPIPE/);

  const good = spawn('sh', ['-c', 'cat > /dev/null'], { stdio: ['pipe', 'ignore', 'ignore'] });
  const c2 = clock(), fw2 = createFrameWriter({ stream: good.stdin, done: exited(good, 'sh'), now: c2.now });
  fw2.setFrame(FRAME); c2.t = 1000; fw2.tick();
  await fw2.finish();
  assert.equal(fw2.written, 30);
});

test('C210: an encoder that stops reading while finish() waits still fails on the cap, it does not hang', { timeout: 5000 }, async () => {
  const w = new Writable({ highWaterMark: 2000, write() { /* never calls back: ffmpeg is alive but reads nothing */ } });
  let ahead = 0;
  const fast = () => Date.now() * 10 + ahead;                  // the clock runs 10x, so the 30-frame cap is passed in ~100 ms
  const fw = createFrameWriter({ stream: w, now: fast, maxLagFrames: 30 });
  fw.setFrame(FRAME);
  await sleep(10); fw.tick();                                  // a few frames due: two are written, the queue is full
  assert.ok(!fw.error && fw.written < 5);
  ahead = 300;                                                 // 9 more frames are due, under the cap: finish() has to wait
  await assert.rejects(fw.finish(), /cannot keep up/);   // finish() waits for a drain that never comes
});

// Caught up with the clock, finish() closes the encoder's input and waits for it: that wait has a limit too (an encoder that
// stops reading then, or never exits, used to hang the stop for good; with no live ffmpeg it was a cancelled test).
for (const [what, done] of [['never takes its last frames', null], ['never exits', new Promise(() => {})]]) {
  test(`C210: caught up, an encoder that ${what} fails the closing, it does not hang`, { timeout: 5000 }, async () => {
    const w = new Writable({ highWaterMark: 2000, write(c, e, cb) { if (done) cb(); } });
    const c = clock(), fw = createFrameWriter({ stream: w, done, now: c.now, closeMs: 100 });
    fw.setFrame(FRAME); c.t = 70; fw.tick();                   // 2 frames due, 2 written
    await assert.rejects(fw.finish(), /did not finish within/);
  });
}
