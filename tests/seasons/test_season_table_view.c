/* A look at the Home or Away table (src/recomp_rt/win/season_table_view.c), on a small league in memory. The checks:
 * - after the build of a table screen that sorted for a view, the rows are as before it, whole rows, and the view is overall;
 *   with a head-to-head rule too, whose sort writes over the places;
 * - the overall view and a table that the build replaced stay as they are; with changing rules off all is the same.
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
int season_game_changes(void) { return season_game; }          /* nothing here may ask it */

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

static void league_order(void)
{
    make(0);
    for (int i = 0; i < N; i++) {
        uint32_t row = TABLE + ROW * (uint32_t)i;
        memset(g_mem + row, 0x40 + i, ROW);
        g_mem[row + 4] = (uint8_t)i;
        g_mem[row + 0x11] = 5;
    }
}

/* The build of the table screen for a view, as 0x491e4c and the sort 0x491e52 leave the league. */
static void screen(int view, int ranks)
{
    league_order();
    season_table_view_before(LEAGUE);
    make((uint32_t)view);
    if (view && ranks) for (int i = 0; i < N; i++) g_mem[TABLE + ROW * (uint32_t)i + 4] = (uint8_t)(N - i);
    season_table_view_after();
}

int main(void)
{
    g_mem = calloc(1, MEM);
    if (!g_mem) return 2;
    for (int view = 0; view <= 2; view++)
        for (int ranks = 0; ranks < 2; ranks++) {
            screen(view, ranks);
            CHECK(view ? in_order(g_mem + TABLE) : same_as_view(), "view %d, ranks %d: the rows after the table screen", view, ranks);
            CHECK(rd32(g_mem, LEAGUE + 0xad) == 0, "view %d stays", view);
        }
    screen(2, 0);
    wr32(g_mem, LEAGUE + 0xad, 2);
    g_mem[TABLE] = 0x77;
    season_table_view_after();
    CHECK(g_mem[TABLE] == 0x77, "the rows go back twice");
    league_order();
    season_table_view_before(LEAGUE);
    wr32(g_mem, LEAGUE + 0xb1, TABLE + 0x800);
    wr32(g_mem, LEAGUE + 0xad, 2);
    season_table_view_after();
    CHECK(g_mem[TABLE + 0x800] == 0, "the rows go to another table");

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
    for (int how = 0; how < 2; how++) {         /* a loaded league, a loaded group */
        make(0);
        g_mem[LEAGUE + 0xc6] = 4;
        for (int i = 0; i < N; i++) g_mem[TABLE + ROW * (uint32_t)i + 4] = i < 3 ? N : (uint8_t)(N - i);
        int moved = how ? season_table_view_loaded_group(LEAGUE) : season_table_view_loaded(LEAGUE);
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

    /* The same with changing rules off (no season game): a look changes no game. */
    season_game = 0;
    for (int view = 0; view <= 2; view++)
        for (int ranks = 0; ranks < 2; ranks++) {
            screen(view, ranks);
            CHECK(view ? in_order(g_mem + TABLE) : same_as_view(), "rules off, view %d, ranks %d: the rows after the screen", view, ranks);
            CHECK(rd32(g_mem, LEAGUE + 0xad) == 0, "rules off: view %d stays", view);
        }
    make(0);
    CHECK(season_table_view_loaded(LEAGUE) == 1 && in_order(g_mem + TABLE), "rules off: a loaded league keeps the view of the save");
    make(0);
    CHECK(season_table_view_loaded_group(LEAGUE) == 1 && in_order(g_mem + TABLE), "rules off: a loaded group keeps the view");

    if (failures) return fprintf(stderr, "season_table_view: %d failures\n", failures), 1;
    printf("season_table_view: ok\n");
    return 0;
}
