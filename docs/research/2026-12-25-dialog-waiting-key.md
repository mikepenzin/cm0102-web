# A key that waits for the next file dialog (F183)

Date: 25 December 2026. Code read in the original's executable (3.9.68). Runs: the native build of main 37d8b317 without and
main 73301afa with the fix, `tests/smoke/dialog_keys_run.py`.

## What a player saw

Enter on any screen of the game, later Save Game, a typed name, Ok: the game asks nothing, makes a folder with that name and
writes no save. In Load Game a typed name ends in "Directory Not Found". Saving with clicks only was not affected.

## The cause

The window procedure 0x68d630 keeps the last key in 0xb67a04 (0x68d672). Only a text entry takes it (0x5617c0), so on a screen
without one it waits, however long. The file dialog opens with the cursor in its File entry, and that entry takes the
waiting key at its first poll:

| Waiting key | What the File entry did |
|---|---|
| Enter (13), Tab (9) | ended the typing and passed the cursor on (0x5619aa, 0x561a36) to the entry of the directory |
| Backspace (8) | deleted the last letter of the offered name |

## The fix

Every file dialog of the game opens through `open_file_dialog` 0x58f500, once per opening. Its ten callers: 0x4676bc, 0x496937,
0x763fb3 (Save Game), 0x813052, 0x81ca02 (the start screen's Restore and Delete), 0x81f84d (Restore Network Game), 0x826992,
0x89f8d4, 0x8a01a3, 0x8b856b. The runtime wraps it already (`savename.c`), and there it now empties 0xb67a04 and 0xb67a24.
The pump reads the messages of later keys after this, so a key pressed as the dialog opens still counts; the test types at
the dialog's first poll and presses Backspace in it.

Enter in the dialog itself works as before: it passes the cursor on to the directory, as in the original.

## The same in screens that are no file dialog (not changed)

Add Manager's name screen takes a waiting Enter in the same way: the cursor starts in Second Name. The player sees it, and nothing
is lost.
