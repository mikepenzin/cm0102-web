# Storage nearly full warning

System improvement · Saves and storage · size S (days) · folder `storage-nearly-full`

## What it gives

A warning when the browser's storage for the site is 80% full, with what takes the space (saves, older copies, data
sets) and a button to Saved games.

## Why

A browser that runs out of quota refuses writes or deletes data.

## What it builds on

- `navigator.storage.persist()` (`web/loader.js`), the space used and left in Saved games (Big saves 3).

## How it would work

`navigator.storage.estimate()` at load and after each save; a warning above 80%, once a day.

## Where to start

Read the space display in Saved games.

## Checks

- Unit test with a faked estimate.

Players see nothing new here unless the idea says so; one that adds something players see goes through the skill
`early-access` as any feature, with its texts in ten languages (skill `web-languages`). Before pushing a change of
`web/`: skill `web-checks`. A change of the server's settings or the deploy: `web/deploy/README.md`. Mike deploys
(`web/deploy/release.sh`).

## Open questions

- Safari's estimate is rough: test there.
