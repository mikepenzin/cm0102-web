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
