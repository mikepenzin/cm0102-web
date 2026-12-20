# Review: claude/pc-pass-beat-independent (2026-12-20 11:37 UTC)

Branch claude/pc-pass-beat-independent at 7c02dda7f91f332097f46ef0a42dfc63fc64a7f6 (d6bc7958 test, 7c02dda7 code), from
main acefd4f2. The orchestrator named head 25e0c84ef8bcb0e1e4cad8b1458a32b5e04ca4b1, which is not on the remote:
`git ls-remote` gives 7c02dda7 for the branch, and the object is unknown after a fetch. This review is of 7c02dda7.
web/online.js, web/README.md and web/test/onlinepage.test.js. Page code, full review. One finding.

## C214: turning on PC friends now takes one more heartbeat (up to 30 s more) before friends can join by address

- **Commit:** 7c02dda7
- **Where:** web/online.js `beat()` and `askPcPass()`.
  - beat() starts askPcPass(sess), sets `pcReady = false` and sends this heartbeat without pcAddress.
  - askPcPass's `.then` only sets `host.pcPass` and `host.pcPassFresh = true`. Nothing sends it until the next
    scheduled beat, `host.timer = setTimeout(beat, host.beatMs)`, where beatMs is the relay's HEARTBEAT_SECONDS, 30 s.
  - Before (acefd4f2), the same heartbeat awaited the pass and carried pcAddress.
- **What goes wrong:** even when the site answers at once, pcAddress reaches the relay one heartbeat later than
  before. After the tick, that is up to 60 s instead of up to 30 s. For the extra interval, a friend who clicks "Join
  from the PC game" is refused as a game that doesn't take PC friends, and the host sees nothing about it. That is
  something a player could do sooner before (the CLAUDE.md question).
- **Probe** (added to a copy of onlinepage.test.js, then removed): a manual scheduler fires only the `beat` timers, and
  hostPass answers at once. After the tick, the number of heartbeats until `j.pcGame(code).pcAddress === true` is 2 at
  7c02dda7 and 1 at acefd4f2.
- **Severity:** P3. A delay of one heartbeat, with no loss: the owner's fix (no stall, no expiry) is right.
- **Fix:** when a pass comes (in askPcPass's `.then`, after the stale checks) and the host is OPEN and not closed,
  send a heartbeat now: `clearTimeout(host.timer); host.timer = setTimeout(beat, 0)`. If a heartbeat is in flight, it
  must not run alongside: remember to beat again when that one ends. Otherwise two beats can race on the sent flags.
- **Test:** the probe above, asserting pcAddress is on after the first heartbeat when the pass answers at once.

### Fix agent answer

Fixed. Test first (d78687d0, onlinepage.test.js "C214: a PC pass that comes is sent at once, not a heartbeat later":
heartbeats every 2 s, pcAddress must be on within 1 s of the heartbeat that asked; it was 2028 ms at 7c02dda7). The
fix (901752b9, web/online.js): when the pass comes and the host is open and not closed, `askPcPass` beats at once
(`setTimeout(beat, 0)`); `beat()` now runs one at a time (`host.beating`), and a beat asked while one is on its way
goes once that one is done (`host.beatAgain`), so two never run side by side. The reviewer's note is taken too: the
pass request's timeout aborts it (an AbortController; `fetchHostPass(fetch, { signal })`, loader.js passes it on),
with a test that the given-up request's signal is aborted and that fetchHostPass hands the signal to fetch. Checks:
npm test 1058 pass, 0 fail; online-check.mjs all ok; page-check.cjs (the loader.js line) 212 ok, no FAIL.

## The orchestrator's questions

- **The in-flight pass against unticks, re-ticks, leave/close and re-host:**
  - Re-host or leave: newSession() resets `pcPassAsk: null, pcPassFresh: false`. A late answer fails
    `host.pcPassAsk !== ask || stale(sess)` and changes nothing, so it can't apply to another game.
  - Untick: beat() sees `!cfg.pcAddress` and clears pcPassFresh. pcAddress false is sent as before.
  - Untick, then the pass comes, then re-tick before the next beat: pcPassFresh is true, and the re-tick sends that
    pass. That is harmless, because the pass is for this game and session, freshly signed and valid for 6 hours.
  - One at a time: `if (host.pcPassAsk) return`.
- **Timers:** the 15 s timer is cleared in the race's `.then` with the injected clearTimeout, whichever side wins. A
  hostPass promise that never settles stays pending; it holds no timer.
  - Note, not a finding: a fetch that truly hangs is never aborted, so a site that hangs every request leaves one
    pending fetch per 15 s retry. An AbortController in fetchHostPass would end them.
- **C213 holds:** pcAddress goes only with `pcPassFresh`, set only by a string pcPass. A failed or timed-out request
  leaves it false, and the next beat asks again. The C213 test passes.
- **What can a player no longer see or do?** Join by address as soon as before after the host ticks PC friends
  (C214). Otherwise nothing: the game no longer expires while the pass request hangs, which is the gain.

## Tests run (worktree at 7c02dda7)

- `node --test test/onlinepage.test.js`: 34 pass, 0 fail.
- Fail-first: with acefd4f2's online.js put back, the two new tests (33, 34) fail and 32 pass.
- `npm test`: 1056 pass, 0 fail, 7 skipped.
- online-check is the author's (it passed for them).
