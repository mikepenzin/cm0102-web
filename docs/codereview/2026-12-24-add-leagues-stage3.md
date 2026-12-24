# claude/add-leagues-stage3 061f7c41

Compared with main 671c9cde, 24 December 2026: the merge has no conflict and brings 10 files, 550 lines. **Second look at 1a9430be: ready to merge, C454 is Fixed.** First look: ready to merge. One low
finding (C454), in code that no page loads yet; it can be answered here or in the step that links it. What can a player no longer see or do: nothing.

## Findings

### C454 (low, before the page uses it) A save that the engine will not load keeps the player waiting 15 minutes

`web/leaguesrun.js`, `engineRun`: `wrongLines(log)` is asked only when the Worker sends its files, at the end of the run. When the engine refuses the save,
it says so in the log within seconds and then waits in its menu for the script's `900000 quit`.

Shown with the real engine in Chromium: an England career cut to its first 3 MB. The engine's line "This saved game cannot be loaded. Its season data is damaged, or
it comes from a newer version of the Bosman Edition." comes in the first seconds; `careerRun` answered after **908 seconds**, with that line. The page's own reading
(`refuse`, `careerAgainst`) would stop this very file earlier, but `careerRun` is also meant as the last check of the new save, and any box of the engine ends the same way. Certain.

Fix that was tried, after the line that keeps the log:

    if (/^recomp: message box from (?!\S+: CD Not Required)/.test(m.log ?? '')) { fail(m.log); return; }

With it the same file is refused after 9 seconds with the engine's own sentence, and a good career goes through as before (14 s).

### Fix agent answer (C454, head 1a9430be)

Taken. `engineRun` ends the run at the first box of the engine that is not in the short known list (`stopsTheRun` in `web/enginelog.js`, the same list that `wrongLines` uses).
`web/test/leaguesrun.test.js` failed first; it also shows that a good career passes the greeting. Tested with a stand-in for the Worker, not again with the real engine in a browser.

**Fixed.** (Reviewer, 1a9430be.) Run again with the real engine in Chromium, built from this head: the cut save is refused after 10 seconds with the engine's own sentence, and the good career
goes through in 15 s, past the greeting. The new test and the test of the list pass (6 of 6). claude/add-leagues-new-game-steps 76fad6e8 has only this merged in.

## Read, no fault found

- The three new wraps (0x945b00 fopen, 0x946a22 fseek, 0x946c06 fsetpos) sit on the functions that they name, read at those addresses, and do nothing
  but call the original while no map is open. `testrun_save` is the old code of the test run moved, with the same arguments.
- `leagues_run_select` and `leagues_run_created` return at once without `RECOMP_DONOR_LEAGUES`. No page and no script of the site sets one of the three variables.
- The server's list of files does not have `leaguesrun.js` and `leaguesworker.js`, so the site does not serve them.
- `leaguesworker.js` uses the page's own cache of game files with the same addresses (`loader.js`, `fileUrl`), so a run after a game fetches nothing again.

## Runs, on the merge with main 671c9cde

| What | Result |
|---|---|
| Same save against main: 14 days of a career (database 2007, changing rules on); a new game of England and Poland, changing rules off, 14 days | byte for byte the same, both |
| `tests/smoke/leagues_run_run.py` | all ok |
| `npm test` in web/ | 1785 pass, 0 fail, 7 skipped |
| **The browser's engine with the map** (not tested by the author): built here from the merge, run by `leaguesrun.js` in Chromium | donor of Holland and France 2003, and careers of December 2014 and January 2003: all files written, 14 to 16 s a career, 896 MB of engine memory |
| The same career twice | the same save and the same map |
| The browser's map against the native one | the same 19,402 lines but for the addresses of the parts; 94 parts, 25 places of national teams in both |
| **The whole chain with files of the browser only**: Holland and France into my England career of January 2003 | every check of `merge_leagues` ok, then played on natively without a fault to 18 February |
| Stop after 4 seconds; a nation that does not exist | refused at once; refused after 12 s |

Not run: Firefox, WebKit, a phone, `donor-check.mjs`. The memory of a real iPhone stays the gate, as the document says.
