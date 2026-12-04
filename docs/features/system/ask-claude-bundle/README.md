# A bundle for "Ask Claude"

System improvement · Crashes and error reports · size S (days) · folder `ask-claude-bundle`

## What it gives

One command fetches an Ask Claude report: the report, its log tail and its save into a scratch folder, with a short
summary, so a session starts from it.

## Why

Today a session reads the report through curl calls by hand.

## What it builds on

- `GET /api/admin/errors?state=claude`, `GET /api/admin/report?key=&tail=N`, the support token (network secret on
  cm0102.app).

## How it would work

A script `tools/support/fetch_report.mjs <key>` (or all in the claude state) that writes the folder; then sets the
state back when done (PUT).

## Where to start

Read the admin routes in `web/server.mjs`.

## Checks

- Unit test with a faked server.

Players see nothing new here unless the idea says so; one that adds something players see goes through the skill
`early-access` as any feature, with its texts in ten languages (skill `web-languages`). Before pushing a change of
`web/`: skill `web-checks`. A change of the server's settings or the deploy: `web/deploy/README.md`. Mike deploys
(`web/deploy/release.sh`).

## Open questions

- The save is a player's data: the folder is scratch, never committed.
