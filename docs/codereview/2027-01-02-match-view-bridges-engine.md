# Review: claude/match-view-bridges, the engine part (the hold of a line)

Code reviewer 4, 2 January 2027. Commit `fe0fa15e` against main `024f8876`: `commentary.c`, `match_record.c`, `match_record.h`, their test and `tests/smoke/match_hold_run.py`.
The page part (`web/`) is reviewer 2's and is not judged here.

## Head `fe0fa15e`

**Ready, no finding.**

What can a player no longer see or do? In the engine, nothing. But with the 2D match on, a match lasts longer: by the README's own figures 8.8 minutes for 5.7 at Slow, 9.4 for 6.6
at Very Slow, and about twice as long at Medium. That is what the change is for, and Fast and Very Fast stay as they are. The owner should know it before it goes to everyone.

### The author's three questions

- **The release.** It writes 0 only over 15000. Between two steps nothing else can change the pause while a line is on the bar: every other write to +0x109 is in the step itself
  (0x6b5711 to 0x6b58c2) or where the match is made (0x6b44f2). The step that ends a held line also writes the new line's 0 or the game's own value, so that value is never lost.
  `held` can stay 1 for the next line when the page lets go in the very pass in which the line changes. This does nothing: the pause is 0 then, and the step reads the same at every speed.
- **The match screen goes away in the middle of a hold.** `match_hold_step` runs on while `held` is 1, so the first step back on the screen lets go. Without a step the pause runs out 15 seconds
  after the line's start, at the latest. `held` left over from a match that is gone falls at the next match's first step, whose state is 0 (0x6b447d).
- **Who else reads +0x109.** Only 0x6b5693. The other uses of that offset in the program are bytes of other records.

### Also looked at

- **Two matches in one entry list.** `held` is one for all matches: a step of match B between two steps of A would leave A's 15000 standing (shown with the unit test's memory, at most 15 seconds of waiting).
  From the code it cannot come up: the only call with a match is the match screen's own (0x71a4fd), for the screen on top, and it stays there until its match is over. The other call passes 0 (0x5d61ba),
  and the function returns at once. Not run with two managers at one computer.
- **Very Fast.** The step skips the pause there whatever it is (0x6b5686), so a hold does nothing at that speed, as the README says. At Faster and Fastest the wrap leaves the real speed in place while it
  holds, and the line's own delay (0x6d8bc7) is the same as without.
- **Online.** `can_hold` is asked at every step, so a hold ends when a network game begins. Read, and in the unit test; not run online.

### Run

All native, Charity Shield, seed 1, the test clock. Saves compared byte for byte.

| Run | Against | Result |
|---|---|---|
| Fastest, one line in six held 15 s (882 s for 107 s) | Fastest, no hold | the same save |
| Slow, asked and let go over and over as the page does (56,000 releases in the match) | Slow, no hold | the same save |
| Fastest, the same with quick and with slow changes (20,000 and more releases in the quick one) | Fastest, no hold | the same save |

The second and third are from a test build of mine, in which the native program asks and lets go by itself: the author's script holds a chosen line to its end, so it never takes the release.

- Every line held: Pause and Resume in the middle of a hold, the Commentary Speed menu opened and Fast chosen, and the tactics asked for during a hold. Pause answers at once, the tactics open at the
  next stop in play as always (later by the lines held, 23 seconds for 13 with each line at 15), and the match goes on after each.
- `match_record_test`: all ok. CI, Native and Web: green on this head.

Not run: the author's whole script (its held and plain runs at Slow are close to the ones above), the browser build, and any other match than the Charity Shield (my steps for the League Cup eve stopped before kick-off).
