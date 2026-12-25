# Play after a key on the start screen (F180)

Date: 25 December 2026. Code read in the original's executable (3.9.68), addresses below. Runs: the native build of main
37d8b317 with `tests/smoke/play_keys_run.py`; the first sight was in Firefox 162 and Chromium with both web engines.

## What a player saw

Enter on the start screen, then Play on a save: "Directory Not Found", and the save does not load. Without the key it loads.

## The cause

1. The window procedure keeps the last key (WM_KEYDOWN) in 0xb67a04 (0x68d672) and the last character in 0xb67a24
   (0x68d737). Nothing on the start screen takes the key, so it waits, however long ago it was pressed. (The character is
   cleared when the next screen is drawn.)
2. Play clicks Restore Saved Game. The dialog (0x58f7c0) opens with the cursor in its File entry.
3. The text entry 0x5617c0 reads 0xb67a04 at its first poll (0x5619aa). For Enter (13) or Tab (9) the typing ends (cursor
   field to -1, 0x5619ca) and the cursor goes on: display + 0x12f533 = the entry (0x561a36), and the next entry in the
   dialog, the directory, starts editing.
4. `play.c` types into the entry that has the cursor (`keys_typing_text`). It deleted the directory and wrote the save's name
   there. Ok then finds no such directory (0x5902ef, the box from 0x590399).

A log of 0xb67a04, 0xb67a24 and the entry's text at each input poll shows these steps (key 13 alone fails; character 13
alone loads). The dialog's own keys (0x590240, table 0x590b88: Enter, Y and y as Ok; Esc, N and n as Cancel) are not the
cause: they read the character, which is gone by then.

| Pressed on the start screen, then Play | before | now |
|---|---|---|
| nothing, Escape, Space, Y, N, a click | loads | loads |
| Enter; Tab; several keys with Enter last; Enter still in the queue | does not load | loads |
| Enter while Play opens the dialog and types | does not load | loads |

## The fix

- At its first click Play drops the keys that nothing has taken (`win_drop_keys`): 0xb67a04, 0xb67a24, the key messages in
  the queue, and in the browser the page's typing queue. The mouse and the releases stay.
- From that click until the names are typed (`win_play_types`) the player's keys do not go in: an Enter there moved the
  cursor in the same way. The shortcuts (full screen) work. After that every key goes in as before; the test types a name
  in Save Game after each Play.

Nothing else calls this code, so a game without Play runs as before.

## The same in the game's own dialogs (not changed)

The original does this to a player too: Enter anywhere in the game, later Save Game with a typed name. The name goes into the
directory: a run made an empty folder "XY" and no save. The same holds for Load Game with a typed name. Clicks alone (Save
Game, Ok) are not affected.
