# The hidden attributes column (option hidden_attributes)

Asked by a player (December 2026): the Show Hidden Attributes patch of Nick's CM0102 Patcher ("addadditionalcolumns",
`Patcher.cs` in github.com/nckstwrt/CM0102Patcher), which adds a 4th column to the player profile with attributes the
original does not show. Off by default. An exception to the rule that no option shows a hidden value (Mike, 3 December
2026); the settings line says so. Code: src/recomp_rt/win/groups.c, tools/recomp/hidden_attributes.py.

## What the patch does

All in the profile build 0x87a510 (staff_screens_draw_profile_tab), file offsets + 0x400000:

| Address | Original | Patch | Role |
|---|---|---|---|
| 0x87a536..0x87a54f | bytes [esp+0x4c..0x51] = 3, 2, 3, 2, 3, 2 | two dword stores: 3, 2 four times ([esp+0x4c..0x53]) | a pair of area bytes for each column |
| 0x87a6ee | push 6 | push 8 | the area's grid columns (a name and a value column each), passed to 0x55fba0 at 0x87a705 |
| 0x87a805 | mov word [esp+0x24], dx | mov dword [esp+0x24], edx | clears the cell counts of the columns ([esp+0x1c..] after add esp, 8) |
| 0x87a81e | mov edi, 0x24 | mov edi, 0x30 | the cells shared out over the columns (36, 48) |
| 0x87a834 | cmp eax, 2 | cmp eax, 3 | the round of the counts over the columns |
| 0x87a86a | jne 0x87a9ce | jmp 0xde7000 (code added to the file) | the cell's name and value: cells 0x24..0x2e from the code below |
| 0x87a8a4 | push 0x22e | push 0x1be | a width of the cell area |
| 0x87ac98 | cmp ebx, 5 | cmp ebx, 7 | the last value column (ebx 1, 3, 5, 7) |
| 0x87acb5 | cmp eax, 0x24 | cmp eax, 0x2f | the end of the cell loop |
| 0x87acc6 | cmp ebp, 6 | cmp eax, 0x2e | the end of the name columns (ebp 0, 2, 4, 6) |
| 0x87ad37 | cmp ebx, 6 | cmp ebx, 8 | the blank rows' loop |

The added code at 0xde7000 picks, for the cell index [esp+0x3c] 0x24..0x2e, a label (strings at 0xde8000..) and a
byte: Adaptability staff +0x56, Big Matches player +0x2c, Consistency +0x21, Corners +0x22, Dirtiness +0x25, Fitness
+0x34, Injury Prone +0x2d, Loyalty staff +0x59, One on Ones +0x35 (through player_attribute_rating_with_scaled_ability
0x5442f0 when the goalkeeper rating +0x0f is under 14, else player_attribute_rating 0x544380), Penalties +0x38 (through
0x544380), Versatility +0x42; cell 0x2f is blank.

## What the runtime does

Not the added code: the profile already draws from a table of the runtime when the attribute groups are on (groups.c,
attribute_groups.py: rt_groups_cells at 0x87a81e, rt_groups_table at 0x87a85b, rt_groups_count at 0x87acb5). With
hidden_attributes on, that table has a 4th column:

- with the groups: the three group columns (13 rows each), then a heading "Hidden", the eleven attributes, a blank
  cell: 52 cells;
- without them: the game's 36 cells as the original lays them out, then the eleven and a blank: 48 cells.

The layout changes of the table above (all but 0x87a81e, 0x87a86a and 0x87acb5, which the groups' values already
cover) become run-time values: rt_hidden_active() is on for a build that started with the option on
(rt_hidden_columns at 0x87a54f, which also writes the 4th pair 3, 2 at [esp+0x52..0x53]). 0x87acc6 compares ebp with 8,
the end of four name columns, where the patch compares the cell index.

Each hidden cell gets its value as the groups' goalkeeper cells do: 0xf9 (shown masked) when the viewer does not know
the player's hidden attributes (staff_is_player_attribute_visible 0x543280 with the number 33), else the byte, or the
rating of the two stored relative to ability (as Squad Hub, web/savedit.js ATTRIBUTES). Labels: Squad Hub's names,
except Big Matches and Injury Prone (the patch's), as Important Matches and Injury Proneness do not fit a column of four.

## Seen

prematch.sav, Erling Haaland: classic with the groups (default), classic without, widescreen; a 4th column with
Adaptability 18, Consistency 20, Corners 1, Dirtiness 8, Big Matches 20, Injury Prone 6, Loyalty 20, Natural Fitness
19, One On Ones 7, Penalties 20, Versatility 2. The other columns as with the option off.

## The game plays the same

- The same-save runs hidden-on and hidden-off (smoke_run.py) equal normal: the option changes nothing while no profile
  is drawn.
- A profile drawn with more cells changes the game after it, whatever is in the cells: Haaland's profile with the
  option on (even with an empty 4th column) and off give different saves after two days, with the same calls of the
  random function 0x90cfc0 from the same places. The Bosman Edition's attribute_groups does the same: the profile with
  the groups on and off (hidden_attributes off) gives different saves after two days, in the same parts (general.dat
  from byte 292, national_teams.dat from 82690, transfer.dat from 2975); without opening the profile, the same save. So
  the save of a game in which the profile was opened is not compared on and off. (Likely the memory that the screen's
  labels take; not followed further.)

## Checks

tests/options (default off, the settings line); tests/smoke/patch_options_run.py hidden (11 more value labels, each 1
to 20); tests/groups; uncap_run.py; the same-save runs above.
