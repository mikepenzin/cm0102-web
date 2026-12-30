# F180: a key on the start screen made the next Play fail

For main: `claude/play-waiting-key` `a68fd92c` on `37d8b317`. For the live site: `claude/play-waiting-key-live` `6c4e2a97` on
`ab6d7e43`. The change to `src/` and `tests/` is the same in both.

**Verdict: READY, both. No finding.**

## The author's question: can a play end and leave the keys held back?

No. `win_play_types()` is 1 only in the stages AT_NETPLAY, AT_NAME and IN_DIALOG. `win_play_poll` runs at each input poll and ends
each of the three after 30 seconds without a step forward, before it looks at an open box (`play.c` lines 274 and 315); a dialog
that was closed or a loaded game ends the play at the next poll (lines 272 and 310). The wait for the start screen, up to 5 minutes, does
not hold keys back. So the longest a player's keys are lost is 30 seconds after the last step, with the mouse working; seen in one
run (below).

The one thing a player loses is Escape or Enter in the dialog during the second or so in which Play types; before, such an Enter broke
the Play.

## Run (native build)

- `play_keys_run.py` on both branches, a new game's first save: all 11 cases pass.
- Restore Network Game (Play's second way), which that test does not have, with a test step of mine: no key; Enter on the start
  screen; Enter at the moment Play clicks Next, where keys go in again for less than 0.03 seconds. All load.
- Enter in the moment after Play's click on Ok (the keys go in again there): loads.
- Two network restores at once on one computer: the second could not have the port, "Network Play did not open" after 30 seconds, and
  the play ended as it should.

Without a Play the stage is IDLE and the new lines do nothing, so I did not run same-save. Not run: a browser, a phone, Safari.

What can a player no longer see or do: nothing lasting; the moment above.
