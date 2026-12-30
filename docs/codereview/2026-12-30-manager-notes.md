# Keep notes when a player joins (option `keep_notes`)

Branch `claude/manager-notes`, against `claude/preview-next` d6d26513 (not main).

## Head `ee8bcfdc`

READY. C631 is Fixed, no new finding. CI (Web and Native) is green on the first attempt.

What can a player no longer see or do? Nothing I found.

Only texts and comments changed since fc576713: the code of `keep_notes.c` is the same, line for line. The author also corrected the What's new line in `web/features.js`, which I had missed. Run here: `i18n-check.mjs` all ok; the unit tests of the languages and of `features.js`, 23 pass.

Not checked on any head: several managers and an online game, a transfer agreed for a later date, Asyncify, Safari, a phone.

## Head `fc576713`

NOT READY, for one small finding: C631, a text that is wrong about loans. The option itself does what it should, in the native engine and in a browser. CI (Web and Native) is green.

What can a player no longer see or do? Nothing I found. With the option off his note goes as before.

### C631. Settings says that off deletes the note on a player you loan; the game does not

`web/settings.js:136`: "Your notes on a player you buy or loan; off deletes them, as the original", and its nine translations. The same claim is in the help of `keep_notes` in `src/recomp_rt/win/options.c`, in GLOSSARY.md, in the comment of `keep_notes.c`, and in the research note (line 40, "read from the code only"). No crash, no damaged save: a player reads something untrue. Sure for the loan I ran; for all loans, from the code below.

The run: start.sav with Shearer of Margate listed for loan (contract +0x4e, bit 2, in my own copy), the note "Centre-back" with Transfer Prospect, Approach To Loan at 100% of the wage. He joins Arsenal on loan. His Contract tab six days later:

| | Notes | "note on staff ... kept" in the log |
|---|---|---|
| option off | (Transfer Prospect) Centre-back | no |
| option on | (Transfer Prospect) Centre-back | no |

Why: a loan does not reach 0x8c97a4. When the player accepts, 0x8c2180 tests the offer's loan byte (+0x1f, 0x8c23e6) and signs the loan itself with 0x4d01e0 (0x8c2684). `finalise_transfer` 0x8c9390 has two callers, 0x8c3683 (`try_complete_offer`) and 0x8cbe56 (`process_due_future_transfers`), and none of the completed moves in my logs is a loan (all "loan 0").

So the help's "one with that reason and no text goes" is not true of a loan either, and that is good: Transfer Prospect still fits a player on loan.

A way: speak of a player you buy only ("Your notes on a player you buy; off deletes them, as the original"), in the ten languages, the help, the glossary, the comment and the note. The code can stay as it is.

### Fix agent answer

Taken: you are right, and I had claimed the loan from a wrong reading. Read again: 0x8c23e6 tests the offer's loan byte, 0x8c2684 calls
0x4d01e0, and `finalise_transfer` has only the two callers you name. Texts and comments only, no change of what the option does.

- The row now says "Your notes on a player you buy; off deletes them, as the original", in the ten languages.
- The line of What's new (`web/features.js`) had the same flaw, "when he joins your club": now "Your notes on a player stay when you
  buy him. The original deletes them. Off by default.", in the ten languages.
- The help in `options.c`, GLOSSARY.md, the comments of `keep_notes.c`, `options.c` and `settings.js`, and the research note say that a
  note on a player on loan stays either way. The options test checks the new help line.
- The name of the option stays "Keep notes when a player joins": with it on, that holds for a loan too.

**Fixed.** Read in the ten languages, the help, the glossary, the comments and the research note.

### What I ran

Native engine of this head, my own start.sav:

- `keep_notes_run.py`: all ok, and I looked at the pictures.
- A note with Transfer Prospect and no text, option on: gone after the signing, and Action offers Create Manager Note.
- A note with a one month reminder, option on: kept, reason None, date kept. Edit Manager Note opens with None chosen and Transfer Prospect grey; Confirm keeps the note. The save has it.
- That save loaded again: Delete removes the note. On another load the reminder comes on 11 August and names no reason.
- `options_box_run.py`, without root's right to write in a read-only folder: all pass. So your guess about the two "readonly" FAILs is right.
- The row "Keep notes" in the box of the game, tab Squads: there, not cut.

Browser engine of this head (JSPI, Chromium), which you had not run:

- The row is in the Transfers tab of the box. Switched on there, `settings.txt` has `keep_notes = on`.
- A player who does not have the option yet: the row is left out.
- The whole signing: his Contract tab shows "Centre-back", and the save in the page's storage has the note with no reason.
- `settings-check.mjs`: all ok.

Read: the call, the order of its arguments, the note record and the table of reasons (0x796100) at the addresses you cite.

Not checked: several managers and an online game, a transfer agreed for a later date (0x8cbe56), Asyncify, Safari, a phone. The same-save runs are the author's; I did not repeat them.
