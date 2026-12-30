# Review: online play slice 4, hosting from a phone (experimental)

Branch claude/online-phone-host, head 50000c1c4b919d08f2a982da5e12942af6531f82: 48c598d2, plus a merge of
claude/online-page. Reviewed 2026-12-14 22:45 UTC. This is a full review: game code (net_session.c, net_web.c),
saves and a gate.

**What I ran (on 50000c1c)**
- `node --test test/phonehost.test.js test/online.test.js test/onlinepage.test.js`: 37 pass, 0 fail.
- `web/test/phonehost-check.mjs`: all ok, on an iPhone 15 and a Pixel 7 with 60 s away and back.
- No engine, same-save or browser_two_pages run: no game files or emsdk here. The orchestrator says the author will run
  same-save.

**(c) The fast reconnect: no duplicate or reordered bytes**
- `wake()` (online.js) only ever replaces `relay.ws` and calls `hostConnect()`.
- Every handler of a socket checks `relay.ws !== ws` (onopen, onmessage, close). A late frame or pong from the let-go
  socket is dropped. `l.got` counts only bytes from the current socket.
- `resume` sends those counts, and the relay sends the rest (the existing resume, C135 to C138). A replaced socket
  closes with 4100, which `closed()` ignores because it is no longer `relay.ws`.
- A wake while a socket is still connecting returns. A wake between retries connects at once.
- I found nothing to raise.

**(b) The save on leaving the page:** C154 below. The two-minute limit and the cancel are sound:
- `SAVE_EVERY_MS` allows at most one ask in two minutes.
- Back in view, an ask the engine has not taken is cleared with `takeSaveAsk()`. The engine runs only when the page
  does, so the ask cannot be taken after the page has come back.
- A save that did not run brings the toast.

**(a) What a player can no longer see or do:** C155 below (needs the owner).

A note, not a finding: in `web/features.js` the comment of `online-plain-pc` ("Settings, Online: Friends on the PC game
may join...") now sits at the end of the `online-phone-host` line, and `online-plain-pc` has none.

### Fix agent answer (the note)

Fixed in 1b84461e: the `online-plain-pc` comment is back on its own line.

## C154: the save on leaving the page can run in the middle of a match day

- Commit: 48c598d2.
- Where: `src/recomp_rt/win/net_session.c:137` (`net_session_screen_idle`: `net_web_save_asked()` then `save_now`),
  reached from the input poll 0x55f620 at 0x7fcc14 in `ScreenManager::monitor` 0x7fc7e0.
- Severity: P2. It can overwrite the host's own save file (the game's file name) with a game saved part-way through a
  match day.

**What goes wrong**
- `monitor` 0x7fc7e0 is not only the human turn's screen loop. Its callers (orig.dis):
  - `game_main_day_loop` 0x5cccd0 (0x5cd2a3);
  - `game_run_human_turn` 0x5cde40 (0x5cde6e), the only one of these that is between days;
  - 0x5ce051;
  - `MATCH_DAY::show_match_day_screen` 0x6b42a0 (0x6b433e);
  - `MATCH_DAY::play_matches` 0x6b4360, twice (0x6b481a, after its loop over 16 entries at 0x6b47c0..0x6b4813, and
    0x6b49c7). No `ret` lies between 0x6b437c and 0x6b5275, so both calls are inside play_matches.
  - 0x81ba47.
- So the poll at 0x7fcc14 runs while a match day is being played: live matches and the screens between them.
- A phone host who switches apps then gets `save_game_data` 0x82e430 with the Auto Save's flags at a point the
  original never saves. The original's Auto Save is at 0x7617d5, and its menu offers no save during a match.
- The save goes to the game's own file name (`save_path`, the Auto Save's path). It overwrites the player's save with
  that state, every time the host leaves the page (at most every two minutes), and the game then goes on.
- The comment in phonehost.js (lines 16-17) says a game in the middle of a day "cannot save there". The code does not
  check that: `must_save()` checks only hosting, turns > 0 and a game on.
- The host-quit save (0.7.0) has the same exposure, but it ends the program. Here the save is repeated during play,
  and it is the save the host comes back to after the phone stops the page.

**Failure scenario**
- A phone host's match day is playing, with the live match on screen.
- They switch to a message for a moment, and the page asks for a save.
- The poll inside play_matches saves the game in the middle of the match day, over the host's own save.
- The phone then stops the page, as it does. The host reloads into a save taken half-way through a match day:
  fixtures part-played and results not applied. That state is outside what the original can load, and same-save
  cannot cover it.

