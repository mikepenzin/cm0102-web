# Review: claude/screencast-writer-drain (light pass, 2026-12-21 21:38 UTC)

Branch claude/screencast-writer-drain, head acdc7f61d8759c73559a6bc1ec8054d395b52a18, one commit on main. It changes only
web/test/screencast-writer.mjs and its test, which are the video recorder's tools; players get none of it. No findings.

## Can 60 s cut off a slow but healthy ffmpeg?
No, for the recorder as it is used. The film's length does not count; only what is still queued when the input closes.
- finish() leaves its catch-up loop only right after a fill() that wrote every frame due (written >= due()). Until then a
  paused stream keeps it waiting. Through the whole recording, fill() fails it if ffmpeg is more than maxLagFrames (300
  frames, 10 s) behind the clock. A healthy ffmpeg has therefore kept up with real time to within 10 s of film.
- So at stream.end() what is left is little: the frame or two in Node's buffer, the 64 KB pipe, and ffmpeg's own input and
  thread queues.
- The encoder is make-videos.mjs:107..108: mjpeg in, libx264 -preset ultrafast, no -movflags +faststart. Its close is
  encoding that small queue and writing the mp4 index. It does not rewrite or copy the file, so a 3:27 film closes as fast
  as a short one.
- Even the worst healthy case, a full 10 s of film behind and encoding at about real time, would need about 10 s, well
  inside 60 s.
- The later -preset slow/veryfast step with +faststart (make-videos.mjs:298) runs through execFileSync, outside the
  writer, and has no limit from it.

## Does the changed C210 test still prove what it did?
Yes, and now always.
- The test is still "an encoder that stops reading while finish() waits fails on the cap, it does not hang", and it still
  expects /cannot keep up/.
- Before: finish() could find written >= due() at its first fill and go straight to the closing wait. With no limit there,
  the test was cancelled at its 5 s timeout. That was the flake.
- Now "ahead = 300" adds 300 ms to the fast clock, so 9 more frames are due. That is under the 30-frame cap, so fill() does
  not fail before finish(). But finish() cannot be caught up while the stream is paused, so it waits in the loop until the
  10x clock passes the cap.
- The two new tests cover the closing wait, with closeMs 100: a stream that never finishes, and a done promise that never
  settles.

## Checks
- screencast-writer.test.js on acdc7f61, 10 runs: 7 pass, 0 fail, 0 cancelled each time.
- Fail-first: with acdc7f61~1's screencast-writer.mjs, the two new tests are cancelled at their 5 s timeouts (not ok 6 and
  7). That is the hang they cover.
- Not rerun: npm test (the author's 1072/0) and a real recording.

## What can a player no longer see or do
Nothing: the change is to test tooling only. A recording whose encoder truly hangs now fails after 60 s with a clear message
instead of never ending.
