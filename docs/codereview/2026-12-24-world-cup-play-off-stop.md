# Review: claude/world-cup-play-off-stop (F153, the stop in Asia's World Cup play-off)

- Commit: `ad4502c4`, against main (base 8f6a8e6f; the merge into d6e8eaf1 has no conflict)
- Reviewer: the third code reviewer, 24 December 2026
- **Verdict: ready to merge.** No finding on the branch. C457 is an old fault of main that these runs showed; it does not hold the branch.

## What was read

0x91def0 takes two stages from the array without a look at +0x30 (0x91df03, 0x91df07) and reads the first at 0x91df0e. The constructor sets +0x30 to -1 (0x91837f) and does not clear the array
(0x91838c). advance_stage puts +0x30 on +0x101 before it builds that stage (0x9196a5 to 0x9196b5). So "+0x30 is at or past +0x101" is the right question. The answer 0 goes where the
original's own "no team" goes (0x91df68), and `rt_wcq_asia_partner` takes it from there. The same look in `stage_of` holds for the three stages it is asked for (Oceania 1 and 2, CONCACAF 6, Asia 12).

The twin fix matters more than the note says: "no career of ours came to it" is true for English only. In another language the names of the real tie are not found (C457), and a 2005 career does ask
CONCACAF's stage 6, which is not built then.

## What these runs prove, and what not (added later on 24 December 2026)

"Stops" in the table below is the Linux program with `RECOMP_GUARD=1`. The guard stops at the first read from the memory where the browser build keeps its own data. A browser does not stop there: it reads
those bytes as the count at +0x3e, and stops only if they lead it past the end of the memory. By the orchestrator, the live engine (ba81dd92, JSPI) played a 2005 career in Chromium past the date without a stop.
So this is proved: every such career reads memory that nobody wrote, and the fix ends that. That players stop there in the browser is shown by the one report with 0x91def0 on its stack; how often is not known. The
verdict on the code stays. The note and the F153 row need the same words; a new head with them is announced.

**Second look at 66e21a39 (texts only, no code changed since ad4502c4): ready to merge.** The note and the row now say what is proved, and answer the question above: a browser stops when a slot lies past the end
of its memory, which depends on the leagues of the game. England with Italy stops in Chromium on the live engine with the report's stack, England alone goes on. The two slots that the note gives for
England alone, 0x31682968 and 0x31a93189, are the ones that my own run printed. Not repeated by me: the runs in Chromium. The branch claude/world-cup-play-off-live, which the note names, was not looked at.

## Run

A game.cfg from an earlier visit, England, seed 1, `RECOMP_GUARD=1`. "Main" is the base with one log line that prints what 0x91def0 is about to read.

| Career | main | ad4502c4 |
|---|---|---|
| 2005, English, rules on | stops; stage -1, not drawn, slots 0x31682968 and 0x31a93189 | 330 days, Bahrain v Trinidad & Tobago |
| 2005, Portuguese | stops, the same way (rules on) | rules off 120 days; rules on 420 days, past the World Cup |
| 2005, the database of September 2005 | stops, the same way | 130 days |
| 2004, rules on | 490 days, Europe at stage 9 of 9 | 490 days, the same save, byte for byte |
| 2008, rules on | not run | 490 days, past the play-off of 2009 |

No box and no guard line in any run of the branch. ctest `season_asia_partner` and `season_wcq26_groups` pass. The full same-save list on this head: PASS, by the orchestrator, not repeated.

Not run: the browser build, a career with more than one league, starts of 2009, 2013 and 2017 (the author's).

## C457 (medium, main has it too, not for this branch): in a game not in English, the first World Cup or Euro has the wrong teams

`src/recomp_rt/win/season_intl.c`, `nation_by_alts` (used by `real_draw_slots`, `in_real_draw`, `season_intl_team_named`). A career that starts in the season of a World Cup or Euro, or the one before,
takes the real finalists. Their names in the table are English; they are compared with the nation names of the game, which are in the player's language. Only a name that is the same in both is found.

- 2005 start, Portuguese (ad4502c4): "the real draw, 5 of 32 teams". Japan, Iran, South Korea and Mexico had qualified and are put out again. The 27 other places go to the nations with the highest
  reputation: Norway, Denmark, Turkey and Russia play the World Cup of 2006. In English: 32 of 32.
- 2003 start, Portuguese, **on main**: "the real draw, 1 of 16 teams" for Euro 2004. Thirteen teams that had qualified in the career, Germany, France, Spain and Italy among them, are put out, and come back
  only if their reputation is high enough.

What a player sees: a finals tournament with the wrong nations, and a nation that qualified, perhaps the one they manage, may be missing. No stop. Certain for Portuguese; by reading the same in the other
eight languages, more or less by how many names are alike. The hosts are found in each language, because
`nation_by_names` in the same file looks at the English names of the game folder (`english_names`) after the names in memory.

Fix that was tried: the same second pass in `nation_by_alts` (first the names in memory, then `english_names`). Portuguese, 2005 start: 32 of 32, Bahrain v Trinidad & Tobago, 420 days, past the World Cup;
2003 start: 16 of 16. English, 2005 start, 330 days: the same save as without it, byte for byte. Not tried: the other eight languages, and a database whose nations have other ids than the game's own
(then the English pass would name the wrong nation; `nation_by_names` has the same limit). For its own branch, with a test in another language.

## What can a player no longer see or do?

Nothing. A career that stopped in October goes on.

**C457, second look: Fixed** by claude/finalists-any-language d133e29e (F156); see 2026-12-24-finalists-any-language.md.
