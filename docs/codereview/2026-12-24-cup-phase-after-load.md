# Review: claude/cup-phase-after-load (F155)

- Commit: `d69a2e61` against `fb98d46b`
- Reviewer: the third code reviewer, 24 December 2026
- **Verdict: ready to merge, for the main site too. No finding.**

One byte in `plan_on` (`season_cup_phases.c`): the check now asks for the last byte of the cup's round table, not for the byte after it. The other readers of such tables were read: none asks past the end (`season_cup_engine.c:407` and `season_report.c:154` ask with `- 1`;
the one that needs a record more, `season_mls.c:577`, makes it).

Run by me, native engine, an own career with England and Russia, 2025 start, changing rules on, saved at the end of August 2025:

| | Loaded and played 240 days | Loaded and played 30 days (no new phase) |
|---|---|---|
| Before | "the phases do not fit the class's dates", the Russian Cup of 2025/26 ends with no groups | the same save |
| With the change | 16 clubs in 4 groups on 19 November, the last sixteen on 28 February | the same save, to the byte |

So it happens in a plain career of two countries, at the first load. A cup that has ended early in a player's career is not brought back; the next season's is played (as the author says).

What a player can no longer see or do: nothing.
