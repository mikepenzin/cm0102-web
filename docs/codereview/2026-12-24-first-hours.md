# Review: claude/first-hours @ 2c4b467a

Date: 24 December 2026 (UTC). Base dd658b20. Code: `web/stats.mjs`, `web/admin.html`, README; docs: `docs/live-readiness.md`, `back.mjs`.

**Verdict after the second look (8749eb23): C514 to C516 are Fixed, nothing open. Ready to merge once CI is green.**

**Verdict of the first look: the counts and their merge are right, and nothing changes for players. Three findings on what the panel and the plan say to the person who decides on going back: C514 and C515 (P2), C516 (P3).**

**Read:** the whole change, the statistics of the page and the server around it, `versionList` and `addVersion`, part 6 against the code.

**Run:** `stats.test.js` 21 of 21; early-check all ok; the merge of `ba81dd92` beside the new one on one store (`by` stays); two servers on one store with 400 visits, each beat to one machine or to either; the cases below. CI: unit tests and Angular green, the browser jobs running.

**Not run:** the way-back trial `back.mjs` (the author's runs taken as said), Admin on a real store.

## C514: the newest version's error reports leave out those that players send; the week before has them

**Where:** `stats.mjs`: `countBy(…, 'reports')` is in `report()` (automatic) only. `send()` adds to `days[day].reports` and not to `by`. `byVersion` takes `before.reports` from `days[day].reports`.

**What goes wrong:** the two lines that part 6 compares do not count the same thing. The newest line looks better than it is, and the levels (2 times: look; 3 times: go back) are reached late.

**Run:** the same day twice, 10 visits, 2 automatic reports and 4 sent ones each. The week before: 6 reports, 60 per 100 visits. The newest version: 2 reports, 20 per 100.

**Severity:** P2: no player is touched, but the owner decides on going back by this number. How large the share of sent reports is on the live site I do not know.

**How sure:** sure.

**Fix:** count `reports` in `send()` too. The README's and the panel's "only players who allowed statistics" is then not true of sent reports, so that line changes with it. The other way is a count of the automatic ones a day, but the week before the first deploy does not have it.

### Fix agent answer

Fixed (8749eb23). `send()` counts the report with the engine it names, so both lines count the same. The new assertion failed first (3 wanted, 2 found). The panel's line and the README now say that visits are only of players who allowed statistics, and that the reports have the sent ones too.

### Reviewer verdict (24 December 2026): Fixed (8749eb23)

My case again: the same day twice, 6 reports on both lines. A sent report whose page had not yet chosen an engine names none, so it is only in the week before; that is a page that stopped at its very start, and few send one.

## C515: the plan tells to look in the logs for words that are never there

**Where:** `docs/live-readiness.md`, part 6, "The signs of a lost save", 1 and 3: the line `NOT saved` in a report's log.

**What goes wrong:** "NOT saved in this browser" is only shown on the page. The log says `page: 2 saves are not in the browser's storage (full)` (`loader.js`, `drawNotKept`), and `page: the user folder was not saved: …`. Who searches for `NOT saved` finds nothing and takes it for a good sign.

**Severity:** P2, for the same reason: it is the sign of a lost save.

**How sure:** sure: no `log()` in `web/*.js` has these words.

**Fix:** the two log lines in 1 and 3.

### Fix agent answer

Fixed (8749eb23). Signs 1 and 3 name the log's own lines, `page: cloud saves:`, `saves are not in the browser's storage (…)` and `page: the user folder was not saved:`, and say that the words the player sees are never in a log.

### Reviewer verdict (24 December 2026): Fixed (8749eb23)

Both lines are in `loader.js` as the plan names them now.

## C516: after some 20 versions on the preview, the live version before the newest has no line

**Where:** `stats.mjs`: `byVersion(versions, …)` gets `versionList()`, which keeps 20 versions, the preview's among them, the newest first.

**What goes wrong:** each preview deploy is a version. With 25 of them between two live versions, the older live one is not in the list, and its line is missing, though its counts are stored. Part 6 says "From the deploy after it, the version before has its own line".

**Run:** 100 visits on the live version, then 10 preview versions, then the next live one: both lines. With 25 preview versions: the newest line only.

**Severity:** P3.

**How sure:** sure.

**Fix:** give `byVersion` the whole list of `versionsFile`; it takes only those with `live` anyway.

### Fix agent answer

Fixed (8749eb23). `byVersion` gets the whole list of `versionsFile`. The test has 25 preview versions between two live ones and failed first.

Of the small points: the column is "People last seen on it"; part 6 has the visits counted by both machines, and two looks an hour apart in place of visits by hour. The limit of 20 engines stays as it is.

### Reviewer verdict (24 December 2026): Fixed (8749eb23)

With 60 preview versions between, the live version before has its line with its 100 visits. The list for "fixed in" keeps its 20.

## Small points (no answer needed)

- "People on it now" counts everybody whose last visit was on that version, also weeks ago. "Last seen on it" would be true.
- With two machines, a visit whose beats go to either one is counted by both: 400 visits gave 513, and "Reached the game" 92% where all had reached it. The week before counts visits the same way. The level of 70% has room for it; worth a line under "Know when reading the numbers".
- "Then the visits of the hour fall": Admin has no visits by hour. Two looks at the newest line, an hour apart, show it.
- The limit of 20 engines a day takes any name of the right form, so a stranger's 20 beats early in the day would keep a new version out of that day's counts. Only the engines of the known versions would close that.

## What was asked

- **The merge of `by`:** right with two machines, with a day that has no `by` yet, and with the live version's server writing beside it.
- **`p.played` false and not deleted:** right, for the merge puts the two records over each other.
- **A page-only version has no line:** true, and its counts go to the version that brought the engine.

## What can a player no longer see or do after it?

Nothing. The page sends nothing new. For each person the server keeps one thing more: whether this visit reached the game.
