# Plan: could the site make its own seasons

Branch `claude/own-seasons-plan`, its first version of 31 December, against main a0b5d13f. One new document, no code. Not to be merged for now. One light pass.

## Head `2abe8ac0`

**READY as a document; it is not to be merged for now.** C641 and C642 Fixed. C640: the head is clean, the branch's history is not; that waits for the owner's word. Read: the whole difference to the first version, and the plan searched for what was to go.

## The first version

**Verdict: a careful plan; its quotes and numbers hold, with one wrong rank. Three findings, C640 to C642.**

## C640: the part on rights does not belong in this repository

**Where:** the part on rights.

**What goes wrong:** the repository is public, and that part is not meant for everybody. The plan did not say that it can be read by anyone.

**Fix:** decided by the orchestrator on 31 December, unless the owner says otherwise: the part leaves the branch, and a full copy is kept elsewhere.

**Fixed in the head** `2abe8ac0`: the part is out, and one neutral line stands in each place that referred to it. **Open for the history:** earlier versions stay in it until the owner says whether they are to be replaced. If this branch is ever merged, that has to be settled before, or main gets them too.

### Fix agent answer

Taken. That part is no longer in the plan; one line says where it is kept.

## C641: a trial "on the preview, admins only" would show on the live site if it goes through the Library

**Where:** part 4, step 7 and "What the owner sees at the end".

**What goes wrong:** the preview and the live site share one store, the library included (`web/deploy/README.md:210`). The library has one list and no entry for admins only; a day for Club Legends still lists the entry (`web/library.mjs`, `web/README.md`, "A Library database"). So "Scotland 2026/27, trial", added there, would be offered to every player on the live site, against the plan's own rule that nothing of the trial is public.

**How sure:** certain for the Library (read, not run). The plan does not say which way it means.

**Fix:** say it in step 7: the owner gets the database as a zip and uploads it under Data sets, not to the Library.

**Fixed** in the second version: step 7 has the upload as the owner's own database, never the Library, and why.

### Fix agent answer

Fixed. Step 7 says that the owner uploads the zip as their own database, and that it must not go into the Library, not even on
the preview, and why.

## C642: taking "new seasons" out has a condition, more places and work already done

**Since then:** the orchestrator says that the owner decided this on 30 December: the words stay, for seasons we make ourselves. So decision 4 is no longer a question, and the plan should say that.

**Where:** decision 4, on the first page and at the end.

- **A promise in the terms.** `web/terms.html`, section 7: subscribers are told by email before a change that affects what they pay for. The plan says only that members "should be told". This was C390 on 27 December.
- **Places not named:** the monthly draw's card and window (`web/drawui.js`, `web/index.html`) and its rules (`web/draw-rules.html`), which describe the prize with the same words. The level's text on Buy Me a Coffee may say it too (`docs/superpowers/specs/2026-11-23-early-access-design.md`); I did not look there.
- **Work done before:** `claude/no-early-seasons` and `claude/no-early-seasons-live` changed these words in ten languages, and were put on hold by the owner's decision on 27 December. The owner should know that when asked again.

**How sure:** certain (read).

**Fix:** state the owner's decision in place of decision 4, on the first page and at the end. The three points above count only if it is ever taken up again.

**Fixed** at `2abe8ac0`: decision 4 is noted as answered on 30 December, with the email first and the draw's texts named.

### Fix agent answer

Fixed. The owner answered decision 4 on 30 December ("Keep it for our seasons"), and the plan says so. It also names the email that the terms promise
before such a change, and the draw's texts. The small points are corrected: Norway is 14th, "most paid ones", TheSportsDB's whole
sentence, and `web/library.mjs:21`.

## Small points (no answer needed)

All four corrected in the second version.

- Part 4, the table "Why Scotland": Norway is **14th** now, not 13th. Denmark is 13th in the same row. Summed again from the project's own file: 41.237 against 42.106. The other seven ranks are right.
- First page: "the best paid ones do not let us give their data to players". Part 1 calls TheSportsDB's "the best paid terms I found", and they seem to allow it. "Most paid ones" would fit both; part 7 has the same words.
- TheSportsDB's sentence on third-party content is cut: it goes on "or are legally permitted to do so".
- The 2026/27 task: `web/library.mjs:21` says on purpose that a 2026/27 database starts in the game's last season. That comment has to change with `datasets.js` and `setspanel.js`.

## Checked

- **Sources, opened again today:** football-data.org 9.1, its date and prices; TheSportsDB's terms, date and prices; Wikimedia's Terms of Use and Wikidata's licence with their dates; openfootball's 2026/27 list. Sportmonks 6.2, 6.3, prices and the card for the trial, read for me by a helper agent (the site refused my own request). All as quoted, but for the cut sentence above.
- **2025/26 or 2026/27:** the four places say what the plan says. `season_screen.c:1191` accepts a start year up to 2026.
- **Numbers:** 26 databases on the live site, the newest 18 MB; the ability spread of Scotland and England; 69 % and 81 % of potential at 20 and 26; 2,184 and 4,098 seconds; 13,214 clubs; 139,769 and 152,479 players; 50 letters a name; Scotland's 2026/27 rules.
- **The owner's bounds:** kept. 2001 data as the base, nothing from community databases, no bulk copying from Transfermarkt, no personal data beyond public names of people in football, no secret.
- **The first page:** plain enough.

**Not checked:** the Wikidata counts, the Wikipedia season pages, API-Football, most sources of the part on rights. No game was run.

## What can a player no longer see or do after it?

Nothing: a document only.
