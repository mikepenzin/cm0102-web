# F183: a key pressed earlier sent the name of a save into the directory

For main: `claude/save-dialog-waiting-key` `77268fe1` on `73301afa`. For the live site: `claude/save-dialog-waiting-key-live`
`191bb078`. The change to the code and the test is the same in both. Reviewed together with F180 (2026-12-25-play-waiting-key.md).

**Verdict: READY, both. No finding.**

## Can a key that a player means for the dialog get lost, on a slow phone too?

**F183: no key that the build before it kept.** The wrap empties the last key and the last character at the entry of 0x58f500, before the
dialog exists. The keys that come after that are read by the pump later, and the page's own typing (`web_typed`, one character every
40 ms) stays in its queue and goes in when the dialog is there. The letters "XY", typed 0, 20, 60, 100, 140, 200 and 300 ms after the click on Save Game:

| | main `73301afa` | with F180 and F183 |
|---|---|---|
| at the same moment as the click | AlphaY.sav | AlphaY.sav |
| 20 to 300 ms after it | AlphaXY.sav | AlphaXY.sav |

The first line is the original's (one character is kept at a time) and nobody types that fast after a click.

**F180: only while Play itself types**, in the dialog that Play opened: it fills in the name and presses Ok. That is about a second,
and at most 30 seconds when Play stands still. The mouse and touch work all the time.

A slow phone was not run; the times above are of the native build.

## Run (native build)

- F180 and F183 merged, main form and live form: `dialog_keys_run.py` all 8 cases and `play_keys_run.py` all 11 cases pass on both. The
  merge has a conflict in `docs/faults/faults.tsv` only (both add a line at the end).
- Enter, Save Game with "XY", Enter on the news, Save Game again with "Z": main writes no save and makes the folder XY; with the fix AlphaXY.sav and AlphaXYZ.sav.

Not run: a browser, a phone, same-save (without a waiting key the two writes change nothing).

What can a player no longer see or do: nothing.
