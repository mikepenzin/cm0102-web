# Review: claude/same-save-pointers @ 20e2f88b

Date: 23 December 2026 (UTC). Light pass: a test script and a document, no game code.

**Verdict: ready to merge, no findings.**

The question was: can a real change of the game hide behind the new rule? No.

- **What the rule lets through.** I changed each byte of a real national_teams.dat in turn, one at a time, and asked the rule. In a save of 29 March 2002 (75,739 bytes) it lets 504 through: the 4 bytes of the address in each of the 126 rows that have one. In start.sav (67,612 bytes) it lets 164 through: 41 rows. Counts, list entries, the places where a row has no address, and all other bytes fail.
- **What the game does with those bytes.** `NationalTeams::load_dat` puts a new block in each row whose count +5 is not 0 (0x77687a to 0x77689d), and skips the rest. A row with an address and a count of 0 would keep the old address after a load; in the four saves I looked at with addresses there is none (41, 62, 126 and 187 rows, all with a count). So no address of the file is used.
- **Which runs have it.** Only `options-tabs` of `--options`. `options-again`, `options-rules`, `options-backups` and `options-network` must still be equal byte for byte, and in `options-tabs` every other file must be too.

**Run:** the byte-by-byte run above, `squad_lists_check.py` (all ok). **Not run:** `--same-save --options` itself. GitHub shows no CI run for this commit.

## Small points (no answer needed)

- smoke_run.py, the comment above `SQUAD_LISTS`: one line is about twice as long as the rest.

## What can a player no longer see or do after it?

Nothing. No game code and no page changes.
