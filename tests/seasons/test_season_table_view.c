/* A look at the Home or Away table (src/recomp_rt/win/season_table_view.c), on a small league in memory. The checks:
 * - after a view the rows are in the league's order again, whole rows, and the view is overall;
 * - the base game, the overall view, a league that was never sorted and a Cup (its +0xad is a pointer) stay as they are.
 * - the first update of any league after a table screen restores all leagues: a play-off can read the rows of a division
 *   whose own update comes later that day.
 * - a loaded league or group: the save has the rows in the view's order and not the view (+0xad 0). They go back; rows that
 *   are in order are not written, nor a league whose places no sort has written.
 * - a league with a head-to-head rule: the sort of a view writes the head-to-head ranks (n down to 1) over the places, so the
 *   rows go back by their place after the last match, or by the game's own sort.
 * ctest season_table_view. */
#include "win.h"
#include "season_names.h"
#include "season_table_view.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

Cpu cpu;
uint8_t *g_mem;
int rt_unwinding;

static int failures;
#define CHECK(cond, ...) do { if (!(cond)) { failures++; fprintf(stderr, "FAIL %s:%d: ", __FILE__, __LINE__); \
    fprintf(stderr, __VA_ARGS__); fputc('\n', stderr); } } while (0)

#define MEM 0xb00000u
#define LEAGUE 0x20000u
#define RECORD 0x21000u
#define TABLE 0x22000u
#define OBJECTS 0x23000u
#define OTHER 0x24000u
#define POSITIONS 0x25000u
#define ROW 0x3bu
#define N 10

static int season_game = 1;
int season_game_changes(void) { return season_game; }

static int sorts;
uint32_t rt_callback(uint32_t fn, int nargs, const uint32_t *args)      /* the game's own overall sort 0x6827d0 (0) */
{
    CHECK(fn == 0x6827d0u && nargs == 1 && args[0] == 0 && cpu.ecx == LEAGUE && rd32(g_mem, LEAGUE + 0xad) == 0, "the call");
    sorts++;
    cpu.eax = 1;
    return 1;
}

static const int away[N] = {0, 1, 2, 5, 3, 4, 6, 7, 9, 8};      /* the places of the rows of a view */
static void make(uint32_t view)
{
    memset(g_mem, 0, MEM);
    memcpy(g_mem + RECORD + 4, "League Two", 11);
    wr32(g_mem, LEAGUE + 4, RECORD);
    wr16(g_mem, LEAGUE + 0x3e, N);
    wr32(g_mem, LEAGUE + 0xad, view);
    wr32(g_mem, LEAGUE + 0xb1, TABLE);
    for (int i = 0; i < N; i++) {
        uint32_t row = TABLE + ROW * (uint32_t)i;
        int place = away[i];
        memset(g_mem + row, 0x40 + place, ROW);
        g_mem[row + 4] = (uint8_t)place;
        g_mem[row + 0x11] = 5;                                          /* played */
        wr32(g_mem, row + 9, POSITIONS + 0x40u * (uint32_t)i);          /* the place after each match */
        memset(g_mem + POSITIONS + 0x40u * (uint32_t)i, 0x30, 0x40);
        g_mem[POSITIONS + 0x40u * (uint32_t)i + 4] = (uint8_t)place;
    }
}

static int in_order(const uint8_t *t)
{
    for (int i = 0; i < N; i++)
        if (t[ROW * i] != 0x40 + i || t[ROW * i + 4] != i || t[ROW * i + ROW - 1] != 0x40 + i || t[ROW * i + 0x11] != 5) return 0;
    return 1;
}

static int same_as_view(void)
{
    for (int i = 0; i < N; i++)
        if (g_mem[TABLE + ROW * (uint32_t)i + 4] != away[i]) return 0;
    return 1;
}

