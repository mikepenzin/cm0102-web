# Nightly long checks

System improvement · Checks and the code · size M (a week or two) · folder `nightly-long-checks`

## What it gives

A nightly CI run of the long checks (same-save, match, smoke) on main, with a message when one fails.

## Why

They run when someone remembers; a break shows days later.

## What it builds on

- `.github/workflows/`, skill `same-save-check`, `tests/smoke/smoke_run.py`.

## How it would work

A scheduled workflow that builds and runs the long set; the result on the admin page or in a mail.

## Where to start

Read the existing workflows and how long the long set takes.

## Checks

- The workflow run once by hand.

Players see nothing new here unless the idea says so; one that adds something players see goes through the skill
`early-access` as any feature, with its texts in ten languages (skill `web-languages`). Before pushing a change of
`web/`: skill `web-checks`. A change of the server's settings or the deploy: `web/deploy/README.md`. Mike deploys
(`web/deploy/release.sh`).

## Open questions

- CI minutes: the cost of a nightly run.
