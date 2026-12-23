# Review: claude/firefox-storage-question-live @ 119625fc

23 December 2026 (UTC), by the second reviewer. One commit on ba81dd92, for the live version: the same fix as claude/firefox-storage-question 4dcbcbed (its review: 2026-12-23-firefox-storage-question.md).

**Verdict:** no finding. Ready. CI is green on it.

**Read:** the whole difference. `keepAsk` is the same as on 4dcbcbed, only in saves.js. The live version has no notkept.js, so the question comes with "Saved in this browser" as that version says it.

**Run here:**

- **The base is what is live:** loader.js and saves.js of cm0102-web.fly.dev are byte for byte those of ba81dd92 (23 December, about 22:50 UTC).
- **In the real Firefox 115, its question not answered.** ba81dd92: "Checking the files…", still after 15 s. 119625fc: the start box after 0.2 s, one question with the first save, none with the second; in full screen it comes after leaving it. No error on the page.
- storagequestion-check all ok, 22 unit tests of saves.js pass.

**Not run:** a Firefox of today, Firefox on Android.

## What can a player no longer see or do after it?

Nothing. In Firefox the question comes with the first save and not at the start.

## The old code beside the new

It writes nothing new.
