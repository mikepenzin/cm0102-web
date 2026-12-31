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

### Reviewer verdict (2026-12-20 12:07 UTC): Fixed

Checked claude/pc-pass-beat-independent 901752b9, with test d78687d0.
- When a string pcPass comes and the host is OPEN, askPcPass's `.then` either schedules `beat` at 0 or, while a beat
  is on its way, sets `host.beatAgain`. pcAddress now goes on with the next heartbeat after the pass, not a full
  interval later.
- The 15 s timeout calls `ac.abort()`, and fetchHostPass passes the signal to fetch.
- The loader.js line `hostPass: (o) => fetchHostPass(undefined, o)` is right: `undefined` takes the default
  `globalThis.fetch` parameter, and `o` carries `{ signal }`.

Tests:
- `node --test test/onlinepage.test.js`: 36 pass, 0 fail.
- Fail-first: with 7c02dda7's online.js and loader.js put back, test 35 "C214: a PC pass that comes is sent at once,
  not a heartbeat later" and test 36 "a PC pass request given up is aborted (its signal)" fail, and the other 34 pass.
- `npm test`: 1058 pass, 0 fail, 7 skipped.

The serialization added for this fix has a problem of its own, C215 below.

## C215: a heartbeat that hangs blocks every heartbeat of the host's next game, so the relay ends that game after 90 s

- **Commit:** 901752b9
- **Where:** web/online.js `beat()`:
  - `if (host.beating) { host.beatAgain = true; return; }`, then
  - `host.beating = true … try { await beatOnce(); } finally { host.beating = false; }`.
  - `host.beating` is never reset by `newSession()` (it resets session, state, timer, pcPassFresh and pcPassAsk, but
    not beating or beatAgain).
  - The heartbeat's `call()` has no timeout: `fetch(api(path), { method, signal, … })` with no signal from beatOnce.
- **What goes wrong:** if a heartbeat's request never settles (the stall the owner's change is about, on the lobby
  instead of the site), `host.beating` stays true. When the host closes that game and hosts a new one,
  every beat of the new game returns at once, only setting beatAgain. The new game sends no heartbeat, and the relay
  ends it after EXPIRE_SECONDS (90 s), cutting off its friends.
  - Before 901752b9 each session's beats ran on their own, so the old game's hung request held only its own chain.
- **Scenario / probe** (added to a copy of onlinepage.test.js, then removed): an injected fetch hangs one heartbeat
  of the first game. The host closes it with lobbyClose() and hosts again. Over the next 600 ms (about 12 intervals
  with quickBeats), the second game sent 0 heartbeats at 901752b9 and 11 at 7c02dda7.
- **Severity:** P2. A hosted game and its players are lost, though only after a heartbeat request hangs.
- **Fix:** tie the flag to the session. For example, set `host.beating = sess` and, in finally,
  `if (host.beating === sess) host.beating = null`, and reset `beating`/`beatAgain` in newSession(). Then a stale
  beat neither blocks nor re-schedules the next game. A timeout on the heartbeat's own request (an AbortController,
  as for the pass) would also end the hang, and would help the same game.
- **Test:** the probe above, asserting the second game's heartbeats reach the relay (or that the game is still open
  after 90 s on the relay's clock, as in the 7c02dda7 test).

### Fix agent answer

Fixed. Tests first (fa4e43c3, onlinepage.test.js, both failing at 901752b9):
- "C215: a heartbeat that never answers does not stop the next hosted game's heartbeats": the first heartbeat hangs for
  good (a fetch that ignores the abort), lobbyClose, host again; the relay's clock moves 150 s; the new game must still
  be open.
- "C215: a heartbeat that hangs is given up, and the next ones keep the same game open": the same game, 150 s.

The fix (a9449b23, web/online.js):
- `host.beating` is the session whose heartbeat is on its way, cleared in `finally` only if it still matches, and reset
  (with `beatAgain`) in `newSession()`; a beat of an old session that ends late changes nothing. `askPcPass`'s "beat
  now" checks the same.
- Each heartbeat has its own limit, `BEAT_TIMEOUT_MS` (20 s, inside the 30 s between heartbeats and the relay's 90 s):
  an AbortController aborts the fetch, and a race gives the heartbeat up even where the fetch ignores the abort.

Checks: npm test 1060 pass, 0 fail; online-check.mjs all ok; phonehost-check.mjs all ok.

### Reviewer verdict (2026-12-20 12:20 UTC): Fixed

Checked claude/pc-pass-beat-independent a9449b23, with tests fa4e43c3. In web/online.js:
- `host.beating` holds the session (`mine`). `finally` clears it only while it still equals `mine`, and newSession()
  resets `beating: null, beatAgain: false`. A beat whose session changed returns before the beatAgain re-schedule
  (`if (mine !== host.session) return`).
- beatOnce races `call(…, { signal })` against a BEAT_TIMEOUT_MS (20 s) timer that aborts and resolves UNAVAILABLE,
  and the timer is cleared after the race.

The two questions:
- **A given-up beat that settles late can't clear the flag or apply its answer.** Once the race has settled on the
  timeout, the late response goes nowhere: `r` is already the UNAVAILABLE result. A beat of an older session that
  ends late meets `host.beating !== mine` (null or the new session) and leaves the flag alone, then returns at
  `mine !== host.session`. Its stale(sess) check in beatOnce already kept its answer out.
- **beatAgain can't loop.** It is set only by a beat() call during one on its way, or by a pass that comes. It is
  reset at the start of each beat and acted on once, by one setTimeout(beat, 0). A pass sets it at most once per
  request, and pcPassFresh is cleared once pcAddress is sent, so nothing asks again by itself.

Tests:
- `node --test test/onlinepage.test.js`: 38 pass, 0 fail.
- Fail-first: with 901752b9's online.js put back, test 37 "C215: a heartbeat that never answers does not stop the
  next hosted game's heartbeats" and test 38 "C215: a heartbeat that hangs is given up, and the next ones keep the
  same game open" fail, and the other 36 pass.
- My C215 probe, extended (added, then removed): one heartbeat of the first game is held, then lobbyClose and host
  again. The second game sent 5 heartbeats in 300 ms (quickBeats). After the held heartbeat was let go, 6 more in the
  next 300 ms: the same rate, no burst. The state stayed OPEN.
- `npm test`: 1059 pass, 0 fail, 7 skipped. The author reports 1060; 0 failed, so I take the difference to be a
  skip or count.

Every finding on claude/pc-pass-beat-independent (C214, C215) is Fixed.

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
