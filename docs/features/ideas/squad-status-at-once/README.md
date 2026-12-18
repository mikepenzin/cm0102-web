# Change the squad status offer at once

Feature · Asked for by players (to build) · size S (days) · folder `squad-status-at-once`

**Done for a player being bought** (18 December 2026): part of the option `contract_back`,
`docs/specs/2026-12-18-contract-back-status.md`. Renewals and free agents keep the original's lock.

## What it gives

In contract talks, the manager can change the squad status he offers (to Squad Rotation, say) and offer again at once,
instead of waiting before the player hears a new one.

## Why

Asked for by a player (5 December 2026). The wait makes a talk that failed on the squad status alone drag on, or the
player go elsewhere. The CM0102Patcher community has the patch (fairedinkum's "AllowInstantSquadStatusBiddingReset").

## What it builds on

- The patch's notes: `docs/features/patcher/rules-transfers-and-money/README.md` (2 bytes in 2 places; the hints
  `contract_screens_offer_contract_to_staff` 0x4dd0f0 and near `contract_screens_build_set_role_screen` 0x4dd6c0,
  names to be checked by reading the code).
- Nothing of the patcher is copied (no licence): the Bosman Edition makes the same change in its own code.

## How it would work

An option `squad_status_at_once` = off (default) / on. On: the contract screen lets the squad status be set again and
the offer made again at once; the player's answer follows the game's own rules.

## Where to start

Find the function of the original that does the nearest thing (the function map, `docs/research/function-map/`: names
are hints) and read it; write the research note `docs/research/<date>-<slug>.md` with the addresses cited (CLAUDE.md).
Then the option: `src/recomp_rt/win/options.c` (a KIND_SWITCH, off by default, its settings.txt text), a runtime file
in `src/recomp_rt/win/`, its call sites in `tools/recomp/callsites.py`, `tests/options`.

Read the code at the patch's addresses first: what the wait is (a flag, a date) and whether the AI's own offers use it.

## Checks

- Same save with the option off. On: an offer refused for its squad status can be changed and sent again the same
  day; the AI clubs' talks are unchanged.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Max: does it change how players answer (an offer sent again and again until one is taken)? Then a limit per day.
