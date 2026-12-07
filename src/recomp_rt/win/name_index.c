/* The name index of a season game (0.7.4 slice 32, issue 202, spec L3).
 *
 * The original picks the first name and the surname of a new player from the rows of his nation in the name
 * tables. database_build_nation_name_index 0x539750 (the function map calls the same address by this name; the
 * code reads the three tables) makes one entry of 0x24 bytes for each nation at [0xae2338]: for the first names
 * the first row at +0, the sum of the weights at +0xc and the count of rows at +0x18, for the second names +4,
 * +0x10 and +0x1c, for the common names +8, +0x14 and +0x20. It reads each table once in row order and writes
 * the entry of a nation when a row of another nation follows (second names 0x5398b6..0x5398dc, first names
 * 0x539988..0x5399ad, common names 0x539a57..0x539a7d). So it takes one run of rows for a nation, the last one,
 * and it expects all rows of a nation in one run. The 3.9.68 data and the community databases are sorted by
 * nation. The own databases of 2004/05 and 2006/07 hold names that were added at the end of the tables. In the
 * 2006/07 database Poland has 2653 surnames in one run and two more rows at the end (rows 131838 and 131857 of
 * 131887), so Poland has one surname in the index.
 *
 * database_pick_second_name_for_nation 0x53a1b0 uses the nation's own rows only with more than 100 of them. With
 * fewer it follows the language group at nation +0x77 (the nations of a group are found by a jump table at
 * 0x53a528, Poland is group 18 and the only nation of it), finds no other nation of the group in 40 tries (the test
 * at 0x53a497 reads the first name count at +0x18) and takes a random row of the whole surname table (0x53a4bc), or
 * a surname of the last nation tried (0x53a4f9). The first name picks the same way (0x539c60, own rows over 100 at
 * +0x18). So the Polish new players of that database have surnames of any nation. The base game reads the same code: the base
 * 3.9.68 data is sorted, so nothing shows there.
 *
 * The fix gives each nation the longest of its runs. It acts in a season game only (L3): the base game keeps the
 * original, and so does a database that is sorted by nation (no nation has two runs, so nothing changes). */
#include "win.h"
#include "name_index_rule.h"
#include "season_names.h"

#include <stdio.h>
#include <stdlib.h>

#define INDEX 0xae2338u         /* the name index: 0x24 bytes for each nation */
#define NATION_COUNT 0xae2350u
#define ENTRY 0x24u
#define MAX_NATIONS 1024

void o_00539750(void);

typedef struct {
    const char *what;
    uint32_t table, count;      /* the table pointer and the row count */
    uint32_t row_at, weight_at, count_at;
} Table;

static const Table tables[] = {
    {"first", 0xae23f0u, 0xae2398u, 0x00, 0x0c, 0x18},
    {"second", 0xae23f4u, 0xae239cu, 0x04, 0x10, 0x1c},
    {"common", 0xae23f8u, 0xae23a0u, 0x08, 0x14, 0x20},
};

RT_WRAP(00539750, name_index_build)
{
    o_00539750();
    if (rt_unwinding || !season_game_changes()) return;
    int nations = (int)rd32(g_mem, NATION_COUNT);
    uint32_t index = rd32(g_mem, INDEX);
    if (!index || nations <= 0 || nations > MAX_NATIONS) {
        fprintf(stderr, "recomp: name index: %d nations, the index of the original stays\n", nations);
        return;
    }
    static NameRun best[MAX_NATIONS];
    for (unsigned t = 0; t < sizeof tables / sizeof tables[0]; t++) {
        const Table *tb = &tables[t];
        uint32_t at = rd32(g_mem, tb->table);
        int rows = (int)rd32(g_mem, tb->count);
        if (!at || rows <= 0) continue;
        name_index_runs(g_mem + at, rows, nations, best);
        int fixed = 0;
        for (int n = 0; n < nations; n++) {
            if (best[n].runs < 2) continue;
            uint32_t e = index + (uint32_t)n * ENTRY;
            wr32(g_mem, e + tb->row_at, (uint32_t)best[n].row);
            wr32(g_mem, e + tb->weight_at, (uint32_t)best[n].weight);
            wr32(g_mem, e + tb->count_at, (uint32_t)best[n].count);
            fixed++;
        }
        if (fixed)
            fprintf(stderr, "recomp: name index: %s names, %d nations with rows in two places take their longest "
                    "run\n", tb->what, fixed);
    }
}
