# The rule options 30 players for European cups and Bigger national squads

Read in the disassembly of `cm0102.exe` 3.9.68. Code: `src/recomp_rt/win/european_squad.c`, `national_squads.c`, `tools/recomp/squad_rules.py`. The idea is the group [rules-squads-and-registration](../features/patcher/rules-squads-and-registration/README.md); nothing of the patches is copied.

## 30 players for European cups (`european_squad_30`, id 43)

`SQUAD_MANAGER::process_euro_registration` 0x85a9b0 runs three times a season. Stage 1 clears every player's state (staff +0x6d). For each club of the three European cups:

- **A human's club**: `send_euro_registration_news` 0x85b020 puts the most players of the stage into a news item: 25 (0x85b056), in stage 3 two more than now and 25 at most (0x85b0b2 to 0x85b0c4). With 25 registered it sends no news in stages 1 and 2; in stage 3 it always does (0x85b096 to 0x85b0ab). The registration screen 0x475520 takes the number from the news. The text of stage 3 counts from 25 too (0x85b502).
- **A computer's club**: `select_euro_registered_players` 0x85aae0 picks an eleven and 14 more by position (9 more in stage 1, 0x85ab25), at most two new ones in stage 3 (0x85acec). The human's own button for it, Auto-pick, calls the same function (0x47b1b1).

The patch changes the news alone, so only human clubs gained. Here the computer's clubs register 30 too: after the original's pick, the best players left by current ability are added, with the original's own test of who may be registered (0x85ab61 to 0x85aba5). In stage 1 a computer's club goes up to 25, so stage 2 has five left, as in the original.

In stage 3 the original first takes up to two players who are not in its best 25 out of the squad (0x85ace2 to 0x85ad4a). A computer's club loses them at once; the button marks them with 4, and they go when the human confirms (0x47ae2f). The rule fills the places of those two and two more, up to 30 (C400). When fewer can come in, the best of the marked players stay registered, so nobody goes out for no one (C406).

## Bigger national squads (`bigger_national_squads`, id 44)

`national_teams_get_squad_size_limits` 0x76d430 gives the most players and a second size, which `VIRTUAL_STAFF` 0x90dae0 fills short sides up to:

| Squad | Original | With the rule |
|---|---|---|
| Finals tournament (0x76d4b0) | 23, 23 | 26, 26 |
| B squad (0x76d4cf) | 24, 22 | 26, 24 |
| Others (0x76d4df) | 26, 22 | 30, 26 |

`select_squad` 0x76c120 then lays out one place a player on its stack: 26 places, 24, or 23 for any other number (0x76c769, 0x76c859). With only the sizes changed, a squad of 30 would get 23 places and read seven more from memory that nothing has set. So the rule also lays out 30 places: the original's 26 and a centre back, two midfielders and a forward.

The rule O304 (`season_national_fill.c`) still makes up an under-21 squad to 22, not to the new second size.

## Proof

`tests/smoke/patch_rules_run.py squads` plays 65 days, past 1 September and the first qualifiers. `RECOMP_SQUAD_RULES_LOG=1` prints the lines. `euro-button` presses Auto-pick (`RECOMP_TEST_EURO_BUTTON=1`) for each computer's club with 30 registered, at the three registrations, from 0, 20 and 25, and 23 to 30 registered players, the third also with nobody else to register and with one other.
