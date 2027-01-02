# Manager Status: the scroll bar took a manager (F220)

Addresses: cm0102.exe 3.9.68. Code: `manager_row_before`, `src/recomp_rt/win/display.c`. Test: `tests/online/browser_manager_list.mjs`.

## What a player saw

A network game of 16 managers: the list of Manager Status could not be scrolled, and a try always took the 13th manager, the last on
the screen. Managers 14 to 16 could not log on.

## Cause

- The setup screen 0x81ff10 works out how many rows fit from the line height of font 3 (0x820182..0x820194). Normal text: 21 pixels,
  16 rows, all managers fit. Text size Large (`text_size.c`): 25 pixels, **13** rows, and a scroll bar. The host lays out the
  list for everybody, so the host's own setting decides, also for friends and for a friend on the PC game.
- Each manager has a button over the whole row, x 0x6e to **0x30c** (call 0x8205c1), which is the right edge of the list. The bar lies
  inside that edge, so the button lies under it.
- A press on the bar scrolls (0x561f10), and the hit test (0x560490) also gives the button under it: "Please Confirm" for the manager
  of that row. The wheel and the scroll keys press the bar's arrow (0x5621f0), so they take a manager as well.

So it is the original's slip, never met there with 16 rows for 16 managers, and made possible by our Large text.

## Fix

The rows end at 0x2f6, left of the bar, when more managers are in use than rows fit. This is where the original ends the rows of its two
other lists of this kind. Without a bar nothing changes. Browser build only: the PC build's code is the same as before.

## Other lists

The layout of an area with a bar makes its columns 0x16 narrower (0x4034bb..0x4034cc), so an item placed by column is never under the
bar. Only an item with its own x can be. Of the 1294 direct calls of the widget create 0x55f990:

- A whole row as a button, with its own x: 0x45fc56 and 0x460311 (both to 0x2f6, right) and 0x8205c1 (to 0x30c, this fault). No other.
- A text with words to click (0x4aeaf0): the button is as wide as its word. In the players' lists "On loan from ..." and "Cannot play in
  matches against ..." may reach x 0x30c (0x879e0e, 0x87a958, 0x87d6e1), so a long club name could come under a bar there, visibly.
  Read from the code only, not seen, and left alone.
- The fork's own screens place by column, or have no list under their buttons (the Options box, Season Results, Open Jobs).

## The online save meanwhile

A player's log showed "the online save is asked ...; the ask of about 300000 ms ago was not taken yet" again and again. The online save is
taken only in a human manager's turn (0x5cde40; `leave_save_may`, net_session.c), which never comes at Manager Status. Nothing is lost by
it: the career does not go on there. The log now says that the game waits at Manager Status.