int main(void)
{
    g_mem = calloc(1, MEM);
    if (!g_mem) return 2;
    make(2);
    CHECK(season_table_view_restore(LEAGUE) == 1 && in_order(g_mem + TABLE), "the away view stays in the rows");
    CHECK(rd32(g_mem, LEAGUE + 0xad) == 0, "the view stays");
    make(1);
    wr32(g_mem, 0xadadfcu, OBJECTS);
    wr32(g_mem, 0xadadf8u, 3);
    wr32(g_mem, OBJECTS + 8, LEAGUE);
    season_table_view_restore_all();
    CHECK(in_order(g_mem + TABLE), "the home view stays in the rows of a league of the game");

    make(1);
    wr32(g_mem, 0xadadfcu, OBJECTS);
    wr32(g_mem, 0xadadf8u, 3);
    wr32(g_mem, OBJECTS + 8, LEAGUE);
    season_table_view_shown();
    season_table_view_update(OTHER);
    CHECK(in_order(g_mem + TABLE), "another league's update leaves the view in the rows");
    make(2);
    season_table_view_update(LEAGUE);
    CHECK(in_order(g_mem + TABLE), "a league outside the game's list (a group) keeps the view");

    make(0);
    CHECK(season_table_view_loaded(LEAGUE) == 1 && in_order(g_mem + TABLE), "a loaded league keeps the view of the save");
    CHECK(season_table_view_loaded(LEAGUE) == 0 && in_order(g_mem + TABLE), "a loaded league in order is written");
    make(0);
    g_mem[TABLE + ROW * 3 + 4] = 0;
    CHECK(!season_table_view_loaded(LEAGUE) && g_mem[TABLE + ROW * 3 + 8] == 0x45, "a loaded league with a place twice changes");
    make(0);
    g_mem[POSITIONS + 0x40 * 3 + 4] = 0;
    CHECK(!season_table_view_loaded(LEAGUE) && same_as_view(), "a loaded league that is never sorted changes (Spanish Lower Division)");
    make(0);
    for (int i = 0; i < N; i++) g_mem[TABLE + ROW * (uint32_t)i + 0x11] = 0;
    CHECK(!season_table_view_loaded(LEAGUE) && same_as_view(), "a loaded league that has not played changes");
    make(0);
    wr32(g_mem, TABLE + 9, 0);
    CHECK(!season_table_view_loaded(LEAGUE) && same_as_view(), "a loaded league with no places after each match changes");
    make(0);
    wr32(g_mem, TABLE + 9, 0);
    CHECK(season_table_view_loaded_group(LEAGUE) == 1 && in_order(g_mem + TABLE), "a loaded group keeps the view of the save");
    make(0);
    wr16(g_mem, LEAGUE + 0x3e, 0);
    CHECK(!season_table_view_loaded(LEAGUE), "a loaded league of no rows");

    /* A head-to-head rule (0x682b30, from 0x682877): ranks 10, 10, 10, 7, ... in place of the places. */
    for (int how = 0; how < 3; how++) {         /* the running game, a loaded league, a loaded group */
        make(how ? 0 : 2);
        g_mem[LEAGUE + 0xc6] = 4;
        for (int i = 0; i < N; i++) g_mem[TABLE + ROW * (uint32_t)i + 4] = i < 3 ? N : (uint8_t)(N - i);
        int moved = how == 0 ? season_table_view_restore(LEAGUE) : how == 1 ? season_table_view_loaded(LEAGUE)
                                                                          : season_table_view_loaded_group(LEAGUE);
        CHECK(moved == 1 && in_order(g_mem + TABLE) && !sorts, "head to head %d: the view stays in the rows", how);
    }
    /* No places after each match (a loaded group): the game's own sort, and never after a split, whose order is the place. */
    make(0);
    g_mem[LEAGUE + 0xc6] = 4;
    for (int i = 0; i < N; i++) g_mem[TABLE + ROW * (uint32_t)i + 4] = (uint8_t)(N - i), wr32(g_mem, TABLE + ROW * (uint32_t)i + 9, 0);
    cpu.eax = 77;
    CHECK(season_table_view_loaded_group(LEAGUE) == 1 && sorts == 1 && cpu.eax == 77, "a group with a head-to-head rule is not sorted");
    g_mem[LEAGUE + 0xc5] = 6;
    CHECK(!season_table_view_loaded_group(LEAGUE) && sorts == 1, "a split league is sorted by its ranks");

    season_game = 0;
    make(0);
    CHECK(!season_table_view_loaded(LEAGUE) && same_as_view(), "the base game changes at a load");
    make(2);
    CHECK(!season_table_view_restore(LEAGUE) && same_as_view(), "the base game changes");
    season_game = 1;
    make(0);
    CHECK(!season_table_view_restore(LEAGUE) && same_as_view(), "an overall table changes");
    make(0x51234);
    CHECK(!season_table_view_restore(LEAGUE) && same_as_view(), "a Cup changes");
    make(2);
    for (int i = 0; i < N; i++) g_mem[TABLE + ROW * (uint32_t)i + 4] = 0;
    CHECK(!season_table_view_restore(LEAGUE) && g_mem[TABLE + ROW * 3] == 0x45, "a table with no places changes");

    if (failures) return fprintf(stderr, "season_table_view: %d failures\n", failures), 1;
    printf("season_table_view: ok\n");
    return 0;
}
