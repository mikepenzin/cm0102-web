/* Bigger text in widescreen mode (0.8.0 slice 18, issue 60).
 *
 * The game draws its text with its own font engine (font mode -2, "Futuristic"). The size, the baseline, the
 * cursor height and the line height of each of the eight font numbers are constants in the line draw 0x5e5160,
 * the text width 0x5e5ad0, the text height 0x5e5cd0 and the text box 0x5e6d80. tools/recomp/text_size.py
 * turns the 59 constants into rt_text_size(v). With text_size = large in widescreen mode the function gives
 * v times 1.2 (screen_text_scale); in every other case it gives v, so the code equals the original.
 *
 * The option is read once at start, as the display mode: bigger text changes the lists' row counts and the
 * memory layout of the font engine, so the same save plays another day in each setting like another display
 * mode (rule Q152), and a switch in the middle of a game would mix two sizes. The Options box says "Applies
 * at the next start". The Traditional fonts (font mode -1, the bitmap fonts) keep their size.
 * Evidence: docs/research/2026-10-16-hd-text.md (the constants and their addresses),
 * docs/research/2026-12-02-screen-fixes-0.8.0.md. */
#include "win.h"
#include "options.h"
#include "screen_text.h"

#include <stdio.h>

static int large;
static int normal_now;      /* text_size_normal: a measure for a joiner's screen (display.c) */

void text_size_init(void)
{
    large = rt_screen_w != 800u && options_enum(OPT_TEXT_SIZE) == TEXT_LARGE;
    if (large) fprintf(stderr, "recomp: text size large\n");
}

uint32_t rt_text_size(uint32_t v)
{
    return large && !normal_now ? screen_text_scale(v) : v;
}

/* While on, the text sizes are the original's, as a joiner in Classic mode draws them: display.c measures a
 * joiner's text with them (its wrap of the text width 0x5e5ad0), so that the widths it sends fit the joiner. */
void text_size_normal(int on)
{
    normal_now = on;
}
