# Euro qualifying: every European nation enters (22 December 2026)

From the patch list (docs/features/patcher/rules-competitions), as a change of our own; nothing of the patcher is
copied. Part of the owner's "Implement all patches features" of 22
December 2026. With changing rules on, every European nation may enter, as in World Cup qualifying.

## What the original does (3.9.68)

- `EuroChampQual` (vtable 0x96a0d4) makes its pool in 0x57f600, once, on the draw day (called at 0x57fe35), and deals
  it at once (0x57dab0, called at 0x57fe3c). It takes European nations in the order of the nation table up to 51 less
  the hosts (0x57f76f, the test at 0x57f837), then sorts them by reputation (0x57f8fe). So the last nations of the table
  stay out, however strong they are.
- The group sizes (0x57d9d0) give 48 places in 9 groups with one host and 49 with two, so one or two nations of the pool
  stay out too.
- The pool, its size and the grid are freed right after the draw (0x57ff39 to 0x57ff71): no saved game holds them.

## What changes

`season_intl_euroq_pool` (season_intl_euroq.c) runs after the original's function (its wrap in season_nl.c). The pool
becomes every European nation whose national team names it, less an old record that a later one replaces, less the
hosts, at most 6 a group; `rt_euroq_group_size` spreads it over the groups, 5 or 6 in each. Only with changing rules on.
A campaign that an older version made with other group counts keeps the original's pool.

The nations that the original leaves out and that now enter (the played games are in the last column):

| Database | Euro | Now in | Played |
|---|---|---|---|
| 2008 | 2012 | Serbia | a save of 2008/09 from before the change, played to the end of 2011/12: 50 nations drawn |
| 2014 | 2016 | Wales, Serbia | new game to the finals: 52 drawn, Wales in group A, Serbia in group I |
| 2016 | 2020 | Wales, Andorra, San Marino, Gibraltar | new game to the finals: 55 drawn, all four in |
| 2019 | 2024 | Andorra, San Marino, Gibraltar, North Macedonia | new game past the draw: 54 drawn, groups C, A, D and H |
| 2024 | 2028 | Andorra, San Marino, Gibraltar, North Macedonia | new game past the draw: 55 drawn, groups C, E, B and A |
| 2026 | 2028 | Andorra, San Marino, Gibraltar, North Macedonia | new game past the draw: 55 drawn, groups D, C, B and C |

`RECOMP_SEASON_INTL_LOG=1` prints each group ("euro qualifying 2016 group A: ...").

Not changed: the number of groups. Euro 2004 has 9 groups in the game and had 10 in real life.