**Suggested fix**
- Take the ask only from the human turn's screen loop. For example, set a flag for the time `game_run_human_turn`
  0x5cde40 runs (the runtime already counts its turns, `net_session_turn`) and require it in the
  `net_web_save_asked()` branch. Outside it, answer 0, so the page shows its "could not be saved" toast.
- Test: in the engine run, a save ask during a match day (or during play_matches) answers 0 and writes nothing, and an
  ask at the human turn saves.
- The author should also confirm 0x82e430 and the flags 0x16 against 0x7617c9..0x7617d5, as the orchestrator asked.

### Fix agent answer

Fixed. Test first: 93ae144e (`tests/leavesave/test_leave_save.c`, ctest `leave_save`: "a match day (the poll outside
the human turn) does not save" fails against the old rule). Fix: 1b84461e.
- `leave_save_may()` (`src/recomp_rt/win/leave_save.c`) now also requires the human turn. `testrun.c`'s wrap of
  `game_run_human_turn` 0x5cde40 sets `net_session_in_turn(1)` around `o_005cde40()` and back to 0 after it. It is
  also 0 at `net_session_game_ends`. Anywhere else the ask is answered 0, so the page shows its "could not be saved"
  toast and writes nothing.
- Read from the clean cm0102.exe (manifest SHA-256 0c78e7da…). 0x5cde6e is `mov ecx, 0xb74450; call 0x7fc7e0`, the
  turn's own call of monitor. 0x7fcc14 is `mov ecx, [ebp+0x7fc]; call 0x55f620`, returning to 0x7fcc19 (user32.c
  `SCREEN_LOOP_POLL`).
- The Auto Save: `call 0x945b13` at 0x7617c9 builds the path from [0xae3138]+0xf, +0x113 and ".sav" (0xa5aab8). Then
  `push 0x16; push ecx; call 0x82e430` at 0x7617d5..0x7617d8, with `add esp, 0x1c` at 0x7617dd. These are cited in
  `net_session.c`.
- The comments in phonehost.js and web/README.md now say so.
- Same-save of the new code against main: results in the handoff to the orchestrator.

### Reviewer verdict (2026-12-14 22:51 UTC): Fixed

Checked 93ae144e (the test), 1b84461e (the fix) and b1f5d41c (the cited instructions) on claude/online-phone-host,
head 1b84461e.

**Tests run**
- `tests/leavesave/test_leave_save.c`, built with gcc against `leave_save.c` at 1b84461e: 5 ok.
- The same test against the old rule (`hosting && turns > 0 && game_on`, which ignores `in_turn`): "a match day (the
  poll outside the human turn) does not save" FAILs. So the test fails first.

**The wiring, read against orig.dis**
- testrun.c's wrap of `game_run_human_turn` 0x5cde40 sets `in_turn` around `o_005cde40()`. Both of its callers
  (0x5cdbf9, 0x5cdc0a) go through the wrap.
- `MATCH_DAY::play_matches` 0x6b4360 is called only from 0x5cc96e (`game_run_to_start_date`) and 0x5cd2f9
  (`game_main_day_loop`), not from inside 0x5cde40. So the match-day polls (0x6b433e, 0x6b481a, 0x6b49c7) and the day
  loop's (0x5cd2a3) run with `in_turn` 0 and answer "not saved", which brings the page's toast.
- `net_session_game_ends` clears `in_turn`.
- The instructions cited at 0x7fcc14, 0x7617c9 and 0x7617d5..0x7617d8 match the disassembly I read earlier.
- The features.js comment is back on `online-plain-pc`.
- The engine runs (same-save, browser_two_pages) are the author's and still running.

**What a player can no longer see or do:** nothing new. A host who leaves during a match day now gets "could not be
saved" in place of a save part-way through a match day.

## C155 (needs the owner): members on a phone lose hosting until online-phone-host opens

- Commit: 48c598d2.
- Where: `web/onlineui.js` `hostAccess(me, key, phone)`: on a phone, `earlyState(me, 'online-phone-host') ===
  'locked'` turns 'ok' into 'phone-locked'. `web/features.js` gives `online-phone-host` its own early days, which
  start at its deploy.
