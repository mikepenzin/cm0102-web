# claude/start-with-news @ 89f93289: the start no longer waits for good when What's new is opened again at once

26 December 2026 (UTC). Reviewer 2. One commit on 51643436. **Verdict: ready** once CI Web 52017664147, running when this was written, is green. No finding.

Read: the whole diff, `whatsnew.js`, `modal.js`, `keyboard.js` (`onPageKey`) and the start in `loader.js`. The hang is real: `closed` was one place for one who waits, and the second opening took it from the start. Now each opening keeps the earlier one, and the first closing that the browser tells of lets all of them go on. The panel that is open again stays; the start box comes under it.

Run on 89f93289: `whatsnew-check.mjs` and `info-check.mjs`, all ok; and six ways of my own, each asked at the end whether the game starts:

| What the player does | main's `whatsnew.js` | this branch |
|---|---|---|
| opens What's new from Help before the start asks for it, closes it | starts | starts |
| closes it and opens it again three times at once | **hangs** | starts |
| the same, the browser telling of the closing 400 ms late | **hangs** | starts |
| Show me, and opened again at once | **hangs** | starts |
| Enter held down with Help under it | **hangs** | starts |
| Escape with Help under it | starts | starts |

The release counts as seen in all of them.

**For the merge:** `claude/close-in-background` a25d8b07, also ready, puts the same wait in the same place of `web/test/info-check.mjs` with another remark over it. The two conflict there (tried). Keep one of the two waits. Both also touch `web/README.md`, in other places, which merges by itself.

What can a player no longer see or do after it? Nothing.

## The same branch @ 911b75b2: ready

26 December 2026 (UTC). Against 89f93289 only the two lines in `web/test/info-check.mjs` are gone; that file is main's again. The conflict with `claude/close-in-background` a25d8b07 is gone too (tried). The page code is what CI Web 52017664147 runs on. Until a25d8b07 is in, `info-check.mjs` can fail by chance here as on main: merge that one first. Nothing was run again.
