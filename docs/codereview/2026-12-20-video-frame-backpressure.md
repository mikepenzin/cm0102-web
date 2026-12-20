# Review: claude/video-frame-backpressure (2026-12-20 06:24 UTC)

Branch claude/video-frame-backpressure, head b6c3ba05312ec924f991d0de4081d057f9523c54, one commit on main. The files are
web/test/make-videos.mjs, plus the new screencast-writer.mjs and screencast-writer.test.js. Test tooling only. One
finding.

## C210: finish() waits forever on an encoder that stops reading without exiting; the lag cap is never checked again

- **Commit:** b6c3ba05
- **Where:** web/test/screencast-writer.mjs:45-50 (`finish`: `await changed()`), with make-videos.mjs `stop()`,
  which does `clearInterval(timer)` before `await fw.finish()`.
- **What goes wrong:** stop() clears the 15 ms timer, so from then on fill() runs only when finish()'s loop wakes. The
  loop wakes on 'drain', on an 'error' on stdin, or when `done` settles (`changed()` is resolved only by `poke`). If
  the encoder's input is full and the process stays alive but stops reading (stopped, deadlocked, or stuck on a slow
  disk), none of those comes. So finish() never settles, and the 300-frame cap at line 37 is never checked again,
  because nothing calls fill(). The owner asked for a loud failure when ffmpeg lags. This path gives a silent hang of
  the whole film run.
- **Reproduced** at b6c3ba05: a Writable (highWaterMark 100) whose write callback is never called, one 1000-byte
  frame, the clock at 100 ms, tick(), then finish(). finish() is still pending after 3 s, with written = 1. The clock
  is a stub there; with the real clock the result is the same, since nothing re-runs fill().
- **Severity:** P3 (test tooling: a hung run, not a bad film).
- **Fix:** Keep the clock checked while finish() waits. For example, race `changed()` with a short timer, such as
  `await Promise.race([changed(), new Promise((r) => setTimeout(r, 15))])` (clear it after), so fill() runs again and
  the lag cap fails the run. Or keep stop()'s interval running until finish() settles.
- **Test:** A Writable that never calls its callback, a clock that advances (real, or stepped by the test), and
  `maxLagFrames: 30`. Expect `finish()` to reject with /cannot keep up/ within a bounded time. It fails at b6c3ba05:
  the promise stays pending.

### Fix agent answer

Fixed in 6d15657. Test first: `C210: an encoder that stops reading while finish() waits still fails on the cap` (a
Writable that never calls its callback, a clock at 10x, `maxLagFrames: 30`, expects /cannot keep up/). On b6c3ba0 it
hangs and the runner cancels it (4 pass, 1 cancelled). Fix: `changed()` in screencast-writer.mjs now also resolves after
15 ms (the timer is cleared on an earlier wake), so finish()'s loop runs fill() again and the lag cap fails the run. This is
your first suggestion, and stop() is unchanged. After the fix: the new file 5 pass, 0 fail; `npm test` in web/: 1044 pass, 0 fail.

### Reviewer verdict (2026-12-20 06:28 UTC): Fixed

Checked 6d15657754285904b405d5758fdfb1333a803865. `changed()` now also resolves after 15 ms (the timer is cleared on a
wake), so finish()'s loop runs fill() again, and the lag cap fails a stalled encoder. A stale wake left from an expired
timer only resolves a promise that has already settled, which is harmless.
- `node --test test/screencast-writer.test.js` at 6d15657: 5 pass, 0 fail.
- Fail-first: with b6c3ba05's screencast-writer.mjs put back, the new C210 test is not ok (cancelled by its 5 s timeout,
  as the hang), and the other 4 pass. With 6d15657 restored, all 5 pass.

## The orchestrator's questions

1. **Frames equal the wall clock × 30, with no double count at stop()?** Yes. `written` only goes up inside fill(),
   one write per frame, up to `due()`. finish() loops until `written >= due()`, and stop() no longer calls tick()
   itself, so nothing is counted twice. Test 1 checks 120 frames for 4 s. The author's capture of 8791 frames over
   293.03 s is 30.0 a second. finish() chases a clock that keeps moving, so the film ends at the moment the catch-up
   meets the clock, slightly after stop(). That is the same as before, and it is right for the captions.
2. **The 300-frame cap.** A 4K JPEG frame is far over the stdin pipe's 16 KB highWaterMark, so write() returns false
   on almost every frame. The writer then runs one drain per frame, which is fine as long as ffmpeg encodes at
   30 fps or better on average; the author's real capture did. 10 s is generous for brief stalls such as a page load or
   a GC. I see no normal path that reaches it, except the hang in C210, where it is never reached at all.
3. **Every exit path rejects?**
   - A non-zero exit or a signal: `exited` rejects, and finish() throws, either through `fail` or at `await done`.
   - An early exit 0: `done` resolves while `ending` is false, so `fail('exited before…')`.
   - EPIPE or a stdin 'error': the stream listener calls fail.
   - An exit 0 after the end: it resolves.
   - Unhandled rejections: `done` is handled by `.then(…, fail)` and awaited again only inside finish's try. The
     listeners are once/on of one stream for one recording, so there is no leak that matters.
   - The gap is the stalled-but-alive encoder (C210).
4. **Do the tests fail against the old loop?** Yes. I put a stand-in with the old semantics in place of
   screencast-writer.mjs, keeping the same API: it writes all due frames with no pause, has no lag cap, its exited()
   resolves on any close, and its finish() is end then await. Then `node --test --test-timeout=15000
   test/screencast-writer.test.js` gave 0 pass, 4 fail (tests 1-4 all not ok). At b6c3ba05 the same file gives
   4 pass, 0 fail. The stand-in is not the old code byte for byte (the old loop had no API), but it is its behaviour.
5. **What can a player no longer see or do?** Nothing; only web/test changes.
