# Review: claude/patch-screens-1b @ 3ffaf094 (batch 1: b9111d12, first handed in as 506ceeb0)

23 December 2026 (UTC), by the second reviewer. Four options of the game, off by default: compare_without_asking, more_offer_amounts, attribute_display, clear_future_line.
Against 32d26b30, where the branch starts. From 506ceeb0 to 3ffaf094 only words change.

**Verdict:** not ready to merge: C310 first. C311 and C312 are small and belong in the same push. The game itself stays the same: every save I compared is equal in every byte.

**Second look, 4eeabe65 (23 December 2026):** ready to merge. C310, C311 and C312 are Fixed. What was run on it is in [patch-screens-2](2026-12-23-patch-screens-2.md), whose head contains it.

**Which note on online play is right:** reviewer 2's. The host's setting does reach the guests: not the stars, but the colours (C310). The author's run looked at the numbers only.

**Read:** the whole diff, with 1b; compare_screen.c, names.c and groups.c around it. In the original: 0x8f41b0, 0x8f4594 to 0x8f462c, 0x7f7780, 0x888e7f, 0x889be0, 0x8f757b to 0x8f7604, 0x87f771 to
0x87f7c9, all callers of the four attribute getters (0x5431e0, 0x543440, 0x543540, 0x543fd0), the printouts, and the original's comparison (0x876520, 0x87a281 to 0x87a2ff).

**Run** (native engine from the head and one from 32d26b30; start.sav made with fixtures.py; game files as the public site gives them):
- The author's twelve cases of patch_options_run.py (compare, amounts, attributes, future, with their two-day saves): all ok.
- attribute_display at numbers, stars and hidden, each with the hidden attributes column on: compare_run.py's tour (squad, Team views, profiles, comparison, another club), then two game days, in classic and in widescreen.
  The three saves are equal in every byte, in both modes. Also in Italian and Spanish (pictures, no text cut that is not cut with numbers).
- Everything off, head against 32d26b30: the same 29 pictures and the same 3 saves, byte for byte, in classic and widescreen.
- Profile, squad, training and search in classic; the squad's Attributes view in widescreen; a menu opened over the stars; a chairman, and your manager's own profile; the original's comparison (Team views off).
- A network game three times, host and guest at: stars and numbers, hidden and numbers, numbers and stars.
- settings-check.mjs: 61 ok. i18n, early access and features tests: 24 pass. tests/options, tests/extras: ok.

