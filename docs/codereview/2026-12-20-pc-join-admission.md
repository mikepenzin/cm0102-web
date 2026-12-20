# Review: claude/pc-join-admission (2026-12-20 10:13 UTC)

Branch claude/pc-join-admission, head 21eb836db42aee3eb0a6ded7a82b0f7f727ced29 (c8ef423f, f9413509, 95b41269,
21eb836d), from main 0cdc79d. web/onlinepc.mjs, web/online.mjs (relay), web/online.js (page) and their tests. Full
review (online, relay). One finding.

## C213: when the fresh PC pass can't be fetched, the heartbeat still sends pcAddress with the old pass and marks it sent, so it is never retried

- **Commit:** 21eb836d
- **Where:** web/online.js `beat()`. In the new block, `const got = await …hostPass().catch(() => null)`, and on a null
  or a missing `pcPass` it goes on. `if (cfg.pcAddress !== host.sentPc) Object.assign(body, pcFields())` then sends
  pcAddress with the old `host.pcPass`, and on an OK reply `host.sentPc = body.pcAddress` (true). The relay applies
  `pcAllowed(beat.pcAddress, beat.pcPass, …)` (online.mjs:513), so with a pass that ran out it stores
  `g.pcAddress = false` and still answers 200.
- **What goes wrong:** This is finding 3's failure in a narrower case. If the pass fetch fails once (a network blip, a
  5xx from cm0102.app, a sign-in that has to be refreshed), the page believes pcAddress is on while the relay has it
  off. No later heartbeat sends it again, because `cfg.pcAddress === host.sentPc`. The host's PC friends can't join,
  and the host sees nothing about it, until they toggle the box off and on.
- **Scenario:** A host has been hosting for over 6 hours, so the registration's pass has run out. They tick "Friends
  on the PC game may join by address" while their connection drops for a few seconds. The hostPass() call fails, the
  heartbeat goes through a moment later, and the box stays ticked with nothing working.
- **Severity:** P3 (a transient failure at the moment of the toggle; the main case is fixed).
- **Fix:** When pcAddress is to go on and no fresh `pcPass` came, leave `pcAddress` out of this heartbeat, keeping
  `host.sentPc` unchanged, so the next beat tries again. Or read the heartbeat's answer for the game's pcAddress, if the
  relay returns it, and set `sentPc` from that.
- **Test:** In onlinepage.test.js, the expired-pass case with `hostPass` rejecting once, then succeeding. Expect the
  relay's game to end with pcAddress true after the second heartbeat. It fails at 21eb836d (sentPc becomes true after
  the first beat, and pcAddress stays false).

### Fix agent answer

Fixed. Test first (7915838b, onlinepage.test.js "C213: a new PC pass that does not come once is asked again on the next
heartbeat": hostPass gives the registration an expiring pass, rejects once at the heartbeat, then works; it failed at
21eb836d). The fix (16d9acda, web/online.js `beat()`): when pcAddress is to go on and no fresh `pcPass` came, the
heartbeat leaves pcAddress (and the pass) out, so `host.sentPc` stays as it was and the next heartbeat asks the site
again. The relay's game ends with pcAddress true. Checks: npm test 1050 pass, 0 fail; online-check.mjs all ok.

### Reviewer verdict (2026-12-20 10:34 UTC): Fixed

Checked claude/pc-join-admission 16d9acda, with test 7915838b. In web/online.js `beat()`, `pcReady` is false when no
string `pcPass` came. pcAddress and its pass are then left out of that heartbeat, `host.sentPc` stays unchanged, and
the next heartbeat asks hostPass() again. Turning PC friends off still goes through, because pcReady is only computed
when pcAddress is to go on.

- `node --test test/onlinepage.test.js test/onlinepc.test.js`: 55 pass, 0 fail.
- Fail-first: with 21eb836d's online.js put back, test 32 "C213: a new PC pass that does not come once is asked again
  on the next heartbeat" fails, and the other 31 in onlinepage pass.
- `npm test`: 1050 pass, 0 fail, 7 skipped.

## The orchestrator's questions

