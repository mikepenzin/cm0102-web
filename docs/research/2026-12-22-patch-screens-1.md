# Four screen patches as options: compare_without_asking, more_offer_amounts, attribute_display, clear_future_line

Asked by the owner on 22 December 2026 ("Implement all patches features we have in list": docs/features/patcher/README.md,
its section "A screen only"). Nick's CM0102Patcher has no licence file; nothing of it is copied, and its repository was not
read for this work: the folders in docs/features/patcher/ give the places its patches change, and the rest is from the
original's code at the addresses below. Each option is off by default (`attribute_display = numbers`), and off the game is
as before. New option ids stand after the last ordinary one, before the rule options.

## compare_without_asking (no-comparison-question): compare_ask.c

- Set as 1st player in comparison and Set as 2nd are the items 0x2f and 0x30 of a profile's Action menu. The profile's
  input calls 0x8f41b0 for them (cdecl: the address of the staff record, 1, and 1 or 2) at 0x888e7f and 0x888ecc, then gives -4
  (0x889be0), as after any item that opens a screen.
- 0x8f41b0 pushes a screen (0x7fe600; build 0x8f4210, input 0x8f44d0) and stores the staff id, and 1 for the 1st player or
  0, in its slots 0 and 1 (0x8f41ce..0x8f41fc).
- Yes there (item 1 for the 1st, 0xa for the 2nd, 0x8f4594 and 0x8f4606) calls 0x7f7780 (thiscall on [0xb74448]: staff
  record, 0 = the human manager playing now, 1 or 2; `ret 0xc`). It writes the player to +0x68 or +0xa8 of the manager's place, or
  swaps the two when he is the other one already (0x7f7837..0x7f7869). The input then gives -9.
- The option makes that one call in the wrap of 0x8f41b0 and pushes nothing. -4 with no new screen builds the profile
  again: seen in the run.

## more_offer_amounts (more-offer-amounts): bid_list.c

- The bid's lists have ten amounts more than the original for everyone since 0.8.0 (20, up to 100 million). The option
  adds 125, 150 and 175 million, the patch's top.
- The patch also changes the Asking Price list of Set Staff Transfer Status (build 0x8f6a10), which 0.8.0 left at the
  original's ten: the same loop (0x8f757b..0x8f7604, item made at 0x8f75fa with the id 0xb and the amount as its data).
  With the option it gets the bid's 23.
- The input 0x8f7640 stores the data of the item 0xb as the price whatever it is (0x8f780d..0x8f785e). Its + button is grey
  from 30 million on (0x8f7b92), so a higher price is only reached from the list; - still works.
- The profile's Transfer tab shows an asking price as the Value, as the original does for any price you set.
- 23 rows of 21 pixels are 483: they fit the 600 of the classic screen. With inflation on, the amounts grow as the others of
  these lists (inflation.c, by the return addresses 0x8ec2cc and 0x8f758c, and `infl_list_amount` for added ones).
- The release clause has a list of its own (0x4dfd9a). The patch leaves it, and so does the option.

This option can change what happens in a game, by the player's own choice only: a price above 30 million was not possible
before. Nobody else's list or price changes.

## attribute_display (attributes-as-stars and blind-mode): columns.c, attr_display.c, compare.c

One choice for the player, so one option: `numbers`, `stars` or `hidden`.

Where the original writes an attribute's number, each with "%d" (0x98806c) and the label create 0x804100:

| Screen | Label | Site name |
|---|---|---|
| player profile | 0x87ac15 (format pushed at 0x87abe2) | profile_value |
| a manager's, coach's or other non-player's profile | 0x87afc9 | staff_value |
| squad list, Attributes view | 0x45c7ca | squad_attribute |
| squad numbers screen | 0x47a55c | numbers_attribute |
| part exchange list | 0x480e53 | exchange_attribute |
| player search, Attributes view | 0x80e0fe | search_attribute |
| training, Attributes view | 0x8b81ba | training_attribute |

With Team views on, the comparison is our own screen (compare.c). A label whose text is not a number
("90%", "Right", "-") stays as it is.

- **Why the original patch could crash.** It writes its code over 0x40282d..0x402892, inside `0x4027d0`
  (AfricanNations::set_predicted_positions), which is live: those bytes are its error exits (a null table, 0x4027e2, whose
  path jumps to 0x40285b, and a failed allocation, 0x40282b). A game that takes one of them runs the patch's star code in
  the middle. It also changes one format of the profile only, so whether another screen's cell is wide enough was never
  looked at. Ours has no code in the game's image.
- **The same game.** The first version wrote "***" into the label. The save after two days then differed, and with
  other digits too, but not with another colour. It differed in `fifa_rankings.dat`, `national_teams.dat` and
  `transfer.dat` only: three of the five parts that depend on where the game's memory blocks sit (`LAYOUT_PARTS`,
  smoke_run.py; docs/research/2026-10-15-attribute-groups.md), so no decision of the game was seen to change. The cause is
  the text engine, which loads the picture of a character into the game's heap when a screen first draws it (allocations
  from 0x5b1c57 and 0x5b1eee, called from 0x5e5b62: the only ones that differed in a log of the heap). The label now keeps
  its number, the original draws it, and the runtime puts back the pixels under it and paints the stars
  (attr_display.c), so the saves are equal in every byte.
