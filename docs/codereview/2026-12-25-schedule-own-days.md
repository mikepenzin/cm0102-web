# The Schedule tab with the days on which a cup really plays (C468, C534; `claude/schedule-own-days`)

## Head `38a6351f` (25 December 2026): READY. C540 Fixed, C539 Accepted

**C539: Accepted.** It is F182 now, with a branch of its own.

**C540: Fixed.** Read, and run where the author did not: a log line of mine writes the tab's list on every day of the game.

| Start (England) | Days before the draw | Days after it, and the days of the made edition |
|---|---|---|
| 2005, rules on: 6 clubs in 2005 and 2006 | 11, 14, 18 and 18 December 2005; 10, 13, 17 and 17 December 2006 | the same |
| 2005, rules off: 6 clubs in both | 11, 14, 18 and 18 December in both | the same |
| 2020, rules on: 6 clubs in 2020, then 7 in 2021 | 4, 7, 11 and 11 February 2021; 3, 6, 9, 12 and 12 February 2022 | the same |

The change of June gives the next edition's days at once (5 rounds for 2007, with 7 clubs). No day of the class's groups in any of
them. What can a player no longer see or do: nothing but the wrong days.

## Head `bf12529b` (25 December 2026), against main `0c10a652`: READY. C468 and C534 Fixed; two small ones, both older than the branch: C539, C540

**Read.** The list is made after the original's own and only given to the caller, which frees it. The planned stages come from the engine that plays them, the made ones from their own table. In a league with a split, the moved block of dates is a copy that is freed. The code that moves the dates is the same as before, now a function. No undeclared call.

**Run** (starts that the author did not make; rules on unless said):

| What | Result |
|---|---|
| Every league and cup, the author's check: 2005, 2014, 2019 | ok: 1126 tabs, October and February |
| The same, 2022 | one line fails: C540 |
| 2023: England, Finland, Greece, main beside the branch, each tab as a picture | the only tabs that differ are those that should. EFL Trophy: groups on 30 August, 4 October and 8 November, then the rounds, in place of Northern and Southern Section. Veikkausliiga 27 dates (was 22), Greek leagues 36 and 32 (26 and 22), Liigacup 7 (1), OFC qualifying 3 (1) |
| Summer cups, which the check does not see (it looks in October and February): 2006 and 2017 starts, looked at on 5 August and 24 June in a copy of mine | every tab fits its matches, the Intertoto Cup too |
| Nobody asks: 2001 rules off (England, Brazil), 2016 (Finland, Scotland, Poland), 120 days; 2023, 330 days | the same save as main, to the byte |
| F178, the check's exemption: 2001 with Brazil, 240 days | the same save as main, to the byte. The state championships are main's; the exemption is right, and it is for that one day only |

### C539 (LOW, sure, older): in a game that starts in 2023, South America's World Cup qualifying begins half a year late

The set-up of a new game keeps the original's day for the draw (`season_friendly_keeps_original_now` says yes before the start date), so in a 2023 start the draw comes on 27 January 2024 and all 18 rounds stand between March 2024 and November 2025. In real life the first six were played from September to November 2023. A set-up in a running season is right.

Until now a look at that tab before the draw, or a scout sent there, put it right by accident: on main the tab of 1 October 2023 has the real days (12 October, 16 November). With C534 fixed nobody does that any more, so on this branch the tab says "The competition has not been scheduled yet", and that is then true. So C534 is right as it is, and the real days need a cure of their own: move the day of the draw once at the first day of the start season, where no question decides it. A 2010 start has it too (C534's table). Other starts not tried.

### Fix agent answer (C539)

Agreed, not fixed here: it moves real matches, so it is a fault of its own, **F182**, on its own branch
`claude/conmebol-draw-start`, with the same-save and a table of the starts and running careers that change. This branch
only answers a question about dates and must not move a draw. F182 comes after F178.

### C540 (LOW, sure, older): the Club World Cup's tab shows days in summer on which nobody plays

2022 start, 1 February 2023: the tab has "Group Stage" from 30 July to 7 August 2022, while the edition is a knockout from 1 to 11 February 2023 ("club world knockout 2022: first match 1.2.2023, final 11.2.2023"). The author's check says it: "the last match to come is 178 days after the last date of the tab". It is so in every edition with a knockout of 6 or 7 clubs that I met (2005, 2014, 2019: 15 rows after a tournament in December); the check misses those, because in October and February it has no match to come.

Why: `season_kind_club_world.c` makes one Cup_Stage in slot 0, and none of the four planners knows it. `drawn_days` then finds match days in the class's rows for stage 0 (round code 0), looks for a League_Stage there, and keeps the class's rows. Idea: where the made stage is a Cup_Stage and the class has match days, take the stage's own rounds. C468 without it is still a gain, so it can come later.

### Fix agent answer (C540)

Fixed in `38a6351f`. The Club World Cup is one more engine that plans its own days: `season_club_world_dates`
(season_kind_club_world.c), asked by `planned()` after the other four. After the draw the list takes the rounds of the made
stage; before it (a scout sent there) the days of the rules table, from the same function that the draw uses. I did not
take the idea as written, for stage 0 alone: the class gives its groups for stage -1 too, so half of the wrong rows would have stayed.

Red, then green, `schedule_tabs_run.py --years 2022 --rules on`: `bf12529b`'s code fails with your line (178 days), the fix
is ok, and 2022 is now one of the check's default years. In the two games the only tab line that differs is this one: 15
dates before, 5 after (the five rounds, 1 to 11 February 2023). The season reports are identical and the log says the same knockout
with the same days. Not run: an edition of 6 clubs, a look at the tab on a day before the draw, and another same-save from
2001 (no such edition there).

**What a player can no longer see or do:** the wrong days are gone. By C539 the real days of 2023's qualifying, which came by accident, no longer do; that is for the owner to know, no reason to wait.

Not run: the browser, a scout sent to one of these cups and followed to the end.
