# Review: claude/asking-price-happy @ 62aeac8d

23 December 2026 (UTC), by the second reviewer. The option `no_price_complaints`, off by default: a human's players no longer get upset about their asking price.

**Verdict:** ready to merge. No finding.

**Read:** the whole change; in the original the block 0x5d0e27..0x5d10e5, set_flags 0x867560, clear_flags 0x8676d0, the human-club test 0x600a50, the look at injured players 0x5cfa58..0x5cfa85, and every direct call of set_flags and clear_flags.

- Both jumps keep the original's when the option is off: the C function returns 0 before it does anything.
- The club is read from [esp+0x1c], as the original does at 0x5d0fc6, and edi holds it at both jumps, so the code from 0x5d10e5 on gets what it expects.
- Of the 26 direct calls of set_flags and the 26 of clear_flags, only 0x5d10da and 0x5d10b0 have the flag 8.

**Run:**
- The author's price_complaints_run.py: all six ok (15 upset with the option off, none with it on).
- All 43 Arsenal players unsettled at ten times their value, nine with the complaint already, 21 days: with the option off the same save, byte for byte, as a build of 93461152, which doesn't have it. 23 are upset at the end.
- The same with players of Chelsea, Leeds and Liverpool: on and off give the same save. Computer clubs are left alone (the author had not tested this).
- The same Arsenal with the option on: seven of the nine stop within three days. Robert Pires and Nwankwo Kanu keep it longer, and by day 45 nobody has it. That fits the research note: a player injured for more than 30 days is passed over.
- The browser's own rows of the Options box, built into a desktop program for this look: "No price complaints" and its note fit on the Transfers tab in the classic size.
- The words for "asking price" are those of More offer amounts in all nine languages. CI is green.

**Not run:** the browser's engine (Emscripten) build, an online game, a match.

## Small points (no answer needed)

- On the Transfers tab the On and Off of the last two rows stand further left than those of the two rows above. More offer amounts brought that; this is the second such row. Both could go into `row_weights` beside Contract back.
- settings.txt says that a player who complains already "stops within days". One with a long injury takes weeks.

## What can a player no longer see or do after it?

Nothing with the option off. With it on, only the complaint about the valuation goes, which is what it is for.

## The old code beside the new

No new part in a save: the flag is the original's own. A career played with the option on goes on in the old code, where a player may complain again.
