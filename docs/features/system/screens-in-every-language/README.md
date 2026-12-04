# Screens in every language

System improvement · Checks and the code · size M (a week or two) · folder `screens-in-every-language`

## What it gives

A picture of each main page screen in each of the ten languages at phone and desktop width, compared with the last
good one.

## Why

A long text breaks a layout in one language only (the ⋯ on a phone in German).

## What it builds on

- `web/test/screens.mjs`, `review-check.mjs` (de/nl/fr/es at 360 px), the i18n tables.

## How it would work

Extend screens.mjs to all languages and widths; keep the good pictures as CI artifacts; a check that each row's
buttons stay on one line and nothing overflows.

## Where to start

Read `web/test/screens.mjs`.

## Checks

- Runs in CI within its time.

Players see nothing new here unless the idea says so; one that adds something players see goes through the skill
`early-access` as any feature, with its texts in ten languages (skill `web-languages`). Before pushing a change of
`web/`: skill `web-checks`. A change of the server's settings or the deploy: `web/deploy/README.md`. Mike deploys
(`web/deploy/release.sh`).

## Open questions

- Compare pictures, or check the layout (overflow, wraps) only? The second is steadier.
