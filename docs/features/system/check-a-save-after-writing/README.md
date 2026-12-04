# Check a save after each write

System improvement · Saves and storage · size M (a week or two) · folder `check-a-save-after-writing`

## What it gives

After the game writes a save, the page reads back its header and size and keeps the older copy until the new one
passes.

## Why

A save broken by a full disk or a closed tab shows only when it is loaded, maybe weeks later.

## What it builds on

- The vault (`web/vault.js`), older copies, the save reader's header (`web/savedit.js`), `save_backups`.

## How it would work

When a save is stored, check: size as written, the header readable, the parts listed; on failure, keep the older copy
as the current one and warn.

## Where to start

Read how the vault stores a save and its older copies.

## Checks

- vault-check with a truncated save.

Players see nothing new here unless the idea says so; one that adds something players see goes through the skill
`early-access` as any feature, with its texts in ten languages (skill `web-languages`). Before pushing a change of
`web/`: skill `web-checks`. A change of the server's settings or the deploy: `web/deploy/README.md`. Mike deploys
(`web/deploy/release.sh`).

## Open questions

- How deep a check (header only, or every part)? The time on a 690 MB save.
