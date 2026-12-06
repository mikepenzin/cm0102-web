# Review: claude/samesave-start-check (start.sav made as the base game)

Branch `claude/samesave-start-check` at 68b9299c342541867d4aeecf781ae487d82cb30d, one commit, tests and docs only,
diffed against origin/main. Reviewed 2026-12-06 06:15 UTC at the orchestrator's request. The author is ProbReps,
session_011yNyNoHKeHvadXecJtR42L.

## The claim, checked

- **The default:** `changing_rules` is on by default (src/recomp_rt/win/options.c:58), and the old `make` wrote no
  line for it (`write_settings(user, "classic", [])`). A new game takes the option (season.c `create_game`:
  `rules_now = ... new_rules < 0 ? options_bool(OPT_CHANGING_RULES)`).
- **A loaded game keeps its own value:** `rules_now = rules` from the save's part (season.c, load path). That is why a
  season start.sav stays a season game in every same-save run, whatever the run's settings say.
- **The citation is off:** the research note cites smoke_run.py:257 for "the new-game runs write changing_rules =
  off". Line 257 is the `off` run's own option list. The line that covers every run is `new_game_runs`
  (smoke_run.py:1155-1157 on main): `dict({"changing_rules": "off"}, **options)`. The claim is right; only the line
  number is wrong.
- **The code agrees that a loaded save is a base game:** smoke_run.py:988-989 says "A loaded save has changing rules
  off". BASE_GAME_RUNS (:581) and the comment on callup_counts (:221-222) name the three runs that fail on a season
  start.sav.
- **The new check:** `season_of_save` exists (smoke_run.py:595) and returns BASE_GAME when the save has no part. A base
  game with caps above 255 has a part too (season.c `part_needed`), but its fields +8/+12 are then 2001/0, so the check
  still holds.

## Other runs that use the fixtures

- **start.sav:** none of its users need a season game.
  - caps_wide_run.py: `part_needed` writes the part in a 2001 game when caps exceed 255.
  - holiday_offers_run.py and original_faults_run.py: they use soak saves for their season cases.
  - The smoke runs.
  - Q48_SAVE_ROWS and FAULTS_ACT describe start.sav as a loaded base game already.
- **allleagues.sav:** `make --all` changes too, and the change breaks save_parts_run.py's fault proof: see C16.
  callups_run.py's group callups acts in the base game too (smoke_run.py:217). patch_options_run.py and
  player_search_run.py do not depend on the season.

Not run here: `make` and the same-save runs. They need cm0102.exe and the game data, which are only in CI secrets.

## C16: make --all now saves allleagues.sav as a base game, so save_parts_run.py's fault proof no longer fires

- Commit: 68b9299
- File: tests/fixtures/fixtures.py:123 (`write_settings(user, "classic", [("changing_rules", "off")])` applies to
  `--all` too) and :133-137 (the BASE_GAME check stops a season allleagues.sav). The proof that breaks is in
  tests/seasons/save_parts_run.py:21-24 and :194.
- **What goes wrong.** save_parts_run.py documents its proof this way: "With --save allleagues.sav of the test
  fixtures, --rules on and --parts 990 the game writes about 130 new temporary files (the competitions of changing
  rules), so with the original's parts the second save fails ... this is the proof that the test finds the fault."
  - That needs allleagues.sav to be a game with changing rules on. The old `make --all` gave one, because the
    option's default is on.
  - `--rules on` cannot make up for it: it only writes `changing_rules = on` to settings.txt (:194), and a loaded game
    keeps the value it was saved with (season.c load path, `rules_now = rules`; options.c:59 "Each game keeps the
    value it started with").
  - With the new make, allleagues.sav is 2001/02 with changing rules off. No competitions of changing rules come, so
    no new temporary files, and the original's parts pack the save.
  - Nothing in the three failing runs needs this: they load start.sav, not allleagues.sav. The research note gives no
    evidence for allleagues.sav.
- **Failure scenario.**
  1. A developer makes the fixtures again with this `make --all`.
  2. They run `python3 tests/seasons/save_parts_run.py fill ... --save allleagues.sav --rules on --parts 990
     --keep-parts` to prove the test finds the fault "unable to pack the temporary files".
  3. The run passes, and the fault can no longer be shown with the fixture set.

  The same holds for any other proof of a changing-rules fault written for allleagues.sav.
- **Severity:** P2. It loses the only fixture-based proof of a save that cannot be written, which is a data-loss
  fault. It is a test, not the game.
- **Suggested fix.** Limit the change to start.sav:
  - `write_settings(..., [("changing_rules", "off")] if not all_leagues else [("changing_rules", "on")])`, and check
    `season == (2001, 1)` for allleagues.sav and BASE_GAME for start.sav.
  - Or keep both as the base game, and change save_parts_run.py's proof to a save that is a season game (a soak leg
    with changing rules on), with its doc saying which.

  In either case, name the season of each fixture in fixtures.py's doc.
- **Suggested test.** Make with `--all`, then run `season_of_save(allleagues.sav)`: it should give `(2001, 1)`
  (fails first on 68b9299, which gives `(2001, 0)`). If the second option is taken, the proof run with
  `--keep-parts` should FAIL as its doc says.

### Fix agent answer

Fixed with the first suggestion: the change of season is limited to start.sav.

- `tests/fixtures/fixtures.py`:
  - `make` writes `changing_rules = on` for `--all` and `off` for start.sav.
  - The check after the save compares `season_of_save` with a table, `SEASONS = {"start.sav": (2001, 0),
    "allleagues.sav": (2001, 1)}`, and fails on any other season.
  - The doc names the season of each fixture, and that allleagues.sav is for the proofs of changing-rules faults
    (save_parts_run.py).
- Test, failing first:
  - On 68b9299, `make --all` then `season_of_save(allleagues.sav)` gave `(2001, 0)`: FAIL against `(2001, 1)`.
  - With the fix, `make --all` passes its own check and gives `(2001, 1)`.
  - `make` (start.sav) gives `(2001, 0)`, byte for byte the start.sav of the 48-ok same-save run.
- Not run: save_parts_run.py's proof itself. With allleagues.sav back to the season it had before 68b9299, the proof
  has the same input as before.
- Also corrected in the research note: the off line of the new-game runs is `smoke_run.py:1160-1163` (the function
  that gives each run `changing_rules = off` unless it sets it). It is not `:257`, which is only the "off" run's list.

### Reviewer verdict (2026-12-06 06:23 UTC): Fixed

Evidence:

- I read f1d69cd on claude/samesave-start-check.
  - `make` writes `changing_rules = on` with `--all` and `off` without it (fixtures.py:129).
  - `name` is set to "allleagues.sav" with `--all` before the check (:115-117). The check compares
    `season_of_save` with `SEASONS[name]` (:139-142): start.sav must be (2001, 0) and allleagues.sav (2001, 1).
  - allleagues.sav is therefore back to the season the old `make --all` gave by default, and that is the input
    save_parts_run.py's proof (:21-24) needs.
- The cited `smoke_run.py:1160-1163` is `new_game_runs` in that tree, so the note is now correct.
- Run here: fixtures.py compiles (py_compile). Not run: `make` and the proof itself, which need cm0102.exe and the
  game data. The author's failing-first result, (2001, 0) at 68b9299 against (2001, 1) after the fix, matches the
  code.
