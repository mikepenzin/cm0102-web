# The European squad and Squad Numbers over both pages (F204, F208)

Branch `claude/euro-squad-second-page`, on `claude/squad-count-over-50` 24780905 (F202, READY).

## Head `4fad94ae`

**NOT READY: C621**, found by the owner's outside reviewer; the author is fixing it. Nothing else found. Native CI is green.

What can a player no longer see or do? Nothing. With 50 players or fewer the screens are the original's.

### C621. A dragged number can miss its holder on the other page

`squad_size.c`, `lend_holders`: the holder on the other page is put into the list in the place of a player with no number or one above 50. For a first free number (a click) that is right. For a drag it is too strict: any place will do whose holder has neither of the two numbers.
When all 50 on the open page hold 1 to 50, no place is found, the original does not see the holder on the other page, and the swap is missed or the number gets two holders.

By reading (the author says the same); not played. Rare: 14 of the first 50 had no number after Auto in my games, and one such place is enough. I had read the line and thought of the click only.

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
