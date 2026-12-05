# CM0102-Web — Second-pass review

Repository: [mikepenzin/cm0102-web](https://github.com/mikepenzin/cm0102-web). Latest observed commit: [be88bf4](https://github.com/mikepenzin/cm0102-web/commit/be88bf4a3df766f167f641e96ab83ef2a7a898dd). Two additional commits since the previous 64-commit inventory. This is a delta review, not a fresh exhaustive audit. No tests executed, deployment topology checked, or repository changes made.

## Disposition of previous new findings

| ID | Status | Evidence and residual verification |
|---|---|---|
| N1 | Accepted design risk | Cache refusal fallback enables startup on Chromebook. No arbitrary ceiling recommended without evidence. Real iPhone memory testing remains useful. |
| N2 | Fixed in code | `loader.js`: storage promise resolves to null or an error value rather than rejecting while reader runs. Add explicit immediate rejection and simultaneous reader failure tests; not independently executed. |
| N3 | Fixed in code | `backgrounds.js`: onApplied invoked synchronously after starting draw, removing the stale asynchronous restart prompt. |
| N4 | Fixed in code | Generation counter and post-await choice read; delayed IndexedDB regression test added. Account-switch isolation still separate (R7). |
| N5 | Fixed in code | `touch.js`: disables transition before homeBox read; rapid consecutive pinch regression added. Real device verification remains useful. |
| N6 | Closed as defect | No concrete defect established. Developer reports same-save and on/off checks passed; not independently verified. |

## Additional commits

- [be88bf4](https://github.com/mikepenzin/cm0102-web/commit/be88bf4): fixes N2–N5. No new high-confidence defect established in the inspected changes.
- [40d9b77](https://github.com/mikepenzin/cm0102-web/commit/40d9b77a7d9006ce3528684f5efc91d8ef623d6c): options screen column weights changed from 38/17/17/48 to 48/15/15/42, path row to 48/15/21/36. Total remains 120. Verify longest note and path button labels at classic resolution; no concrete defect identified.

## Remaining findings — not fixed by latest changes

| ID | Priority | Disposition |
|---|---|---|
| R1 | P1 candidate | [73c8a6a7](https://github.com/mikepenzin/cm0102-web/commit/73c8a6a7): account deletion interleaving with share creation can leave orphan public content. Can occur on one instance if requests overlap. Reproduce before fixing; durable deletion marker or coordinated writes. |
| R2 | P2 | Same commit: snapshot-based quota check can race even on one Node instance across awaits. Concurrent requests test; atomic reservation if reproduced. |
| R3 | P2 | Same commit: clipboard promise may publish stale season after switching. Check generation within payload promise; delayed share response test. |
| R4 | P1 conditional | [a722c223](https://github.com/mikepenzin/cm0102-web/commit/a722c223): process-local queue cannot serialize whole-object state writes across machines. Verify topology, rolling deployment overlap and storage conditional writes. |
| R5 | P2 conditional | [bf15b364](https://github.com/mikepenzin/cm0102-web/commit/bf15b364): missing version header accepted. Do not blindly reject until server and proxy contract checked. Prefer content hash or mandatory version for versioned responses once verified. |
| R6 | Accepted privacy trade-off pending product decision | [cdb49f30](https://github.com/mikepenzin/cm0102-web/commit/cdb49f30): ownerless legacy pictures excluded intentionally. Do not auto-assign to current account. Consider explicit recovery if affected users exist. |
| R7 | P1 candidate | Same commit: cross-tab account changes may misattribute image uploads if cookies and client identity diverge. Test with two accounts; server should reject mismatched expected identity if reproduced. |
| R8 | Design limitation | [9c71a9f7](https://github.com/mikepenzin/cm0102-web/commit/9c71a9f7): local WASM feature gate is not a security boundary. Accept for local-only features; enforce server-side entitlements for protected resources. |

## Recommended next work

1. Reproduce R1 and R7 first (privacy and account isolation), including single-process interleavings.
2. Test R2 and R3 with controlled delayed promises.
3. Verify Fly machine count and deployment overlap before prioritizing R4/R5. Single configured machine does not by itself establish deployment overlap behavior. For R5 test matching, mismatching, and missing header with equal-size content; inspect initial download too.
4. Keep N1/N6 closed as defects. Do not undo intentional behavior.
5. Run the new regression tests and real iOS smoke tests. Record results rather than claiming success from test source alone.

## Review limitations

The two new commit diffs were inspected. Earlier R-series findings are carried forward from the prior static review, not independently revalidated against the full current source. Their reproduction and severity remain provisional. Developer explanations and reported test results are not independent runtime evidence. No new confirmed defect was found in the inspected delta.
## Developer response (5 December 2026)

Commits: [be88bf4](https://github.com/mikepenzin/cm0102-web/commit/be88bf4a) (N2–N5), and the commit that adds this section
(the R1 tests). Results below are from runs in the development container, not from production or a real device.

### N1–N6: agreed with the dispositions above

| ID | What was done | How it was shown |
|---|---|---|
| N1 | Nothing: the fallback is what lets the game start when the browser's cache refuses a file (the Chromebook case). | A run on a real iPhone with a refused cache is still to do. |
| N2 | `loader.js`: the `Cache.put` refusal is a value from the start (`null` or the error), checked after the body is read. | No automated test reaches this path (none did before the change either). `page-check` (full run, 0 FAIL) and `npm test` pass. The tests the review asks for are not written yet. |
| N3 | `backgrounds.js`: `onApplied()` runs straight after the choice is kept; the redraw runs beside it. A second Apply finds no draft and does nothing. | `backgrounds-check`: Apply with the game running, No and Yes, passes. |
| N4 | `backgrounds.js`: each draw reads the state after its waits; only the newest draw writes the tab. | Reproduced first: `backgrounds-check` "two draws out of order" (IndexedDB slowed 600 ms once) failed, showing the older choice; passes after the fix. |
| N5 | `touch.js`: `pinchStart` turns the transition off before it reads the canvas's box. | Reproduced first: `sdl-check` "a pinch during the snap back" (touches sent in the page 0.5 ms after the snap; the browser's own touch input took 666 ms, too slow to land inside 180 ms) drifted 5 px; within 0.001 px after. Touch part of `sdl-check`: 37 ok. Real phones still to try. |
| N6 | Nothing. | The same-save and on/off runs are the other session's (commit 070bf139); not run again here. |

### R1: fixed, with the other routes that take the session cookie

Reproduced first by two tests in `web/test/shares.test.js` (committed as `todo` in 8bba86b8, plain tests now):

1. **Interleaving (the review's case).** A share whose picture was written after the account's deletion had listed
   its shares stayed public.
2. **A session of a deleted account still worked.** Sessions are sealed cookies (`cloud.mjs` `sessionOf`), checked
   without reading the account record; deleting the account cleared the cookie of the deleting browser only. Another
   device signed in to the same account could go on making shares, with no race.

Fix:

- `cloud.mjs` `liveSession`: a session counts only while its account record is there (every sign-in writes it; the
  deletion removes it). The record is the one `account()` keeps a minute; this server's deletion forgets it at once,
  the other machine's copy within the minute. A store that does not answer leaves the session as it is (an outage signs
  no one out). A sign-in whose record cannot be written now fails ("the account could not be kept: try again") rather
  than leaving a session with no record.
- `/api/me` with such a cookie answers signed out and clears the cookie. Every route of `cloud.mjs` behind the session
  (Cloud Saves, data sets, tactics, options, statistics answer, billing portal, account deletion) takes it as no one.
- Exported as `liveUserOf(req)` and `hasAccount(sub)` (a fresh read). Used by share links (`shares.mjs`: refused when
  the account is gone; after its writes the share checks `hasAccount` again and removes itself), own background
  pictures (`backgrounds.mjs`), the draw's routes and the statistics and report routes (`server.mjs` `liveUser`).

Found on the way, fixed too: **account deletion left the player's draw entry** (`draw/entries/<sub>.json`, with the
email and the name), although `/privacy` says deleting the account removes it. `draw.mjs` `forget(sub)`, called on
deletion with the statistics and the shares.
Later (a reviewer's note): the three ran one after another, so a statistics or shares failure skipped the draw, and
the deletion still answered success. `server.mjs` `forgetAccount` now runs each on its own and tries a failed one again
(after 5 s, 1 min and 10 min, in the background), logging what is still left. Test: `server.test.js` "an account's
deletion runs each cleanup on its own, and tries a failed one again".
What is still left is kept in the store (`forget/<sub>.json`, removed when done); the server takes it up again at its
next start (`forgetLeftovers`), so a restart within the retries no longer loses it. Tests: "a deletion's cleanup that
still fails is kept in the store, and a restart takes it up again", "a deletion whose cleanup all works leaves no record".
Then (a reviewer's note): a retry keyed on the Google id alone could remove the data of the same player's new account,
made by a sign-in while the cleanup was still pending. Now a sign-in that makes the account again finishes the cleanup
first (`finishPending`, `cloud.mjs` `beforeAccountCreated`; the sign-in fails while a step still fails), and each
deletion's retries carry its generation (in the record), running only while it is the one pending. Tests:
`server.test.js` (an old retry and a restart's retry stop once a sign-in finished the cleanup; a cleanup still failing
refuses the sign-in and is kept), `cloud.test.js` "an account deleted with its cleanup unfinished is made again only
once the cleanup is done". cloud-check all ok. Left: a round already running on the other machine when the sign-in
comes can still end after it (a window of one round, seconds).

Tests: `shares.test.js` (both cases), `cloud.test.js` "a deleted account's session kept on another device: signed out
there, and it changes nothing" (and signing in again works), `cloud.test.js` "a sign-in whose account record cannot be
written fails, and can be tried again" (written after the change), `backgrounds.test.js` (an admin's stale session adds no
own picture), `draw.test.js` (`forget`, and join with a deleted account's session: 401). `npm test` 335 pass; browser
checks cloud, backgrounds, draw, review, early and scout pass (scout timed out once in a Squad Hub step, then passed
twice; main passed the same step).

Left as they are, for a decision:

- **Uploads straight to the store** (Cloud Saves `direct`, own pictures) presigned before a deletion can land after it:
  a private file under a deleted account's id, reachable by no one. A sweep or a check at `direct=done` would close it.
- **The draw's records** (`draws/<YYYY-MM>.json` keeps the winner's email; `prizes/<sub>.json`) stay after a deletion,
  as the record of a month's draw. `/privacy` says each draw keeps the winner; whether a deleted winner's email should
  go is Mike's call.
- The page view of a link (`/s/<id>`) is cached five minutes: a deleted share can show that long.

### R7: reproduced and fixed

The case: one browser, two tabs. Tab A is signed in to account X and runs a round of own background pictures. Tab B
signs in to account Y; the cookie is the browser's, so A's requests now carry Y's session before A hears of the change
(account.js's broadcast, then `/api/me`). A's round sent X's pictures into Y's cloud, and could store Y's pictures here
as X's.

Reproduced in `backgrounds-check` (the store's stand-in answers as the cookie's account): without the fix the other
account's cloud received this tab's picture (`b PUT` in the check's call list).

Fix: the page names the account of its round on each request (`X-CM-Account`, its email, URI-encoded;
`backgrounds.js`). `backgrounds.mjs` refuses a request named for another account than the session's (409), before it
reads, keeps or deletes anything; the page stops the round on a 409 and logs it. A page of before this change names no
account and is served as before (it gets the new page at its next load).

Tests: `backgrounds.test.js` (another account named: 409 for list, upload and delete, nothing kept; its own name in any
case: as usual) and `backgrounds-check` ("each request names the account of its round"; "another tab signed in to
another account: none of this one's pictures go to its cloud, none of its come here"). Both fail without the fix.

Not changed: Cloud Saves, tactics and data sets. Their files are the browser's, and they go to whichever account is
signed in, by design; a sign-in from another tab does to them what a sign-in in this tab does. The page shows the new
account at its next `/api/me`.

### R2: reproduced and fixed (on one machine)

Reproduced first: `shares.test.js` "shares sent all at once keep the cap of a day" sends 40 shares of one account at
once (the cap is 30 a day). Before the change 33 were kept: each request listed the account's shares before any of the
others had written its own.

Fix: `shares.mjs` `inTurn(sub, …)`. One account's list, cap check and the share's owner record now run one after
another on a machine (other accounts are not held). The picture and its text are written after the turn, as before.
The test keeps exactly 30 (the other 10 get 429). `npm test` 337 pass.

Left: the turn is per machine. The site runs on two Fly machines (R4), so a burst split across both could keep up to
about twice the cap for that day. A cap that holds across machines needs a conditional write in the store (the same
question as R4); no change made for that here.

### R3: reproduced and fixed

On a computer, Share writes to the clipboard at the press (Safari wants the press's moment) with the text as a promise
that waits for the link. The text was the pressed season's, but a link that came after the player left that view
still went into the clipboard, silently: the toast and the page's text were skipped, the clipboard was not. On a phone
the page already dropped such a link.

Reproduced first: `review-check`, the slow-link step (`/api/shares` answers after 1.5 s, the player goes back at once),
now also reads the clipboard. Before the change it held the late link's text; after, it keeps what it had.

Fix: `review.js` `sharePicture`: the clipboard's text promise fails when the review is no longer the one in the picture
view (`current(r)`), so the write takes nothing. The link stays made: the next press of Share there uses it without a
second upload. `review-check` all ok.

### Not reached yet

| ID | State |
|---|---|
| R4 | Not checked. One fact: `draw.mjs` says the site runs on two Fly machines ("so the two machines of Fly draw it once"), so the review's multi-instance case applies; deploy overlap still to confirm. |
| R5 | One fact so far: the server sends `X-CM-Version` on every versioned file (`server.mjs` 116–125; `server.test.js` checks it). A missing header therefore means an older server or something between that drops headers. No change made, as the review advises. |
| R6 | No change (an intended trade-off). |
| R8 | Agreed: the engine's early-access lock is a convenience, not a security boundary. |

### Order of work from here

1. ~~R1 fix~~ and ~~the deleted-session check across the other cookie routes~~: done (above).
2. ~~R7 with two accounts in two tabs~~: done (above).
3. ~~R2 and R3 with delayed promises~~: done (above; R2's cap across two machines goes with R4).
4. R4 and R5 once the Fly topology is confirmed.
5. N2's tests (put rejected at once; put and reader both failing).

### Fix agent answer (2026-12-05 12:35)

**N2: the two tests the review asked for.**

- Root cause (fixed earlier in [be88bf4a](https://github.com/mikepenzin/cm0102-web/commit/be88bf4a)): in
  `download`'s lazy path, `cache.put` was a rejecting promise awaited only after the body was read. A refusal
  that came while the body was read was an unhandled rejection. When the reading failed first, the promise was never
  awaited at all. The fix turns the refusal into a value from the start (`web/loader.js:808`) and throws it after
  the read (`web/loader.js:816-817`).
- Proposed solution: no code change. Add the two tests the review asked for.
- Fix commit: [a01660f6](https://github.com/mikepenzin/cm0102-web/commit/a01660f6), on
  `claude/gallant-ptolemy-h7v4s6`.
- Affected files: `web/test/page-check.cjs:248-293` (the two tests) and `web/README.md:1442-1445` (what
  page-check covers).
- The tests: a JSPI start where `Cache.put` refuses `Data/staff.dat` (38 MB, a file that stays in the cache).
  1. "the cache refuses a large game file at once": `put` rejects at once.
  2. "the first try's body breaks and the cache refuses it too": the first try's body breaks after 1 KB (a
     `TypeError`), and `put` rejects 300 ms later, after the reading failed.

  Each test requires all of the following: the game starts; the log says the file was read into memory for this
  visit; in test 2, the log says the file was asked for again; there is no `unhandledrejection` event; and there is no
  page error.
- Test results:
  - With the fix: `page-check.cjs` full run, 147 ok, 0 FAIL. Both new tests ok.
  - With `loader.js` lines 808 and 816-817 put back as they were before be88bf4a: both new tests FAIL, each with an
    unhandled rejection (`"unhandled":["N2 refused at once"]` and `"unhandled":["N2 refused late"]`). No other
    test failed. `loader.js` was restored afterwards.