- **The paused socket and the 2 s wait: leaks, arming, password, rate limits?**
  - Nothing is bypassed. `takeArm` has already deleted the arming before the wait, so it is still one-time. The rate
    and connection counts are taken in `start()` before the wait, and `end()` releases them.
  - The wait re-checks `hostOf` (captured at the arming's use) every 100 ms. It ends on 'gone': the game closed,
    re-hosted (`games.get(code) !== g`), its password changed, or PC friends turned off. A new ticket is minted only
    when the host is 'ready', through the same `ticket()` as before.
  - No leak. `end()` clears helloTimer (the poll timer), and a poll after `end()` returns at once (`if (ended)
    return`). The connection ends after HOST_WAIT_MS at most.
  - A paused socket doesn't read EOF, so a PC game that hangs up during the wait is noticed at the end of the 2 s at
    the latest. That is bounded.
  - Probes (added to a copy of onlinepc.test.js, then removed):
    - a host that stays away: the PC socket is closed and the counts go back to `{arms:0, addresses:1, open:0}`;
    - a password change by heartbeat during the wait, then the host back: the PC socket is closed, no channel opens,
      and open is 0.
- **The forgetGame cost:** one pass over `arms` per game removal. `arms` holds at most one entry per armed address,
  bounded by the address limits (MAX_ADDRESSES), and removals are rare. Negligible.
- **The Bosman HELLO path:** unchanged up to `openRelay`. The block is answered "BOSMAN OK" as before, and `openRelay`
  now has the same wait. A Bosman joiner whose host is away briefly now gets through; one whose host stays away is
  closed after 2 s instead of at once. The relay test for HELLO passes.
- **What can a player no longer see or do?** Nothing. Each change keeps a join that used to fail, or frees an address
  sooner. A closed game's arming going away can't take anything from a player, since that game is gone.

## Tests run (worktree at 21eb836d)

- `node --test test/onlinepc.test.js test/onlinepage.test.js`: 54 pass, 0 fail.
- Fail-first: with main's onlinepc.mjs, online.mjs and online.js put back, these 4 fail: "a host that drops during
  the first-byte wait …", "a closed game's unused arming …", "… once its PC pass ran out sends a new one", "PC friends
  turned on while the registration is on its way …". The other 50 pass.
- `npm test`: 1048 pass, 0 fail. The author reports 1049; I assume the count difference is skips, since 0 failed.
- Not run here: online-check and pc_e2e (the author ran them).

## Follow-up (2026-12-20 10:37 UTC): the main merge and the host-wait stage codes, head 1cade535c65e39e42521d7d497380bb51f7e70b6

Commits: 943fe44e (merges origin/main a4e848d6, the stage log), 87869914 (failing tests), 1cade535 (the codes). No
findings.

- **The merge in web/onlinepc.mjs (read with `git show --cc 943fe44e`):** both sides are kept, nothing dropped.
  - `createPcBridge` keeps the `hostOf` option and gains the stage log (`strangers`, `flushStageCounts`, `stageTimer`).
  - `end(by)` carries the log line, keeps `open--`, `counted.open--` and the timer clears, and returns early on `ended`.
  - `start()` sets `armed = true` after `takeArm` and then `host = hostOf(code)`, so the hostOf capture still happens
    at the arming's use.
  - `openRelay(rest, waited)` keeps the `if (ended) return` guard, the 'gone' and 'away' exits, `sock.pause()` and the
    100 ms poll (on helloTimer, which end() clears).
  - It also gains the `no_ticket` code, the `unexpected-response` handler and the `st.upgrade = 'ok'` on open, and
    the `sock.resume()` after the ws is created. The returned object has both `forgetGame` and `flushStageCounts`, and
    close() clears both intervals.
  - web/online.mjs needed no resolution: the admission's lines (forgetGame in remove(), hostOf) and main's armFail
    lines don't touch. `git diff a4e848d6 1cade535 -- web/online.mjs` is exactly the admission's 8 lines.
- **1cade535:** 'gone' sets `st.upgrade = 'host_gone'` and the 2 s run-out sets `host_away`, both fixed words, so
  nothing private reaches the log. The README line names both. This answers the merge note in
  2026-12-20-pc-join-stage-log.md.
- **What can a player no longer see or do?** Nothing. Two log words are added.
- **C213:** still Fixed. The 16d9acda change to web/online.js is unchanged at 1cade535 (the merge didn't touch
  online.js).

Tests (worktree at 1cade535):
- `node --test test/onlinepc.test.js test/onlinepage.test.js`: 59 pass, 0 fail.
- Fail-first: with 943fe44e's onlinepc.mjs put back, 2 fail, 25 "stage log: an armed connection's stages, … a host
  that is not there" and 27 "stage log: a connection the host wait ends says host_gone". The other 25 pass.
- `npm test`: 1054 pass, 0 fail, 7 skipped.
- pc_e2e is the author's (it passed for them).

Every finding on claude/pc-join-admission (C213) is Fixed.
