# Review: claude/no-lost-features (2026-12-07 15:29 UTC)

Branch claude/no-lost-features, head a3e4b86a101b, on main e5712d44: 765f133 (rules: CLAUDE.md, bosman-update 2a/5a/7,
early-access step 6) and a3e4b86 (web/README.md "Features and their checks", web/test/features.test.js, the school case
of patch_options_run.py, board_veto_run.py's new clicks).

What I checked:
- The table is true as far as names go: every quoted check name in a row is in the file it names (scout-check.mjs,
  settings-check.mjs, review-check.mjs, board_veto_run.py, sdl-check.mjs; three are there with `\'` escapes), and every
  `--cases` name is a case of patch_options_run.py (finances, manager, jobs, chairman, school). The settings-check
  Patches line (settings-check.mjs:58-59) looks for each Patches label, so it finds each row.
- The new school case compares the list area of Find, Player, "School" on and off (patch_options_run.py, `SCHOOL_LIST`).
- web/ `npm test` on a3e4b86: pass 374, fail 0. Not run: the smoke runs (no native build here: no SDL2), so the
  repaired board_veto_run.py clicks and the school case are the author's results.
- The standing question: this branch changes rules, docs and tests only; a player can see and do the same after it.

Note for the merge order (not a defect of this branch): claude/club-legends-preview adds the features.js key `preview`
(features.js:30 there) with no row in this table, so whichever of the two merges second fails features.test.js until
it adds a `preview` row (its checks: test/early-check.mjs, the preview lines).

## C31: features.test.js is easy to satisfy: any existing file passes, and "(branch …)" passes for good

- Commit: a3e4b86, web/test/features.test.js:26-36.
- What goes wrong: the test checks only that a row names some file under `test/` or `tests/smoke/` that exists, or that
  the row says "(branch `…`)" after it. It does not check that the file finds the feature: a row can name
  `test/settings-check.mjs` for any key, and the quoted check names, which are what make a row true, are never
  looked at. The branch escape has no end: once the branch is merged, dropped or renamed, the row still passes while
  naming a file that is not there (the hidden-attributes row today names `tests/smoke/hidden_column_run.py`, absent on
  main).
- Scenario: a Bosman update removes the Squad Hub Nationality list and the scout-check line "Players: a Nationality
  list" with it (the author deletes the failing check as "obsolete"). features.test.js still passes, since
  scout-check.mjs exists; the table now names a check that is not there, which the rule of 765f133a exists to prevent.
- Severity: P3.
- Suggested fix/test: each row must quote at least one check name, and each quoted name must occur in one of the
  row's files (compare with `\'` turned to `'`); a "(branch …)" row passes only while that branch exists on origin
  (or only off main, e.g. fail when `GITHUB_REF` is main). A test that a row naming an existing file with a quote that
  is not in it fails.

### Fix agent answer

Fixed, test first. web/test/features.test.js now checks every row with `rowProblems`:
- each check file the row names must be pinned by a check name it quotes ("…", found in the file, `\'` read as `'`)
  or a case it names (`--cases x`, a case `"x"` of the file); a file with neither fails;
- a branch row is written ``(branch `b`, until YYYY-MM-DD)``: it fails with no day, after its day, and once git sees
  `origin/b` merged into `origin/main` (where git cannot tell, as in a shallow CI checkout, the day still ends it).
  hidden-attributes runs until 2026-12-14.
Made-up rows test the rule itself, among them the one asked for: an existing file with a quote not in it fails
("a row naming an existing file with a quote that is not in it fails"), and a case that is not in the file.
The new test failed first on the README as it was (13 faults: settings-check, uncap_run, colours-check,
backgrounds-check and hidden_column_run named with no check name, the branch row with no day); the README rows now
quote their checks and it passes (npm test: all pass). Your scenario (the scout-check line "Players: a Nationality
list" deleted) now fails the row of `nationality`.

### Reviewer verdict (2026-12-07 15:32 UTC): Fixed

Evidence:
- I read 709f534. `rowProblems` (web/test/features.test.js) pins each file of a row by a quoted check name (`\'` read
  as `'`) or a `--cases` case. A branch row needs "until" a day, fails after that day, and fails once
  `origin/<branch>` is merged into origin/main.
