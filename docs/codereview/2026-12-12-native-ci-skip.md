# Review: claude/native-ci-skip (native CI finds a test's program in CTestTestfile.cmake)

Reviewed: 27b5dbee (one commit on main; `tools/ci/native_tests.py`, +7 −3). CI tooling only: a light pass, no browser
run. Reviewed 2026-12-12 07:21 UTC.

Findings: none.

## Can the parse silently drop a test?

No. The `add_test` parse only supplies a program for a test. It does not decide which tests exist or which run:
- **The tests come from ctest itself** (`ctest --show-only=json-v1`, `tests`), as before. `names`, `stale` and the
  final `ctest -E <SKIP>` run use that list, never the parse. Every test that is not in `SKIP` is run, whatever the
  parse found.
- **A test the regex misses** gets no entry in `first`. Its `cmd` is then empty, and it falls back to the old guess
  (`<name>_test`, `<name>`). If that does not build, the test goes to `unbuilt`, which fails the run (`exit 1`).
  This is the old behaviour, so it fails loudly.
- **A program that is found but does not build** (an `OUTPUT_NAME` different from its target, for example) also goes
  to `unbuilt` and fails the run.
- **A program outside the build folder** (`python3`, `sh`, `node`) is skipped from building, as before. ctest then runs
  it, and fails it if it cannot.
- **Any test still "Not Run" at the end** makes `ctest` return non-zero, which fails the run.

The worst a wrong parse can do is fail the run, not skip a test without saying so.

Evidence: Native run 48946229250 on 27b5dbee: success. Its log shows `real_players_entry` passed (#149) and
`season_bra_form_table_play` passed (#160), "100% tests passed, 0 tests failed out of 214", and "214 tests run,
3 skipped".

## Remarks (not findings)

- R1: the parse reads the top-level `CTestTestfile.cmake` only. A test added in a subdirectory's CMakeLists
  (`add_subdirectory`) is listed in that folder's own `CTestTestfile.cmake` and falls back to the name guess, failing
  loudly as above if the guess is wrong. All of today's tests are added at the top level, since 214 of 214 ran.
- R2: the regex expects CMake's generated form `add_test([=[name]=] "program" …)`, which CMake 3.x writes for every
  test. A different form simply falls back to the guess.
- What a player can no longer see or do: nothing (CI tooling).
