# Name more functions of the map

System improvement · Checks and the code · size M (a week or two) · folder `name-more-functions`

## What it gives

A sweep that names the functions the patches touch (`../patcher/`), which the map does not name yet.

## Why

About 5,300 functions are named; most patch addresses fall in unnamed ones.

## What it builds on

- The function map (`docs/research/function-map/`, `tools/research/function_map/`), `docs/features/patcher/`.

## How it would work

Collect the addresses of `../patcher/` whose function is unnamed, run the map's sweep on them, regenerate the map and
the patcher folders.

## Where to start

Read `tools/research/function_map/` and the map spec (`docs/specs/2026-10-16-function-map-spec.md`).

## Checks

- The regenerated patcher folders name the functions.

Players see nothing new here unless the idea says so; one that adds something players see goes through the skill
`early-access` as any feature, with its texts in ten languages (skill `web-languages`). Before pushing a change of
`web/`: skill `web-checks`. A change of the server's settings or the deploy: `web/deploy/README.md`. Mike deploys
(`web/deploy/release.sh`).

## Open questions

- Screen patches first (they are the next options).
