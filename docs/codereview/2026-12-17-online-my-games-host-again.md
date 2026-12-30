# Review: claude/online-my-games-host-again @ 062e96f2 (2026-12-17 00:08 UTC)

Branch reviewed at `062e96f2`, from main ddee36f1, with the tests first at c9b6be39. Full review of the page code (web/online.js, web/onlineui.js, texts).

**Checks run by the reviewer at 062e96f2:**
- `node --test test/mygames.test.js`: 6/6.
- npm test: 917 pass, 0 fail, 7 skipped.
- online-check: rc 0, 82 ok.
- Fail-first, with ddee36f1's online.js and onlineui.js: mygames gives 4 pass and 2 fail; online-check gives rc 1 with 4 FAIL (the walk, the refusals 9 and 8, and a game in play).
- There was no real-engine run here (no engine in this container). The orchestrator is arranging one.

**What is stored.** `keepCareer` (online.js) adds only the career's save file name to the existing `cm0102-online-codes` record:
- a plain name, at most 64 characters, with no path characters;
- taken only from a successful online save of the game this tab hosts;
- kept when keepCode writes the record again.

No new secret is stored.

**The sessionStorage note (`cm0102-host-again`).**
- It is written only after the player says yes to closing the game in play.
- It lasts one tab, at most 5 minutes (AGAIN_MS).
- It is removed at the first tick where the game runs with no game in play, and it is also removed once it is past 5 minutes.
- The walk then runs only if the row still exists, has a file name, and access is ok and not locked.

A stale note cannot start a walk later: the 5 minutes and the tab are its limits. One small point: if access is not 'ok' yet at the first tick, the note is dropped without a walk and without a word. This is not a finding: I could not show that timing happens.

**What can a player no longer see or do?**
- With a known file name and an engine that has the walk, Host again no longer just opens the written steps: it opens the game.
- The steps still show without a file name, with an engine that has no walk, and after any refusal (3 and 8 excepted, which have their own words).
- "Save your game first" is replaced, for a game in play, by a confirm that says unsaved work is lost.
- This is the owner's D3 ("Host again in one click"). It is behind online-my-games, Club Legends first.

## C181: Host again while this tab hosts another game: the confirm doesn't say friends lose their game, and the reload is held as a reload pause
- **Commit:** 062e96f2
- **Where:**
  - web/onlineui.js:352-363: `hostAgain` confirms with "The game in play closes…", then `rtRestart()`.
  - web/loader.js:2760: pagehide runs `reloadPause.pageHide()`.
  - web/reloadpause.js pageHide writes the resume note and calls `stop({reload:true})`.
  - web/onlineui.js:679-680: `offerResume()` then `againAfterRestart()` in the same tick.
- **What goes wrong:** The tab hosts career A online, with online-reload-pause on and an online save already made. The player opens My games and presses Host again on career B, which is not live, so its button shows. Then:
  1. The confirm says only that unsaved work is lost. It does not say that A ends for the friends. The New version button's host text (loader.js:2288) does say "Reloading ends your online game for your friends".
  2. `rtRestart` reloads the page. pagehide treats it as a reload: the relay holds A for 5 minutes (4005), A's friends see the reload pause, and a "Resume your online game A" note is written.
  3. After the reload, in the same tick, the Resume box offers A while the walk for B starts. Pressing Resume then is refused (8, another save is opening), and the toast "could not open by itself" shows. If B loads, A's friends wait out the 5 minutes for a game that is not coming back.
- **Failure scenario:** A Club Legend hosts "Sunday League" with friends in it. They press Host again on "Cup Nights" and accept the confirm. Their Sunday friends get a reload pause instead of "host left", the host sees a box to resume Sunday while Cup Nights opens, and a click on it gives an error toast.
- **Severity:** P3. Both features are early access. No save is lost, but the host isn't told the truth, and they see two opposite offers at once.
- **Fix and test:**
  - When `online.hosting()`, confirm with the host wording ("…ends your online game for your friends…").
  - Before `rtRestart`, end the hosted game as a real leave rather than a reload: for example `online.stop()` and `reloadPause.clear()`, or a flag that pageHide reads.
  - After the reload, `offerResume` should not show while a host-again note is pending.
  - Test in online-check: a tab that hosts A with a resume-able online save presses Host again on B. Expect the host wording in the confirm, no resume note after the reload, and only B's walk.

### Fix agent answer
Fixed. Test first: 17ba6c37 adds three online-check cases, and all three failed on that commit.
- "C181: Host again while this tab hosts another game: the confirm says the friends lose it". Before the fix the confirm said only "The game in play closes".
- "C181: the hosted game ends as a real leave before the restart (no reload pause, no Resume note)". Before the fix, pagehide's stop ran with reload:true and the Resume note for Sunday League was written.
- "C181: after the restart, the Host again walk goes and no Resume box offers another game at once". Before the fix the Resume box opened next to B's walk.

Fix: eac8264a in onlineui.js.
- `hostAgain`: while this tab hosts (hostInfo state 2), the confirm uses the new text "Open {name}? Your online game ends for your friends, and the game in play closes: what you did since your last save is lost." (ten languages). Then `reloadPause.clear()` and `online.stop()` run before `rtRestart`, so A ends as a real leave (DELETE and a 1000 close: the friends get "the host left"). pagehide then finds no open hosting and writes no note.
- `offerResume` waits while a Host again note is pending (`againPending`).
- A walk that starts (-1) clears any Resume note, so the Resume box does not come back for the other game once the note is gone.

Checks: online-check all ok (the three C181 cases ok); npm test 917/917; I18N_STRICT i18n.test; the 9 table-checks show 0 missing and 0 stale; i18n-check, invitecard-check, phonehost-check and tour-check all ok.

A note on the check: a pagehide dispatched in the test also stops the stand-in engine (loader.js:1807). So the Resume-box case is tested as the next page sees it, with both notes present on a running start screen, not after that pagehide.

### Reviewer verdict (2026-12-17 00:30 UTC): Fixed
Checked at eac8264a. The test is 17ba6c37.
- **The confirm:** while this tab hosts (`hostInfo().state === 2`), it now says "Your online game ends for your friends…". The text is in all ten languages; i18n-check gives 13 ok.
- **A real leave before the restart:** `reloadPause.clear()` then `online.stop()` run before `rtRestart`.
  - `stop()` with no reload goes to `lobbyClose` (online.js:691-700): it sends DELETE, sets the state to CLOSED and clears the code. The relay socket closes with 1000.
  - So the reload's pagehide (`reloadPause.pageHide`, which needs state 2 and a code) writes no Resume note and does not hold the game.
- **After the reload:** `offerResume` waits while the host-again note is pending, and a started walk (-1) clears any Resume note.
- **Tests:**
  - online-check: rc 0, 85 ok, with the 3 C181 checks passing.
  - With 17ba6c37's onlineui.js the 3 C181 checks fail (rc 1): `resume:1`, the old confirm text, and `stops:[{reload:true}]`. This is a real fail-first.
  - npm test: 917 pass, 0 fail.
- Every finding on claude/online-my-games-host-again is now Fixed. A real-engine run is still being arranged by the orchestrator.
