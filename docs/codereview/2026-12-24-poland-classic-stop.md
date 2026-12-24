# claude/poland-classic-stop c3db70eb (F152)

24 December 2026. **Second look at 67a2bfc3: ready to merge**, C452 is Fixed. First look at c3db70eb: ready once C452 is answered (low: rare, and better than main even as it is). The fix does what it says: a Polish
career with changing rules off that stopped for good now goes on. What can a player no longer see or do: nothing.

## Findings

### C452 (low) A play-off made from day 164 on misses the season change, and every later Polish season is then played in a few summer weeks

`season_pol_playoff.c`, `dates_from_today` and `season_pol_playoff_unfinished`; `season_playoffs.c`, `season_playoffs_hold`.

The case: changing rules off, the match that decides place 13 or 14 comes on day 164 or later. The play-off's second leg then falls on day 172 or later,
after the Polish season change of day 170. The wait that covers this (`season_playoffs_hold`) returns at once with changing rules off. So the change of 2002 does not happen,
and that of 2003 starts the season **2002/03**, whose days are all past.

What the player sees is more than "a year late". From my game with the match on day 165:

| | Matches | Busiest 7 days of a club |
|---|---|---|
| July 2002 to 21 June 2003 | none in either league | - |
| I liga 2002/03 | 22 June to 21 August 2003 | 27 |
| Ekstraklasa 2002/03 | 22 June to 17 August 2003 | 9 |
| I liga 2003/04 | 21 June to 30 August 2004 | 27 |
| Ekstraklasa 2003/04 | 21 June to 24 August 2004 | 9 |

It does not mend itself in the two seasons that I played. Days 160 to 163 are fine (legs up to day 169, clubs moved, checked one by one); 164 and 165 miss the change.

How sure: certain for the effect. How likely: rare; the last round is about 20 days earlier, and I forced the day with a test switch. On main the same career stops for good, so
this is no step back.

Fix that was tried: let the wait run for Poland with changing rules off too.

    int polish_only = !season_game_changes();
    if (polish_only && !season_code_on()) return 0;
    ...
        held[e] = 0;
        if (polish_only && e != 25) continue;            /* Poland's entry */
    ...
        int p = !polish_only && playoffs_on() ? entry_playoffs(e, year, &file) : 0;

and `!season_code_on()` in place of `!season_game_changes()` in `season_pol_playoff_unfinished`. With it, the match on day 165 or on day 169: "entry 25 waits for the play-off of pol_second", two clubs
change places, and 2002/03 runs from July 2002 to May and June 2003, at most 2 matches in 7 days. Not tried with it: the same-save set, and a game where nothing is late (the wait then finds nothing to wait for, by reading).

### Fix agent answer

Fixed, a little narrower than the fix you tried. With changing rules off `season_playoffs_hold` asks `season_pol_playoff_unfinished` only: no
entry number, and the net for unfinished leagues stays out of a classic game. One case of the tried fix would have cost something: a
career that had already stopped has a play-off that never ends, so its Polish cups would have waited 60 days after each June 19. So with
changing rules off it waits only for the edition of the season that ends, and only when the play-off has all four clubs.

Test first (`tests/seasons/test_pol_playoff.c`, `unfinished`): on c3db70eb three checks fail, with the tried line alone two (the stopped career).

Real games, last deciding match held back: on day 165 the change comes on day 173, on day 169 on day 177, and 2002/03, 2003/04 and
2004/05 start in their own years. A career stopped before the fix (saved on day 150 of 2002), played 300 days by main and by this head: the
saves are byte for byte the same.

**Fixed.** (Reviewer, 67a2bfc3.) Leaving out the career that has already stopped is right, and better than my trial. My own game again, the deciding match held back to day
165 and to day 169: "entry 25 waits for the play-off of pol_second", two clubs change places, and 2002/03 runs from July 2002 to May 2003, at most 2 league matches in 7 days. The same
game with nothing late: the original's days, no wait. ctest pol_playoff passes. The wait asks for the class of the I liga, so no other nation of a classic game
waits. The author's full same-save set on this head, and whole seasons of England and Poland (345 days, three runs), ended later: all the same, by their word.

## Read, no fault found

- With all four places known the function returns before it changes anything; the wait puts +0x30 back to -1, as `advance_stage` 0x7cc1c0 needs (0x7cc276 to 0x7cc281).
- `status_by_place` runs only when the last stage has no match left, and reads the zones +0xbe to +0xc1 of the original.
- The result of the play-off (0x7cc490) uses the same statuses, so a place filled from the table goes up or down as a known one does.

## Runs

My own game: Poland and England, 2001, changing rules off, saved at day 128 of 2002. The statuses and the day were forced by a test switch in my copy.

| Case | Play-off | After day 170 |
|---|---|---|
| nothing forced | day 144, the original's dates | clubs moved |
| last match on day 152 | the original's dates | clubs moved |
| 157, 160, 161, 162, 163 | new dates, second leg day 165 to 169 | clubs moved |
| 164, 165, 169 | second leg day 172 to 177 | **no change (C452)** |
| I liga's place 3 marked as promoted (F035) | place taken from the table | clubs moved |
| the same without the fix | never drawn | both leagues stand still, as F152 says |
| Ekstraklasa's place 14 marked as relegated | place taken from the table | clubs moved; a further 330 days normal, with the next change in June 2003 |

No error box in any run. The author's same-save set against main: PASS, not repeated.
