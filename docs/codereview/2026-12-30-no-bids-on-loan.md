# No bids for players on loan (option `no_bids_on_loan`)

Branch `claude/no-bids-on-loan`, against `origin/main` e7eb7446. Game code, full review.

## Head `e922e698`

READY, no finding. CI: Native and Web are green. Against `eb75bbc0` only the check, the notes and comments change, and an unused `#define` goes.

What can a player no longer see or do? The same as at `eb75bbc0`, with one correction: a player of your own who is out on loan was never in the list for a part exchange. The original skips a player with a loan contract at 0x47ebcc and 0x47ebd3, before it asks 0x8ce990, and 0x8c8c22 does the same for a computer club. The sentence about it under the older head below is wrong, and no text beside the option is needed.

Ran, native engine of this head: `no_bids_on_loan_run.py` with `--years`, all ok, and I looked at the pictures of the contract that is no longer protected, the raised bid and the recall. The note's new addresses 0x7a5ac6, 0x783eaf, 0x8c843b and 0x524cd2 read as it says.

Not checked: `--online` (the author ran it), Re-Negotiate, a part exchange with players in the list.

## Head `eb75bbc0`

READY, no finding. CI: Native, Web, and Vault in Firefox and WebKit are green.

What can a player no longer see or do? With the option off, which is the default: nothing. The three wrapped functions return what the original gave, and the changed jump in the dialog (0x8f10ba) acts for our reason 0x60 only. With it on, as designed: no bid for a player on loan, no buying out of a contract that is not protected while the player is on loan, and a player of your own who is out on loan is not in the list for a part exchange. That last one stands in the research note only, not in the text beside the option.

### Read in the original

- 0x8ce990 has 18 callers. Two are not in the note: 0x7ad1b4 and 0x7ad694, which look for a club for a regenerated player. The option cannot reach them: a player with a loan contract is not regenerated (0x7a5ac6 to 0x7a5af4).
- Nothing after the bid asks 0x8ce990 again, neither the answer, the contract nor the move. So bids and deals from before go on, the computer clubs' too. One exception by reading: a player on loan who is part of an exchange is not wanted any more (0x8c843b, 0x843956).
- `leaves_free` asks the same as the menu does for Approach To Sign at the end of a contract (0x87291c, 0x872a43).
- The news button that opens the bid screen again shows only while the bid is open (0x783eaf), so a running negotiation is not cut off there.
- The sentence 0xa179c8 gets its arguments in the order of the original's own use (0x7267f6).

### What I ran

Native engine of this head, my own start.sav:

- 330 days on holiday, every player on loan listed and half of their contracts ending: off, 50 bids with money by computer clubs; on, 0, and 17 contract offers. Both end well.
- Bids made with the option off, the save then played with it on: two accepted, one rejected. One accepted bid (Griffiths of QPR, on loan at Farnborough) taken to the end: contract offered, the player joins, the loan is gone.
- The refusal in the game's nine other languages: right sentence, both names, and it fits. Back returns to the profile.
- 60 days of random actions (the monkey, seed 7) with bids, answers, lists and contracts, option on: 63 offers, none with money for a player on loan, no error box.
- The row "No loan bids" in the desktop's options box fits.

JSPI engine of this head in Chromium: with the option on the bid is refused; switched off in the same game, the bid screen opens for the same player.

### Not checked

Same-save (the author ran it, with a main build as reference), an online game, the Asyncify engine, Safari, a phone. Compare Players' own bid button, a contract that is not protected, the part exchange list and a loan ended by a recall: read, not played.
