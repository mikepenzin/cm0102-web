# Translations check on the admin page

System improvement · Checks and the code · size S (days) · folder `translations-on-admin-page`

## What it gives

The admin page lists, per language, the texts it lacks or that are older than the English, for Mike or a helper to
fill.

## Why

A missing text is found by CI only.

## What it builds on

- The i18n tables (`web/i18n-*.js`), `web/test/i18n-table-check.mjs`.

## How it would work

The server reads the tables (as the check does) and the admin page shows the gaps.

## Where to start

Read `i18n-table-check.mjs`.

## Checks

- A server test with a table missing a text.

Players see nothing new here unless the idea says so; one that adds something players see goes through the skill
`early-access` as any feature, with its texts in ten languages (skill `web-languages`). Before pushing a change of
`web/`: skill `web-checks`. A change of the server's settings or the deploy: `web/deploy/README.md`. Mike deploys
(`web/deploy/release.sh`).

## Open questions

- Let helpers send translations from the page? Later.
