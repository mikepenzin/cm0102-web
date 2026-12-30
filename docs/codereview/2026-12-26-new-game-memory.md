# claude/new-game-memory: the club records without two whole copies

## Head `f081aa4f5`

READY stays. This is 4a2c39c90 with main 20eb69bd merged in and nothing by hand: git's own merge of the two gives the same tree (daa05b90). One file changed on both sides, `CMakeLists.txt`: each side adds a test of its own, in different places. CI (Web, Native, Vault in Firefox and WebKit, CM01/02.app Link) is green.

What can a player no longer see or do? Nothing new: only main's own changes came in.

I ran no game on this head. The six new games against main and the update from the live version in Chromium (JSPI and Asyncify) are the author's; Safari and a phone are not checked.

## Head `4a2c39c90`

**READY, no finding.** Against main `9df26e4e`, which it holds. CI is green on this head (test, firefox, webkit).

What can a player no longer see or do? Nothing found. A new game is the same game; only its load keeps less in memory.

Read: the whole change of `season_records.c` and `files.c`. The places the author names, and some of my own:

- **A failed read (`Db.lost`).** The rows of a lost block are empty and every reference is -1, so nothing runs past a table; the merge then gives up as a whole (start database) or leaves the squad out (squad database), as before.
- **Patches over the border of a block.** `put_patches` starts at the first patch that ends after the block's first byte and writes byte by byte, so a number cut in two is right in both reads.
- **The files stay open or are opened again after the merge.** Unpacking a squad database (`seasons_db_prepare_in`) removes temporary folders and its own target only, never the folder of the start database.
- **The browser.** The new reads go through the same open and read of the C library that the page hooks. The Asyncify build names no list of functions (`web.cmake`), so a wait inside `season_records_read` is safe there too.

Runs of my own:

| Run | Result |
|---|---|
| 250 random made-up databases, main's `season_records.c` against this one, address and undefined sanitizers and leak check: both staff formats, sizes round the 64 KB block, up to 5 new clubs, two merges in one process; 240 of them with squads | every merged file and the log the same, no error |
| 10 new games, main's program against this one, 10 days and a save: 2001 and 2014 with the game's own data; 2006, 2010, 2017, 2024, 2025, 2026 with their season database; 2021 with the one of 2025; 2025 with rules off too | the saves are the same byte for byte, and so are the merged files |
| `season_records_merge` | ok |

From 2024 on no club record is added, so those starts go the old way.

Not run: the browser. The memory figures are the author's.
