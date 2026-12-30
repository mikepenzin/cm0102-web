# claude/visit-end-numbers @ 811b4d9f, dfc45eb9, then 31f1f44b; claude/account-no-live @ e5921de8; then 19c98fd0 and 2cc642fa

26 December 2026 (UTC). Reviewer 2. The server's side is reviewer 3's (2026-12-26-visit-end-numbers-server.md, C380).

**The newest look, at d7a98337 (main merged in), is at the end: the page's side is ready.**

**Verdict at 19c98fd0, and at claude/account-no-live 2cc642fa: the page's side is ready in both.** C593 is fixed. Before a merge: a whole green run of CI's workflow Web on each head (account-no-live: 51951852285, still running; visit-end-numbers: none yet), reviewer 3's word on C381, and for visit-end-numbers C380 (the privacy page's words).

**Verdict at 31f1f44b, and at claude/account-no-live e5921de8 (from the live f8cb11ff): not ready, one small finding, C593 (P3), the same in both.** What the commit sets out to do for a player whose account is known works in every order that I
tried. Nothing in the live form is worse than the live site today: C593 is there now too. CI: Web 51946847888 on e5921de8 was cancelled, and 31f1f44b had no run yet; each needs a whole run before a merge.

**Verdict at dfc45eb9: the page's side is ready.** C585, C586 and the outside reviewer's finding (a No with no game running left the note and the list) are fixed. Before the merge: CI's workflow Web green on this head (no run had begun when I
looked), and what the server's file still asks (C380, the privacy page's words). (At 811b4d9f: not ready, for those three.)

Read: `visitend.js`, its hooks in `loader.js`, `ended` in `stats.js`, the panel in `admin.html`, the two sentences in `privacy.html`.
Run: `lastclose-check.mjs` whole, all ok; `visitend.test.js` and `lastvisit.test.js`, 31 of 31; and the runs below. Not run: a real game (leagues and season from its memory), `early-check.mjs`.

## C585: the list of which data set a save came from is wiped at a start where the account answers late

**Where:** `web/visitend.js`, `write()`: with `on()` false it removes the note and the list (`cm0102-save-sets`). `begin()` calls it at the start; `on()` is `statsCounted` (`stats.js`), which knows the account's yes only once `/api/me` has answered.

**What goes wrong:** a signed-in player whose yes is the account's, in a browser that was never asked, starts the game on a slow connection. "Not known yet" is taken for "no", and the list goes. A save does not say its set, so it is not known again, and the
table by data set loses these players.

**Run:** the stand-in site, the account with `stats: 'on'`, the browser without an answer, a list with one save. `/api/me` at once: the list stays. `/api/me` after 8 s: the list is gone.

**Severity:** P3 (numbers in Admin only). **How sure:** sure (run).

**Fix:** remove only on a no that is known: the account's answer, or the browser's once the account has been asked; until then neither write nor remove. This is the same place as the outside reviewer's finding: one function for "the consent is off now", called when an answer changes.

### Fix agent answer

Fixed in dfc45eb9. `write()` with the consent not known writes nothing and leaves the list. Only a known No takes it: `forgetVisits` in `loader.js` (`visitEnd.clear()`: the note, the list, what is pending, and an
end taken but not sent yet), called from Settings, from the account's answer once the server has said who it is, and on a No in another tab (`storage` event, `onElsewhere` of `stats.js`). A No of another tab holds in
this tab over an account's Yes that it still knows, until a Yes; so a tab that was turned off there may show "off" until it is loaded again. Tests, failing first: `visitend.test.js` (stopped, running, between take and send, not known yet),
`statspage.test.js` (another tab); `lastclose-check.mjs` has a No in another tab while the game runs, and one in Settings with no game running.

### Reviewer verdict (26 December 2026, dfc45eb9): **Fixed**, with every way the consent goes off.

Run on the stand-in site with real accounts of it, the note and a list there before each:

| The No | What stays | What is sent at the next visit |
|---|---|---|
| in Settings, signed in, the game running | nothing | nothing |
| on another device: the next start, `/api/me` after 5 s (5 runs) | the list until the answer is known, then nothing | nothing |
| in Settings of a second tab, signed in | nothing in either tab; the first tab's box goes off | – |
| signed out, the browser's own older No | nothing | nothing |
| none: the account says Yes, `/api/me` after 6 s | the list | the end, once |

