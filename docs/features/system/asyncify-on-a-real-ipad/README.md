# Real Asyncify build on an iPad

System improvement · Speed and the engine · size M (a week or two) · folder `asyncify-on-a-real-ipad`

## What it gives

The Asyncify engine (Safari, iPad) is built for real and measured on a real iPad: its size, the speed of a game day,
its memory.

## Why

`web/README.md` "Not yet": it is checked with the stand-in engine only.

## What it builds on

- `build-web-asyncify` (`web/deploy/release.sh` needs it), `web/README.md` Other browsers.

## How it would work

Build it, load it on an iPad (Mike's or a test service), measure a new game, a game day and a save; write the numbers
in `web/README.md`.

## Where to start

Read the Other browsers section; build it here and run its checks.

## Checks

- A real game day on the iPad; memory under Safari's limit.

Players see nothing new here unless the idea says so; one that adds something players see goes through the skill
`early-access` as any feature, with its texts in ten languages (skill `web-languages`). Before pushing a change of
`web/`: skill `web-checks`. A change of the server's settings or the deploy: `web/deploy/README.md`. Mike deploys
(`web/deploy/release.sh`).

## Open questions

- Which iPad? An older one shows the limits.
