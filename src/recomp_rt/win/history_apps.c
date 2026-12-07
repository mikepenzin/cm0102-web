/* Player History's appearances as one number (option history_appearances; docs/research/2026-12-07-history-appearances.md).
 *
 * The career rows of a staff profile's History tab (0x885820, the rows 0x88692f..0x886ea2) write each cell with
 * PlayerStats::format_record_field 0x7c2750 (thiscall: record, field, text, size, show_subs, show_apps, show_zero),
 * from one call at 0x886e22. A row's record is the "Senior Club" record (category 6) of its block of six (0x2b bytes a
 * row, 0x102 a block; ebp + 4 = the block + 5 * 0x2b + 6). For field 1, appearances, the function writes "%d (%d)",
 * starts and subs (0x7c27f3..0x7c2815), when the record has subs and show_subs is set (pushed 1 at 0x886df2 and
 * 0x886e0b); else the total, the record's first byte.
 *
 * total: show_subs 0, so the total ("20" for "10 (10)"). league: the block's "League" record (category 2, 4 * 0x2b
 * before), with show_subs 0, as the CombineAppsLeagueOnly patch's own code passes ebp - 0xa8. Only the appearances
 * cell changes; every other cell, row and screen keeps the original's. split (the default) changes nothing. */
#include "win.h"
#include "options.h"

extern const uint32_t rt_site_history_apps;

#define APPEARANCES 1u
#define ROW 0x2bu                    /* one category's row in a block of six */
#define SENIOR_TO_LEAGUE (4u * ROW)  /* category 6 to category 2 */

/* At the entry of 0x7c2750, before the original runs: the arguments of the appearances cell of a career row. */
void rt_history_apps_args(void)
{
    if (rd32(g_mem, cpu.esp) != rt_site_history_apps || (rt_arg(1) & 0xff) != APPEARANCES) return;
    int mode = options_enum(OPT_HISTORY_APPEARANCES);
    if (mode == HISTORY_APPS_SPLIT) return;
    if (mode == HISTORY_APPS_LEAGUE) wr32(g_mem, cpu.esp + 4, rt_arg(0) - SENIOR_TO_LEAGUE);
    wr32(g_mem, cpu.esp + 4 + 4 * 4, 0);    /* show_subs */
}
