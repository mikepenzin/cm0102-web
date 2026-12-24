# Review: claude/dutch-play-off-stages and its join on claude/live-next-2 (F160)

- Commits: `a1b22a5a` against `fb98d46b`; `864d5a02` on top (the number F160 and a table in `docs/TESTING.md`); on `claude/live-next-2`: `9dce9d40`, head `08066d32`
- Reviewer: the third code reviewer, 24 December 2026
- **Verdict: right, ready for the main site and for main. C467 does not stop it, but the players it concerns should be told the truth.**

## C467 (medium, not made here): a career whose play-off has begun with the fault stays stopped after the update

The fix keeps the results from now on. It does not bring back the results that were dropped before. A career from a version with the fault, loaded with this one:

| Saved with the fault | Then with the fix |
|---|---|
| day 312 of the 2007/08 career (20 May 2008, after the first matches of the play-off) | both leagues still in 2007/08 in August 2008; the log says each day "tie 0 of the round before is open: the draw is a day on" |
| day 322 (30 May 2008) | the same |
| September 2008 | the same, up to August 2009 |

There is no box, and the rest of the career goes on. So a player who is past the first match of the play-off of May 2006, 2007, 2008 or 2009 keeps two dead Dutch leagues for good. Before that match all is well.
Certain for changing rules on; with rules off the results are dropped by the same line, not loaded and played.
Suggestion, as a change of its own: at a load, a play-off stage past the count whose matches are past and have no result gets them again on the next free days. The "open" tie in the log is the sign. Until then the text of the update should not say that it repairs running careers.

## Read

`stage_at` takes a stage past the count only up to the current stage, inside the array's own block, and with the competition's record and year. For every stage below the count it does what the old lines did. All three callers (`0x685d30`, `0x51a150`, `0x48e190`) go through it. The Gold Cup's lost stages (count 0, no stage) are still dropped.

## Run (native engine, own careers, seed 1, stops at a wrong read)

| Career | Version | Result |
|---|---|---|
| 2006 start, rules on, 430 days | a1b22a5a | Roosendaal up, Excelsior down; ADO Den Haag stay up; 2007/08 starts |
| 2007 start, rules on, saved on day 306 after the draw, loaded, 130 days | a1b22a5a | Zwolle and Roosendaal up, Heracles and Utrecht down; 2008/09 starts |
| 2008 start, rules on, saved on day 306, loaded, 130 days | 08066d32 | MVV and Telstar up, Excelsior and Utrecht down; 2009/10 starts |
| 2004 start, rules on, 500 days, loaded, 300 days (reaches 2005/06 by a season change) | a1b22a5a | MVV up, ADO Den Haag down; Roosendaal stay up; 2006/07 starts |
| 2005 and 2007 start, rules off, 430 days | 08066d32, a1b22a5a | the next season starts |
| 2006 start, rules off, saved on day 306, loaded, 130 days | a1b22a5a | the next season starts |
| 2007 start, rules on, 430 days | before the fix | "has no stage 6 … dropped, with no result"; both leagues stay in 2007/08 |
| England and Belgium, 2005 start, rules on, 365 days, **no Holland** | before and after | the same save, byte for byte |

No box and no wrong read in any of them.

## The join on claude/live-next-2

`9dce9d40` is `a1b22a5a` with F160 in place of F156. `d66862e1` and `08066d32` have the same changed lines as `b60c8e2b` and `ffa43842`. CI is green on `08066d32`.

What a player can no longer see or do: nothing.

---

# The repair of the stopped careers: claude/live-next-2 `f7f58a1f`, claude/dutch-stuck-careers `c3759b40`

- Commits: `d18e4ae7` and `f7f58a1f` on `08066d32`; `5b994453` and `c3759b40` on main `20dd2ba9`. The game code is the same but for the shape of `season_playoffs_hold`, where live has no rules-off path of its own.
- **C467: Fixed.** No new finding. **Ready for the main site and for main, preview first as agreed.**

## Read

- **Can it touch a career in order?** Every part asks first for an Eerste Divisie of the season with its play-off at stage 6 after six periods. A bracket is made again only when it is not complete, its first round is over ten days past, and the store has no match of it from 10 days back to 200 ahead. A postponed match is in the store, so it stops this.
- **Can a group result count twice?** The original writes a match into the store in `match_day_apply_match_result` (0x6b5f99) and hands it to `add_result` at once (0x6b60ad), one match after the other; until then the engine works on a copy. So at a group's first result no other match of that day has goals in the store. The match itself is left out by name, and with one result in the table nothing is counted any more.
- **The second leg without its first:** the importance of a match is asked only after the result (0x868830), so a match to come is never judged. A replayed or postponed first leg is a later match, and the test then says no.

## Run (native engine, own careers, stops at a wrong read)

**Careers in order give the same save, byte for byte, with `08066d32` and `d18e4ae7`:** Holland 2007 and 2008 with rules on, 2005 and 2007 with rules off (430 days each), England and Belgium 2005 without Holland (365 days). Those saves are past the season change.

**Stopped careers, made with the live version before the fix (`9dce9d40~1`), 2007 start:**

| Saved | Rules | With the repair |
|---|---|---|
| day 312, after the first matches | on | both brackets again on day 148; 2008/09 starts in time, plays its own play-off, 2009/10 starts |
| day 312 | off | 4 results counted in each group; 2008/09 and 2009/10 start |
| September 2008, then saved and loaded three more times (in the new play-off, and twice after the late season change) | on | the play-off ends, the season change comes on day 278; 2008/09 is played to its end, 2009/10 starts |
| 28 February 2009 | off | the groups again, the season change on day 69; 2008/09 and 2009/10 are played, 2010/11 starts |
| 28 February 2009 | on | the brackets end after 16 March, so the leagues wait and go on in 2009/10; 2010/11 starts |
| April 2009 | on, off | the same: on in 2009/10, then 2010/11 |
| 2008 start, day 309 | off | nothing to repair, both next seasons start |

On main's form (`5b994453`): day 312 with rules off and September 2008 with rules on, the same result. No box and no wrong read anywhere. A repair never came twice.

`f7f58a1f` and `c3759b40` only turn the repair off under the test switch; read, not played. CI is green on `d18e4ae7` and `5b994453`.
Saved on day 308, between the two legs of the first ties (rules on): the second leg is dropped too, both brackets are played again and end by August, no box (day 310 the same).

**For the text to players:** the stopped leagues go on by themselves within some weeks of play. If that is after about the middle of March, the missed season is not played and the leagues go on with the next one.

What a player can no longer see or do: nothing.
