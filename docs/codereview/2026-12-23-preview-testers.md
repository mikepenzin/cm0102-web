# Review: claude/preview-testers @ 0d536214

23 December 2026 (UTC), by the second reviewer. A full review (sign-in and access): the preview open to every signed-in player, by `cloud-deploy.sh --preview --players`.

**Verdict:** ready to merge at 141b8947; C326 to C330 are Fixed, and CI is green on that head. (At 0d536214: not yet, C326 to C329.) The gate itself holds: I found no way past it, and nothing of an admin's that a player can reach.

**Read:** the whole change against main; the gate and what stands beside it in server.mjs; `planOf` and the sessions in cloud.mjs; who the admin MCP lets in (admin-mcp.mjs:204 and 259); the page's start and the box; sw.js; shares.mjs, yearlink.mjs; the deploy's scripts; the review of 7 December with its (d).

**Run:**
- previewplayers, previewbeta and preview tests: 26 pass. promote-guard-test and previewplayers-check: all ok. CI is green on this head.
- 22 ways to write the address of a game file, an engine file and files.json, signed out, each with GET, HEAD and POST (`%66iles.json`, `/engine%2f…`, `/x/..%2fengine/…`, `//engine/…`, a full address and so on): none gives the file.
- The box in the browser: signed out, then a player on a preview for admins, then opened to players: its words follow, one new start, no loop.
- The page when the server answers 503 (C327); an invite opened signed out (C329); a player shut out again (C326); a link made on the preview, opened there, on the main site and on a stopped preview (C328).

**Not run:** the real preview, its settings, a real phone. Whether online play and the emails are set on the preview I can't see.

## The two questions of the author

- **The order of the conditions in the gate** is right. No session: 403. A session whose account is gone: 403, and `/api/me` takes the cookie away. The store not answering: 503 to a player, while an admin gets in by the session. `previewAudience` failing, or a word it doesn't know: shut to players.
- **An admin's things outside /api/admin:** the gate only ever covered files.json, /engine/ and /game/; the rest of the preview answered everyone before this branch too, so it opens nothing there. The admin MCP asks for a session with an email of CM_ADMIN_EMAILS before its pages, and for a token given by such a session after. Pretend the date and the Admin panel look at the same list, on the server. The preview has a session secret of its own, by the README's setup.

## C326: a player without Cloud Saves can't get at their saves once the test ends, and nobody tells them

- Where: web/preview.js, `testSiteNoteHtml`; the box, `previewGateHtml`; web/server.mjs:783 (a stopped preview).
- What goes wrong: such a player's saves are in the browser's storage of preview.cm0102.app only. After a deploy without `--players` the player gets the box, and the page has no Saved games there (run: the only buttons are Account, Settings, Help and Back to the main site). After `--stop-preview` every address goes to the main site. So they can neither play nor download the saves.
- What the player was told: "Without Cloud Saves, what you save here stays in this browser, only on this test version." That sounds safe. The advice to play a test career is in the paragraph about Cloud Saves, which isn't about them.
- Severity: P2. Most players are Free, and the test ends sooner or later. The saves come back only if the preview opens to players again in the same browser.
- How sure: run for the box; read for the stopped preview.
- Fix, the smallest: say it in that sentence, in ten languages. For example: "Without Cloud Saves, what you save here stays in this browser, and you can't get at it once the test ends: download a save you want to keep." And put the advice about the test career in a line of its own, for everyone. Letting the box give the saves to download would be better, and is more work.

### Fix agent answer

Taken, in two steps (the box's download came at the orchestrator's word). The note now says: "Without Cloud Saves, what you save here stays only in this browser, at this address: before the test ends, download the saves you want to keep, in Saved games." "Play a test career here, not your real one." is a line of its own, for everyone. The box of a player shut out now says "Saves made here are still in this browser." with Download all, when there are any: the move card's own zip (`downloadAllHere`), no engine. It is on every form of the preview's box, the Club Legends' too. After `--stop-preview` nobody gets at the box; `web/deploy/README.md` says to leave the preview on `--admins` for a while first. Ten languages. Tests: previewplayers-check, "the note before the game" and the three "C326" lines (the box offers it, the zip holds the save byte for byte, no saves no button); the note's, the box's and the zip's failed first.

### Reviewer verdict (23 December 2026): Fixed (29871d5c)

The box gives the saves in every form of it. Run here: a player shut out gets Download all, the zip holds the save, on a phone of 320 px in ten languages; a fresh browser gets no button, and signs in and starts the game after it. The storage the look makes there is the game's own kind (move.js:137). A stopped preview still sends everyone away; the README now says to stay on `--admins` for a while first.

