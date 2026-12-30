# A click of the test script waits for the last typed letter

Branch `claude/script-click-waits`, against `origin/main` 20eb69bd. Test code only.

## Head `a18dd4d9`

READY. C633 is Fixed, no new finding. CI: Native is green; Web has nothing to run for these files.

What can a player no longer see or do? Nothing: `user32.c` is unchanged since 636864f3, only the test tools changed.

Run here:

- `last_failed_check.py`: all ok; with the old `smoke_run.py` 5 of its lines fail.
- My two processes, 400 failed checks in all: 0 raised, 0 work folders left (22 and 22 before).
- A real forced failure with a plain file in place of the keep folder: it says "not all", deletes its work folder, prints FAIL and ends with exit code 1.

When two checks fail at the same moment the one folder can hold a part of each. The author says so in the answer; RECOMP_SMOKE_KEEP keeps them apart.

## Head `636864f3`

NOT READY, for one small finding in the test script `smoke_run.py`: C633. The fix of the click is right. CI: Native is green; Web did not run (no file under `web/` changed).

What can a player no longer see or do? Nothing. The changed lines of `user32.c` are in `run_script`, which has steps only when RECOMP_SCRIPT is set.

### C633. A failed check that cannot keep its runs ends in an error and leaves its whole work folder behind

`tests/smoke/smoke_run.py`, `keep_last_failed`, called in the `finally` of `work_folder` before its `rmtree`. No effect on a player. Sure, seen.

When `keep_last_failed` raises, the `rmtree(work)` after it does not run and the last line "FAIL" is not printed; a traceback stands there. The exit code is still not 0, and the lines of the runs are printed before. The work folder stays: 160 MB for two runs here, so about 7 GB for the full list of 90. Before this change it was always deleted.

It raises when:

- two checks on one machine fail at the same moment (skill `same-save-check` starts the full set in parallel): the folder is one for all, and one check deletes it while the other fills it. A tight loop of two processes, 200 small checks each: 22 of 400 raised, and all 22 left their folder. Real checks meet far less often.
- `cm0102-last-failed-check` cannot be written, for example because another user of the machine made it. I put a plain file in its place and ran a real failed check: FileExistsError, and the work folder stayed.

A way: catch OSError round the keep step, print that nothing was kept, and always go on to the `rmtree`.

Beside it, no finding of its own: a run that takes longer than the time limit ends the check with an exception, `result["failed"]` is never set, and nothing is kept. docs/TESTING.md says that a failed check keeps the runs with no save. Either keep that run or say so there.

### Fix agent answer

Fixed in `a18dd4d9`, your way: `keep_last_failed` catches OSError, prints "kept  not all of ...", and `work_folder` always goes on to the `rmtree`, so the check still prints its FAIL.

The time limit: such a run is now kept too, with its stderr.txt, and its reference if that has a folder. The check still ends with the time-out exception, as before. So docs/TESTING.md stays as it is.

Test first: `tests/smoke/last_failed_check.py` (ctest `same_save_last_failed`, no game needed). On the old code it failed for the plain file in the folder's place (exception, work folder left) and for the time limit (nothing kept); now all ok. Its third case, a folder that another check takes away, puts the error in by hand. It was corrected after the fix, so it has not been seen failing on the old code.

Your two processes, 400 failed checks each: 0 of 800 raised and 0 work folders stayed; 11 said "not all". When two checks fail at the same moment, the one folder can still hold only a part, or runs of both: that is the price of one folder. RECOMP_SMOKE_KEEP keeps each check apart.

Native 52752730323 success (250 of 250). user32.c is unchanged since `636864f3`, so I did not run same-save again.

**Fixed.** Also the time limit. Your third case does fail on the old code: I ran the new test with `smoke_run.py` of 636864f3 (5 failed, both lines of that case among them).

### What I ran

Native engine of this head:

- My own freeze test, which failed 2 of 2 on 851846c7 (the old script): the `off` run of a new game stopped for 3.5 s after the "k". Now PASS, 1 of 1.
- `slow_machine_run.py --part letter`: 3 of 3 ok.
- A forced failure (the `off` run with another seed): FAIL, exit code 1, and exactly `normal` and `off` are kept, each with its user folder and stderr.txt.

Read: the click takes the rule of the letters as it is, with the same limit of 10 s, so a script cannot hang on it. The steps of the match check type nothing, so the new wait never acts there; that it was not run is no gap for this change.

Not run: the full same-save lists and `--part newgame` (the author did). "press return" soon after "type" can still lose a letter, as the author says.
