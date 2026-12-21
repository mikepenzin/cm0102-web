// The frame writer of the 4K recorder (make-videos.mjs, startScreencast), apart from the browser so it can be tested.
// It writes the latest picture to the encoder's stdin so that the film has one frame per 1/30 s of the wall clock (the
// captions are timed to that clock), and it never lets the encoder's queue grow without bound:
//  - when stream.write() says the queue is full, no more is written until 'drain'; the frames that fall due meanwhile are
//    only counted (they are repeats of the latest picture), and after the drain they are written to catch up;
//  - if the encoder falls behind the clock by more than maxLagFrames (default 10 s of film), the recording fails with a
//    clear error (time is never dropped silently: a film that is shorter than its captions is broken);
//  - an encoder that exits early (EPIPE or 'error' on stdin, a non-zero exit code) fails it too, and finish() rejects;
//  - once caught up, closing the input and the encoder's end may take closeMs (real time), then finish() rejects.
import { once } from 'node:events';

// A promise of an encoder child process: resolves when it exits with 0, rejects on a non-zero exit, a signal or 'error'.
export function exited(child, name = 'ffmpeg') {
  return new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', (code, signal) => (code === 0 ? resolve() : reject(new Error(`${name} exited with ${signal ?? 'code ' + code}`))));
  });
}

export function createFrameWriter({ stream, done = null, now = Date.now, fps = 30, maxLagFrames = fps * 10, closeMs = 60000 }) {
  const t0 = now();
  let latest = null, written = 0, paused = false, ending = false, error = null, wake = null;
  // Resolves on 'drain' or a failure, or after 15 ms: finish() waits in a loop that checks the clock again each time, so an
  // encoder that stops reading (alive, no drain) still reaches the lag cap instead of hanging the stop (review C210).
  const changed = () => new Promise((r) => { const t = setTimeout(r, 15); wake = () => { clearTimeout(t); r(); }; });
  const poke = () => { const w = wake; wake = null; w?.(); };
  const fail = (e) => { error ??= e instanceof Error ? e : new Error(String(e)); poke(); };
  const due = () => Math.floor((now() - t0) / 1000 * fps);
  stream.on('error', fail);                                // EPIPE: the encoder is gone
  stream.on('drain', () => { paused = false; poke(); });
  done?.then(() => { if (!ending) fail(new Error('the encoder exited before the recording ended')); }, fail);

  function fill() {
    if (error || !latest) return;
    while (!paused && written < due()) {
      written++;
      if (!stream.write(latest)) paused = true;            // the queue is full: wait for 'drain'
    }
    const lag = due() - written;
    if (lag > maxLagFrames) fail(new Error(`the encoder cannot keep up: ${lag} frames (${(lag / fps).toFixed(1)} s) behind the clock, more than the ${maxLagFrames} allowed; the film would not match its captions`));
  }
  return {
    setFrame(buf) { latest = buf; },
    tick: fill,
    get written() { return written; },
    get error() { return error; },
    // The film's end: catch up to the clock, close the encoder's input and wait for it to finish. Rejects on any failure,
    // and when the encoder is not done closeMs after its input was closed.
    async finish() {
      for (;;) {
        fill();
        if (error || !latest || written >= due()) break;
        await changed();
      }
      ending = true;
      if (!error) {
        let limit;
        try {
          stream.end();
          const closed = done ?? (stream.destroyed ? null : once(stream, 'finish'));
          await Promise.race([closed, new Promise((_, reject) => {
            limit = setTimeout(() => reject(new Error(`the encoder did not finish within ${closeMs / 1000} s of the recording's end`)), closeMs);
          })]);
        } catch (e) { fail(e); } finally { clearTimeout(limit); }
      }
      if (error) { stream.destroy(); throw error; }
    },
  };
}
