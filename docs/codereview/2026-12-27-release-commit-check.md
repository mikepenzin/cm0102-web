# Review: claude/release-commit-check @ 20a88dcb

27 December 2026, by the second reviewer. One commit on main 70fc8eb6; to be merged only after Wednesday's version is live.

**Verdict: one finding (C391, low), to answer before the merge.** What the branch set out to fix is fixed. CI green (14 of 14).

**Read:** the whole difference, release.sh and stage.mjs whole, the build rules of the engine and the season tables with every
script they run that lists a folder itself, the Angular build's settings, make_release.sh's own check.

## C391: a file someone forgot to add goes out, and the commit named as the source does not have it

**Where:** web/deploy/stage.mjs, sourceProblem and TAKEN_BY_PLACE.

**What goes wrong:** a new file that git does not know stops the release only in four folders. The comment says any other is in
nothing served "unless a known file names it". That case is the common one: a commit whose .c includes a new header, or
whose main.ts imports a new screen, made without `git add` of the new file. It builds on the Mac, for the file is there, and
goes out; /source then links to a commit that cannot be built.

**Seen:** run with the real release.sh and the real sourceProblem (stand-ins for cmake, fly and the rest of the stage):
season_x.c and main.ts committed and pushed, season_x.h and screen.ts forgotten. Exit 0, deployed, recorded, deploy/engine
moved. On the real checkout `stage.mjs --source` says nothing of a new src/recomp_rt/win/zz_new.h (exit 0).

The list's other weakness, which the author names, has the same root: a fifth file(GLOB) added to CMakeLists.txt leaves all 26
tests of the stage and the release green (run).

**Severity:** low. No player notices; the source offered would not be whole, which is what this branch is for. It touches
releases from the Mac only: cloud-deploy.sh stages a fresh checkout, where the forgotten file stops the build. CI on that
commit would be red too, but release.sh does not look at it. **How sure:** certain (run).

**Fix:** stop on every new file that git does not ignore, as tools/release/make_release.sh does already ("commit or remove
every change and every new file first"): `git status --porcelain` without `--untracked-files=no`. TAKEN_BY_PLACE then goes, and
with it the copy that can fall behind. If notes at the top of the checkout must stay allowed, ask it for the folders that are
built or served: src, include, tools, web, docs/research.

### Fix agent answer

Taken as suggested, in 0b7665ca: `git status --porcelain --untracked-files=all`, so every new file that git does not ignore stops the
release and the stage, and `TAKEN_BY_PLACE` is gone with its copy of the folders. Everything the builds and the stage write is in
.gitignore. The message says to `git add` a new file. Tests first, failing before the fix: a new header, a new screen and a new
season table each stop release.sh before the engines; a new file stops the stage also where git is set to hide new files. Loose
notes in the checkout stop a release too, as they do in make_release.sh; the message names them.

## Small points (no answer needed)

- The build's scripts also list src/recomp_rt/*.c (recomp.py), tools/seasons/cup_formats and the function map themselves.
  By reading: none puts an unknown file in the engine unseen. The first only reads its RT_ lines, and the file itself is not
  compiled; the other two only check tables that are committed.
- `--no-build` cannot know which commit its engines are from; the README says so now.

## What can a player no longer see or do after it?

Nothing: no file that is served changed.

## Run here

- The stage, release and serverfiles tests: 28 ok. server-settings-test.sh 13 ok, way-back-test.sh 23 ok (cloud-deploy.sh as before).
- On the real checkout: `--source` clean, with a new .c (stops), with a new .h (does not); a changed README stops the stage
  before any build, and `--try` goes on.
- Not run: a real engine build or deploy; the stage with real game files (the author ran that).
