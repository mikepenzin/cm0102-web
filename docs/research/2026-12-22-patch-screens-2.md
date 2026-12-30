# Patch list, screens, second part: positions in tactics, scores in the middle, the hidden attributes' names

22 December 2026. From the list in docs/features/patcher/README.md (the owner: "Implement all patches features we have in
list"). Nothing of the patcher is copied; its folders name the addresses it changes, and the code at each was read here in
the clean 3.9.68.

## Positions in tactics (`tactics_positions`, off by default)

The tactics screen 0x899ea0 (`tactics_screen_build`) draws the player list of its View menu (node slot 10, kept at
[esp+0x1b], 0x89a054) in an area of 9 columns: at 0x89c93c, or with a heading row at 0x89c894.

- View 1, Position(s): the text of 0x53ee50 (call 0x89d02c) in column 6.
- View 2, Condition, and in widescreen 6, Match Rating (in a match): `match_columns` adds the positions
  (docs/research/2026-10-16-foreign-and-tactics-positions.md).
- Views 3 to 5, Goals, Form and Average Rating: one label in column 6 (0x89d0b8..0x89d1ce), which takes the width of
  columns 7 and 8 too (0x89c7fb).
- Views 7 and up, the instructions (Passing to Marking): a heading (0x89c903) and buttons (0x8040a0, for example
  0x89d279) in column 5, which takes the width of columns 6 to 8 (0x89c7d5).

So the positions were missing in Goals, Form, Average Rating, the 13 instructions, and in classic mode in Match Rating.
With the option on the runtime (columns.c, `tactics_other_view`) gives those lists 10 columns and puts the positions before
the value, in the way and the colours of the Condition view. The list is 330 classic pixels wide and the weights
add up to that: names have 166 in Goals and Average Rating, 160 in Form, 126 in the instructions and 120 in Match Rating;
the longest names measure 154, the widest usual positions ("DM/AM RLC") 67. A name that does not fit is shortened as the
comparison does it ("Van Bronckhorst"), in Condition too: the text engine leaves out the words that do not fit (0x5e5ad0
measures), and "Giovanni Van" was what classic mode showed (review C320). Every row is caught at its name (0x89e3eb, as foreign.c does), because the status
call that the older columns use runs in views 2 and 6 only. Condition has the positions with `match_columns` off too.

**The same game.** More labels on a screen move the game's memory blocks. After the same clicks and two days the saves with
the option off and on differ in parts of `LAYOUT_PARTS` only (smoke_run.py), which is what `match_columns` does on this
same screen (same_save_views.py tactics) and is accepted there; on and on again give the same save. With the widths of C320
match_stats_matches.tmp differs too, in 4,662 of 34.5 million bytes, all in places of a
match's record that 0x729ff0, which fills it, leaves as they were (review C322 lists them); they kept a piece of the
background picture. The check allows those places only.

## Scores in the middle (`middle_scores`, off by default)

The original patch changes 79 bytes in the match screen 0x718e90 and in a past match's screen 0x71b630, among them the
place of the four boxes at the top. **Its picture is on a forum that this session could not open (403), so its look has not
been seen, and ours is our own**: the places it changes (the right end of the home name, the left end of the away name, the
x of both scores) suggest the scores in the middle, which is what we built.

Each screen makes its top of 0x803fd0 (box: x1, y1, x2, y2, style, colour, text flags, font, text colour, text) and
0x804030 (the link over a name):

| Box | Match | Past match | Original | With the option |
|---|---|---|---|---|
| home name | 0x7190df, link 0x719106 | 0x71b969, 0x71b98e | 100,10 to 444,70, left | 100,10 to 396,70, centred |
| home score | 0x719170 | 0x71b9f9 | 399,15 to 439,65 | 398,10 to 444,70 |
| away score | 0x7192b4 | 0x71baf1 | 745,15 to 785,65 | 446,10 to 492,70 |
| away name | 0x71921e, link 0x719248 | 0x71ba5c, 0x71ba84 | 446,10 to 790,70, left | 494,10 to 790,70, centred |
| aggregate | 0x719329 | 0x71bb3c | 451,55 to 740,65 | 499,55 to 785,65 |

The names have as much room as beside the original's score boxes. A past match writes the clubs' long names; in the original
the end of "San Jose Earthquakes" (328 classic pixels in font 7) goes on under the score. Here it takes the largest font that
fits, 5 for that name (review C320). The runtime (scoreboard.c) changes the places and that font at these
14 calls and nothing else, so the boxes keep their order and texts, and the save after a match is the same byte for
byte. Colours are the original's.

## The hidden attributes' names (a fix of our own option, no new option)

The patcher has two forms of its hidden attributes column, one with tighter spacing for Italian. Our column's own names are
English in every language, so they are never cut; but its fourth column took the room of the other three. The area's
weights (0x87a536..0x87a54f, set by `rt_hidden_columns`) gave every name 3 parts and every value 2, and the text engine
leaves out a word that does not fit. With `hidden_attributes` on in the browser, all nine languages other than English
lost names (seen in classic mode): German had no "Beschleunigung", "Entscheidungen" or "Standardsituationen" at all, Italian no
"Determinazione", French "Apport au" for "Apport au collectif"; and "Solo" for "Solo Destro" in Preferred Foot.

A value is a number of two digits except in the 3rd column, so the names now get the room. English looks the same but for
the places. Dutch "Uithoudingsvermogen" stays away, but the
original does not draw it either, with three columns. `tests/smoke/hidden_names_run.py` looks for a value without a name.

With `attribute_display = stars` the cells of the four columns got stars of different sizes (from the review). They are 47, 47,
147 and 60 pixels wide in widescreen, 29, 29, 91 and 38 in classic. Now all four take what the narrowest allows: 7 pixels in
widescreen, 5 in classic (columns.c, `attr_star_layout`). `tests/smoke/hidden_stars_run.py` measures them.

## Online

The host builds the screens of its guests. Both options act on a screen of this computer only (own_screen.h), so a guest
gets the original's screen, whatever the host chose; the guest's own choice does nothing either.
Seen in a network game with both options on for the host, and tactics_positions on for the guest too: the guest's Goals view
of the tactics screen has no positions. Not seen online: a match screen, and the host's own tactics screen.

## Checks

- `tests/smoke/tactics_positions_run.py` (start.sav): five views, off and on, and the saves.
- `tests/smoke/middle_scores_run.py` (start.sav, to the match of 24.7.01 and through it): before kick off, full time and Last Match, off
  and on, and the saves.
- `tests/smoke/hidden_names_run.py` (start.sav): two profiles in ten languages.
- `tests/options`, the on and off runs of `tests/smoke/smoke_run.py`, `web/test/settings-check.mjs`.

Looked at by hand (start.sav): the tactics screen during a match (the positions stand beside Match Rating); the second leg
of a Champions Cup tie, whose "Agg 0-1" stays under the away name, clear of the scores; the profile with the hidden
column in widescreen, English and German; the past match in classic.

One of six classic runs of middle_scores_run.py saved another transfer.dat, a part that depends on the memory layout
(LAYOUT_PARTS): a run with the option off, on a busy machine. The other five saves, two off and three on, are equal.
In widescreen it came three times in ten, once with the option off in the build before C320. The check allows those parts.