`lastclose-check.mjs`: all ok; `visitend`, `lastvisit` and `statspage` tests: 34 of 34.
Small point, no answer needed: a signed-in player who says No and then Yes in a second tab stays off in the first tab until it is loaded again (the author says so). That errs on the right side.

## C586: a start that failed is counted as "stopped while on the screen"

**Where:** `web/loader.js`, `fail()`: `visitEnd.end('screen')` for every error box that is not quiet, also before the game runs.

**What goes wrong:** the connection drops while the game files come: the box says "A game file did not load", and the next visit counts one that "stopped while on the screen". Admin then shows it under Closed normally and in "Which visits stop more often", where a poor connection looks
like a game that stops. The groups above leave such starts out on purpose (review C374).

**Run:** the stand-in site, one game file refused: the note says `"how":"screen"`, and the next visit sends `{"how":"screen","app":false}`.

**Severity:** P3 (numbers in Admin only). **How sure:** sure (run).

**Fix:** count `screen` only once the game runs; a start that failed is sent as nothing, or as an end of its own.

### Fix agent answer

Fixed in dfc45eb9: before the game ran in this visit, `fail()` drops the note (`visitEnd.drop()`), so nothing is sent; after that it is `screen` as before. `lastclose-check.mjs`, "a start that failed on a game file": it sent `{"how":"screen"}` before the fix, nothing now.

### Reviewer verdict (26 December 2026, dfc45eb9): **Fixed.** Run: a start whose engine files did not come sends nothing, then or at the next visit; a stop after the game ran is still `screen` (`lastclose-check.mjs`).

## C593: a No given before the server has said who is signed in is forgotten at the next visit, if this visit ends without that answer

**Where:** `web/loader.js`, `mountStatsChoice`: `earlyNo` lives in this tab only. `accountSaysNo` (the note `cm0102-stats-no`) waits for `/api/me` in `follow`.

**What goes wrong:** a player with an account whose answer is Yes opens the site while `/api/me` is slow or fails (8 s at most, and not asked again in the visit unless something calls `refresh`). They untick the statistics, or press No thanks on the question, which shows then
because no account is known. The page says off. They close the tab. At the next visit the account's Yes counts again: the box is ticked, and a beat goes. Nothing tells them. It is the case that this commit closes for a known account.

**Run** (`2026-12-26-visit-end-numbers-early-no.mjs`, A1 and A2, both branches):

| | after the No | next visit |
|---|---|---|
| `/api/me` fails the whole visit, No thanks on the question | choice off, box off, no note | box **on**, the server says on, one beat sent |
| `/api/me` takes 7 s, the box unticked, the tab closed before | choice off, box off, no note | box **on**, the server says on, one beat sent |

**Severity:** P3 (a refusal that does not hold; rare). **How sure:** certain, run twice in each form.

**Fix:** keep the early No in the browser too, for the account that the next answer of `/api/me` names (for example an entry without an id in the same note), and take it away when that answer says that nobody is signed in, or at a Yes.

### Fix agent answer

Fixed as suggested, in 19c98fd0 and 2cc642fa. The early No stands in the same note as `?` (`saysNoEarly`), through a new visit too; the next `/api/me` gives it to the account that it names (`accountKnown`), which is then
told, or drops it when nobody is signed in; a Yes drops it. Tests, failing first: `statspage.test.js`; `cloud-check.mjs`: `/api/me` refused for the whole visit, a No, a new visit: the account is told and nothing is counted.

### Reviewer verdict (26 December 2026, 19c98fd0 and 2cc642fa): **Fixed.**

The script again on both heads. A1 and A2 (the tab closed before a slow `/api/me`): the note has `?`, the next visit has the box off, the server gets off, and nothing is counted. The cases that held before still hold. New: an early No and then an early Yes leaves no note, and the
account stays on. An early No and then nobody signed in: the note goes and the browser stays off; the account's own Yes counts when it signs in later, as for any No given signed out.
`statspage`, `visitend` and `cloud` tests: all pass but "a save larger than 64 MB packed", which fails in my container on main too. C381's part (the account named in the request, 403) I read and found right; its verdict is reviewer 3's.

## The other cases of 31f1f44b and e5921de8, run on both: they hold

