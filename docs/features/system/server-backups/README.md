# Backups of the server's data

System improvement · The server · size S (days) · folder `server-backups`

## What it gives

A nightly copy of the server's own data (accounts, grants, report states, statistics, early access days) to Tigris,
kept 30 days, and a tested restore.

## Why

The data is on one Fly volume; a lost volume loses accounts and gifts.

## What it builds on

- `web/deploy/README.md` (the volume, Tigris), `web/s3.mjs`.

## How it would work

A timer in the server (or a Fly scheduled machine) zips the data folder and puts it in the bucket under backups/ with
the date; old ones deleted after 30 days. A restore command in the deploy README.

## Where to start

List what lives on the volume (the server's settings in `web/README.md`).

## Checks

- A test of backup and restore into an empty folder.

Players see nothing new here unless the idea says so; one that adds something players see goes through the skill
`early-access` as any feature, with its texts in ten languages (skill `web-languages`). Before pushing a change of
`web/`: skill `web-checks`. A change of the server's settings or the deploy: `web/deploy/README.md`. Mike deploys
(`web/deploy/release.sh`).

## Open questions

- Keep backups in the same bucket as saves, or another? Another is safer.
