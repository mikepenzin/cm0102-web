# A check after each deploy

System improvement · The server · size S (days) · folder `check-after-deploy`

## What it gives

`web/deploy/release.sh` ends with a check of the live site: the page loads, the engine starts, `/api/me` answers and
the version is the new one.

## Why

A deploy that breaks the page is found by players today.

## What it builds on

- `web/deploy/release.sh`, `/version.json`, page-check (Playwright).

## How it would work

A short script after the deploy: curl the version and `/api/me`; a headless browser loads the page to the start
screen; on failure, say so loudly and print how to roll back.

## Where to start

Read the end of `release.sh`.

## Checks

- Run it against staging.

Players see nothing new here unless the idea says so; one that adds something players see goes through the skill
`early-access` as any feature, with its texts in ten languages (skill `web-languages`). Before pushing a change of
`web/`: skill `web-checks`. A change of the server's settings or the deploy: `web/deploy/README.md`. Mike deploys
(`web/deploy/release.sh`).

## Open questions

- Roll back automatically, or only say so? Mike.
