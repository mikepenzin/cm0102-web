# Measure speed per device

System improvement · Speed and the engine · size M (a week or two) · folder `speed-per-device`

## What it gives

The page times loading, a game day and a save, and sends the numbers with the statistics (with consent); the admin
page shows them per device kind and browser.

## Why

Slow devices show only when players complain; numbers tell before.

## What it builds on

- Statistics and consent (`web/stats.js`, `web/stats.mjs`), the admin page.

## How it would work

The page measures with performance.now around the three steps and sends medians per visit; the server keeps a
distribution per device class; the admin page draws it.

## Where to start

Read what `web/stats.js` sends and how consent gates it.

## Checks

- Stats tests: the new fields, no numbers without consent.

Players see nothing new here unless the idea says so; one that adds something players see goes through the skill
`early-access` as any feature, with its texts in ten languages (skill `web-languages`). Before pushing a change of
`web/`: skill `web-checks`. A change of the server's settings or the deploy: `web/deploy/README.md`. Mike deploys
(`web/deploy/release.sh`).

## Open questions

- The privacy page names what statistics hold: a sentence, Mike approves.
