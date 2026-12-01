# Attributes above 20 (option `uncapped_attributes`)

A player asked for the old "Uncap 20s" patch of Nick's CM0102 Patcher: a player's profile showing an attribute's
value before the game's cap of 20 (Kohler's Marking 25, for example), and, his wish, those values in their own
colour. Mike decided (1 December 2026) to build it as an option of the game's options box, off by default. It is an
exception to the rule of the add-option skill that no option shows a value the original hides: the value above 20
comes from the player's current ability, which the original keeps hidden. The option's line in settings.txt says so.

## How the original works out an attribute

- `staff_compute_player_attribute` 0x543540, cdecl (staff, player, attribute 1 to 31): a 31-way jump table
  (0x5435b7, table 0x543a94). An attribute the game stores as 1 to 20 is returned as stored (for example
  `mov al, [eax+0x1b]` at 0x5435be). A relative one is worked out from the stored byte and the current ability
  `[player+0x5]`: x = (ability + 2 * stored) * 0.05 + 10 (0x5435c8..0x5435ea), then (0.1 x^2 + x) / 3 + 0.5
  (0x5435f0..0x543604), cut to 1 to 20 against the doubles 1.0 at 0x967890 and 20.0 at 0x968ea8
  (0x54360a..0x543649), then __ftol 0x945640. The other relative cases (0x54366f..0x5436c2 and on) jump to the same
  cut. `player_attribute_rating` 0x544380 has the same formula and cut (0x544384..0x5443fc).
- `staff_get_player_attribute_for_viewer` 0x543440 gives 0xf9 for a value the fog of war hides, else calls 0x543540
  (0x54348c, 0x5434b0): a value above 20 passes through it unchanged.
- The translated code reads the double at 0x968ea8 from memory at each use (`rdf64(M, 0x968ea8)` in the generated
  C of 0x543540), and 34 instructions of the game read it.

## The player profile

`staff_screens_draw_profile_tab` 0x87a510 fills a table of cells (0xddf5d4, 0x65 bytes a cell) for attributes 1 to
31 (0x87a72f..0x87a776): with the byte [0x9cc270] (fog of war) on, from 0x543440 at 0x87a754, else from 0x543540 at
0x87a764. The label loop prints a value cell with "%d" (format 0x98806c, 0x87abde) in yellow, created at 0x87ac15
(call site `profile_value`, columns.c).

## The change (src/recomp_rt/win/uncap.c)

For the two calls at 0x87a754 and 0x87a764 only (call sites `profile_attr_viewer`, `profile_attr`), with the option
on, the runtime puts 99.0 in place of the 20.0 at 0x968ea8 and puts 20.0 back before the call returns. The
original's own code then gives the value before the cap, the cell holds it (a byte: values reach the mid 20s) and
the profile prints it. Every other reader of 0x968ea8, the match engine and training among them, sees 20.0. The
label of a value above 20 gets light blue (columns.c COLOUR_ABOVE, RGB565 0x5D7F), whatever the green/red scheme.

## Checks

- tests/options: the default off and the line in settings.txt.
- tests/smoke/uncap_run.py: Erling Haaland's profile in prematch.sav (2025/26 database). Off: 29 values, none above
  20. On: Finishing 24, Heading 22, Off the Ball 24, in blue; every other value as off.
- Same save: prematch.sav, Haaland's profile opened, two game days, saved: the saves with the option on and off are
  the same byte for byte (49,080,659 bytes). The runs uncap-on and uncap-off are in SAME_SAVE_RUNS and MATCH_RUNS
  of tests/smoke/smoke_run.py.

## Not covered

The squad list's Attributes view (0x456900), the player search lists and a non-player's profile keep the cap; each
reads its values through other calls.
