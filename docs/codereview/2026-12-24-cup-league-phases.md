# Review: claude/cup-league-phases (X27 and X28; holds F155's fix)

- Commit: `06b65b61` against `d20980c4`
- Reviewer: the third code reviewer, 24 December 2026
- **Verdict: ready to merge, with the preview first as for all game code. No finding.**

## What was read

The whole change: the row's `one` form and its draw by pots, the kept old form (`.before`, `form_of`), the marks in the save that a season's set-up writes, the change in `checks.c` (a line of the log only).
A season that has begun with the old groups keeps them, also after a load; the new form starts with the next season that the game sets up.

## Run (native engine, own careers, changing rules on, stops at a wrong read)

| Career | Result |
|---|---|
| Greece and Turkey, 2025 start, December 2025 database, saved in January 2026, loaded, 330 days on | Both league phases end: one Greek table of 20 with 12 through, three Turkish groups of 8 with 8 through. Phase 3 is built and played. 2026/27 has the Greek table of 16 (28 clubs), and the Turkish Cup without groups. No box |
| The same start on the 3.9.68 data, 330 days | Greek field 31 of 31, Turkish 155 of 155; all phases built |
| 2024 start on the 3.9.68 data, 330 days | the Greek Cup is a plain knockout; the Turkish Cup has four groups of 6 in which a club plays three of the others, and its last 8 |
| The three league phases that ended | tables in order (points, goal difference, goals), goals for and against balance, and the clubs through are those of the table |
| The table screen of every group of that career (45 tables) | opens without an error; the Greek table is one list of 20 that scrolls, a Turkish group shows 8 clubs and its matches |
| That January save on the engine before this change, 240 days | the Turkish Cup goes on. The Greek Cup gets no phase 3 and is not begun in 2026/27, with no error: as claude/live-readiness-cups says |

The author's own runs (rules off byte for byte the same, saves with old groups) were not repeated.

## For the owner

A rule changes for careers with changing rules on: from their next season the Greek Cup plays one table in place of four groups, and a club in a Turkish Cup group meets some of the others, not all.
The news of the season says so. With changing rules off nothing changes. X27 and X28 were planned, so this is a note, not a question.

# A glance at claude/live-readiness-cups `3a1538f4`

**Ready.** The paragraph is right: my run above shows the same on the engine before the change (the Greek Cup of 2025/26 stands still without an error, the Turkish Cup goes on). It matters only once this branch is in a version that players have. **But merge the paragraph, not the branch:** it stands on claude/angular-create, which is not in main. A merge of it into main today brings 60 other files (the Create club and Create player screens of the Squad Hub). Take the one commit onto a branch of main, or wait until claude/angular-create itself is merged.
