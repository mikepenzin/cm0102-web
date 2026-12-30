# A same-save check that an exception ends keeps its runs

Branch `claude/keep-timeout-runs`, one commit on `origin/main` e7eb7446. Test tooling only.

## Head `37e4c3eb`

READY, no finding. Native is green.

What can a player no longer see or do? Nothing, no file of the game or the page changes.

### What I ran

- `last_failed_check.py` of this head: all ok. With the `smoke_run.py` of main: 5 lines fail, the time-out line passes, as the author says.
- With a stand-in for the game, cases that are not in the check:
  - a run that ends with code 3 and an equal save: it and `normal` are kept, code 1;
  - the season reading of a custom data set, which the author had only read: with the given save damaged, and with the played save damaged. Both keep `normal`, and the exception reaches the caller;
  - `RECOMP_SMOKE_KEEP` with a program that is missing: the whole work folder is kept there, and nothing in the last-failed folder;
  - a check that passes: PASS, code 0.
- No work folder was left behind in any of them.

Read: the other callers of `compare_saves` (`base_game_runs_check.py`, `squad_lists_check.py`) do not use the new argument and work as before. A failure with no run's name, such as a wrong season, keeps `normal`.

### Not checked

A same-save check with the real game; the author ran one.
