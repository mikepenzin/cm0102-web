# Replay a crash from its save

System improvement · Crashes and error reports · size L (more) · folder `replay-a-crash-from-its-save`

## What it gives

A tool loads a report's save in the engine (headless), plays the days to the crash and says whether the current build
still crashes there.

## Why

Each crash is reproduced by hand today; a tool makes a fix provable and keeps a test.

## What it builds on

- The smoke runs (`tests/smoke/smoke_run.py`), the report's save and log (`/api/admin/report`).

## How it would work

A script: fetch the report (support token), unpack its save, run the smoke runner to the crash's game date, report
crash or no crash; a crash fixed becomes a test.

## Where to start

Read `tests/smoke/smoke_run.py`'s options (load a save, play N days).

## Checks

- The tool on a known crash (the Intertoto Cup report) and on its fix.

Players see nothing new here unless the idea says so; one that adds something players see goes through the skill
`early-access` as any feature, with its texts in ten languages (skill `web-languages`). Before pushing a change of
`web/`: skill `web-checks`. A change of the server's settings or the deploy: `web/deploy/README.md`. Mike deploys
(`web/deploy/release.sh`).

## Open questions

- Saves are players' data: keep them only as long as the report (90 days) and never in the repo.
