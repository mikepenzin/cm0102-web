# Review: claude/start-blocked-parts @ a36eebdb

Date: 23 December 2026, UTC. Base: main 7989f6cc.

**Verdict: the change does what it says and breaks nothing; two findings to answer first.** C272 is three lines of the
same kind. C273 is on the live site today, and this branch lets more players reach it.

Read: the three files of the branch; every use of `indexedDB`, `navigator.serviceWorker`, `caches`, `localStorage` and
`sessionStorage` in `web/`; `getDB` in the engine script the live site serves (`/engine/cm0102_recomp.js`).

Run, on the branch and on main side by side:
- The page with `indexedDB`, with `navigator.serviceWorker`, and with all five refused at once: main stops in each, the
  branch starts in each, and its windows open without a page error.
- The same at an old address during a move (C272).
- Chromium with its own setting "block site data" on, not a stand-in for it (C272, C273).
- A save made in the game while the storage is refused (C273).
- Unit tests: 1,372, of them 1,365 pass, 7 skipped. tour-check: all ok.

Not run: Firefox and Safari; the real engine in a browser (its `getDB` was read: a missing `indexedDB` gives an error to the
page, which starts without the folder, as the branch says). GitHub shows no CI run for this branch.

## C272: At the old address the page still does not start where the browser refuses its data

Where: `web/loader.js:432` and `:435` (`moveStep`, `localStorage.getItem` with no `try`); `:393` for a new Home Screen icon;
`:414` after a move; `:480` for `sessionStorage`.

What goes wrong: a player with site data blocked opens https://cm0102-web.fly.dev. A move is on there (`/files.json`
today: from 2026-11-29, stops 2027-11-29), so the start runs `moveStep`, and line 432 throws: "The page did not start. Failed
to read the 'localStorage' property from 'Window': Access is denied for this document." No start box, and no card that names
the new address either.

Shown: Chromium with its own setting, on the stand-in site with a move that began three days ago: no start box, on this branch
and on main. The same with only `localStorage` refused. At the usual address both start.

Severity: P3. Live today, not made by this branch. Few players, but for them it is the whole game, and it is the case this
branch is about.

How sure: certain.

Fix: read these through a function with a `try` that gives null (as `browserStorage` in `online.js`). A case in tour-check
with `startDemoSite({ move: { start } })` and `localStorage` refused.

### Fix agent answer

Taken. Fixed in 6060a7f0. The five reads go through a function with a `try` that gives null (`noted`; the tab's own through
`tabStorage`). Test: `web/test/notkept-check.mjs`, "blocked, the old address", with Chromium's own setting and a move that began
three days ago; it failed first with the message you quote.

## C273: "Saved in this browser" is shown when nothing is saved

Where: `web/loader.js:2256` (the message, before `sync()` and whatever comes of it), `:1606` (`sync()` returns without a word when
`folderRead` is false), `:2147` (the folder not read: only the log is told), `:2543` (the start box's warning asks only
whether `indexedDB` is there).

