/* The Future line that names a team mate, drawn as the other lines (option clear_future_line, off by default;
 * docs/research/2026-12-22-patch-screens-1.md).
 *
 * The Transfer tab of a player lists what he thinks of his future. A line about another player ("Thinks <name> is an
 * essential squad member") is made twice at the same place: a link button to that player (0x8040a0 at 0x87f799: style 2,
 * id 0x7d7) and then a text box with the same text (0x804160 at 0x87f7c9), which is what every other line of the list
 * is. Style 2 shades the picture behind the text, so with two of them the line stands on a dark band and its letters are
 * thicker.
 *
 * With the option on, the button has no text and no shade, as the game's own buttons on the names in the news
 * (0x4aeaf0): the text box draws the line, and the click still goes to the button. */
#include "win.h"
#include "options.h"
#include "own_screen.h"

#include <stdio.h>
#include <string.h>

extern const uint32_t rt_site_future_link;

/* The cell button wrap (assistant.c), before the original: (area, column, row, style, colour, text_flags, font,
 * text_colour, text, id, data). The button copies its text. */
void future_line_cell_button(void)
{
    if (rd32(g_mem, cpu.esp) != rt_site_future_link || !options_bool(OPT_CLEAR_FUTURE_LINE) || !own_screen()) return;
    uint32_t text = rt_arg(8);
    fprintf(stderr, "recomp: future line: the button without a text\n");
    wr32(g_mem, cpu.esp + 4 + 4 * 3, 0);
    wr32(g_mem, cpu.esp + 4 + 4 * 8, text + (uint32_t)strlen((const char *)g_mem + text));   /* "" */
}
