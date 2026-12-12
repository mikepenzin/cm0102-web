# Save and load training schedules

Feature · On the page: Squad Hub (and the game's training screen) · size M · folder `training-schedules`

## What it gives

A manager saves a training schedule (the weekly plan of sessions) by name, and loads it into a new save, so the same
schedule is not built by hand each time.

## Why

A Club Legend asked, 8 December 2026: "can you save training schedules and upload them. I gotta keep making it
every time". The same need as the shortlist: do it once, use it in every save.

## What it builds on

- Where a club's schedules are stored in the save (`web/savedit.js` and `web/editor.js` read and write the club's training facilities (+0x7f), not its schedules: where a schedule is stored in the save is not known yet; find the schedule record first).
- Account storage for per-player data (as the kept options and cloud saves do).

## How it would work

Two buttons on a schedule: "Save as…" (a file the player can keep, or stored with the account) and "Load…". Loading
writes the schedule into the current club's save. Start with the file; the account copy can follow.

## Where to start

Find the schedule's record in the save and what a schedule is made of (sessions, days, intensity); check what in it
depends on the club (staff, facilities) and must not be copied blindly.

## Checks

- A round trip on a real save: save, load into another save, the schedule is the same.
- A schedule from a club with other staff or facilities loads without error.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Is a file enough, or must it live with the account?
- Does a schedule use ids that differ between saves (staff, coaches)?
