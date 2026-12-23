/* A look at the Home or Away table does not change who plays.
 *
 * The table screen sorts the league's own rows in place for the view that is chosen: 0x491e4c writes the view (0 overall,
 * 1 home, 2 away) to the league's +0xad, and 0x491e52 calls the sort League::sort_table 0x6827d0. The next match day of
 * the league sorts the rows back (League::update_for_date 0x6847c0: 0x68493c writes 0, then +0x94), but only while the
 * league is not complete (+0xdd, 0x68492e). The original's promotion chain goes by the status byte of a row (+0x37), which
 * moves with it. The play-offs of this program take clubs by their row, some of them days after the league's last match,
 * because they wait for the division above (season_playoffs.c build_cross, build_tie, build_over). After a look at the Away
 * table in those days, the 2nd, 3rd and 4th of that view played.
 *
 * Each row holds its place in the league at +4: the sort writes it only for the overall view (0x682ac7..0x682aee). So the
 * rows go back by that byte, with no sort. It is done where a table is used next: before the league's daily update, which
 * makes the play-offs, and before the season change. A save made with a view open holds the rows in the view's order
 * (0x6896ff) but not the view, and the load League::load 0x687b10 does not sort: so a loaded league, and a loaded group
 * (League_Stage::load_from_file 0x68b720), goes back by that byte whatever the view says (C288). With view 0 the first daily
 * update of a complete league sorts it (0x684abc, Club_Records::update_league_position_records 0x447430, 0x447502), but only
 * after advance_stage (0x6849e0) has drawn its play-off: a save made on the day of the draw would play the wrong clubs.
 *
 * A league with a head-to-head rule (a tie-break code 4 at +0xc5..+0xc8) loses that byte: the sort of a view also ranks by head
 * to head (0x682877, rank_by_head_to_head 0x682b30), which writes n down to 1 at +4 (0x682d94), and only the overall view
 * writes the places again. The best row then has n, which no place is, so this case shows itself. Its rows go back by their
 * place after the last match (+9, written by the overall view only, 0x682b0f); without those, by the game's own sort.
 *
 * Only in a season game (season_game_changes): the base game stays as the original (Q152). A game in which nobody looks
 * at a Home or Away table has +0xad 0 everywhere, and nothing happens. */
#include "win.h"
#include "../rt_host.h"
#include "season_names.h"
#include "season_table_view.h"

#include <stdio.h>
#include <string.h>

#define COMP_OBJECTS 0x00adadfcu
#define COMP_SLOTS 0x00adadf8u
#define COMP_RECORD 4u
#define COMP_CLUBS 0x3eu                /* s16 */
#define COMP_STAGE 0x44u
#define COMP_VIEW 0xadu                 /* of a League; a Cup has the pointer of its ties here */
#define COMP_TABLE 0xb1u
#define COMP_TIE_BREAKS 0xc5u           /* 4 bytes: 4 head to head, 6 the place itself (after a split) */
#define F_SORT_TABLE 0x006827d0u        /* League::sort_table, thiscall (0: its own rows) */
#define ROW_SIZE 0x3bu
#define ROW_PLACE 4u
#define ROW_POSITIONS 9u
#define ROW_PLAYED 0x11u
#define MAX_ROWS 64

static int readable(uint32_t p) { return rt_readable(p); }

/* The place of a row: its byte +4, or with `last` its place after its last match. -1: none. */
static int place_of(uint32_t row, int last)
{
    if (!last) return (int8_t)g_mem[row + ROW_PLACE];
    uint32_t at = rd32(g_mem, row + ROW_POSITIONS);
    int played = (int8_t)g_mem[row + ROW_PLAYED];
    return played > 0 && readable(at) ? (int8_t)g_mem[at + (uint32_t)played - 1] : -1;
}

static int tie_break(uint32_t league, int code)
{
    for (uint32_t i = 0; i < 4; i++)
        if (g_mem[league + COMP_TIE_BREAKS + i] == code) return 1;
    return 0;
}

/* 1 when the last sort of a league with a head-to-head rule was one of a view: a row has n at +4. */
static int head_to_head_ranks(uint32_t league, uint32_t table, int n)
{
    if (g_mem[league + COMP_STAGE] == 0xfe) return 0;       /* the overall view writes no places there either (0x682ac1) */
    int top = 0;
    for (int i = 0; i < n; i++) top |= (int8_t)g_mem[table + (uint32_t)i * ROW_SIZE + ROW_PLACE] == n;
    return top && tie_break(league, 4);
}

