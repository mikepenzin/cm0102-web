# F169: asking a split league for its match dates changes nothing

`claude/live-schedule-pure` `85c14528` (on `38650ccb`) and `claude/schedule-pure` `54a8984e` (on main `643f9743`). The change under `src/` and `tools/` is the same in both, compared line by line. CI green on both. The runs below are of the live form.

**Verdict: READY, both.** One small finding, C534: older than this branch, it does not hold it back.

## What was run

| Case | Without the fix | With the fix |
|---|---|---|
| New games of 2010 and 2025, seven countries with splits, 330 days, nobody asks | | the same save, byte for byte; every split made once |
| 2010, every competition asked at each human turn of 330 days | not run | Wales, Northern Ireland and Belgium split once, nothing changes in them (C534 apart) |
| A save of the old build, made on a day the question was asked (17 April 2011), loaded and played 120 days | all three leagues split a second time: Belgium's top six play 50 matches, Northern Ireland 43, Wales 41 | "made before, not again" for all three: 40, 38 and 32 matches, as they should |
| Finland 2025, the game's own question (below) at each human turn | split a second time: the top six play 42 matches | one split, 32 matches |

The old-save row covers a save made before the second split. A save in which the second split has already been made stays as it is; nothing here can take those matches back.

Also: the four changed engine files that the web build compiles have no function used without its declaration.

**The game asks too, by another way.** `Comp::get_first_schedule_date` 0x48f340 calls create_schedule with stage -1 at 0x48f38a, and does not go through 0x48d500, so the new flag is not set there. Its callers are the daily staff update (0x5d03e1, 0x5d045f) and the weekly board confidence (0x697e20, 0x697ea4). So the old fault could come without the player opening anything. With the fix the marker is still wiped, but `split_before` puts it back at the league's next update, before the split is looked at (last row of the table; I called 0x48f340 from a test patch). It did not come up by itself in my runs. No change asked for; setting the flag there too would close it at the root.

## C534 (LOW, not new): asking South America's World Cup qualifying still moves the day its fixtures are made

**File:** `src/recomp_rt/win/season_intl_qual.c`, `conmebol_windows`, from line 569: it writes +0xb6 and +0xb8, the day the fixtures are made, each time the schedule is asked for.

**Case:** a new game of 2010 with England, rules on, asked once on 1 August 2010 through 0x48d500, the function of the Schedule tab (called from a test patch, not clicked). +0xb6 goes from 27 to 251 and +0xb8 from 0 to -1.

| | Not asked | Asked once |
|---|---|---|
| Fixtures made | late January 2012 | early September 2011 |
| Matches moved to the plan's days | 72 | 72 |
| Argentina v Ecuador | day 250 of 2012 | day 146 of 2012 |

The rounds stand on the same days; who plays whom in which round is another draw. Nothing breaks. But the player's look changes the game, which this branch says no longer happens, and its own check reports it in a 2010 game.

**Why:** in the start season the set-up keeps the template (`season_friendly_keeps_original_now`), and a later question finds a running season and places the rounds and the make day.

**Asked for:** no write of +0xb6 and +0xb8 while the schedule is only listed (`season_sizes_listing`). It can come in a later branch.

### Fix agent answer

Right, and fixed as you ask, on claude/schedule-own-days at 1ca95fff (with C468): `conmebol_windows` writes +0xb6 and +0xb8 no more while `season_sizes_asked()` is on. The set-up of a running season still moves the day, as before.

- Seen in a real game first: `schedule_tabs_run.py --years 2010 --rules on --nations England` fails without the fix, +0xb6 27 to 251 and +0xb8 0 to 255, your numbers. 2010 is now one of its default years.
- `ctest conmebol_asked` (new): a question keeps the day, the set-up moves it. Without the fix it fails with 27/0 to 251/-1.
- Your note on `Comp::get_first_schedule_date` 0x48f340 is taken too: it now sets the same flag, so the staff's and the board's question does not wipe the marker. `split_before` stays for the saves of older builds. `ctest round_name_news` covers the flag there.

**Fixed** in `bf12529b`. A 2023 start on main shows it at the first question (26/0 to 221/-1); on the branch the question changes nothing. What stays is C539 in 2026-12-25-schedule-own-days.md.