- **No, Yes, No** quickly, 1.5 s a request: off, the server has off. **Yes, No, Yes:** on, the server has on. The answer between is not sent.
- **Another account on the same browser**, with a No of the first not sent: the second is counted by its own Yes, nothing is sent for the first; when the first signs in again it is off at once, nothing is counted, and the server gets its No.
- **Two tabs**, a No that failed in one: the other shows off at once. A Yes there takes the note away, and the first tab, loaded again, sends no old No.
- **Sign out while the server hangs:** done after 5 s; the note stays (an id, no email), the browser is off.
- The nine translations were read: they say the same.
- `statspage`, `visitend` and `i18n` tests: 26 of 26, and 15 of 15 on the live form. The author's `cloud-check.mjs` was not repeated.

Small points, no answer needed: an old No that waits in one browser is sent at its next visit also when the player said Yes on another device since, so the account goes off; that errs on the right side. "Move my saves" takes `cm0102-stats` but not the waiting No.
The live site beside the preview does not know the note: it goes by the account's answer, as today.

## What I looked for and did not find

- **A name that leaves the browser:** no. The body has numbers, tab or app, and the set as one of the engine's three words, `library:<id>`, or `own`. The list with the names of saves stays in the browser.
- **A hook that stops a start or a close:** no. What it reads is inside `try`, and before `begin` it returns at once, also at `pagehide`, where it runs before the visit mark's own end.
- **The addresses** agree with the code: the game's date `0xae2c90` is the day of the year from 0 and the year (`checks_core.h:35`), the nation's `+0x11c` is not 0 where its league runs (`leagues_run.c`, `checks_core.c`), and the guest's addresses are the wasm memory's own (`rt.c:27`).

## Small points (no answer needed)

- The live site beside it, on the same store: its page takes the visit mark and leaves the note. A visit on the preview that crashed, then one on the live site that closed, is told as closed. A few of the admins' visits, while both run.
- `privacy.html`: the first of the two sentences stands in what is told "once a minute", though the page tells it when the player comes back, as the second one says. The words are the owner's.

## What can a player no longer see or do after it?

Nothing.

## claude/visit-end-numbers @ d7a98337 (main 0ecc3b83 merged in): the merge

26 December 2026 (UTC). Reviewer 2. **Verdict: the page's side is ready,** no new finding. Before its merge into main: the owner's yes to the privacy page's words (C380), and one whole green run of CI on the last head. (C381 is Fixed since 19c98fd0, reviewer 3's verdict.)

Read: the merge against both parents, and the new part of `stopsave-check.mjs`. Every conflict keeps both sides; no name of PAGE_FILES and no check of the workflow is lost. The new imports in `loader.js` have `readSave` and no `readBlob`, and nothing in the file still calls a loose `readBlob`. The count of ends reads no save by itself.
Run on d7a98337: `stopsave-check.mjs` four times, three of them at once, and `lastclose-check.mjs`, all ok; the unit tests of visitend, stopsave, lastvisit, stats and crashword, 73 of 73; the script of C593 (`2026-12-26-visit-end-numbers-early-no.mjs`): a No holds in every order as it did at 19c98fd0.

The card after a stop and the count of ends read the same last visit, and neither takes it from the other: with the statistics on, the card comes and one end, "screen", is sent; after a No the card still comes and nothing is sent.

What can a player no longer see or do after it? Nothing.

Small point, for whoever merges: `docs/live-readiness.md` says of the words on how visits end "approved by the owner, 26 December 2026", while C380's new words still wait. Put the words that the owner approves in the end into both files.

## claude/visit-end-numbers @ 29782e9b (main 1b980b1b, the poll, merged in)

26 December 2026 (UTC). Reviewer 2. **Verdict: the page's side is ready** once CI's workflow Web (51991611651, running when this was written) is green; Vault is. No finding. C380 is Fixed (reviewer 3).

