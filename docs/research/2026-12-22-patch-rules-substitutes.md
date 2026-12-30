# The rule option Substitutes

Read in the disassembly of `cm0102.exe` 3.9.68. Code: `src/recomp_rt/win/season_kind_subs.c`, `substitutes_rule.c`, `tools/recomp/substitutes.py`. The idea is the group [rules-substitutes](../features/patcher/rules-substitutes/README.md); nothing of the patches is copied.

## Where the counts live

A competition holds the substitutes named at +0x49 and used at +0x4a. A match reads neither: it reads the word +0x4d of its fixture (bits 0 to 3 named, 4 to 7 used). These places write the word:

| Address | What |
|---|---|
| `Comp::set_fixture_substitutes` 0x48f2d0 | nearly every competition; a stage passes the call to its competition (0x48f2e4) |
| 0x4124e0, 0x5bb100, 0x5ea3d0 | the Australian league, the French cups and the Greek cup, with counts of their own |
| `UsaMls::create_season_fixtures` 0x9086e0 (0x9087eb to 0x908822) | packs the word itself, into a fixture on the stack |
| `WcSouthAmericanLeague::add_fixed_fixture` 0x922350 (0x9223be to 0x9223ec) | the same |
| 0x582ef0 (0x582f6f to 0x582f9b), `WcEuropeLeague::add_fixed_result` 0x91db60 (0x91dbdf to 0x91dc0b) | the same, for matches with a result that is given: nobody plays them, so the option leaves them |

The match engine caps both at 9 (0x6b7feb, 0x6b800f). `MATCH_MAN::init` 0x6db500 keeps the smaller of the substitutes used and the players on the bench (0x6dbac0 to 0x6dbaed), and `make_substitutions` 0x6e1090 stops at 0.

## The option

`substitutes` (id 63) raises the two counts after the original has written them; it never lowers one.

| Word | Named and used | Where |
|---|---|---|
| `off` | the competition's own | |
| `7` | 7 named | every competition |
| `9_5` | 9 and 5 | every competition |
| `9_5_not_england` | 9 and 5 | all but England |
| `england`, `italy` | 9 and 5 | that nation |
| `brazil`, `libertadores` | 9 named | that nation, that cup |
| `french_finals` | 9 and 5 | the final of the Coupe de France, the Trophée des Champions |

**With changing rules on**, the season's own count is written first and the option adds to it. So each match has the larger of the two: the option never takes away a substitute that a later season gives.

The word is written when the fixture is made. A game keeps its rule from the start, so every fixture of a game has it.

## Differences from the patches

The patch for 7 names a few leagues; here 7 is for every competition. The patch for the French finals also covers the league cup's later rounds only by its address; here it is the two finals its name gives.

## Proof

`tests/smoke/patch_rules_run.py substitutes` plays 45 days and counts in every match of the match engine who was allowed and who came on. `RECOMP_MATCH_SUBS_LOG=1` prints the line. (`RECOMP_TEST_SUBS_USED` is another switch: it forces the count.)
