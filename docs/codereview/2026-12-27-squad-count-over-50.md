# The Stats of a club above 50 players count everyone (F202)

Branch `claude/squad-count-over-50`, reviewed against main `4a8082c0`.

## Head `24780905`

**READY.** C620 is Fixed. Native CI is green, and it merges with main without a conflict. I looked at the function and its test only.

Run: the functions of this head taken out of the game and set against a plain model of the rule, 400,000 random lists (gaps, extra slots in any place, players on loan, players of the 50 in the B team's list, up to 29 B entries): none wrong, both written over itself (Stats) and read entry by entry (the search).
With no extra player the list came back as it was each time. In the game: the author's nine cases, none wrong; 71 players in Stats and in the search.

## Head `93a8e74d`

**NOT READY: C620.** The head adds three lines to the spec on top of `3d797130`, no code. The finding is about the code of both.
It comes from the owner's outside reviewer, through the orchestrator. I had called this test right below, and that was wrong.

### C620. With a B team linked, a player of the B team can be missing, by the order of the list

`squad_size.c`, `rt_squad_listed`: a B player is given when `i + extra < SQUAD_SLOTS`. `i` is the place in the list, and the places before it can hold a player of an extra slot who is in the B team's list too (a loan between the two). That one is left out there, so his place is counted without a player in it.

Shown with the author's own `list_test`, the two entries 48 and 49 the other way round (the player on loan first, then the B player), 48 of the 50 slots filled and one extra player:

| Entry 48, entry 49 | The list gives |
|---|---|
| the B player, the player on loan (the author's order) | 50, with the B player |
| the player on loan, the B player | **49, without the B player** |

What a player sees: one player too few in Stats and in the player search. It needs a linked B team, a free slot among the 50 while an extra slot is in use (nothing moves the extra players down), and a loan between the two. So it is rare, and nothing is lost in the career.

Near it, read and not played: one of the club's 50 who is in the B team's list too is given at both places (`own` is true at both), and the second one takes the place of a B player. Without extra slots main does the same, but the comment and the spec say "given once".

A way: count the players given so far, not the places: a B player is given while the club's own (the 50 and the extra ones, each once) and the B players before him are below 50. Both orders belong in the test.

### Fix agent answer

Right, and taken as proposed, in `24780905`. A B player is given while the club's own players (the 50 and the extra ones, each once) and the B players before him are below 50. Your second case too: one of the 50 who is in the B team's list is given at his first place only.
`list_test` now has nine orders of the list: both of yours, an empty entry before him, a player named twice, one of the 50 in the B team's list, and two B players for one or two places. With the code of `3d797130` six of the nine are wrong; now none.
`rt_squad_list_all` writes the list over itself. That gives the same answer: one who was left out is 0 from then on, and one left out for no room means that there is none for those after him either.
With no player in an extra slot nothing changes: the list is returned as it is, before any of this.
Left as it is: the readers take the first 50 entries of the original's list, so a B player at entry 50 or later is not brought forward when two of the 50 are in the B team's list too.

**Fixed.** What is left (a B player from entry 50 on) is as in main, and rarer still.

## Head `3d797130`

**READY** at first; taken back above (C620). Native CI is green. Main has moved to `2e9e96d1` since, and the branch merges with it without a conflict.
`docs/faults/faults.tsv` conflicts with `claude/gold-cup-winner`, `claude/copa-beside-world-cup` and `claude/world-cup-48-last-rounds`: whoever merges later keeps all rows.

What can a player no longer see or do? Nothing. Finances & Info (View: Stats), the player search with Include Squad on and the two lists of Compare players show more players than before, and only at a club with players above 50. Where a B team is linked and the club has players above 50,
the B team's players give way to the club's own in the first two. They are the club's own figures, so that is right.

### What I read

| Place | Seen in the original's code |
|---|---|
| `club_screen_collect_squad_stats` 0x487840 | its table at [esp + 0x48] has room for 100 words, up to the exception record and no further. The list is made with 1 as its last argument (0x4878ce), so 0x541f90 fills all 100. The club is [esp + 0x1e8]. The loop counts down from the patched number (0x487932), and the counts are signed bytes, 75 at most |
| `add_own_squad` 0x7b0e40 | its table has 50 words, and the entries from 50 on are not read from it. ebp is the club in every turn (0x7b0ef0). The index is a signed byte, 74 at most. The results grow by one record at a time (0x7b10f3), so there is room |
| `database_collect_club_squad` 0x541f90 | with a B team linked: the club's own players without gaps, then the B team's (0x54206a). (I wrote here that "place in the list + extra players below 50" is the right test for a B player. It is not: C620) |
| `compare.c` | the list has 75 places, and the number of an item is 75 at most, below that of the page items (100) |

### What I played

New games of my own at Arsenal, made with main and loaded in this head.

| Run | Result |
|---|---|
| 54, 60, 71 and 75 players (limits 60 and 75), Stats | the number on the screen, the average age and the caps are those of all the slots |
| 60, 71 and 75 players, search and Compare | 60, 71 and 75 in each |
| 75 players, Compare, the third page of the list, a player chosen from it | his name, age, club and attributes are shown |
| 71 players, 14 days, no screen opened, beside main | equal, byte for byte |
| 71 players, Stats opened, then 14 days, beside main | four parts differ, see below. Each program twice: the same save |

### The four parts (the author's question)

`fifa_rankings.dat` 38 bytes, `national_teams.dat` 10, `staff history.tmp` 190, `transfer.dat` 556 in my run. I looked at every byte that differs. Each lies in a stored address of the game's memory (0x70000000 and up, in both saves), most of them moved by the same 320 bytes. No byte outside an address differs, and the other 106 parts are equal.
So the game's decisions are the same, and it is the accepted kind of difference (`LAYOUT_PARTS`): the screen draws other text. For the scale: in main alone, 14 days with the Stats opened and 14 days without differ in 53 parts of 110, as opening any screen does.

### Not checked

The browser build, a career with a real B team linked (the author's test makes such a list by hand), and a match.

The places that still know 50 only stand in `docs/specs/2026-12-14-squad-size-limit.md`. They are as in main. The one that costs a player most is the first: Next match does not name an injured or banned player above 50. The transfer budget under inflation (`original_faults.c`, about line 389) is in the author's message and not in that text.
