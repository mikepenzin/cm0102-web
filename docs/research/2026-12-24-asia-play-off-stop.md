# The stop in Asia's World Cup play-off (F153), and three older stops

24 December 2026. Branch `claude/world-cup-play-off-stop`. The brief gave four call stacks of "memory access out of
bounds". No player's save or report was opened: all careers here are our own, with the game's own data, played by the
native program with the browser's memory limits (`RECOMP_GUARD=1`).

## A. Asia's play-off, 23 December (0x91def0 <- 0x913d50 <- 0x913490 <- 0x6847c0 <- 0x913140)

**Who.** A career that starts in 2005/06, 2009/10, 2013/14 or 2017/18, the season before a World Cup, with changing rules
on or off, played from its start to the second half of October with no load in between. The language does not matter.

**Why.**

1. A season game is made on 1 January of its start year. Europe draws its qualifying only on one day, in March of the year
   before (0x9191e0), so this Europe never draws: current stage +0x30 is -1 (0x91837f), drawn flag +0x45 is 0. Asia draws a
   year later (0x912f51), so it plays.
2. Asia's play-off, stage 12 (0x913d50), asks Europe for the partner (0x913e42). `get_asia_play_off_team` 0x91def0 follows
   the slots +0x100 (runners-up) and +0x101 (play-off) of Europe's stage array (0x91df03, 0x91df07) and reads at +0x3e
   (0x91df0e). It does not look at +0x30.
3. The constructor takes the array from malloc and does not clear it (0x91838c). The slots hold what the block held before.

**Why our runs did not find it.** A test run starts in an empty user folder, so the program shows the settings screen of a
first start, and the array then came from clean memory: slots of 0, no stop. With a game.cfg from an earlier visit there is
no such screen, and the array is a used block. The slots were read right after a 2005 game was made that way, in each of
the ten languages: leftover bytes in all ten.

| Career (England, seed 1, game.cfg exists) | main 8f75228 | with the fix |
|---|---|---|
| 2005, rules on | stops | 420 days, to September 2006 |
| 2005, rules off | stops | 420 days, to September 2006 |
| 2009, rules on | stops | 130 days |
| 2013, rules on | stops | 130 days |
| 2017, rules on | stops | 130 days |
| 2021, rules on | 460 days, no stop | not run: the 2020 campaign never asks Europe (`moved`, season_nl_wc.c) |
| 2025, rules on | 460 days, no stop | not run: 0x91def0 is not asked (season_wcq26.c) |
| 2002 and 2003, rules on | not run | 130 days, no stop |
| 2001, rules off and rules on | to January 2006 | to January 2006, the same save as main, byte for byte |

The start of 2005 with rules on was played again after the merge of main 8f6a8e6: main stops, the branch goes on.
Not tested: another database than the game's own, more than one league, and the browser build.

**A save made before the stop goes on, with and without the fix.** A load clears the slots past +0x30 in a season game
(`season_load.c`). Two saves by main's program, of 2005 (rules on) and 2009 (rules off), were loaded and played past the
date by main's program. The fixed program did the same with the one of 2005, and both runs gave the same save, byte for byte.

**The fix.** `nl_wc_asia_partner` (season_nl_wc.c) gives no team while Europe's +0x30 is before +0x101. The code of slice 27
(`rt_wcq_asia_partner`) then takes the partner as it always did after a slot of 0: the real tie, in 2006 Bahrain v
Trinidad & Tobago.

**The twins.**

- `stage_of` in season_intl_qual.c read the slots of CONCACAF and Oceania in the same way. It is used when the data does not
  hold the teams of the real tie. It now looks at +0x30, which both sections set as they build a stage (0x9170dc, 0x91f175).
  Shown in the unit test only; no career of ours came to it.
- `stage_of` in season_wcq26.c has no such look. A 2025 start with a log line in it read no slot past +0x30 up to April
  2026, past the play-off finals. Left as it is.
- The Oceania tie of the original (0x91f800) reads its own stage 1 and South America's table, not Europe's slots.

## B, C and D: mended on main before the brief

They match, by day and stack, reports of [the note of 21 December](2026-12-21-memory-crashes.md). The commits are in the
live engine of 22 December; the stops are older. They were not played again here.

| Stop | Fault | Commits |
|---|---|---|
| B, 20 December, 0x5be230 | fewer than 40 clubs in a stack array that is not cleared (0x5be2db) | 33741d4 |
| C, 20 December, 0x491380 | rounds of a group that its class does not know (0x4923d3) | 16410fb, acfde39 |
| D, 18 December, twice, at a save | clubs from behind short Gold Cup tables in a game not in English (0x524093) | b0fbb79, d33689d, b8bee2e |

D matches by day, count and place, not by its innermost frame: the brief has 0x6692f0, the note 0x523eb0. 0x6692f0 tells
every competition to save itself (the call at 0x669314), so it is on the way to 0x523eb0. That the brief's stack leaves out
the frames below it is likely, not shown.