- **Stars.** 1 to 4 one star, 5 to 8 two, 9 to 12 three, 13 to 16 four, 17 and up five (`attr_stars`; values above 20
  too). The colour is the one of the highest value with as many stars, so it tells no more than the stars. The comparison's
  colours, polygon and table use the same rounded value.
- **Hidden.** "-" in the colour of the game's own "-" for an attribute you do not know (0x87aba3). In the comparison an
  attribute counts as unknown, so the polygon is empty. On the training screen the colour still says whether an attribute went
  up or down, which is not its value.
- **Not changed.** Sorting and the search filters by an attribute still work, so their order says something. Star players,
  Best XI and squad depth still use the attributes that you may see. Squad Hub, on the page, shows numbers.

## clear_future_line (future-line-transparent): future_line.c

- A player's Transfer tab (0x87dd80) lists his thoughts. A line about another player ("Thinks Patrick Vieira is an
  essential squad member") is drawn twice at one place: a link button (0x8040a0 at 0x87f799, style 2, id 0x7d7, data the
  other player) and the text box that every other line is (0x804160 at 0x87f7c9). Style 2 shades the picture behind it, so
  that line has a darker band, and its letters look bold.
- Still so in the Bosman Edition, with `clickable_names` on (seen in a run: Oleg Luzhny, Matthew Upson and Moritz Volz of
  Arsenal in a new 2001/02 game).
- With the option the button gets no text and no shade (style 0), and the text box draws the line. The game does the same
  with the buttons on the names in the news (0x4aeaf0). The click still goes to the button, and a long text still wraps.

## The other patches of the section

- **highlight-good-players**: already there for everyone. search_marks.c marks the names of the player search from the
  best rating of `picker_best_rating`, which uses the attributes the player may see: 15 and up brighter, 8 and under grey,
  whenever `attribute_colours` is not off.
- **bigger-fonts**: already there as `text_size = large` (every font a fifth bigger) and `side_bar_text`, widescreen only.
  The classic screen's cells have no room for it.
- **first-name-only**: already there for everyone since 0.8.0 (first_name.c).
- **page-down-key**: left. The game's window (0x68d630, key table 0x68db78) already scrolls a page with Page Up and Page
  Down (0x68d68a and 0x68d6a5, to 0x803390 and 0x5621f0). The places the patch changes are that call and 0x7fd5e0, whose
  answer -7 is Continue Game. So it probably makes Page Down continue the game when there is nothing to scroll. That is
  worked out from the addresses, not from the patch's bytes. Space to continue (`space_to_continue`) already does it.
- **position-in-tactics-view, scoreboard-look, hidden-attributes-italian**: the next batch.

## Checks

`tests/smoke/patch_options_run.py --cases compare,amounts,attributes,future` (each option's screens, off and on, and the
same save after two game days), `tests/options`, `tests/extras`, the on and off runs of `tests/smoke/smoke_run.py`, and
`web/test/settings-check.mjs`.

## Checked after the hand-over (23 December 2026)

- **A match.** From start.sav to the match of 24.7.01, played with Kick Off and saved the day after: the save is the same
  byte for byte with each of the four options on (attributes as stars and as hidden), and in a second run with none.
  prematch.sav is not in the cloud session, so smoke_run.py --match itself was not run.
- **Online: a defect, found by the review.** The host builds the screens of its guests, so a host on stars or hidden changed
  them: the numbers stayed (the stars are painted on the host's own screen only), but in the colours of the stars, or all
  in the orange of an unknown attribute, and the comparison's drawing too. Now the three options about looks and questions act on a screen of this
  computer only (own_screen.h: the slot's Display is 0xb77c94, or 0xca72f5 for a guest), so a guest gets the original's
  screen: never the host's choice, and not its own either, because its computer only draws what the host sends.
  `guest_profile_run.py --host-attributes stars` fails on the build before (check 9) and passes now, as does `hidden`.
- **Online, more_offer_amounts follows the host** for every manager: it is what a manager can do, so nobody has a longer list than
  another. `guest_profile_run.py --host-amounts` opens a guest's bid (check 10).
- **The original's comparison** (Team views off, the build 0x876520) showed its differences as numbers, also from the review.
  They are the label 0x87a2ff (" %d", 0x87a281 to 0x87a2f8), now a site of its own, `compare_difference`. Stars: one for a
  difference of 1 to 4 and so on, in the colour of the better player as before, and "0" for the same. Hidden: "-" in the
  colour of an unknown attribute, because the colour alone says who is better. The other texts of the same call ("B ~ R",
  "0 - 0", a masked "-") stay. `patch_options_run.py --cases =attributes-original-days,=attributes-original-hidden-days`
  opens it, reads the labels, and compares the saves after two game days.
- **A chairman's seven numbers** stay with stars and hidden: chairman_attributes is a choice of its own.
- **Five stars in a list** left no gap to the next column in widescreen, also from the review. The size of a star now comes from
  `attr_star_layout` (attr_display.h, tested in tests/extras): the largest with which five stars leave a clear gap.
- **Widescreen.** The profile and the comparison with stars, and the bid's list to £175M, which ends 10 pixels above the
  bottom of the screen.
- **Squad numbers**, stars and hidden: every attribute of the Physical view. **Part exchange**: not seen with players in it.
  Nine clubs of start.sav answered that they are not interested, so the list stayed empty.
