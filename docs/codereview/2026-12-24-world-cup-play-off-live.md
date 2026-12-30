# Review: claude/world-cup-play-off-live (the World Cup stop, alone on the live version)

- Commit: `a482843d`, one commit on the live version `ba81dd921`. Meant for the main site alone.
- Reviewer: the third code reviewer, 24 December 2026
- **Verdict: ready for the main site.** No finding.

## Read

- The change of the engine is line for line the one of claude/world-cup-play-off-stop ad4502c4, reviewed in `2026-12-24-world-cup-play-off-stop.md`. Only a comment in `season_load.c` is left out: that file has newer code on main.
- Nothing else of main comes with it: two engine files, the test, its line in `CMakeLists.txt`, the F153 row.

## Run (own careers, the game's own data)

| What | The live version | With the fix |
|---|---|---|
| Chromium, JSPI, a new career of 2005, England and Italy, changing rules, a game.cfg from before | **stops on 28 October 2005**, "memory access out of bounds", 0x91def0 on the stack. This is the engine that the live site serves today, taken from the site | **plays on**, to 11 November 2005, saved; the tie is Bahrain v Trinidad & Tobago, the real one |
| Native, a career of 2001, 200 days, rules off | | the same save byte for byte |
| Native, a career of 2004, 490 days, over the same play-off, where Europe was drawn | | the same save byte for byte |
| Native, a career of 2005 saved by the live version two weeks before the stop, 120 days more | plays on | the same save byte for byte |
| Native with the guard, 2005, 420 days, and 2009 with rules off, 130 days | | no stop |

So a player whose career stopped can load a save from before that day and play on, and no other career changes. The unit test `season_asia_partner` passes.

Not run by me: the second engine (Asyncify; the author ran it), other browsers.

## For the merge and the deploy

- This branch conflicts with main in `CMakeLists.txt` and `faults.tsv`. It need not go into main: claude/world-cup-play-off-stop 66e21a39 brings the same fix there. That one must be in main before main is deployed next, or the stop comes back.
- C457 (a career not in English takes wrong teams for the first World Cup or Euro) is on the live version too and is not part of this.

## What can a player no longer see or do?

Nothing.
