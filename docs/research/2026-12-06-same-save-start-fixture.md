# Same-save on start.sav: three runs fail with a start.sav made by `fixtures.py make` (6 December 2026)

The question (orchestrator, for the owner): `smoke_run --same-save --save start.sav` fails in three runs on main
(faeec681) and on 5943c46: season-code-off (no save, code 3), kinds-base (saves differ), original-faults-keep (saves
differ). Is it the code, a test or fixture, or the container?

## Answer: the fixture

A start.sav made today by `tests/fixtures/fixtures.py make` is not the base game, and the three runs only hold for
the base game.

- `make` writes a settings.txt with no `changing_rules` line (`write_settings(user, "classic", [])`), so the new game
  takes the option's default.
- That default is `on` (`src/recomp_rt/win/options.c:58`). It has been `on` since the start of this repository's history
  (1a20978c, 29 November 2026), so no commit in this repository started the failure.
- The same-save runs of a new game write `changing_rules = off` for every run that does not set it
  (`smoke_run.py:1160-1163`), and so they pass.
- A start.sav from the owner's fixture folder passes if it was made when the game started as the base game.

The three runs and why a season game fails them by design:

- kinds-base: the season change calls the rule kinds in every season game and in no base game (`smoke_run.py:575-581`,
  `BASE_GAME_RUNS`). With `RECOMP_SEASON_CHANGE_TEST=write`, a season game changes. It differed in
  bosman_season.dat, club_comp.dat and index.dat.
- season-code-off: `RECOMP_SEASON_CODE=off` reads and writes no season part. Its claim is for a base game
  (`BASE_GAME_RUNS`). With a season save, it differed from history-q48-off in eight parts here. The other container's
  "no save (code 3)" is plausibly the same mismatch ending in a time-out under load. I did not reproduce code 3.
- original-faults-keep keeps the group callup_counts, which "acts only in a season game" (`smoke_run.py:221-229`,
  `KEEP_IN_RUNS`). In a season game, keeping its original fault changes the game. It differed only in the five
  LAYOUT_PARTS (fifa_rankings.dat, general.dat, national_teams.dat, staff history.tmp, transfer.dat).

## Evidence (this container, build of faeec681)

| start.sav | `season_of_save` | `--same-save --save start.sav` |
|---|---|---|
| `fixtures.py make` as on main | 2001/02, changing rules on | FAIL: season-code-off, kinds-base and original-faults-keep differ; 45 others ok |
| `make` with `changing_rules = off` | 2001/02, changing rules off | PASS, 48 ok (season-code-off, kinds-base and original-faults-keep the same) |

The same build and game folder were used in both, with only the fixture changing. So the code of main keeps the same
game, and the runs are not tied to the other developer's container. No bisect was needed: the cause is a setting that
no commit in this history changed.

## Fix

`tests/fixtures/fixtures.py`, `make`:

- Each save's season is set, not left to the option's default:
  - start.sav is the base game (`changing_rules = off`), as the new-game runs are.
  - allleagues.sav (`--all`) keeps changing rules on, as the old `make --all` gave by default, for the proofs of
    changing-rules faults that load it (`tests/seasons/save_parts_run.py`; review finding C16).
- After the save, `make` checks `smoke_run.season_of_save(save)` against `SEASONS[name]` and stops with "FAIL: the
  saved game is … not …" otherwise.
- start.sav: without the settings line, the check fails ("2001/02 with changing rules on"). With it, make passes, and
  the save is byte for byte the start.sav that passed above.
- allleagues.sav: (2001, 1) again (it was (2001, 0) at 68b9299).

A start.sav already made in a container by the old `make` must be made again. A fixture folder whose start.sav passes
needs nothing.
