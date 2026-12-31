# Substitutes of finals, the MLS and the Japanese Super Cup (F216, F217, F218)

Branch `claude/finals-bench`, against `d01f06c4` (`claude/bench-from-2020`, READY in `2026-12-31-bench-from-2020.md`). Game code and one cell of a table.

## Head `f55adf63`

READY, no finding. Native and Web are green on this head. Same-save over 150 days with England is equal for 2001, 2008 and 2019, run and reported by the author.

This branch holds `claude/bench-from-2020`, so its merge brings both.

What can a player no longer see or do? Nothing. No count goes down: the finals are only raised, and the MLS gets the counts that it had from its second season before. With the option Substitutes on, the MLS league now follows it, as the option's document already says; a career with that option gets this when its next MLS fixtures are made.

### Read in the original

- The French cups: 0x5bb104 compares the round with 0x96 and 0x5bb10c to 0x5bb119 write 5 named. The used count is always the competition's (0x5bb13b to 0x5bb154). The new code tests the same field of the same fixture.
- The A-League: 0x4124e7 takes every fixture whose +0x42 is above -1, as a signed byte. The new code tests the same.
- `apply()` keeps its behaviour after the split into `counts_of()`. With no count, or where the kind is off, nothing is written.

### What I ran

Native engine of this head, England, Australia, France and United States. These are cases that the author did not play. No message box in any.

| Career | MLS league | A-League finals | Coupe de France final | Coupe de la Ligue final |
|---|---|---|---|---|
| from 2019/20, two seasons, changing rules off | 9 and 5 from the first match | 5 and 3 | 9 and 5 | 9 and 5 |
| from 2001/02, three seasons, on | 5 and 3 | 5 and 3 | 5 and 3 | 5 and 3 |
| 2010/11, off, option Substitutes 7 | 7 and 3 | 7 and 3 | 7 and 3 | 7 and 3 |
| from 2025/26 (its database), two seasons, on | 9 and 5 from the first match | 7 and 5 | 9 and 5 | not held |

Named and used. All agree with the tables, and with changing rules off the counts of the start season stay in the second season too.

Sources: the match rules on Wikipedia of the French cup finals of 2008, 2012, 2015, 2018, 2020 (both) and 2023, of the A-League grand finals of 2020, 2022 and 2024 and of the Japanese Super Cup of 2025. The benches agree with the new numbers. The grand final of 2022 names 4 used, and a fifth in extra time, where the game has the league's 5. The grand final of 2020 had 7 and 5, as the author says; the game stays at the season's 5 and 3, as before.

### Not checked

- A save from an older program, played on with this one.
- Same-save, by my own run.
