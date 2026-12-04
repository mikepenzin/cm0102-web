# Faster first load

System improvement · Speed and the engine · size M (a week or two) · folder `faster-first-load`

## What it gives

The first visit loads the files the first screens need, then the rest in the background.

## Why

The first visit downloads the whole game before anything moves.

## What it builds on

- `web/loader.js`, the game files and their versions (`web/retry.js` `gameFileBlob`), the service worker cache.

## How it would work

List the files the start screen and a new game read first (log the engine's opens); load those first, the rest after;
measure before and after on a slow connection.

## Where to start

Log which game files the engine opens in which order on a new game.

## Checks

- page-check on a throttled connection; a file needed early but missing waits, never fails.

Players see nothing new here unless the idea says so; one that adds something players see goes through the skill
`early-access` as any feature, with its texts in ten languages (skill `web-languages`). Before pushing a change of
`web/`: skill `web-checks`. A change of the server's settings or the deploy: `web/deploy/README.md`. Mike deploys
(`web/deploy/release.sh`).

## Open questions

- How much is gained? Measure first.