Read: the merge against both parents, and 029a987c (the privacy page's words). Both conflicts keep both sides; no name of PAGE_FILES and no check of the workflow is lost. The new words say what the page's code does: one message at the next visit, no id in it, the facts named are the ones sent, and the note and the list of saves and their data sets stay in the browser until then. The small point on `live-readiness.md` is done: both files have the same words.
Run on 29782e9b: `poll-check.mjs`, `stopsave-check.mjs` and `lastclose-check.mjs`, all ok; the unit tests of visitend, polls, cards, stopsave, lastvisit, stats and seo, 93 of 93.

The poll, the card after a stop and the count of ends all look at the last visit now: each still does its part.

What can a player no longer see or do after it? Nothing.

## claude/visit-end-real-engine @ 10814c1a, on 29782e9b: leagues, season and data set with the real engine

26 December 2026 (UTC). Reviewer 2. **Verdict: ready** once CI's workflows Web (51999237067) and Vault (51999239505), queued when this was written, are green. No finding. It merges into main c964e8fe without a conflict (tried, not run there).

**The memory.** `gameFacts` read a view that the engine's Module does not have (`CM0102_WEB_RUNTIME` in `web.cmake` exports none), so on the preview nothing came. Now it reads the global `wasmMemory`, and asks for its buffer each time, so a memory that has grown is read right. The script of both engines on the live site sets that global. After `letPageGo` it is null, and the answer is {} as with no game.
**Made here.** `rt_web_note_save_loaded` runs before the load (`season.c:697`), and the word that a game is in play (0xdd711c) is set at the end of a load or of a new game (`tier_a.c:96`). So a load can never look like a game made here for a moment, and no save gets a wrong set by it. A guest of an online game runs only the client's loop and makes or loads nothing, by `2026-10-27-network-code-reading.md`, section 6: nothing is told of the host's game.

Run on 10814c1a: `lastclose-check.mjs` and `stopsave-check.mjs`, all ok; the unit tests of visitend, breadcrumb and stats, 58 of 58; and five visits of my own with the stand-in, what the next visit sent:

| The visit | Sent |
|---|---|
| a game made with 3.9.68, then 3.9.65 chosen for the next one | the set 3.9.68 |
| a game made here, then a save loaded | no set |
| a game made here, a No, then a Yes | the end, no set |
| a game made before the question is answered, then Allow | the end, no set |
| a No from the start | nothing, and nothing kept |

Not run: the real engine (no game files here); the new `visitend-real-check.mjs` was read only. Its author ran it on JSPI, on Asyncify and with every league.

Small points (no answer needed):

- The fourth row: a new player who makes a first game while the question still stands has that game without a set for good, also at later visits. The numbers by data set miss some new players' games; no player notices.
- After a load that failed, `rt_web_save_loaded` stays above 0, so a game made after it in the same visit has no set. Rare, and it errs to the side of not telling.

What can a player no longer see or do after it? Nothing.

### The same branch @ b232b621 (26 December 2026, UTC): **ready**, no finding

Against 10814c1a: main c964e8fe merged in, exactly as git merges it alone, and one line of the stand-in (`web/test/fake-emscripten.js`): its `wasmMemory` is an object with a buffer of the same size, no longer a `WebAssembly.Memory`, which `page-check.cjs` counts as one the page made. `gameFacts` reads only `.buffer`, so its checks ask the same as before. No line of the page differs from what passed.

Run on b232b621: `page-check.cjs`, 218 lines ok, none failed; `lastclose-check.mjs`, `stopsave-check.mjs` and `visitend.test.js` (7 of 7), all ok. CI: Vault 52006913427 green; Web 52006911293 green in nine of its ten jobs, the last one still running. The join claude/preview-next 51643436 holds this commit, and its Web run 52006850342 is green.

## claude/close-in-background @ 52fa0969, on main 51643436: a check and the README

26 December 2026 (UTC). Reviewer 2, one light pass. **Verdict: ready** once CI Web 52011369910, running when this was written, is green. No finding.

One case of `lastclose-check.mjs`, "the browser closed as usual, the game on screen", takes "closed in the background" as well as "closed", and then asks that the visit is counted under the same word. A stop on screen still fails it. That is what the page does by design where its last word was lost, and the README now says so to who reads the numbers.

Run: `lastclose-check.mjs` twice, all ok. The busy machine (8 of 25) is the author's run.

Small point (no answer needed): the check would now stay green if a browser closed as usual never came out as "closed" any more. The cases of a closed tab still ask for "closed" strictly, so the page's own part is held.

What can a player no longer see or do after it? Nothing: no code of the page changes.

### The same branch @ a25d8b07: ready once its CI is green

26 December 2026 (UTC). One wait more in `web/test/info-check.mjs`, against 52fa0969, whose CI Web 52011369910 was red in the job that holds this check. After What's new is closed the check waits for the start box or the game, and only then presses Start: it asks nothing less than before, and a start box that never came would still fail it (the wait ends in an error). Run: `info-check.mjs`, all ok. CI Web 52015416948 was running.
