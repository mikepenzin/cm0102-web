# Review: claude/guest-continue-twice @ 9c3a704c

31 December 2026, by the second reviewer. Base: c6956d65 (claude/friend-field-focus, ready). One commit: 32 lines in `src/recomp_rt/win/user32.c` (browser
build only), new rows in a real-engine test, a research note, README.

**Verdict: ready to merge, no finding.** A friend's double click on Continue Game stays one click when another manager's press comes between the two.

**Read:** the difference, `input_poll` and the press code around it, review C628, and the original: the client loop 0x7fdc00..0x7fe1ec, the side bar's button
0x75e37c..0x75e5a0, its click 0x725ca0 and 0x762d6b..0x762e84, the host's screen loop 0x7fcc14..0x7fd563 with its table of results at 0x7fdbcc.

## The points asked

**A click on this button that the host answers without a new screen (opcode 0)?** None by reading. The host handles the id 0x3e8 in two places, and each way out
gives -4, -5 or -8:

| Where | Cases | Result |
| --- | --- | --- |
| 0x725e65..0x725f57 | match day | -4 (0x725efe, 0x725f24, 0x725f4e), -8 (0x725edb) |
| 0x762d76..0x762e84 | unread news, squad too small, on to the next day | -4 (0x762dc8, 0x762e19, 0x762e65), -5 (0x762e78) |

The table at 0x7fdbcc (index result + 13) sends -4 to 0x7fd3a9 and -5 and -8 to 0x7fd164, and both set the "screen due" flag +0x7ea (0x7fd3b6, 0x7fd290). A
click that finds no case at 0x725f58 (result 0) goes on to the second place. So the 2 seconds are only a safety net.

**`press_at` old while the button flag is set on this button?** Not found. Every button down of the mouse, a finger, Space and the scripts goes through `post_mouse`,
which sets it (user32.c:175). The flag without a press comes from the wheel and the scroll keys only, and they move the pointer to a scroll arrow, not to the side bar.
The repeated poll (`replay`) sets the flag for a press that has already given its widget; on this button that gives nothing, as before.

**Other places:** the id 0x3e8 as a fixed number is given to this button only (0x75e403, 0x75e55b, of the calls of 0x55f990). The new lines act only at the friend's
client loop (0x7fdf1c), so the host and offline play are as before.

## Small points (no answer needed)

- On a link whose answer takes more than 2 s the double click can still count twice, as today.
- With unread news Continue Game opens the next item. A press that goes down before the item is there is now always dropped. Before, the loop dropped it too when the
  button had the same number on the new screen. One press per item works as before.

## What can a player no longer see or do after it?

Nothing found. On and off on purpose works as soon as the answer is there, with the mouse and with Space (the author's run).

## Run here

- The new functions, cut out of the file and compiled, with the loop's rules around them (link 200 ms unless said):

  | Presses | Clicks before | After |
  | --- | --- | --- |
  | Double click, nobody else | 1 | 1 |
  | Double click, the host's 9 between the presses | 2 | 1 |
  | The same, the second press held over the answer | 2 | 1 |
  | The same, one more 9 during the second press | 2 | 1 |
  | Link 1500 ms, a 9 between, second press at 1.2 s | 2 | 1 |
  | Link 2500 ms, a 9 between, second press at 2.2 s | 2 | 2 |
  | On, then off just after the answer | 2 | 2 |
  | On, off, on, 300 ms apart | 3 | 3 |
  | Link 30 ms, the answer between the presses | 2 | 2 |
  | Another button, a 9 between | 2 | 2 |

- The PC build: `user32.c` without its `#include` lines through `gcc -E` is main's to the byte. It merges with main 8987b7bc without a conflict (the result was not run).
- CI on this head when I looked: 3 passed, 10 running, none failed.
- Not run here: the real engine (no compiler in this session; the author ran it in Chromium, JSPI and Asyncify). By nobody: Firefox, Safari, a phone, three or more
  managers in a real game.
