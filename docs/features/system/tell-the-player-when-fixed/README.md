# Tell the player when it is fixed

System improvement · Crashes and error reports · size S (days) · folder `tell-the-player-when-fixed`

## What it gives

When a report goes to Fixed and the fix is deployed, the player who sent it is told at their next visit ("The problem
you reported on 3 December is fixed").

## Why

Players who send reports hear nothing back; a reply makes them send the next one.

## What it builds on

- Report states (`web/stats.mjs`), the report's sender (`web/report.js`), the page's toasts; mails (`web/mail.mjs`).

## How it would work

The report keeps the sender's account (or a browser id); Fixed with a version; the page asks at load whether a report
of this player is fixed in the running version, and shows it once.

## Where to start

Read what a report keeps about its sender.

## Checks

- Server test of the question; page test of the toast once.

Players see nothing new here unless the idea says so; one that adds something players see goes through the skill
`early-access` as any feature, with its texts in ten languages (skill `web-languages`). Before pushing a change of
`web/`: skill `web-checks`. A change of the server's settings or the deploy: `web/deploy/README.md`. Mike deploys
(`web/deploy/release.sh`).

## Open questions

- A mail too, for those who agreed to mails?
