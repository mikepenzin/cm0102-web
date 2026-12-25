# F173: the empty Croatian Second Division South starts with cleared rows

`claude/croatia-empty-south` `355428af` on main `643f9743`. CI green.

**Verdict: READY.** No findings.

**Read:** `CroA2b::create_table` 0x516dd0 takes 0x3b0 bytes (0x516ddb) and does not clear them; `League::record_season_honours` 0x684640 reads the clubs of rows 0 and 1 (0x684658, 0x68465b) and then a field of the first (0x684666). The change clears exactly those 0x3b0 bytes, and only when the South has no club. With clubs nothing changes.

**Run,** on a build of this branch together with Add leagues `a935d5f6`, which has the memory switch that the test needs:

| Case | Result |
|---|---|
| The author's test with a start of 2024, rules on (not run by the author) | ok: the same history with 0 and with 187, no club for 2024 |
| The author's test with a start of 2012, rules off | ok, no club for 2012 |
| 2024, England and Croatia, memory filled with 187, 420 days | past the season change; the cup and the Prva NL start 2025, the South waits |

The author's own run (2012, rules on) was not repeated. The same-save set was not run by either of us.

**When merging:** `docs/faults/faults.tsv` conflicts with the Add leagues branch. Keep both rows.

What a player can no longer see or do: nothing.
