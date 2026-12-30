# The stop in Asia's World Cup play-off (F153), and three older stops

24 December 2026. Branch `claude/world-cup-play-off-stop`; the fix alone on the live version: `claude/world-cup-play-off-live`.
The brief gave four call stacks of "memory access out of bounds". No player's save or report was opened: all careers here
are our own, with the game's own data.

## A. Asia's play-off, 23 December (0x91def0 <- 0x913d50 <- 0x913490 <- 0x6847c0 <- 0x913140)

**Who.** The fault is in every career that starts in 2005/06, 2009/10, 2013/14 or 2017/18, the season before a World Cup,
with changing rules on or off, and is played from its start to the second half of October with no load in between. Whether
the browser stops there depends on the leagues of the game (below). With England and Italy it does, on 28 October 2005.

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
no such screen, and the array is a used block: leftover bytes in all ten languages.

**When the browser stops.** The leftover bytes are a rising table of numbers, 0x0841, 0x1082 and so on, so the two slots
hold 0x31.. to 0x39... In the browser the heap starts at 0x30000000 and the memory ends at 0x38000000 (896 MB) until the
heap grows past it. A slot below that is read as if it were a stage, and the career goes on: the real tie takes the place of
whatever comes out. A slot past it stops the game. The slots right after a game is made (native program with the browser's
layout, `CM0102_COMPACT_LAYOUT=ON`, rules on, seed 1):

| Leagues, start 2005 | Slots of the runners-up and the play-off | In the browser |
|---|---|---|
| England only | 0x31682968, 0x31a93189 | goes on (played) |
| England and one more, 25 of the 26 | 0x38a0.... to 0x3943.... | past the end: stops (played with Italy) |
| England and Brazil | 0x31802980, 0x31c031a0 | not past the end |
| England, Scotland, Wales | 0x38613061, 0x38613861 | past the end |
| England, Italy, Spain; the same and France, or Germany; England, France, Germany | 0x3164.... to 0x31ea.... | not past the end |
| England, Italy, Spain, Germany, France, Holland | 0, 0 | not past the end |

England and one more league also gives values past the end in 2009 and 2013 (Italy, Germany) and 2017 (Italy, Spain). Another
background, club or database can give other values: this shows who can be hit, not how many are.

**In Chromium**, 2005/06, rules on, game.cfg exists, the page of `ba81dd921` and engines built by `web/deploy/cloud-engine.sh`:

| Career | ba81dd921 (live) | the same with the fix |
|---|---|---|
| England and Italy, JSPI | stops on 28 October 2005; the stack is the report's: 0x91def0, 0x913d50, 0x913490, 0x6847c0, 0x913140 | to 18 November 2005 |
| England and Italy, Asyncify | stops on the same date with the same stack; its auto save goes on too | to 18 November 2005, the same save as JSPI |
| England only, JSPI | goes on, past the date | to 18 November 2005 |
| England only, Asyncify | not run | to 18 November 2005, the same save as JSPI |

**What the page shows then (open, not of this branch).** With JSPI the page shows "The game stopped" and Send to the
developer. With Asyncify it shows "The game ended", still so 8 seconds later, and no such button; only the log has the error.
Emscripten's `callUserCallback` runs `maybeExit` after an error in a resumed call, so the page gets `onExit(0)` (web/loader.js)
before the error. Seen in Chromium with the Asyncify engine chosen by hand. Where that is the player's engine, stops of any
kind may be reported less often than they happen.

(The container's Chromium closes the tab at any read past the end of the memory, also in a test module of a few bytes. With
`--js-flags=--wasm-enforce-bounds-checks` it gives the usual error and the page shows its box.)

**In the native program** with `RECOMP_GUARD=1`. This program has the desktop's layout, and the guard stops it at the first
read of 0x21000000 to 0x60000000. So "stops" in this table means that the career reads memory nobody wrote, not that a
browser stops there.

| Career (England, seed 1, game.cfg exists) | main 8f75228 | with the fix |
|---|---|---|
| 2005, rules on and rules off | stops | 420 days, to September 2006 |
| 2009, 2013 and 2017, rules on | stops | 130 days |
| 2021, rules on | 460 days, no stop | not run: the 2020 campaign never asks Europe (`moved`, season_nl_wc.c) |
| 2025, rules on | 460 days, no stop | not run: 0x91def0 is not asked (season_wcq26.c) |
| 2002 and 2003, rules on | not run | 130 days, no stop |
| 2001, rules off and rules on | to January 2006 | to January 2006, the same save as main, byte for byte |

A career that did not stop plays the same game with the fix: 2005, England only, with the browser's layout, 120 days, the same
save byte for byte.

**A save made before the stop goes on, with and without the fix.** A load clears the slots past +0x30 in a season game
(`season_load.c`).

**A player with Auto Save only.** His last auto save is always from before the stop, and it goes on, also on the live engine.
The game writes it when it is the player's turn (the call at 0x7617d8 in 0x7615d0), before the next days are played, and the
stop is inside those days. It writes over the career's own save, so there is one file, not a row of them.

- Played on ba81dd921 with Auto Save every week, England and Italy, in Chromium (JSPI): the game stopped, the page was loaded
  again, the browser still had the auto save, and it played on for 40 days, past the date. The native program (England only) did
  the same; its last auto save was from day 294 of 2005, the last turn before the stop.
- How much is lost is the interval: up to a week with Every Week, up to a year with Every Year (0x7617a5). With a long interval
  the save can be the one of the first day.
- With Auto Save on, a career with no save yet asks for a file name at once (0x7616e6, 0x763fa9). A player who presses Cancel
  there, or who has Auto Save off (it is off until chosen) and never saved, has nothing to load and starts again.

**The fix.** `nl_wc_asia_partner` (season_nl_wc.c) gives no team while Europe's +0x30 is before +0x101. The code of slice 27
(`rt_wcq_asia_partner`) then takes the partner as it always did after a slot of 0: the real tie, in 2006 Bahrain v
Trinidad & Tobago.

**The twins.**

- `stage_of` in season_intl_qual.c read the slots of CONCACAF and Oceania in the same way. It is used when the data does not
  hold the teams of the real tie, and in a game in another language, where those names are not found (review, C457). It now
  looks at +0x30, which both sections set as they build a stage (0x9170dc, 0x91f175). Without the look the slot's bytes could
  put a team that is none into the tie. Shown in the unit test; a 2005 career in Italian (game.cfg exists, England, guard on) comes to
  it, and played 130 days both without the look and with it. Both parts of the fix are on the live branch too.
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
