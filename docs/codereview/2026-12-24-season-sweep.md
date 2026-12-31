# Review: claude/season-sweep (F154, and the daily checks' own reading)

- Commit: `8e56cd58`, on main and claude/world-cup-play-off-stop 66e21a39
- Reviewer: the third code reviewer, 24 December 2026
- **Verdict: ready to merge.** No finding.

## Read

- **F154, `fixture_season_end.c`.** `next_round_day` looks at every slot of a stage array that malloc gives uncleared. A slot now counts only as an address of the game's heap (`RT_HEAP_BASE` in both layouts). Every stage of the
  game is a block of that heap, so no true stage is left out; after that the old tests (kind, record, year) stay as they were. In a browser it was a harmless read, as the row says.
- **The daily checks, `checks.c`, `checks_core.c`.** They only read, and only when they are turned on. The new bound is the heap's end, as in the browser before; the part that is the engine's own is left out. For the browser only that part is new.

## Run (native, own careers, England, changing rules on)

| What | Before (main's code) | This branch |
|---|---|---|
| 2001, daily checks and guard on | stops on the first day, in the checks' own reading | 400 days, no stop |
| 2010, 2014 and 2018, the browser's memory layout, daily checks and guard on, 460 days, over the African Cup's draw in the second September | not run | no stop, the checks report nothing |
| 2001, 400 days, checks off | | the same save byte for byte |

The unit test `checks` passes. It merges into main, also together with claude/first-database-normal.

Not run by me: a browser; the same-save runs of the joined version (the orchestrator's); other home countries.

The texts of claude/world-cup-play-off-stop 66e21a39 come with it; they are reviewed in `2026-12-24-world-cup-play-off-stop.md`.

## What can a player no longer see or do?

Nothing.
