# Super keepers: measured, and left out

23 December 2026. The patcher's list has a change against goalkeepers that are too strong (`fixsuperkeepers`, one byte of the number at 0x96d808). We looked for a value of our own for a new-game option. **We found no such keepers in the original, and every value that we tried makes too many goals. The option is not built.**

## How a shot becomes a goal

`MATCH_PLAYER::take_shot` 0x702050, from 0x706cba: `share = 100 * shot / (shot + save)`. The shot is a goal when the share is above 71 (0x96d808, read at 0x706d1b and 0x706dec, and nowhere else). `save` comes from `MATCH_PLAYER::get_save_score` 0x700420: the keeper's save rating (+0x168, +0x16a) with chance in it. So the number is the same for every keeper, weak or strong.

Quick matches (`quick_simulate_match` 0x6beeb0, the leagues that are not loaded) do not call `take_shot`.

## What was measured

A trial build of the desktop game took the number from the command line and wrote down every shot that came to this test, and every result. New games on holiday, no rule option on, changing rules off, database of the 3.9.68. Full matches only; shoot-outs are not in the keepers' figures, and penalties are not in the figures by keeper of the long games. Strength is the save rating.

One season (300 days) of England, Italy and Spain, about 6,000 full matches a row, 280 keepers with 15 matches or more:

| Number | Goals a match | Matches with 6 goals or more | Goals per shot, weakest fifth of keepers | Strongest fifth | The five strongest |
|---|---|---|---|---|---|
| 71 (the original) | 2.85 | 5.9% | 33.7% | 30.2% | 27.6% |
| 70 | 3.00 | 7.9% | 35.3% | 31.4% | 29.5% |
| 69 | 3.21 | 9.9% | 39.5% | 34.8% | 33.5% |
| 68 | 3.40 | 12.2% | 41.6% | 36.9% | 34.0% |

The chance error of the goals a match is about 0.02.

By league, the original's number gives 2.91 in the English Premier Division and 2.72 in the Serie A (most of a season). The real leagues had 2.63 each in 2001/02 ([Premier League](https://en.wikipedia.org/wiki/2001%E2%80%9302_FA_Premier_League), [Serie A](https://aws.fbref.com/en/comps/11/2001-2002/2001-2002-Serie-A-Stats); read from search results). With 70 they are 3.13 and 2.80.

Two games of about six years (2,130 days), with 71, England (19,286 full matches) and Germany and Scotland with England (29,409):

- Goals a match stay between 2.84 and 3.00 in every sixth of the time.
- The strongest fifth of the keepers let in 27% to 30% of the shots, the weakest fifth 33% to 34%. The gap does not grow with the new players of later years.
- The best single keeper of any sixth, with more than 80 shots, still let in about 20%.

A keeper does not get better during a match: in the first season 31% of the first two shots go in, 33% of the ninth to eleventh. After six shots without a goal the next ones go in 35% of the time. Keepers with ten shots or more and no goal are rare, 2% to 3% of such matches. That is up to twice what pure chance gives.

## Why it is left out

- There is no keeper that cannot be beaten, so there is nothing for the option to repair.
- A lower number does not aim at strong keepers. It gives more goals against all of them, and the original already has more goals than the real leagues.

## What was not measured

- Matches of a human manager. All matches were between the computer's clubs. A player whose own tactics make many weak shots can still meet a keeper who "saves everything".
- Other databases.
- The patched program itself.