static int own_sort(uint32_t league)
{
    if (tie_break(league, 6)) return 0;             /* that sort goes by the byte itself */
    Cpu saved = cpu;
    uint32_t a[1] = {0};
    wr32(g_mem, league + COMP_VIEW, 0);
    cpu.ecx = league;
    rt_callback(F_SORT_TABLE, 1, a);
    if (!rt_unwinding) cpu = saved;
    return 1;
}

static int rows_back(uint32_t league)
{
    if (!season_game_changes()) return 0;
    uint32_t table = rd32(g_mem, league + COMP_TABLE);
    int n = (int16_t)rd16(g_mem, league + COMP_CLUBS);
    if (!readable(table) || n < 2 || n > MAX_ROWS) return 0;
    static uint8_t sorted[MAX_ROWS * ROW_SIZE];
    uint8_t seen[MAX_ROWS] = {0};
    int moved = 0, last = head_to_head_ranks(league, table, n);
    for (int i = 0; i < n; i++) {
        const uint8_t *row = g_mem + table + (uint32_t)i * ROW_SIZE;
        int place = place_of(table + (uint32_t)i * ROW_SIZE, last);
        if (place < 0 || place >= n || seen[place])     /* never sorted overall: no order to go back to */
            return last ? own_sort(league) : 0;
        seen[place] = 1;
        moved |= place != i;
        memcpy(sorted + (uint32_t)place * ROW_SIZE, row, ROW_SIZE);
        sorted[(uint32_t)place * ROW_SIZE + ROW_PLACE] = (uint8_t)place;
    }
    if (!moved && !last) return 0;
    memcpy(g_mem + table, sorted, (size_t)n * ROW_SIZE);
    uint32_t rec = rd32(g_mem, league + COMP_RECORD);
    fprintf(stderr, "recomp: table view: %.50s: the rows are back in the league's order\n",
            readable(rec) ? win_str(rec + 4) : "?");
    return 1;
}

int season_table_view_restore(uint32_t league)
{
    if (!readable(league)) return 0;
    uint32_t view = rd32(g_mem, league + COMP_VIEW);
    if ((view != 1 && view != 2) || !season_game_changes()) return 0;
    int moved = rows_back(league);
    wr32(g_mem, league + COMP_VIEW, 0);
    return moved;
}

/* A sort for the overall view writes a row's place twice: at +4, and as its place after its last match (+9, a byte a match,
 * 0x682af1..0x682b0f). A league that nothing sorts has only the first, from the making of its table, and its rows are in
 * another order all season (the Spanish Lower Division). 1 when the rows that have played have both, and one has played. */
static int sorted_overall(uint32_t league, int positions)
{
    uint32_t table = rd32(g_mem, league + COMP_TABLE);
    int n = (int16_t)rd16(g_mem, league + COMP_CLUBS), some = 0;
    if (!readable(table) || n < 2 || n > MAX_ROWS) return 0;
    if (head_to_head_ranks(league, table, n)) return 1;        /* only a sort of a view leaves them */
    for (int i = 0; i < n; i++) {
        uint32_t row = table + (uint32_t)i * ROW_SIZE, at = rd32(g_mem, row + ROW_POSITIONS);
        int played = (int8_t)g_mem[row + ROW_PLAYED];
        if (played <= 0) continue;
        if (positions && (!readable(at) || g_mem[at + (uint32_t)played - 1] != g_mem[row + ROW_PLACE])) return 0;
        some = 1;
    }
    return some;
}

int season_table_view_loaded(uint32_t league)
{
    return readable(league) && sorted_overall(league, 1) ? rows_back(league) : 0;
}

/* The load of a group does not read the places after each match, so only +4 counts. */
int season_table_view_loaded_group(uint32_t group)
{
    return readable(group) && sorted_overall(group, 0) ? rows_back(group) : 0;
}

void season_table_view_restore_all(void)
{
    uint32_t objects = rd32(g_mem, COMP_OBJECTS);
    int slots = (int32_t)rd32(g_mem, COMP_SLOTS);
    for (int i = 0; readable(objects) && i < slots; i++)
        season_table_view_restore(rd32(g_mem, objects + 4u * (uint32_t)i));
}

/* The first update after a table screen restores every league, not only its own: a play-off can read the rows of the division
 * above (season_bel_second_po.c), whose own update may come later that day. A load puts its rows back itself, so
 * the flag needs no place in the save. */
static int shown;

void season_table_view_shown(void) { shown = 1; }

void season_table_view_update(uint32_t league)
{
    if (shown) season_table_view_restore_all();
    shown = 0;
    season_table_view_restore(league);
}
