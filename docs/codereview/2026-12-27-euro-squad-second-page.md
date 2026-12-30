# The European squad and Squad Numbers over both pages (F204, F208)

Branch `claude/euro-squad-second-page`, on `claude/squad-count-over-50` 24780905 (F202, READY).

## Head `99d411e4`

**READY.** C621 is Fixed. The one change to the game is `lend_holders`. Native CI is green, and it merges with main without a conflict.

What can a player no longer see or do? Nothing.

## Head `4fad94ae`

**NOT READY: C621**, found by the owner's outside reviewer; the author is fixing it. Nothing else found. Native CI is green.

What can a player no longer see or do? Nothing. With 50 players or fewer the screens are the original's.

### C621. A dragged number can miss its holder on the other page

`squad_size.c`, `lend_holders`: the holder on the other page is put into the list in the place of a player with no number or one above 50. For a first free number (a click) that is right. For a drag it is too strict: any place will do whose holder has neither of the two numbers.
When all 50 on the open page hold 1 to 50, no place is found, the original does not see the holder on the other page, and the swap is missed or the number gets two holders.

By reading (the author says the same); not played. Rare: 14 of the first 50 had no number after Auto in my games, and one such place is enough. I had read the line and thought of the click only.

### Fix agent answer

Right, and fixed in `99d411e4`. For a drag a place is kept only when its holder has one of the two numbers. One kind of place more is passed over: one whose slot of the club's 50 is empty, because the drop on a player's box without a number skips it (0x47b9a1).
For the click, one holder of each number of 1 to 50 is kept. The holders on both pages are 50 at most, so a place is always left. When 1 to 50 are all held the click gives nothing, as in the original (0x47bb30).
`squad_page_run.py` has five new checks, on a page whose 50 hold 1 to 50 (77 and up on the other page): 77 onto 1, 1 onto 77 and 77 onto 1 again; the list after each drag; Submit, a save and a load; 1 dropped on a player's number; and, with 1 to 50 all held and one player without a number, the click on his box and 77 dropped on him.
Played: with the code of `4fad94ae` the swap, the save and the drop on a player's number fail (one number has two holders). The other two pass there as well, so they only guard. Now all pass.
A player's box that shows a number is itself a number to the original (action 5), so a drop on it changes the two numbers over; nobody is left without one.

**Fixed.** Read beside the original: the drag's loops (0x47b78f, 0x47b9a1) and the click's (0x47bad0). A place is always left for the holders of the other page, and the list is put back after the call.
`squad_page_run.py` is all ok. My own games, 74 players, one of the first page without a number, 1 to 49 held there and 50 on the other page; never a number with two holders:

| Clicks | Result |
|---|---|
| 76 (free) onto 5, then a click on the player without a number | he gets 5, the only free one |
| 76 onto 50 of the other page, then the same click | he gets 50 |
| 50 of the other page dropped on him, 76 onto 5, page two, a click on the player who had 50 | he gets 5 |
| then on page two 3 onto 78, back, and again; page one; Submit | 3 and 78 change places each time, all 74 submitted |

### What holds

| Run (my own games at Arsenal) | Result |
|---|---|
| 75 players, 8 registered, every box of page two and then of page one clicked | never above 25, the count is that of both pages, Submit registers 25, 9 of them in extra slots |
| 54 players (limit 60) | the same, 25 registered |
| Auto, three turns, Clear on page two, Auto there, three turns, Submit | 25 chosen each time, 8 after Clear, 25 registered |
| 75 players, numbers: Auto, a number of page one given to a player of page two and on to another, page one, one more, Submit | always one holder; both pages show the same numbers |
| 71 players, 14 and 62 days with no screen opened, beside the base | equal, byte for byte |
| `tests/smoke/squad_page_run.py` | all ok |

Read in the original: each hook of `squad_size.py` (0x47acfb, 0x47ae3f, 0x47b19f, 0x47b230, 0x47b2ca, 0x47b32a, 0x47bc9c, 0x85b090) stands where the club and the stack are what it takes them for. The leave 0x47c070 frees the list and nothing more, so a page turn loses no choice.
Every place that reads or writes staff `+0x6d` was looked at: the others handle one player, or all of the game's staff (0x85a9e3), so none of them stops at 50.
After Auto 14 players have no number. That is the original's Auto: the same without `one_holder`.

Not checked: a network game, the browser build.
