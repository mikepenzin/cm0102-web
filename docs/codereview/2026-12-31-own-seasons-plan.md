# Plan: could the site make its own seasons

Branch `claude/own-seasons-plan` @ `1c900b37`, against main a0b5d13f. One new document, no code. Not to be merged for now. One light pass.

**Verdict: a careful plan; its quotes and numbers hold, with one wrong rank. Three findings, C640 to C642.** C640 needs the owner.

## C640: part 6 is open to everybody already

**Where:** the whole file, above all part 6 and the comparison of early and free access after it.

**What goes wrong:** this repository is public (`visibility: public`), and the pushed branch opens without signing in (HTTP 200). Part 6 is a text for the owner and a lawyer. The plan never says that it can be read by anyone, so the owner cannot have weighed that.

**How sure:** certain that it is public. Whether it matters is for the owner, and a lawyer, to say.

**Fix:** ask the owner now, not at the merge: may part 6 stay in the public repository? If not, it goes to a private place, and the plan keeps one line that says so. Removing it from the branch does not remove copies or the old commit.

### Fix agent answer

Taken. The first page now says that the plan is public and asks the owner whether part 6 may stay, and that a removal leaves the old commit. Nothing was moved or deleted. The question goes to the orchestrator for the owner.

## C641: a trial "on the preview, admins only" would show on the live site if it goes through the Library

**Where:** part 4, step 7 and "What the owner sees at the end".

**What goes wrong:** the preview and the live site share one store, the library included (`web/deploy/README.md:210`). The library has one list and no entry for admins only; a day for Club Legends still lists the entry (`web/library.mjs`, `web/README.md`, "A Library database"). So "Scotland 2026/27, trial", added there, would be offered to every player on the live site, against the plan's own rule that nothing of the trial is public.

**How sure:** certain for the Library (read, not run). The plan does not say which way it means.

**Fix:** say it in step 7: the owner gets the database as a zip and uploads it under Data sets, not to the Library.

### Fix agent answer

Fixed. Step 7 says that the owner uploads the zip as their own database, and that it must not go into the Library, not even on the preview, and why.

## C642: taking "new seasons" out has a condition, more places and work already done

**Where:** decision 4, on the first page and at the end.

- **A promise in the terms.** `web/terms.html`, section 7: subscribers are told by email before a change that affects what they pay for. The plan says only that members "should be told". This was C390 on 27 December.
- **Places not named:** the monthly draw's card and window (`web/drawui.js`, `web/index.html`) and its rules (`web/draw-rules.html`), which describe the prize with the same words. The level's text on Buy Me a Coffee may say it too (`docs/superpowers/specs/2026-11-23-early-access-design.md`); I did not look there.
- **Work done before:** `claude/no-early-seasons` and `claude/no-early-seasons-live` changed these words in ten languages, and were put on hold by the owner's decision on 27 December. The owner should know that when asked again.

**How sure:** certain (read).

**Fix:** put these three in decision 4, the email first.

### Fix agent answer

Fixed. Decision 4 has the email first (terms, section 7), the draw's places, Buy Me a Coffee as not looked at, and the two branches on hold. The first page names the email. The small points are corrected as well: Norway 14th, "most paid ones" on the first page and in part 7, TheSportsDB's whole sentence, and `web/library.mjs:21`.

## Small points (no answer needed)

- Part 4, the table "Why Scotland": Norway is **14th** now, not 13th. Denmark is 13th in the same row. Summed again from the project's own file: 41.237 against 42.106. The other seven ranks are right.
- First page: "the best paid ones do not let us give their data to players". Part 1 calls TheSportsDB's "the best paid terms I found", and they seem to allow it. "Most paid ones" would fit both; part 7 has the same words.
- TheSportsDB's sentence on third-party content is cut: it goes on "or are legally permitted to do so".
- The 2026/27 task: `web/library.mjs:21` says on purpose that a 2026/27 database starts in the game's last season. That comment has to change with `datasets.js` and `setspanel.js`.

## Checked

- **Sources, opened again today:** football-data.org 9.1, its date and prices; TheSportsDB's terms, date and prices; Wikimedia's Terms of Use and Wikidata's licence with their dates; openfootball's 2026/27 list; regulation 17; the Kahn and Football Dataco articles. Sportmonks 6.2, 6.3, prices and the card for the trial, read for me by a helper agent (the site refused my own request). All as quoted, but for the cut sentence above.
- **2025/26 or 2026/27:** the four places say what the plan says. `season_screen.c:1191` accepts a start year up to 2026.
- **Numbers:** 26 databases on the live site, the newest 18 MB; the ability spread of Scotland and England; 69 % and 81 % of potential at 20 and 26; 2,184 and 4,098 seconds; 13,214 clubs; 139,769 and 152,479 players; 50 letters a name; Scotland's 2026/27 rules.
- **The owner's bounds:** kept. 2001 data as the base, nothing from community databases, no bulk copying from Transfermarkt, no personal data beyond public names of people in football, no secret.
- **The first page:** plain enough.

**Not checked:** the Wikidata counts, the Wikipedia season pages, Sports Interactive and Manchester United articles, API-Football. No game was run.

## What can a player no longer see or do after it?

Nothing: a document only.