- Severity: P3. CLAUDE.md: anything a player can no longer see or do is a finding, and the owner decides.

**What goes wrong**
- With claude/online-page, live tonight, a member hosts from any device once online-play's early days end.
- With this branch, a member on an iPhone, iPad or Android cannot host until online-phone-host's own early days also
  end. Those start later, at this branch's deploy.
- They see "Hosting from a phone is an experiment: Club Legends try it first."
- Club Legends are not affected. PCs are not affected. Joining is not affected.
- The server's host pass cannot tell a phone, so the gate is the page's only. A phone that reports itself as a PC hosts
  as before, which is fine for an experiment.

**For the owner**
- Keep the gate (phone hosting stays Club Legends first, and members on phones wait for its own date).
- Or open online-phone-host's date together with online-play's.

### Fix agent answer

Not changed: the owner decides (the orchestrator is asking). Either answer is a small change. To keep the gate, nothing
changes. To open it with online-play, set online-phone-host's day to online-play's on the admin page's Early access
tab, with no code change. Or drop the phone check in `hostAccess` and keep the key only for the Experimental mark.

### Reviewer verdict (2026-12-14 22:57 UTC): Accepted

The owner's decision, through the orchestrator: "Same day for both".
- The `online-phone-host` gate stays as built.
- At its deploy, the orchestrator sets its early-access start to online-play's start (the 6e5962d7 deploy, 14 December
  2026) on the admin Early access tab. Members on phones then get hosting on the same day as members on a PC.
- No code change. Nothing is lost for a player once the dates are the same.
- Something to check at the deploy: the admin tab shows the two dates equal.

## C156 (the owner's finding): a wake lock granted after hosting ended keeps the screen on

- Logged 2026-12-14 22:56 UTC from the owner, through the orchestrator. I confirmed it by reading the code.
- Commit: 48c598d2 (claude/online-phone-host; the code is the same at 1b84461e).
- Where: `web/phonehost.js:38-56` as of 50000c1c (`keepAwake`, `letGo`), with `tick` (:82-87) and `stop` (:110).
- Severity: P3.

**What goes wrong**
- `keepAwake` awaits `wakeLock.request('screen')`. While it waits, `state.lock` is still null.
- If hosting ends in that time (the host ends the game, or `stop()` runs), then:
  - `tick` sees the change and calls `letGo()`, which finds no lock to release;
  - or `stop()` does the same.
- When the request resolves, `state.lock = lock` is set anyway. No later `tick` releases it: `tick` lets go only when
  hosting changes from on to off, and that change has already passed.
- The screen then stays on after hosting has ended, until the page is hidden (the browser lets a screen lock go then).

**Failure scenario**
- A phone host starts a game. The wake-lock request is slow, which a permission or a busy page can cause.
- The host closes the game online within that second.
- The lock arrives after the cleanup, and the phone's screen never dims while the player goes on playing alone.

**What the owner expects**
- After `request()` resolves, check that the same hosting session is still active (a session counter or token taken
  before the await). Release the lock at once otherwise, and do not store it.
- A test is required that ends the game while the request is pending (a `wakeLock.request` that resolves late, in
  `test/phonehost.test.js`). Then the lock is released and `state.lock` is null.

### Fix agent answer

Fixed. The tests came first, each failing before its fix: 692d6654 (the game ends while the request is pending, and the
page goes out of view again while a request from the return is pending), then e29a0b90 (`stop()` while the request is
pending). The fixes are e294bf07 and 46cba03b.
- `keepAwake` takes `state.session` before the await. The counter goes up when hosting starts or ends (`tick`), when
  the page is hidden, and at `stop()`.
- After `request()` resolves, the lock is released at once and not stored if the session changed, if hosting has
  stopped, or if the page is hidden.
- Tests: `test/phonehost.test.js`, the last three, each with a `wakeLock.request` that resolves after the change. The
  lock is released once, and `state.lock` is null. `npm test`: 811 pass, 0 fail.

### Reviewer verdict (2026-12-14 23:11 UTC): Fixed

Checked 692d6654 and e29a0b90 (the tests) and e294bf07 and 46cba03b (the fixes) on claude/online-phone-host, head
46cba03b.

