# A career with France's leagues stops in August: "Cup..cpp 1187" (fault on main, not of a branch)

Found on 25 December 2026 while testing C465 (`f53db773`). It is on main: every run below is the engine of `85e75a3b`, and the same line stands in today's origin/main. No branch under review brought it.

## C537 (HIGH, sure): the rules of the leagues write past the end of France's small placeholder competitions, and can break the UEFA Super Cup

**What the player sees.** A new game with France's leagues and changing rules on. On the day of the UEFA Super Cup in the first August the game shows "Error v3.9.68 Cup..cpp 1187" and ends. The damage is in the career from its making, so a load of a save from before that day ends at the same box: the career cannot go on.

**Cause.**

- With France's leagues, `FraFirst::FraFirst` 0x5bb160 makes two placeholders, "French CFA" (vtable 0x96a994) and "French Lower Division" (0x96a904). `screen_sweep.c` 135 knows them. They are 0xb0 bytes long (their heap blocks say so).
- `season_change_file` gives both the file "fra_first", so `sizes_new_game` (season_sizes.c 2282) runs `season_sizes_rules` on them as if they were Ligue 1.
- `tie_rules` (season_playoffs.c, from "if (tie_upper(file))"; the write is line 1766 on origin/main) then reads the byte at +0xc0 (`DOWN_PLAYOFF`), and clears it when it is 1. +0xc0 is past the end: 0xb0 bytes of object and a heap header of 16 bytes, so it is the **first byte of the next block in memory**.
- When that block is the UEFA Super Cup's tie (0x35 bytes, `Cup` 0x518790) and the home club is the second of its list, that first byte is 1. It becomes 0, so the tie is "club 0 v club 0". `find_tie` 0x519c90 does not find the match's home club and gives -1: the box at 0x51a39b.

Shown with a watch on that byte: written 1 by the draw (0x51e220), then 0 by `tie_rules`, called from `sizes_new_game`.

**Proof by a change in my own copy only:** with the two placeholders left out of `season_sizes_rules`, the careers of 2024 and 2025 play 70 days with no box. Without it both stop.

| New game, rules on, main `85e75a3b` | Byte cleared | Result |
|---|---|---|
| France, game in French, 2025 | yes (Tottenham v PSG) | box, also after a save and load, and also with `f53db773` |
| France, game in French, 2024 | yes (Atalanta v Real Madrid) | box, also after a save and load |
| France, game in French, 2001, 2005, 2010, 2014, 2019, 2021, 2023, 2026 | no | made; not played on |
| France, alone or with England and Spain, game in English, 14 careers, 2001 to 2026 | no | made; 2024 and 2025 played 70 days, no box |

So it depends on what lies behind the placeholder in memory. 2 of 24 careers with France hit it. In at least 2 of the others the same kind of block lay there with the home club first in the list (byte 0), and only the draw saved them. The two that hit it are the ones a French player is likely to start: the game in French, the newest databases but one. Other settings and other choices of leagues give another layout, so I cannot say which players are hit, only that it can be anyone with France's leagues.

**Not only the Super Cup.** Any block whose first byte is 1 loses it there, with no word at the time. The same function runs again at season changes (`sizes_after`); I did not follow what lies there then. The rest of `season_sizes_rules` treats the placeholders as Ligue 1 too, and I read only `tie_rules` closely.

**Idea.** Leave the two placeholders out where the leagues are listed (`sizes_new_game`, `sizes_loaded`, `sizes_after`), or have `season_change_file` not call them "fra_first", if nothing needs that. For careers that have the damage already: at a load, a Super Cup tie with the same club twice (home 0, away 0, not played) can be put right from its own match and list, which are whole. Without that, the players who have this save stay stuck. A test: the French career of 2025, 60 days.

**Two things to know from the same runs:**

- Spain's lower division, which F171 names beside France's CFA, showed no object that short in a career with Spain (2025).
- F141 and F142 have the same box in other cups, with causes of their own.

## Second look: F179, `ab6d7e43` (claude/live-french-placeholders, on `1d55ba21`) and `3c83772a` (claude/french-placeholders, on main `0c10a652`)

**C537: Fixed. Both READY, no new finding.**

**Read.** The changed lines under `src/`, `tools/` and `tests/` are the same in both forms (compared by a script). The cure is at the root: the two placeholders have class names of their own, so no rule of Ligue 1 reaches them, from any caller. No row of the rules has those names. The limit of non-EU players in matches of the French CFA stays as it was, on purpose, so running careers keep their course. The repair at a load asks for all of it before it writes: one round, one tie, two clubs, the tie "0 v 0", made and not played, and one match of the cup to come with the second club at home. No undeclared call. CI is green on both heads.

**Run** (French careers, rules on, each season's own data):

| Career | Engine before the fix | With the fix |
|---|---|---|
| 2025, main's form: made by the old engine, saved on day 3, loaded | box "Cup..cpp 1187" | "put right from its match", 70 days on, no box |
| 2024, main's form, the same | box | put right, 70 days on, no box |
| 2025, live form (old engine `1d55ba21`), the same | box | put right, 70 days on, no box |
| 2024, live form, the same | box | put right, 70 days on, no box |
| 2025, main's form: saved by the old engine on 11 August, two days before the match, loaded | | put right, played past the match, no box |
| 2025, main's form, new game | box (above) | 70 days, no box |
| 2012, France and Italy, game in English, new game, 400 days (past the season change) | saved | the same save, to the byte |

So the live site's version has the fault too, and a player whose career stopped there can go on: load the save after the update.

**What stays:** the byte could fall into another block than the Super Cup's tie. Such damage is not repaired, and nothing would show it; in my 24 careers it did not happen.

**What a player can no longer see or do:** nothing.

Not run: a browser build, the author's all-nations sweep (theirs, still running when they wrote).