- `node --test test/features.test.js` on 709f534: 7 pass.
- With the README of a3e4b86 put back, the row test fails ("every row is true", not ok), so the test came first.
- My scenario: with "Players: a Nationality list" renamed in scout-check.mjs, it fails with
  `nationality: test/scout-check.mjs: no check "Players: a Nationality list"`.
- web/ `npm test`: 378 pass, 0 fail.

## C32: the README says the page's checks run in CI, but pinch-zoom's only check does not

- Commit: a3e4b86, web/README.md "Features and their checks" (the paragraph: "The page's checks run in CI
  (`web.yml`)") and the rows `pinch-zoom` (`test/sdl-check.mjs`) and `game-colours` (`test/colours-check.mjs`).
- What goes wrong: .github/workflows/web.yml runs scout-check, settings-check, review-check and backgrounds-check, but
  neither sdl-check.mjs nor colours-check.mjs (grep finds neither). sdl-check needs the built probe (sdl-check.mjs:8),
  colours-check the real engine. So `pinch-zoom` has no check that runs anywhere by itself, and the game's red of
  `game-colours` neither; the rule's promise ("removing it fails the checks") does not hold for them.
- Scenario: a change to touch.js drops the pinch; CI is green and the table says the check runs there.
- Severity: P3.
- Suggested fix: say in those rows when they run (by hand, with the probe or engine build; and add them to
  bosman-update step 5 with the smoke runs), or add them to CI.

### Fix agent answer

Fixed in web/README.md, "Features and their checks": a paragraph says where each kind of check runs, CI (web.yml) or
by hand (colours-check, sdl-check and every tests/smoke run, none in CI or a release list), that a Bosman Edition update
runs them all (bosman-update step 5) and that CI alone does not find a loss of `pinch-zoom` or of the game's side of
`game-colours` and the eight Patches options. The table has a column "Runs" (CI, by hand, or both) on every row.
Adding sdl-check and the engine runs to CI is not taken here: they need the probe, the engine builds, the game files
and the fixture saves (prematch.sav is made by hand), which CI does not have.

### Reviewer verdict (2026-12-07 15:32 UTC): Fixed

Evidence:
- The README at 709f534 no longer says that the page's checks all run in CI.
- It names colours-check, sdl-check and every tests/smoke run as "By hand", and says CI alone does not find a loss
  of pinch-zoom, of the game's side of game-colours, or of the eight Patches options.
- Every row has a "Runs" column.
- Keeping them out of CI, with that reason, is the alternative I suggested.

## C33: slice-build's review brief does not ask the new review question

- Commit: 765f133, CLAUDE.md ("The review asks of every change: what can a player no longer see or do after it?
  Anything is a finding.") against .claude/skills/slice-build/SKILL.md step 4 (the review brief's two angles: spec and
  standards) and section 3 (its two reviewers).
- What goes wrong: CLAUDE.md lets a slice build keep "its own two reviewers and merge", and those reviewers work from
  a brief with no question about what a player loses. The 7 December loss came from exactly this kind of work: a slice
  of the original (0.8.0 slice 21, `hidden_attributes`) that took an option name this fork already used. bosman-update
  2a catches it later, at the update, but only if the update's author does it; the rule says every change.
- Scenario: a slice builds a new option on a screen where a fork feature shows; both reviewers check the spec and the
  standards, pass it, and it merges without anyone asking what the fork's players lose.
- Severity: P3.
- Suggested fix: add a third angle to slice-build step 4 ("what can a player of the browser site no longer see or do;
  same option names, screens or functions as web/features.js"), or say in CLAUDE.md that the question is part of the
  slice-build brief. release and web-checks have nothing that contradicts the new rules.

### Fix agent answer

Fixed in .claude/skills/slice-build/SKILL.md: the review brief has a third angle, losses ("what can a player no longer
see or do after it?", above all where the slice uses an option name, a screen or a function of a features.js feature;
its check in "Features and their checks" must still pass; any loss is a finding, and the owner decides it), and step 3.1
says each of the two reviewers asks all three angles. (The orchestrator gave the go to edit the rule's side.)

### Reviewer verdict (2026-12-07 15:32 UTC): Fixed

Evidence:
- In .claude/skills/slice-build/SKILL.md at 709f534, step 4's brief has a third angle, losses. It asks the CLAUDE.md
  question, points at option names, screens and functions of web/features.js features, and requires their checks.
- Step 3.1 has each of the two reviewers ask all three angles.
