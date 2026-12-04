# Limits on every route

System improvement · The server · size S (days) · folder `limits-on-every-route`

## What it gives

Every route that writes (saves, reports, shares, library) has a limit per account and per address.

## Why

Some routes have limits (share links: 30 a day), others not; one bad client can fill the disk or the bucket.

## What it builds on

- `web/server.mjs`, the share limits in `web/shares.mjs` as the model.

## How it would work

A small limiter (a count per key per window, in memory) used by each writing route; 429 with Retry-After.

## Where to start

List the writing routes in `web/server.mjs`.

## Checks

- server tests: the limit, the window, admins not limited.

Players see nothing new here unless the idea says so; one that adds something players see goes through the skill
`early-access` as any feature, with its texts in ten languages (skill `web-languages`). Before pushing a change of
`web/`: skill `web-checks`. A change of the server's settings or the deploy: `web/deploy/README.md`. Mike deploys
(`web/deploy/release.sh`).

## Open questions

- The numbers per route: from the statistics of normal use.