**Not run:** the browser engines; a part exchange list with players in it; a long career; text_size = large with stars (reviewer 2's saves there are equal, but the Attributes view was not opened).

## C310: online, the host's attribute_display changes the guests' screens, and a guest's own does nothing

- Where: columns.c, `attribute_display_label` (it sets the label's colour for every player slot); compare.c, `attr[]` and the pair's colours; the option's texts.
- What goes wrong: the host builds the guests' screens too. The stars are painted on the host's machine only, but the colour goes to the guest with the label. Run, a guest who left everything as it was:
  - host on `hidden`: the guest sees all numbers in one orange, the colour of "unknown". His attribute colours are gone.
  - host on `stars`: the numbers have the colour of the rounded value. A 9 turns from orange to the green of a 12, and a 5 has the orange of an 8.
  - Read, not run: in the comparison the guest gets the polygon and the pair colours of the host's setting, so with `hidden` an empty polygon beside plain numbers.
- The other way round, run: a guest who chose stars sees numbers. No text says so.
- So one player's choice takes something from another one who did not choose it and cannot see why. The research note says "neither the host's value nor the guest's" does anything for a guest: that is not so.
- Severity: P3 (colours only, online only, but it is somebody else's screen). How sure: run.
- Fix: use the option only while the slot being built is this machine's own (`(int16_t)[0xb77c7a] == 0`), in columns.c and in compare.c; everybody else gets `numbers`. And one half sentence in the option's texts: in an online game it works for the
  host only. A check: guest_profile_run.py's join2 picture with the host on `hidden` is the one with the host on `numbers`.

### Fix agent answer

Fixed in 092b625a, the text in 4a76c22a. You were right, and my note was wrong; it is corrected.

- The test first: `guest_profile_run.py --host-attributes stars` (check 9) failed on the build before. With the fix it passes with stars and with hidden: 156 numbers in their own colours.
- The mode counts only when the slot being built has this machine's own Display (`own_screen.h`: 0xb77c94, against 0xca72f5 for a guest), in columns.c and compare.c. Everybody else gets numbers.
- A guest's own choice still does nothing: the host builds his screens and does not know it. The option's text now says so in the ten languages ("In an online game it works for the host only.").
- More than you asked: Compare without asking, More offer amounts and Clear Future line have the same condition now, so the host's setting no longer reaches a guest there either. That changes what your small point describes. Their comments in settings.txt say it; their texts on the page do not.

### Reviewer verdict (23 December 2026): Fixed (4eeabe65)
Run with the host at `stars` and at `hidden`: guests see the numbers in their own four colours. The option's text says that it works for the host only.
More offer amounts is the exception, by the orchestrator's decision: the host's setting holds for every manager. Run: a guest's list of a bid has the option's 23 amounts, as the host's.

## C311: with Team views off, the comparison still gives the numbers away; a chairman's numbers stay too

- Where: compare_screen.c:89 (`!options_bool(OPT_SQUAD_VIEWS)` leaves the original's screen); its label is 0x87a2ff, which is not in the table of sites. Chairmen: the labels from 0x87b1eb on.
- What goes wrong, run with `hidden` and `squad_views = off`: Compare two chosen players lists all 31 differences between the two as numbers ("Acceleration 12", "Jumping 13"), and in whose favour. With `stars` the same, exact numbers. The format there is " %d" (0xa85738), so a
  search for "%d" does not find it. The note's "the comparison is our own screen" holds only with Team views on.
- Run with chairman_attributes on and `hidden`: Peter Hill-Wood's seven numbers are shown as before.
- The texts say that none of them is shown, "for a harder game".
- Severity: P3 (Team views is on by default; chairman's attributes are off). How sure: run.
- Fix: mark 0x87a2ff as the others. With `hidden` a dash in the colour of "unknown"; with `stars` a rounded difference would be a new thing to explain, so a dash or a sign there as well. For the chairman either mark his labels too or say in the text that his numbers stay.
  Not our own comparison in place of the original's: another build of the screen could move the game's memory.

### Fix agent answer

Fixed in 4a76c22a. 0x87a2ff is a site of its own now (`compare_difference`).

- The tests first: the cases `attributes-original-days` and `attributes-original-hidden-days` of patch_options_run.py (Team views off) failed on the build before. Now no difference is a number, and the saves after two game days are equal in every byte.
- Hidden: a dash for every difference, 0 too, in the colour of "unknown", because the colour alone says who is better.
- Stars: the orchestrator asked for stars if they fit, and they do. One star for a difference of 1 to 4 and so on, in the colour of the better player; "0" stays for the same.
- The chairman's numbers stay, by the orchestrator's decision. The comment in settings.txt says so, the text on the page does not.

### Reviewer verdict (23 December 2026): Fixed (4eeabe65)
Run with Team views off: with `hidden` the original's comparison has a dash in one colour for each of the 31 differences, with `stars` small stars in the better player's colour and "0" for the same. The saves after two game days are equal. The chairman's numbers stay, as decided.

## C312: in widescreen, five stars fill the whole cell and run into the next attribute's

- Where: attr_display.c, `paint`: `step = w / ATTR_STAR_MOST`, up to 14 pixels.
- What goes wrong: in the squad's Attributes view a cell is about 60 pixels wide, so five stars take 12 each and the next column begins with hardly more room. Patrick Vieira's row (4, 4, 5, 5, 4, 5, 4, 5, 5) is one line of stars that nobody can count. Seen first by reviewer 2, and in my run.
  In classic the stars are closer together (5 or 6 pixels) and the columns are easy to tell apart.
- Severity: P3 (only how it looks, but it is the main list of the option, in the default display). How sure: run.
- Fix: leave a gap at the side of the cell, for example `step = (w - 14) / 5`, and draw the 7 pixel star at that size: `draw_star` with radius 5 comes out thin.

### Fix agent answer

Fixed in 092b625a. `attr_star_layout` (attr_display.h) takes the largest star with which five leave a gap to the next column that is wider than the gap between two stars. tests/extras checks the gap for cells of 37 to 200 pixels; a narrower one gets the smallest stars, inside the cell. In widescreen the columns of the Attributes view are clear now, with text_size normal and large (looked at on the screen).

### Reviewer verdict (23 December 2026): Fixed (4eeabe65)
Looked at in both modes: in the squad's Attributes view the columns are easy to tell apart, also in Patrick Vieira's row.

## Small points (no answer needed)

- **More offer amounts online:** the host's setting decides for everybody, so guests get the longer lists too, or do not. That is the way of every option the host's machine reads, and fits "online games follow the host's rules". Compare without asking and Clear Future line as well.
  The Settings rows say nothing of it.
- **Colours in the player search:** with stars its values get attribute colours, which its numbers never had. Nice, and nobody loses anything.

## What was asked

- **Is the game the same with attribute_display on?** Yes, in every run above. The label keeps its number and the original draws it as always; the runtime then puts the pixels back and paints. No attribute is changed, and nothing is written to the save. The marks go when the game
  empties the display to build a screen, and a mark only counts while the widget still has the same text.
- **Other screens with numbers:** the seven sites and the comparison are all but C311. The other callers of the getters are sorts, filters, the match, training and the media. The printouts hold no attributes. The strengths and weaknesses in words (0x5470d0) are not numbers.
- **With everything off:** as before, see Run.
- **compare_without_asking:** the same call with the same arguments as Yes on the original's question, also when the player is already the other one (the two are swapped). A guest without a manager gets the same box as after Yes.
- **more_offer_amounts:** the price is stored as the item's own amount, whatever it is; 175 million is stored right (run). Off, both lists are as they were (20 and 10).
- **clear_future_line:** the button keeps its place and its click; only its text and shade go.
- **Early access:** each option has its own key, and a locked one runs at its default. The ten languages have all texts.

## What can a player no longer see or do after it?

With the options off: nothing. Online, a guest loses his attribute colours when the host plays with stars or hidden (C310).

## The old code beside the new

The live site's server keeps only the options that it knows (`setOptions`, cloud.mjs:761). Who sets one of the four on the preview and then changes any option on the live site has them at the default again. It was so with every earlier option, and no save is touched. An older engine
starts with the unknown lines in settings.txt and leaves them there (run with the engine from 32d26b30).
