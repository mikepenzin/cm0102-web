# Group reports by cause

System improvement · Crashes and error reports · size M (a week or two) · folder `group-reports-by-cause`

## What it gives

Error reports with the same cause are grouped; the admin page shows a group with its count of players and sets one
state for all of it.

## Why

One crash shows as many reports; the list hides how many players a bug hits.

## What it builds on

- Reports and their states (`web/stats.mjs`: REPORT_STATES, states.json), the admin page's list.

## How it would work

A signature from the error text with numbers and addresses blanked, plus the last game function of the log; the list
groups by it; a state set on the group goes to every report in it, and a new report of a fixed group shows as
"again".

## Where to start

Read the report key and fields in `web/stats.mjs` and the admin page's list.

## Checks

- Stats tests: two reports one group, a state on the group, a new one after Fixed.

Players see nothing new here unless the idea says so; one that adds something players see goes through the skill
`early-access` as any feature, with its texts in ten languages (skill `web-languages`). Before pushing a change of
`web/`: skill `web-checks`. A change of the server's settings or the deploy: `web/deploy/README.md`. Mike deploys
(`web/deploy/release.sh`).

## Open questions

- A signature that groups too much hides a second bug: show the group's reports on a click.
