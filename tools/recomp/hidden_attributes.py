"""A 4th column of hidden attributes on the player profile (option hidden_attributes; src/recomp_rt/win/groups.c).

The profile build 0x87a510 shares its cells out over three columns and draws them in table order (see
attribute_groups.py; docs/research/2026-12-03-hidden-attributes-column.md). With the option on it draws four, as the
Show Hidden Attributes patch ("addadditionalcolumns") of Nick's CM0102 Patcher does; the cells of the 4th column come
from the runtime's table (rt_groups_cells), not from code of its own:

- 0x87a536..0x87a54f: the bytes [esp+0x4c..0x51] (3, 2, 3, 2, 3, 2) of the area's columns, a pair for each column;
  the 4th pair (3, 2 at [esp+0x52..0x53]) is written after the last (rt_hidden_columns).
- 0x87a6ee push 6: the area's grid columns (a name and a value column each), 8.
- 0x87a805 mov word [esp+0x24], dx: clears the cell counts of columns 1 and 2 ([esp+0x1c..0x1d] after add esp, 8;
  0x87a814 clears the 3rd); the 4th count at [esp+0x1f] too.
- 0x87a834 cmp eax, 2: the round of the cell counts over the columns, 0 to 3.
- 0x87a8a4 push 0x22e: a width of the cell area, 0x1be (the patch's).
- 0x87ac98 cmp ebx, 5 and 0x87ad37 cmp ebx, 6: the last value column, 7 and 8; 0x87acc6 cmp ebp, 6: the end of the
  name columns, 8.
"""

ON = "rt_hidden_active()"
INSNS = {
    0x87A54F: ("mov byte ptr [esp + 0x51], 2", "W8(esp + 0x51u, 2u); rt_hidden_columns(esp);"),
    0x87A805: ("mov word ptr [esp + 0x24], dx", "W16(esp + 0x24u, edx & 0xffffu); if (%s) W16(esp + 0x26u, 0u);" % ON),
}
PATCHES = {
    0x87A6EE: (6, "(%s ? 8u : 6u)" % ON),
    0x87A834: (2, "(%s ? 3u : 2u)" % ON),
    0x87A8A4: (0x22E, "(%s ? 0x1beu : 0x22eu)" % ON),
    0x87AC98: (5, "(%s ? 7u : 5u)" % ON),
    0x87ACC6: (6, "(%s ? 8u : 6u)" % ON),
    0x87AD37: (6, "(%s ? 8u : 6u)" % ON),
}
