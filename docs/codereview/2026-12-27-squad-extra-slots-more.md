# What else a player notices of the extra slots (F203, F205 to F207, F209)

Branch `claude/squad-extra-slots-more`, on `claude/euro-squad-second-page` 99d411e4 (READY).

## Head `851846c7`

READY stays. This is b09dd0a8 with main 20eb69bd merged in and nothing by hand: git's own merge of the two gives the same tree (9b898c33). One file changed on both sides, `src/recomp_rt/rt.h`, and each side only adds or renames declarations of its own. CI (Web, Native, Vault in Firefox and WebKit) is green.

What can a player no longer see or do? Nothing new: only main's own changes came in.

The author's first new-game run failed in `off` while the machine was out of memory. Run here on a quiet machine, native engine of this head: `smoke_run.py --same-save --runs normal,again,off`, a new game, three rounds: PASS each time, `again` and `off` equal to `normal`. The author then found the likely cause, in the test script and not in the branch; main has the same code. In `run_script` (`src/recomp_rt/win/user32.c`) a letter waits until the game has polled for the last one, but a click does not. When the program stands still for some seconds at the end of the manager's name, the click takes the last letter's place and the save differs. Seen here on this head: with the `off` run stopped for 3.5 s after the "k" of "Smoke", 2 of 2 runs differ from `normal`, in exactly the five parts of the author's failed run (club records, general, index, news, second_names); with 1.5 s, 1 of 1 is equal. That the failed run had such a stop is inferred, because its save is gone. The fix of the script goes on a branch of its own.

Not run here: the browser and the squad screens on this head (the author did), Asyncify, a guest on Training or Squad Numbers.

## Head `b09dd0a8`

**READY.** C622 is Fixed; `first_free` and its two callers are the one change to the game. Native CI is green, and it merges with main without a conflict.

## Head `28009c3b`

**One small finding, C622, to fix or answer; nothing else.** Native CI is green, and it merges with main without a conflict.

What can a player no longer see or do? In Japan and Portugal a club above 50 can no longer sign foreign players past the limit by way of the extra slots. That is the rule of the original (F205); a club that is over it already keeps its players. Nothing else is lost, and with 50 players or fewer nothing changes.

### C622. An outfield player can get number 1

`squad_size.c`, `allocate_squad_number` (the wrap of 0x85a470): when the original's number is held in an extra slot, the player gets the first free number counted from 1. So with 1 free, an outfield player gets it.
The original never starts there: it takes a number for the position (1 for goalkeepers only, 0x85a55c), then 12 to 50 (0x85a674), and only then 11 down to 1 (0x85a6e4). A goalkeeper who signs later finds 1 taken and gets 12 or more.

Played: 71 players, 100 days on holiday, one clash. A signing without any goalkeeping ability had 10 from the original, which an extra slot held. With 1 held he got 6; with 1 taken from its holder just before (my own change to the test build) he got 1.
Low: no number has two holders, and 1 is seldom free. `one_holder` counts from 1 in the same way, for Auto; I passed it in 99d411e4 without seeing this.
Enough: 12 to 99 first, then 11 down to 1, in both places.

### Fix agent answer

Right, and fixed in `b09dd0a8` as proposed, in both places: `first_free` takes 12 to 99 first, then 11 down to 1. 51 to 99 come before 11 down to 1, unlike in the original, so that 1 stays the last.
`squad_seen_run.py` has a check of both (`RECOMP_TEST_SQUAD_SEEN=first-number`): 1 is free, and the number an outfield player gets is held by a player outside the 50.
Played: when he signs (0x85a470) he got 1 before and gets 53 now; when the club's numbers are given out (0x859fe0, with 1 as its second argument) he got 1 before and gets 29 now.

**Fixed.** The same 100 days again, with 1 taken from its holder before the signing: the player gets 14, and 1 stays free. `squad_seen_run.py` and `squad_page_run.py` are all ok.

### What holds

| Run (my own games at Arsenal) | Result |
|---|---|
| 54, 71 and 74 players, 62 and 100 days | no box, no crash |
| `tests/smoke/squad_seen_run.py` | all ok |
| The texts and pictures of Next Match in that run | the injured player is in the list in both cases; from an extra slot at its end, so lower down the page |

Read in the original:

- F203: the byte of a slot is read at 0x45eb59 and set at 0x45f2b2 only, and the clear at 0x45eb2f comes once for each club, before the six passes. The end of the loop goes on from slot 50 to 74 and stops at 75.
- F205: in each of the five loops the club stands where the patch reads it, and the byte index holds 75. The loop left alone (0x7d42ea) tests the player who leaves, not the one in the slot, as the author says. The rules every country shares (0x8e8560, 0x8e8800) count the extra slots since the option came. I looked for more by address (a foreign player test within 256 bytes of a read of the squad) and found none.
- F206: the list ends at `esp + 0xf4`, where the patch looks, and the club is still at `esp + 0x104`.
- F207: 1024 sums can be held at a time, so 75 players fit.
- F209: the wrap gives back the registers, and is off while 0x859fe0 numbers the squad.

Not checked: a career in Japan or Portugal, the browser build, a network game.
