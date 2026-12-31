# Review: claude/last-season @ 20b8b26b

31 December 2026, reviewer 2. One commit on main a0b5d13f. A light review: one number of the page, comments, tests.

**Verdict on 20717ba5 (second review, at the end): ready once Web 52945793517 is green. No findings.**

**Verdict on 20b8b26b: ready once CI is green. No findings.** Web 52943665054 and Vault 52943667985 were still running.

**Read:** the diff; every use of the two numbers in the page and its server; the engine's side: `rt_web_choose_data_set` (`season_screen.c:1188`) takes 2001 to 2026, by the same `SEASONS_COUNT` 26 that the new test reads; `season_screen_year` (`season_screen.c:302`), which picks the season of the start; the months of Add leagues, which have 2026.
**Run:** `datasets`, `library`, `admin-mcp` tests 64 pass. The live library's October 2026 zip has the two sizes of the engine's own entry for it (`seasons_table.c:165`), so the game knows it and starts it in 2026/27.
**Not run:** new games in the engine (the author's, by hand), `editor-check`, `cloud-check` (the author's).

What the author asked to look at:

- The message for a season that the game does not have yet: right to keep. It is needed at the next October update, if that comes before the engine has its season, and the new test allows for just that.
- Use opens an upload on 2026/27: right, it is the game's last season as before, and any other can be chosen.

## Small points (no answer needed)

- A player who has the October 2026 database already keeps the page's old note, so Use still opens on 2025/26 for it. The game starts it in 2026/27 all the same, as it knows it. An edited copy, or an upload made before this, does start in 2025/26 unless the player chooses 2026/27, which they now can.

## What can a player no longer see or do after it?

Nothing. A new season to choose, 2026/27.

# Second review: 20b8b26b..20717ba5

31 December 2026, reviewer 2. One commit: `catchUpSeasons`, which answers the small point above for a library database and its edited copy. An upload made before still opens on 2025/26.

**Read:** the difference, and every place that writes a data set's note: Get, Upload, New data set (`hub.js:223`), and the cloud's copy (`datasets.js:290`, which writes none). The author's ground holds: no note is a player's choice, Use writes `settings.txt` only. The note does not go to the cloud, and the preview has its own browser storage, so the live site's present code never reads a 2026 from it.
**Run:** `datasets`, `library` tests 19 pass; `cloud-check` all ok. The part that no check covers, in Chromium with the real `setspanel.js` and a list that comes 0.6 s late: with Use open and nothing picked, 2025/26 becomes 2026/27; with 2010/11 or 2024/25 picked, it stays, and the button writes that season; another data set's note stays. CI: Vault 52945797244 green.
**Not run:** `editor-check` (the author's), Safari, Firefox, a phone.

## Small points (no answer needed)

- An open ⋯ menu closes when the list is drawn again (run). It happens once for each player, at the correction.

## What can a player no longer see or do after it?

Nothing.
