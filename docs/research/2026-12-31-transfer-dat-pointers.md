# transfer.dat: a few bytes that differ between two runs with the same clicks

Found on 31 December 2026 with the match from above (`claude/match-from-above`); it is in the original and in main without it.

## What is seen

Two saves of the same clicks differ in `transfer.dat` alone, by 4 to 10 bytes, and the file has the same length. Each group of bytes is in a
32-bit number that is a heap address (0x3216fd80 and 0x321700a0, for example; in the native build 0x72...).

## Cause

- `TRANSFER_OFFER::save` 0x8e5b30 writes the whole record of an offer, 0x41 bytes, as it lies in memory (0x8e5b43..0x8e5b48). Its first field,
  +0, is a pointer to a list. So the file has an address in it. The list itself follows the record.
- Which address it is depends on which small blocks of the heap are free. The game's drawing takes and frees such blocks at every redraw:
  `gui_draw_text_box` 0x5e6d80 through the list nodes 0x68cfc0 and 0x68d010. How often the game redraws depends on time and on the pointer.
- `TRANSFER_OFFER::load` 0x8e5790 puts its own value over the field (0x8e588e, then 0x8e5967 or 0x8e5987): the number in the file is not used.

## Evidence

All with start.sav and the match of 24 July 2001 played to its end, saved the day after.

- Main's native build, no match view in it: five runs with 7 to 91 extra pointer moves over the match's side bar, against one with none. Four
  differ from it, in `transfer.dat` alone, 4 or 6 bytes. One is equal. Two runs with no extra move, at different times, also differ (4 bytes).
- The same places as in the browser runs with the match from above: 25025-25027 and 29905-29906 of that file, and again at 30577-30579 and 30051-30052.
- A count of every allocation by its callers: between runs of the same clicks only the drawing's small blocks and the buffers of a redraw differ in number.
- Three browser saves, two of which differ from the third in these bytes, loaded by main's build and saved again, at once and after one day:
  equal in every byte.
- The same three loaded by main's build, then 14 days on holiday with identical input (the matches between are the assistant's): the three saves
  of 19481574 bytes are equal in every byte, and so is a repeat of the first run.

## Is it this, or a fault?

It is this only when all of these hold; otherwise look for the cause:

1. `transfer.dat` alone differs, and its length is the same.
2. Every byte that differs is in the first four bytes of an offer's record, and both values are heap addresses.
3. Both saves, loaded by the same build and saved again, are equal in every byte.

The third is the proof, and it is cheap: load, `RECOMP_SAVE_AFTER_DAYS=0`, compare.