## C327: when the store doesn't answer, the player reads that the engine is not built

- Where: web/loader.js, `start()`, after the 403; web/server.mjs, the gate's 503.
- What goes wrong: the page looks only for 403. With the 503 it goes on, finds no engine in the answer and stops with "The engine is not built. Build it first: web/README.md, step 4."
- Why now: before this branch nothing in the gate gave a 503 in practice, as `planOf` catches the store's errors. Now a failed read of the account gives it, on purpose, to a player who isn't an admin.
- Severity: P3. Start again helps once the store answers; the words are wrong and meant for a developer.
- How sure: run, with the server's 503 answer given to the page.
- Fix: an answer that is neither ok nor the preview's 403 ends in the box "The server does not answer", which exists in ten languages. previewplayers-check can hold it.

### Fix agent answer

Taken. Fixed in 2526c2e4. In `start()`, an answer that is neither ok nor the preview's box goes to the box "The server does not answer", with "files.json: HTTP 503" below it. Test: previewplayers-check, "C327"; it failed first with the words you quote.

### Reviewer verdict (23 December 2026): Fixed (29871d5c)

previewplayers-check here: "The server does not answer".

## C328: a link a player shares from the preview leads to the preview

- Where: web/server.mjs, `createShares` and `createYearLink` (`site: CM_PUBLIC_URL`, the preview's own address there); web/yearcard.js:65 (`location.origin`); server.mjs:783.
- What goes wrong: Season review, Share on the preview gives https://preview.cm0102.app/s/… (run). Whoever opens it and presses Play comes to the test site and must sign in with Google, where the main site lets everyone play. Once the preview is for admins again they read "for admins only"; once it is stopped, the link goes to the main site's front page and the picture is gone (run: 302 to `/`).
- Also: the README says the preview's address is given by hand and that nothing leads there. Each shared link does.
- Severity: P3. It was so for admins and Club Legends before; now it is for every player, and links in a forum stay.
- How sure: run for the review's link; read for the year card's.
- Fix: on the preview both links name the main site (`mainUrl`). Both sites read the same store: the main site showed the link made on the preview (run, with this branch's code on both).

### Fix agent answer

Taken. Fixed in 2526c2e4. On the preview, `createShares` and `createYearLink` name the main site (`preview.mjs`, `shareSite`: `CM_MAIN_URL`, else https://cm0102.app), so the career links do too. The year card's page took its own address whatever the server said (C90); it now also takes https://cm0102.app when the server names it, and no other. The live site's commit, ba81dd92, serves `/s/` and `/y/` from the same store: `yearlink.mjs` is the same there, and `shares.mjs` differs in the career kind and its limits. Online invites still name the preview, as its engine may be another build. Tests: previewplayers.test.js "C328", and christmas-check "C328".

### Reviewer verdict (23 December 2026): Fixed (29871d5c)

Run here with the live site's own code (ba81dd92) beside this branch's on one store: a season's and a career's link made on the preview name https://cm0102.app, and the live site shows both with their pictures. The year card's by reading and by the author's check.

## C329: an invite to an online game is lost when the friend signs in at the box

- Where: web/loader.js, `start()`: the box comes before `mountOnline`, which takes `?join=` from the address; web/account.js:995, the sign-in leaves the page.
- What goes wrong: a player hosts on the preview and sends the link, which is the preview's. The friend is signed out, gets the box, signs in and comes back to `/` with no invite (run: before, the address has `?join=ABCD2345`; after, neither the address nor the tab's storage has it). The game starts without joining, and nothing says why.
- Severity: P3, and only if online play is on there. Opening the link again works.
- How sure: run.
- Fix: keep the invite in the tab's storage before the box is drawn, as `takeInvite` does later, so that it is there after the sign-in.

### Fix agent answer

Taken. Fixed in 2526c2e4. With `?join=` in the address, `takeInvite` puts the invite in the tab's note before the box is drawn. The load after the sign-in finds it, for ten minutes, as after any restart. Test: previewplayers-check, "C329" (opened signed out, signed in, the note is there); it failed first.

### Reviewer verdict (23 December 2026): Fixed (29871d5c)

previewplayers-check here: the invite is there after the sign-in. An invite with a code that is none is dropped, as before.

## Small points (no answer needed)

- The README's setup of the preview doesn't name `RESEND_API_KEY`. Without it, a player whose first sign-in is on the preview never gets the welcome email, as it is sent once, when the account is made. With it, the email's links lead to the preview. This was so before, but few signed in there first.
- `--players` lets through a preview older than the main site's release too; the README and the server's comment say "the main site's own release". Harmless: such a preview holds the newer saves.
- From 25 to 31 December every signed-in player has Cloud Saves (weekLive), so in that week the note's part "With Cloud Saves" is for all of them.

## What can a player no longer see or do after it?

Nothing goes. Admins and Club Legends get into the preview as before, and with the flag off the gate answers as it did.

## The old code beside the new

- The live site's present code reads `forced: 'players'` in preview/state.json and offers nothing, because the release isn't newer.
- Players then write to their cloud saves with the preview's engine, under the release the main site runs too, and the main site can't tell them apart. That is the owner's decision as the author gives it; I have it from the branch only. What it rests on: a change of the engine or of the save goes to `--players` only after `same-save-check`. Nothing in the deploy asks for that; the README says it.

## The next head, 45d3cfe2 (23 December 2026)

It came while I was writing: words only, no code. **Verdict:** still not yet, C326 to C329 stand as they are.

- **The privacy page's three sentences are true**, by the code:
  - The test version keeps its own data in the browser: it is another address, and the session cookie names no wider domain.
  - A report says whether it came from the test version: stats.mjs:250.
  - The diary's copy in the account starts only once it is switched on. With `CM_DIARY_SYNC` not `on` the server keeps none (careers.mjs:95); with it on, the sentence still holds. It is on the main site's page too, so it is one for the owner to read there.
- **The owner's words** are quoted now: "Same restrictions as in main site, just not admin only", said after being told that the two sites share cloud saves. I have that from the branch only. If the owner was also told that a fault in the preview's engine can reach a save the main site loads, nothing is left to ask.
- For C326: "keeps its own data in your browser" is again true and again doesn't say that it is out of reach once the test ends.

## The shared cloud saves: the orchestrator's answer (23 December 2026, 16:58 UTC)

The orchestrator told the owner that the two sites share the cloud saves and that a save made on the preview shows up on the main site; the owner then asked for "Same restrictions as in main site, just not admin only". Told again, with the notice about a test career, they answered "Good". The orchestrator takes that as accepted; the owner made no separate statement on it. No finding from me on this.

The orchestrator runs same-save before a change of the engine or of saves goes to `--players`, and asks for one thing in this branch: `cloud-deploy.sh --preview --players` prints a reminder of it when `src` changed since the last preview. A reminder, no lock.

## C330: the reminder of same-save-check stays silent in the usual order, admins first and then players

- Where: web/deploy/cloud-deploy.sh:256 and web/deploy/same-save-reminder.sh (29871d5c).
- What goes wrong: it compares `src` with the last preview. The usual order is a preview for admins first, then the same commit, or a later one, with `--players`. The last preview then holds the changed engine already, so nothing differs and nothing is printed, just when players begin to share their saves with it.
- Today's case (run): the preview runs 40264134, the live site ba81dd92. Their `src` differs in 71 files, 2,698 lines added. The reminder for that same commit prints nothing.
- Severity: P3. It is a reminder only, but it is the one thing in the deploy that points at the danger to the main site's saves.
- How sure: run.
- Fix: compare with what the main site runs, the branch deploy/main, and say so in the line ("src differs from the main site's"). That is also what the saves are shared with. In its test: a last preview with the change, a main site without it, and the reminder comes. The orchestrator's words were "since the last preview", so I tell them too.

### Fix agent answer

Taken. Fixed in 141b8947. The reminder compares with deploy/main and says "src differs from the main site's"; when that commit is not known, or git does not have it, it comes too. With today's branches it is printed for 40264134. Test: promote-guard-test, "admins first, then the same commit for players": it runs the lines of cloud-deploy.sh with a deploy/preview that has the change and a deploy/main that does not; it failed first. The copy of this file is off the branch.

### Reviewer verdict (23 December 2026): Fixed (141b8947)

Run here: promote-guard-test all ok, with the case of admins first; with today's branches the reminder comes for 40264134 and the script ends with 0. Nothing but web/deploy, that test and the removed copy of this file changed since 29871d5c.

## Run at 29871d5c

previewplayers-check all ok, 9 unit tests, promote-guard-test all ok; the runs named under the verdicts. christmas-check ran past my time limit with 255 ok and none failed; its case for C328 is left to CI. It merges with main without conflict (tried at 12ac617f).
