# Review: claude/manager-list-scroll @ 5e62eba2

1 January 2027, by the second reviewer. Base: main 619398b8. F220: with the host's Large text, managers 14 to 16 could not log on at Manager Status.

**Verdict: ready to merge, no finding.** The rows end left of the scroll bar, so scrolling takes no manager. Without a bar nothing changes.

**Read:** the difference, `widget_create` and the scaling around it, and the original: Manager Status 0x81ffc0..0x8208fd, the widget create 0x55f990, the layout of a
list 0x403350 and its bar 0x403600, the press on the bar 0x561f10, the wheel and keys 0x5621f0.

## What I checked

- **The cause is right.** The row's button goes to x 0x30c (three ways to the one call at 0x8205c1), and the bar starts at 0x30c - 2 - 0x13 = 0x2f7 (0x403600..0x40361e).
- **The change acts exactly when there is a bar.** The original makes one when the rows used are more than the rows that fit (0x4034bb). The rows used are the managers in
  use (0x8201f8, 0x8205ca), and the code counts them as the original does (0x820807..0x82082a). The list and its rows that fit are made before the first row (0x8201cb).
- **The argument and the fields:** x2 is the fourth of 18 arguments, the list's number the last; the rows that fit are at 0xbac of the list, and the lists start at +4.
- **A friend's page:** the host lays out the list in that friend's Display, and the code reads the list from that Display (ecx). So the fix is the host's, also
  for a friend on the PC game.
- **Other lists:** I searched the calls of 0x55f990 again: with a fixed right edge over the bar, a button and a list as owner there is only this one (28 of 1296 calls could
  not be read that way).
- **The log line:** `managersToTakeBack` gives 0 on any fault, and the save is asked as before. The line holds a number, no name.

## Small points (no answer needed)

- The PC build keeps the fault, if its host sets Large text. That is the note's choice ("browser build only").

## What can a player no longer see or do after it?

With a bar, a press on the last 22 pixels of a row no longer takes its manager; it scrolls. The rest of the row takes them as before. Nothing else found.

## Run here

- The new function, cut out of the file and compiled with the real scaling: screen widths 800 to 2560, 8 to 16 rows that fit, 1 to 16 managers, also with free places first.
  With a bar the button always ends left of it; without one it keeps its right edge. 0 wrong.
- `reloadpause`, `managerstatus` and `onlinepage` tests: 55 passed, 0 failed. `build-app --check` passes.
- The PC build: `display.c` and `user32.c` without their `#include` lines through `gcc -E` are main's to the byte.
- CI on this head when I looked: 1 passed, 12 running, none failed.
- Not run here: the real engine (no compiler in this session; the author ran it in Chromium, JSPI and Asyncify). By nobody: a friend on the PC game, Firefox, Safari,
  a real phone.
