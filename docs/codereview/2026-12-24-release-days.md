# Review: claude/release-days @ f14bb982, then 6acc2881, then 81935864, then 621f04e1

24 December 2026 (UTC). A feature is released in two steps, to Club Legends and then to everyone, on Admin, Early access; a new one is not released until the owner says so. Against origin/main 643f9743.

**Verdict after the fourth look (621f04e1, 25 December): ready to merge.** Looked at: the author's own commit 621f04e1 and the join.
- **`add-leagues`, the 28th new key:** not released, its row at Squad Hub's start is gone, and its window closes when it is taken back. A run under way stops with the window (the screen aborts it when it goes) and nothing is stored, as when the player closes it. `RELEASED_BEFORE` is still the live site's 41.
- **6697390b** joins 1860e928 exactly as git does by itself. Of what it brings, Add leagues (b2e66d47), the competitions' names (b21e52d1) and the season's wait after a load (f8073657) have their own reviews by others; I did not read them again. bbd5cdc7 (a test script and a line of research, no game code) has no review I could find.

Run here on this head: `release-check`, `addleagues-check`, `early-check`, all ok; 143 unit tests, all pass. No CI on this head yet. Not run: the same-save checks for the engine code that the join brings, and `locks-check`: both need the game files.

**Verdict after the third look (81935864): ready to merge.** The first small point is taken: after a way back, a tab that was open on this build keeps hidden what waits (`withNoDays`, five lines). What this browser's player had stays there until a reload, also after a sign-out in that tab; its server routes are not there any more, so that is only the page. Run here on this head: `release-check` with its new case and `careers-account-check`, all ok; the unit tests of early access, What's new and the preview, all pass. No CI on this head yet; `locks-check` still to run with the game files, as below.

**Verdict after the second look (6acc2881): ready to merge.** Only two checks and the README changed since f14bb982, no code of the page or the server, so what is below holds; no CI has run on this head. `careers-account-check` taps on a phone now, and passes here. `locks-check` has a new case, for options not released with the real engine: read, and its log line is the engine's own; **not run, by the author or by me, for it needs the game files.** The orchestrator is asked to run it before the deploy.

**Verdict of the first look (f14bb982): ready to merge once CI on this head is green** (when I looked, one browser group, review to language, was still running; the other nine jobs were green). No finding that needs an answer. Vault did not run on this head.

**Read:** early.mjs, early.js and admin-early.js whole; the diff of the server (cloud, careers, shares, onlinepass, server, admin connector), of the page (loader, onlineui, saves, settings, whatsnew, tour, preview, index.html, the Squad Hub screens), of features.js, and the new texts; README, live-readiness and the skills for what they promise. Compared with the live site's own code, dfa70246: early.mjs, features.js, settings.js, index.html, the manifest.

**Run here:**
- `release-check`, `adminearly-check`, `early-check`, `previewplayers-check`, `whatsnew-check`: all ok. 170 unit tests of the touched parts: all pass. Pictures of the admin page (laptop, phone) and of Help looked at.
- The live site's own early.mjs, main's as today's preview, and this one, on one stand-in store: the 41 keys keep their days exactly, 27 are not released, the preview writes nothing, the live code reads the same days after us.
- 1500 random runs of two servers of this build that change six features at once, with days going by, the store failing now and then (a write done whose answer is lost too), and ways back to the live site's build with its own admin at work. Never did a feature that was not released come out by itself or by a way back, never had everyone a day before Club Legends, and in the runs without failures the copy was always the record's. 500 times two servers changing different features in the same moment: no change lost.
- In the browser: the arrow keys in Saved games pass over the hidden Careers tab; Careers and Progress open while they are taken back (small points).

**Not run:** the real store, the real engine, Safari, a real phone.

## The points the author asked about

- **`takeOver`, `changedThere`, `writeCopy`:** right, by reading and by the random runs. The outside reviewer's case (two saves of one feature) gives one 200 and one 409, with nothing of the refused wave written. It rests on the store's conditional writes, as the author says.
- **`withNoDays`, `applyGates`:** right. A page from before in an open tab gets a day 14 days on, so it does not show such a feature as open.
- **Is anything gone that a player has on the live site?** No. `RELEASED_BEFORE` is the live site's 41 keys, none more and none fewer, with the same `everyone` and `legends` marks; no option of the live Settings has another key now; what the manifest loses while `install-app` waits (shortcuts, .sav files, pictures) the live site does not have.

## Small points (no answer needed)

- **After a way back, a tab that was open** (taken, 81935864)**.** The live site's older server sends no `hidden`, and `isHidden` then says no for every key. Run: a page of this build that gets such an answer shows Careers, and `earlyState` is open for `substitutes` too, for any player. A page asks again only at a sign-in, a sign-out or a change of the statistics choice, so it is rare, and a reload ends it. The README says "nothing that waits comes out". One line in early.js would hold it: an answer whose `early` has no `hidden` counts as no answer (`WAITS`, `hadBefore`).
- **Taken back while its tab is open:** Saved games or Squad Hub stays on the tab that went, empty or with its one line, until the player chooses another. The same rare moments.

## What can a player no longer see or do after it?

On the main site nothing they have today. The 27 new features, which would have come to Club Legends by themselves with the next deploy, now wait for the owner. The preview shows everything, as before.

For the owner and the admins: the preview's admin page no longer changes days, only the main site's does.

**For the orchestrator, before the deploy:**
- That new features wait for the owner's release is described as the owner's wish of 25 December; I know it only from the branch.
- A day that somebody saved on the preview's admin page for one of the 27 counts as released at the first run. The author says so too: look at the list Not released right after the deploy.
- claude/live-next-texts names features that no player will see yet, and must change before it is merged (docs/live-readiness.md says how).
- A wave before 2 January goes to every signed-in player, for each is a Club Legend until then.