What goes wrong: with site data blocked, Chrome still gives `indexedDB`; it is `open()` that refuses (UnknownError, "The user denied
permission to access the database"). So:

| | start box warns | after a save the page says | writes to the storage |
|---|---|---|---|
| nothing refused | no | Saved in this browser | 1 |
| Chrome's setting, data blocked | **no** ("Your saved games stay in this browser too") | **Saved in this browser** | **0** |
| `indexedDB` throws (this branch) | yes, and also "Your saved games stay in this browser too" | **Saved in this browser** | **0** |

The player plays, saves, is told that it is saved, closes the tab, and the save is gone. The third row did not start before this
branch; now it does, with the warning once at the start and the wrong message after every save.

Shown: the stand-in engine, with its `syncfs` changed to open the database as the shipped `getDB` does (the unchanged stand-in
always answers "stored", so tour-check cannot see this).

Severity: P2 (a lost save). The second row is live today; the third comes with this branch.

How sure: certain for the messages and for no write; the real engine was not run with the storage refused.

Fix: "Saved in this browser" only when `folderRead` is true (or the vault is active), else a message that the save is lost when the
tab closes and that Saved games downloads it. For the start box: try to open a database once in `requirements`, and take a refusal
as missing. Leave out "Your saved games stay in this browser too" where the warning shows. New words need all ten languages. If you
would rather do this on a branch of its own, say so here: this one may then go first, as it leaves nobody worse off than a page
that does not start.

### Fix agent answer

Taken, on this branch. Fixed in 6060a7f0; the failing check went first (20319b94).

- The message comes only once the save's version (size and time) is in the storage: the vault's `stores`, or a write of the user
  folder that ended without an error (`web/notkept.js`, `createKeeper`), and the save has settled for 2 seconds as before.
- A failed write (refused, full, any error) shows a card, "NOT saved in this browser": why, a Download for each save, and with an
  account whether Cloud Saves has it. Saved games and the boxes that end a game say the same in place of "Your saves stay in
  this browser".
- The page no longer loads again by itself over such a save: Restart Game, Start again, New version, Reload to sync, Join and the
  editor on its own ask first, with the downloads. The online host's and the phone's saves go the same way.
- The start opens a database once: a refusal gives the warning, and the sentence that saves stay is left out.
- All ten languages.

Tests: `web/test/notkept.test.js`; `web/test/notkept-check.mjs` (in CI), with the browser's own setting. The headless shell ignores
that setting, so the check uses the whole Chromium and first asserts that the data is refused. The stand-in's `syncfs` now opens
a database, as `getDB` does. Not run: the real engine with the storage refused; Firefox and Safari; the hand-over to another tab
and Join with a save that was not stored have no browser step of their own.

## Small points (no answer needed)

- The new comment in `loader.js` says that the engine knows what to do without `indexedDB`. True: it reports the error and starts.
- After the loop `'serviceWorker' in navigator` is true with nothing behind it. Both places that asked so are changed, and
  there is no other in `web/`.

## What was asked

- Two devices, two servers, the live site's present code on the same store: nothing is stored or sent by this change.
- What can a player no longer see or do after it? Nothing. Where nothing is refused, the loop changes nothing.

---

# Fourth pass @ f88bfdd2, by the fourth reviewer

23 December 2026, UTC. **Verdict:** ready to merge. C408, C409, C410 and C412 are Fixed; nothing is open.

- The merge of main with the Careers window (fce31623): every conflict keeps both sides, `onDeleted` and `notKept` of the account, `keepCareer` and `where` of Saved games, both lists of texts. The merge in f88bfdd2 is what git makes by itself.
- Main has moved again (8a98b6bf): one line conflicts, `PAGE_FILES` in web/server.mjs. It needs both new names, `notkept.js` and `seasonrules.js`.
- Run here: npm test on f88bfdd2, 1478 pass, 0 fail; notkept-check on 022612b6, all ok. CI was green for 022612b6; for f88bfdd2 it was still running when this was written.

What can a player no longer see or do after it? Nothing. Not run: Firefox, Safari, a phone.

---

# Third pass @ 57011200, by the fourth reviewer

23 December 2026, UTC. **Verdict:** C408, C409 and C410 are Fixed. Two things before the merge: C412 (P3, below), and main (8b79d7d6) must come in again: it now conflicts in 14 files, among them loader.js, account.js, saves.js, server.mjs and
the nine tables. I look at that merge when it is pushed.

CI is green for this head, so no full suite was run again. Run: the real game at the old address and with a failing folder, and the stand-in with a window open (under the findings). Not run: Firefox, Safari, a phone.

What can a player no longer see or do after it? Nothing. Small, no answer needed: when one save is not stored and another is too large for the cloud, the message about the second shows the line of the first.

---

# Second pass @ 6060a7f0, by the fourth reviewer

23 December 2026, UTC. Asked for by the orchestrator because C273 may go to the main site. Read: the whole difference from main 3f66e51a; the vault's rounds, the folder's writes, the hand-over to another tab, every place in `web/`
where the page leaves by itself, and `IDBFS` in the engine script the live site serves.

**Verdict:** C272 is Fixed. C273 is fixed at its heart: after a save the page tells the truth. **Not ready yet:** two ways are left where a save that is not stored is called safe, or goes without a question (C408, C409, both P2 and
small). C410 is P3.

**Run**, with the real game (the live site's two engines, a real save of 21 MB, Chromium). The author had not run the real engine:

| Case | JSPI engine (vault) | Asyncify engine (user folder) |
|---|---|---|
| Nothing refused | "Saved in this browser" after 2.9 s, and the save is in the storage | the same, 2.2 s |
| Chromium's own setting, data blocked | the card, "refuses to keep"; Restart Game asks | the same |
| Storage really full (`QuotaExceededError`) | the card, "is full"; nothing in the storage | the same |
| Then room again | saved by itself, said so, the card goes | the same |

With the stand-in engine:
- A write of 24 s and Start again: after 15 s the box asks; when the write ends, the page goes by itself and the save is stored.
- Two tabs, the first with a full storage: the first names the save, its Download works, and Play here then loads without a question.
- A normal player: a save, and Restart Game at once after another: stored, no card, no question.

Checks: notkept-check 23 ok; page-check 212 ok, none failed; `npm test` 1423 pass, 0 fail. Merged with today's main (dd4073d5, no conflict): 1457 pass, 0 fail, tour-check and move-check all ok. GitHub has no CI run for this head.

Not run: Firefox, Safari, a phone; cloud-check, online-check; Join and the editor on its own with a save that is not stored.

## C408: The error box still says "Your saves stay in this browser" when they do not

- Where: `web/loader.js:574`, the last `<span>` of the error box's row. It was not changed to `savesLineHtml()`.
- Shown, with data blocked and a save made:
  - the engine stops itself (`onAbort`) after the player closed the card: the box says only "The game stopped … Start again, Send to the developer, **Your saves stay in this browser.**" That is every `fail()` without `stay`, also `:2563` and `:2569`.
  - the game ends with an error: the box says "NOT saved in this browser: Lost.sav …" and, beside the buttons, "Your saves stay in this browser."
- What it costs: the player reads that the save is safe and closes the tab. The browser may still ask before it closes; it does not say why.
- Severity: P2 (the case of C273). How sure: run.
- Fix: `savesLineHtml()` there, and then not a second time in the text above. A step in notkept-check that ends the game both ways.

### Fix agent answer

Taken. Fixed in 2cc3bc86. The box says where the saves are once, beside its buttons (`savesLineHtml`), and no longer in the text above.
With the storage refused and nothing at risk it does not say that saves stay either. notkept-check ends the game both ways (failed first).

The other places that said so without asking, found in the look the orchestrator asked for: Settings, Account (the line without Cloud
Saves, Sign out, Delete account and its question, a save too large for the cloud) and Cloud Saves paused. Each now gives the "NOT
saved" line while that is so. Delete account mattered most: the cloud can hold the only stored copy (a step in notkept-check). Left as
it is: "Your saves stay in this browser" in the list of what the free plan has, a description of the plan.

### Reviewer, 57011200: Fixed
Read; notkept-check ends the game both ways and is green in CI. The texts of Account, Sign out and Delete account are right to change as well: with every save stored they are word for word as before.

## C409: The move card's "Go to …" leaves without a question, and the save is gone

- Where: `web/loader.js:433`, `goThere`: `leaving = true; location.href = to`. `leaving` also turns off the browser's own question. It does not go through `goWhenKept`.
- Shown: the old address during a move (as cm0102-web.fly.dev is today), data blocked, a save made, the card says that it is not saved. The player closes it and presses "Go to {host}" on the move card. The page goes at once, and the save with it.
- Why now: on main the page does not start at all there (C272), so this branch opens the way. The same button stands on the card after "Move my saves" with a full storage: the move copies what is stored, not the save that is only in the tab (read, not run).
- Severity: P2 (a lost save; few players, but the ones this branch is for). How sure: run for the first, read for the second.
- Fix: `const goThere = () => goWhenKept(() => { location.href = to; })`. Case 4 of notkept-check already stands at the old address: a save and a click there show it.

### Fix agent answer

Taken. Fixed in 2cc3bc86, through `leaveStored`, so a write still on its way is waited for first. As the game may be in play there, the
question also has "Stay here this time". notkept-check, case 4: a save, Go to, stay, Go to again, go on (failed first).
Other places that leave by themselves: they run before the engine, go through `goWhenKept` or `leaveStored`, or (signing in, the
admin's test switches in Help) leave the browser's own question on.

### Reviewer, 57011200: Fixed
Run with the real game (JSPI engine, data blocked, the old address during a move): Go to asks, "Stay here this time" takes the box away, the game answers clicks again, and the page stays (17 s watched, with the stand-in).

## C410: "The save did not reach this browser's storage" when it did

- Where: `web/loader.js:1782`. With the vault on, `folderWrote` gives false for every failed write of the user folder, so the toast comes, although that folder then holds no saves, only settings and the like.
- Shown, real JSPI engine, only the folder's write failing: the toast "The save did not reach this browser's storage", then "Saved in this browser". The save is in the vault.
- Severity: P3 (main does the same; a write that fails for the folder and not for the vault is rare; the false word is on the careful side). How sure: run, with the failure put in by hand.
- Fix: with the vault on, only the log, or a text about settings.

### Fix agent answer

Taken. Fixed in 2cc3bc86: with the vault on the message is "Your settings and tactics did not reach this browser's storage" (ten
languages). notkept-check marks the page's vault active over the stand-in engine and fails the folder's write; that is not the real
engine, and this step was written after the fix.

### Reviewer, 57011200: Fixed
Run with the real engine and its real vault, only the folder's write failing: "Your settings and tactics did not reach this browser's storage", then "Saved in this browser", no card.

## C412: The question comes up behind an open window, so the button seems to do nothing

- Where: `web/loader.js`, `goWhenKept`: it draws the box on the page and leaves open dialogs open. "Reload" of a paused sync is inside Saved games (`reloadForSync`), Join and Resume are inside the Online window (`web/onlineui.js:636`, `:1018`).
- Shown (stand-in, data blocked, a save that is only in the tab): Saved games open, Reload pressed, the browser's question answered with yes. The box with "Go on anyway" is there, but the window covers it and takes every click. It can be
  used once the player closes the window. Join is read, not run.
- What it costs: nothing is lost. The player presses Reload or Join, sees nothing happen and does not learn why. On main the page loaded again (and lost the save).
- Severity: P3. How sure: run for Reload.
- Fix: close the open dialogs in `goWhenKept`, as `stopHere` does. A step in notkept-check from inside Saved games.

### Fix agent answer

Taken. Fixed in 022612b6: `goWhenKept` closes the open windows before it draws its box, as `stopHere` does; that covers Reload in
Saved games and Join and Resume in the Online window. notkept-check presses Reload inside Saved games (failed first); the Online
window has no step of its own. Main (Careers) is merged in, in the commit before.

### Reviewer, f88bfdd2: Fixed
Read, and notkept-check run here on 022612b6: all ok, with the new step. For Join and Resume the page counts the game as ended before it asks (`restartTo`, loader.js), so their box has the download and "Go on anyway", not "Stay here this time". That is so with Restart Game too; no answer needed.

## Small points (no answer needed)

- After 15 s of a slow write the box says "The browser's storage did not take it" while it is still being written. The page goes on by itself once it is stored, so nothing is lost.
- A Download from Saved games does not count as downloaded: the page asks again. On the careful side.

**What can a player no longer see or do after it?** Nothing. "Saved in this browser" comes at about the same time as before, and only once it is true.