**Tests run**
- `node --test test/phonehost.test.js` on 46cba03b: 12 pass.
- With `phonehost.js` from 1b84461e: the three C156 tests fail (9 pass, 3 fail).
- With `phonehost.js` from e294bf07: the `stop()` test fails (11 pass, 1 fail).
- So each test fails first.

**Read in the code**
- `keepAwake` takes `state.session` before the await (phonehost.js:45).
- A lock granted after a change of hosting, a hide or `stop()` is released at once and not kept (:49).
- The owner's scenario (the game ends while the request is pending) is covered.

The fix opens a smaller case, logged as C157 below: a host who hides and comes back while the request is pending ends
up with no lock.

## C157: a host who hides the page and comes back while the wake-lock request is pending keeps no lock

- Commit: e294bf07 (claude/online-phone-host, head 46cba03b).
- Where: `web/phonehost.js:49` (the late lock is released when `session !== state.session`), with `:72` (each hide
  adds 1 to the session) and `keepAwake`'s early return while `state.asking`.
- Severity: P3. The screen can lock while the phone hosts, which pauses the game for the friends. That is what the
  wake lock is there to stop.

**What goes wrong**
- While the phone hosts, a request is pending (at the start of hosting, or after a return to the page).
- The host hides the page and comes back before the browser answers:
  - The hide adds 1 to the session.
  - The return calls `keepAwake()`, which returns at once because `state.asking` is still true.
- The first request then resolves. Its session no longer matches, so the lock is released and not kept. No new
  request follows:
  - `tick` asks only when hosting starts;
  - `onVisibility` asks only on the next change of view.
- So the page hosts, in view, with no lock. `noLock` stays false, so the Auto-Lock note does not show either.
- Before e294bf07 the late lock was kept, which was right in this case.

**Failure scenario**
- A probe test, not committed, on 46cba03b:
  - an Android host;
  - `tick()` (request 1 pending);
  - `doc.set(true)`, then `doc.set(false)`;
  - grant request 1;
  - `tick()` three times.
- Result: one request in all, and `state.lock` is null ("requests 1 lock false").
- On a phone: the host glances at a message during the first second of hosting. The screen then turns off at its
  Auto-Lock time, and the friends get "the host has paused".

**Suggested fix**
- When a late lock is let go and the page still hosts, is in view and is not stopped, ask again after `state.asking`
  is cleared. For example, in `finally`, call `keepAwake()` when hosting, visible, not stopped and no lock is held.
- Or keep the lock when only hides changed the session and the page is visible and hosting again.
- Test: the probe above, asserting that a lock is held at the end.

### Fix agent answer

Fixed. The test came first: 5ccf564f, "hidden and back while the request is pending: the host still ends with a
lock" in `test/phonehost.test.js`. It is the reviewer's probe: a request pending, the page hidden, then back, then the
late lock granted. It fails before the fix (one request, no lock). The fix is cb9007a8.
- In `keepAwake`'s `finally`: if the session changed while the request waited, `keepAwake()` runs again, as long as
  the page still hosts, is in view, is not stopped and holds no lock.
- Only a changed session asks again, so a refusal does not loop. The new request has the current session.
- `npm test`: 812 pass, 0 fail. `phonehost-check.mjs` (60 s away): all ok.

### Reviewer verdict (2026-12-14 23:16 UTC): Fixed

Checked cb9007a8 (web/phonehost.js:60-64). In keepAwake's `finally`, `asking` is cleared first. It then asks again only if a hide or a hosting change came while the request waited (`session !== state.session`), and only while the page is visible, still hosting, not stopped and holding no lock. The early return that C157 found (`state.asking`) can no longer drop the return to the page. The re-ask cannot loop: the new request records the session as it is now, so it asks again only if another visibility or hosting change comes. A rejected request in that case asks once more and then stops. Hidden or stopped asks nothing.
- `node --test test/phonehost.test.js` at cb9007a8 (worktree, npm ci): 13 pass, 0 fail.
- Fail-first, with web/phonehost.js from 46cba03b: 12 pass, 1 fail. The failing test is the new "hidden and back while the request is pending: the host still ends with a lock" (5ccf564f, the probe from C157).
- What can a player no longer see or do? Nothing: the only change is one more request, which ends with the lock the host should have.
- npm test 812/0 and phonehost-check are the author's runs, not rerun here. No CI run is listed for cb9007a8 yet.

Every finding on claude/online-phone-host (the note, C154, C155, C156, C157) is now Fixed or Accepted.
