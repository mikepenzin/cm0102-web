# Cloud Saves conflict

System improvement · Saves and storage · size M (a week or two) · folder `cloud-saves-conflict`

## What it gives

When two devices changed one save between syncs, the page shows both (date, game date, device) and lets the player
keep one or both, instead of the newer winning.

## Why

A player on a phone and a computer can lose a session's play.

## What it builds on

- Cloud Saves sync (`web/cloud.mjs`, the page's account and sync code).

## How it would work

Each save keeps the version it was based on; a sync that finds the cloud's version newer than the base and the local
one changed too is a conflict; the dialog shows both and keeps "<name> (other device)" when both are kept.

## Where to start

Read how the sync decides which side wins today.

## Checks

- cloud-check with two faked devices.

Players see nothing new here unless the idea says so; one that adds something players see goes through the skill
`early-access` as any feature, with its texts in ten languages (skill `web-languages`). Before pushing a change of
`web/`: skill `web-checks`. A change of the server's settings or the deploy: `web/deploy/README.md`. Mike deploys
(`web/deploy/release.sh`).

## Open questions

- How often does it happen? The statistics could count it first.
