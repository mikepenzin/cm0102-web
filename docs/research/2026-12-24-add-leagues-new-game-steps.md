# Adding leagues: the steps of a new game that a load leaves out

24 December 2026. Belongs to `2026-12-23-add-leagues-stage2.md`. Switch: `RECOMP_ADD_LEAGUES=1`, which no player's game sets.

## Answer

With the switch, Italy, Spain and Greece can be added in September of every start year from 2001 to 2025. Without it Italy fails from 2014 on, Spain
from 2010 on, and Greece in 2013, 2014 and from 2021 on. The table of the page (`PROVEN` in `web/addleagues.js`; since 24 December by month, `web/addleaguesmonths.js`) is unchanged: it opens a pair only when that
pair is measured month by month on this engine. That table and its script are a change of their own, not part of this one.

## The cause

A load makes the leagues of a nation that has no saved files with the same constructors as a new game. Two things that a new game does after the constructors
are not a load's:

| Step | A new game | A load before | What was missing |
|---|---|---|---|
| Competitions of this fork's own module (`season_comps.c`) | makes those the season holds | only those that have a saved file | Italy's third group of the third tier, Greece's second group |
| Second pass of the places (`season_sizes.c`) | runs once all competitions stand | not at all | Spain's play-off places: the ladder had nothing to go by |

## The change

- An entry of the league table counts as **added** when no competition of it has a saved file (`find_added`). Only for those the load now does both steps.
- A new cup of an added nation goes through the tests of a new game (`season_comps_first_made` in `new_make`): one whose first match is past, or without clubs, is
  not made. Before that the Italian super cup of 2010 to 2013 was made without clubs and stopped the load (Cup..cpp 5246 from 0x521777).
- The switch is for one load. After it the save has all files, so any engine plays it on; the player gets **the save that this first load writes**, not the
  one the page put together.

## What a player of an added league misses in the first season

A cup whose first day is before the career's date is not played that season, in September for example the Portuguese league cup
from 2007 on, the Australian cup from 2014 on and the super cups of August. The Portuguese league cup of 2020 is not played either, though it starts in December: its clubs come from the league table of the day (`T1.1` in its form), and at the load there is none yet.
From the next season on they are played: a career of 2011, whose Portuguese league cup was skipped, played the one of 2012 with 32 clubs.

## Not covered

- **Argentina from 2004.** The cause is another one: an England career never had South America's club cups. The load makes them in the form of 2001, and
  the seeding (0x4c6430) runs at the load and not in December, so the next Copa Libertadores fails, with and without the switch. It needs names, cups that
  are not held and the edition put right: a separate, larger change. Refused.
- Too many matches in a week: Turkey 2013, 2014, 2018 and 2022, France 2002, 2004, 2010, 2013 and 2022, Poland 2001. Belgium 2024 and 2025: clubs move at the load. Refused.

## Proof

| Check | Result |
|---|---|
| `tests/smoke/add_leagues_run.py`, on the engine before | fails on all four new points |
| The same on this engine | all ok; a save that has all its files comes out the same with and without the switch |
| 17 nations into England careers, September 2001 to 2025, and England into Holland careers | the table below |
| Same save against main's engine, without the switch (Q152) | a new game and `start.sav`: every run of `smoke_run.py --same-save --ref-build`, no difference; one run that a full disk had stopped was done again. An England career of September 2016, two weeks: the same save twice on each engine |
| 330 days on main's engine after the first load, 14 nations added in September | 2011, 2013, 2016, 2020 and 2025 (there with Belgium, whose clubs moved at the load): no box, nothing wrong in the log, people and lists clean, into August of the next season |

```
                  01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25
Greece             +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +
Italy              +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +
Spain              +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +
```

+ is: the engine's log says nothing wrong, the divisions have the clubs of a new game of that season, and the matches are as many and as spread as there. One
difference outside the played leagues is not explained yet: England added in September 2004 has 130 clubs in a pool below the leagues, a new game 129 (Farsley Celtic).
