/* The training facilities of a club as a number beside the original's words (option facilities_number, off by default).
 *
 * A club's level is byte +0x7f, 1 to 20 (0x6ae18b stops the improvements at 20). The General Info view of a club's Finances
 * & Info tab (0x460590) has it as words, for every club that is not a national side (0x4614bb): above 15 "Top facilities
 * plus youth academy", else by the club's reputation (+0x80) divided by the level (0x461506..0x46159f). So the words say how
 * good the facilities are for a club of that size: the same level is "Good facilities" at one club and "Awful facilities"
 * at another.
 *
 * With the option on, the words are followed by the number, as in "Good facilities (15/20)". A level outside 1 to 20 gets no
 * number. tools/recomp/facilities_number.py; docs/research/2026-12-23-squad-status-and-facilities.md. */
#include "win.h"
#include "options.h"
#include "own_screen.h"
#include "squad_facilities.h"

#include <stdio.h>

#define TEXT 0xde1f64u              /* the game's text buffer, 2000 bytes */

/* At 0x4615ae: the words are in the text buffer, and become the label next. */
void rt_facilities_number(uint32_t club)
{
    char number[16];
    int level = (int8_t)rd8(g_mem, club + 0x7fu);
    if (!options_bool(OPT_FACILITIES_NUMBER) || !own_screen() || !facilities_number_format(level, number, sizeof number)) return;
    win_put_str(TEXT + (uint32_t)strlen(win_str(TEXT)), number, sizeof number);
    fprintf(stderr, "recomp: training facilities %d: %s\n", level, win_str(TEXT));
}
