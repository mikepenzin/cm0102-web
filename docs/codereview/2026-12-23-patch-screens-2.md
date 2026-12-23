# Review: claude/patch-screens-2 @ 6ebb5a33

23 December 2026 (UTC), by the second reviewer. Two options of the game, off by default: tactics_positions ("Positions in tactics") and middle_scores ("Scores in the middle"). And a fix of this fork's own hidden attributes column: its names have room in every language.
It contains claude/patch-screens-1b 4eeabe65 and main 385e8f76. First handed in as 33cdd3a1; 6ebb5a33 adds stars of one size in the hidden column.

**Verdict:** ready to merge. C320 is small, concerns only a player who turns an option on, and can follow. No CI has run on this head (it runs for main and pull requests only), so main's runs after the merge are the first; and nobody has yet run a browser engine built from it: look at that on the preview.

**Read:** the whole diff against main; how the conflicts with 1b were solved (af8fae1e: both sides kept, batch 1's options first); 6ebb5a33. In the original: the match screens' 14 calls and the tactics screen's labels at the addresses of the note.

**Run** (native engines of 6ebb5a33 and of main 385e8f76, start.sav):
- Everything off, head against main: compare_run's tour and two game days, in classic and widescreen. The 21 pictures and both saves are equal in every byte.
- On 6ebb5a33: guest_profile_run with the host at attribute_display = hidden and more offer amounts on: PASS. hidden_stars_run: ok, 5 pixels in classic and 7 in widescreen in all four columns. hidden_names_run (ten languages): 20 ok; main's engine loses names in seven of them. tactics_positions_run: 8 ok.
  middle_scores_run: ok, the save after the match is the same with it on and off.
- The author had not seen the host's own tactics screen online. I did: positions in the Goals and Average Rating views, as alone.
- The tactics screen at half time (own team, the opponent's, Match Rating and the instructions) in both modes; the longest names; the original's comparison with stars and hidden; the squad's Attributes view with stars in widescreen (on 33cdd3a1 the first two).
- npm test: 1,302 pass, none fails. settings-check 61 ok, i18n-check 13 ok, whatsnew-check 52 ok. tests/options: ok.

**Not run:** the browser engines; a match screen online; a match in every competition; a long career.

## C320: with the two options on, classic mode leaves out the end of long names

- Where: scoreboard.c, the boxes of the two names (296 pixels wide in classic); columns.c, the names of the tactics screen in the views Goals, Form, Passing and Marking.
- What goes wrong, run in classic, the original beside it:
  - Scores in the middle, a past match: "San Jose Earthquakes" is "San Jose", "Rushden & Diamonds" is "Rushden &". The original shows the whole name, its end under the score. During a match the clubs' short names are used, so there it seldom happens.
  - Positions in tactics: "Giovanni van", "Jimmy Floyd" and "Pierre van" without their surnames. The original's views show them whole. The Condition view leaves them out already, in main and in the original's layout.
  - The Match Rating view shows "D/AM/F" for "D/AM/F LC".
- Widescreen shows all of them whole.
- Severity: P3. Off by default, and nothing is lost by turning it off. How sure: run.
- Fix: in Goals and Form the column of the value has room to give (a number of two digits). For the scores a smaller font for a name that does not fit, or the short name. If neither is worth it, one line in the note.

### Fix agent answer

Fixed in claude/patch-screens-2 48886a74 (the fix is 3277ab37; the head also has origin/main 7524670b... merged in).

- Tactics (columns.c): the weights now add up to the list's 330 classic pixels, and the value columns gave room to the names: 166 in Goals and Average Rating, 160 in Form, 118 in the instructions, 109 in Match Rating. A name that still does not fit is shortened as the comparison does it: "Giovanni Van Bronckhorst" in Goals, "G. Van Bronckhorst" in Form, "Van Bronckhorst" in Passing. With the option on this holds in Condition too, where main leaves the surname out. The positions of Match Rating have 72 pixels; "D/AM/F LC" measures 58. I did not see that view during a match again.
- Scores in the middle (scoreboard.c): a club's name takes the largest font that fits its box, from the original's 7 down to 3: "San Jose Earthquakes" 5, "Rushden & Diamonds" stays large.
- Checks: tactics_positions_run.py picks Van Bronckhorst and looks for his surname in five views: 5 fail on 38c22e3f's engine, all pass now. The choice of the font has a unit test (tests/compare). A past match with such a club could not be reached from start.sav or the September save, so those names were seen on screen by a temporary build that wrote them into the boxes; it is not in the branch.
- middle_scores_run.py now allows a difference in LAYOUT_PARTS, as tactics_positions_run.py does. In widescreen transfer.dat differed in three saves of ten, one of them with the option off in the build before this fix. All other parts were equal every time.

## Small points (no answer needed)

- Stars together with the hidden attributes column were of two sizes and hard to read in 33cdd3a1. Fixed in 6ebb5a33 before this was written; looked at in both modes.
- French "Apport au collectif" is still "Apport au" in the hidden column's page. The note says that English looks the same but for the places; it also gains "Right Only", which was "Right".

## What was asked

- Off, exactly as before: yes, every byte of the pictures and saves compared.
- A career already started, old saves: both options only draw. The save after a match is the same.
- Online: both act on the host's own screens only; a guest has the original's screen. More offer amounts follows the host for everybody.
- The original at the addresses: as the note says.

## What can a player no longer see or do after it?

With everything off: nothing. With the options on: C320, in classic.

## The old code beside the new

An older engine passes over a line of settings.txt that it does not know, and nothing is written into a save.
One small loss, on the preview only, and the same for every new option so far: the game's options are kept in the account, which the live site and the preview share. The live server's present code keeps only the options that it knows (gameoptions.js `cleanOptions`, cloud.mjs:762). So when a player turns on one of these
two, or one of batch 1's four, on the preview and then changes any option on the live site, the new ones go from the account and are off again on the preview. It ends when the live site gets this code. No change is needed; the owner should know it while trying them.
