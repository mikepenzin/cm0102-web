/* The Scottish pyramid play-off on a small League Two in memory (src/recomp_rt/win/season_sco_pyramid.c), with stand-ins
 * for the original's functions. The checks:
 * - C286: a season starts with one stage (count 1), as an engine without this play-off knows it, and gets the second
 *   when the play-off with League One is there; the first stage stays in its place;
 * - C285: the table screen sorts the rows in place for its Home and Away views (0x491e4c, 0x491e52), and nothing sorts them
 *   back once the league is complete. With the rows in any order before the draw, before the final and before the season
 *   change, the club that finished 10th plays, gets the status and goes out;
 * - RECOMP_TEST_SCO_PYRAMID=human: a person's club plays in place of the 10th, in any order of the rows.
 * ctest season_sco_pyramid_game. */
#include "win.h"
#include "game_marks.h"
#include "season_change.h"
#include "season_league.h"
#include "season_rules.h"
#include "season_sco_pyramid.h"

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
#define FIRST_STAGE 0x23000u
#define CLUBS_AT 0x30000u
#define CLUB_SIZE 0x245u
#define ROW 0x3bu
#define STATUS 0x37u
#define VTABLE 0x00969468u

static uint32_t heap;
static uint32_t alloc(uint32_t n) { uint32_t p = heap; heap += (n + 15u) & ~15u; memset(g_mem + p, 0xcd, n); return p; }
static uint32_t club(int i) { return CLUBS_AT + CLUB_SIZE * (uint32_t)i; }      /* 0 to 9 League Two by place, 10, 11 outside */

/* ---- Stand-ins ---- */

static uint32_t human, went_down, came_up;
int game_mark(uint32_t m) { (void)m; return 1; }
void game_marks_drop(uint32_t m) { (void)m; }
int season_changing_rules(void) { return 1; }
int season_change_is_creating(void) { return 0; }
const char *season_change_file(uint32_t comp) { (void)comp; return "sco_third"; }
void season_change_news(const char *f, ...) { (void)f; }
const SeasonRule *season_rules_row_of(const char *f, int s) { (void)f, (void)s; return NULL; }
const SeasonLeagueRule *season_league_rule(const char *f, int s)
{
    static SeasonLeagueRule r;
    (void)f, (void)s;
    r.po_down = 1;
    return &r;
}
uint32_t season_sizes_game_malloc(uint32_t n) { return alloc(n); }
void season_sizes_game_free(uint32_t p) { (void)p; }
int season_sizes_is_human(uint32_t c) { return c == human; }
void season_sizes_step_bar(uint32_t c) { (void)c; }
int season_sizes_free_clubs(uint32_t rec, uint32_t *out, int max)
{
    (void)rec, (void)max;
    out[0] = club(10), out[1] = club(11);
    return 2;
}
void season_playoffs_round_dates(uint32_t t, int r, int draw, int leg, int a, int b, uint32_t y)
{
    (void)t, (void)r, (void)draw, (void)leg, (void)a, (void)b, (void)y;
}

uint32_t rt_callback(uint32_t fn, int n, const uint32_t *a)
{
    (void)n;
    switch (fn) {
    case 0x0090cfc0u: return 0;
    case 0x00944cf1u: return alloc(a[0]);
    case 0x00522e00u: {                                                 /* Cup_Stage: its own list, 6 bytes an entry */
        uint32_t s = cpu.ecx, list = alloc(6 * a[1]);
        memset(g_mem + s, 0, 0xb2);
        memset(g_mem + list, 0, 6 * a[1]);
        for (uint32_t i = 0; i < a[1]; i++) wr32(g_mem, list + 6 * i, rd32(g_mem, a[2] + 4 * i));
        wr32(g_mem, s, VTABLE);
        wr32(g_mem, s + 4, RECORD);
        wr16(g_mem, s + 0x3e, (uint16_t)a[1]);
        wr32(g_mem, s + 0xa7, list);
        return s;
    }
    case 0x0051c800u: return 0;
    case 0x006831a0u: went_down = a[0]; return 0;
    case 0x006830b0u: came_up = a[0]; return 0;
    }
    fprintf(stderr, "unexpected call of 0x%x\n", fn);
    exit(2);
}

/* ---- Checks ---- */

/* The sort of a view: the whole rows move, with their status bytes. */
static void view(int turn)
{
    static uint8_t t[10 * ROW];
    memcpy(t, g_mem + TABLE, sizeof t);
    for (int i = 0; i < 10; i++) memcpy(g_mem + TABLE + ROW * (uint32_t)i, t + ROW * ((i + turn) % 10), ROW);
}

static int status_of(uint32_t c)
{
    for (int i = 0; i < 10; i++)
        if (rd32(g_mem, TABLE + ROW * (uint32_t)i) == c) return g_mem[TABLE + ROW * (uint32_t)i + STATUS];
    return -1;
}

static void season_start(void)
{
    memset(g_mem, 0, MEM);
    heap = 0x100000u;
    went_down = came_up = 0;
    wr32(g_mem, RECORD, 7);
    memcpy(g_mem + RECORD + 4, "League Two", 11);
    for (int i = 0; i < 12; i++) {
        snprintf((char *)g_mem + club(i) + 4, 40, i < 10 ? "Place %d" : "Outside %d", i + 1);
        wr32(g_mem, club(i) + 0x57, i < 10 ? RECORD : 0);
    }
    for (int i = 0; i < 10; i++) wr32(g_mem, TABLE + ROW * (uint32_t)i, club(i));
    wr32(g_mem, LEAGUE + 4, RECORD);
    wr16(g_mem, LEAGUE + 0x3e, 10);
    wr16(g_mem, LEAGUE + 0x40, 2014);
    wr32(g_mem, LEAGUE + 0xb1, TABLE);
    wr32(g_mem, LEAGUE + 0x0c, alloc(4));                               /* as cross_rules leaves it */
    wr32(g_mem, LEAGUE + 0x2c, 1);
    wr32(g_mem, LEAGUE + 0x30, 0xffffffffu);
    wr16(g_mem, 0xae2c90u, 124);
    wr16(g_mem, 0xae2c92u, 2015);
    wr32(g_mem, LEAGUE + 0x2c, (uint32_t)season_sco_pyramid_rules(LEAGUE, 2014));
}

/* turn: how far the rows are turned before the draw, before the final and before the season change. won: the list slot
 * of the winner. */
static void season(int before, int final, int change, int won, uint32_t person)
{
    char what[80];
    snprintf(what, sizeof what, "rows turned %d %d %d, slot %d wins%s", before, final, change, won, person ? ", a person" : "");
    human = person;
    season_start();
    CHECK(rd32(g_mem, LEAGUE + 0x2c) == 1, "%s: a season starts with %u stages, not 1", what, rd32(g_mem, LEAGUE + 0x2c));
    CHECK(rd32(g_mem, LEAGUE + 0x30) == 0xffffffffu, "%s: a stage before the league ends", what);
    /* The table is complete: update_positions_and_status gives 2 to 4 status 1 and the place of +0xc0 status 2. */
    for (int i = 1; i < 4; i++) g_mem[TABLE + ROW * (uint32_t)i + STATUS] = 1;
    if (g_mem[LEAGUE + 0xc0] == 1) g_mem[TABLE + ROW * 9u + STATUS] = 2;
    view(before);
    wr32(g_mem, rd32(g_mem, LEAGUE + 0x0c), FIRST_STAGE);               /* build_cross */
    wr32(g_mem, LEAGUE + 0x30, 0);
    season_sco_pyramid_build(LEAGUE);
    uint32_t arr = rd32(g_mem, LEAGUE + 0x0c), stage = rd32(g_mem, arr + 4), tenth = person ? person : club(9);
    CHECK(rd32(g_mem, LEAGUE + 0x2c) == 2 && rd32(g_mem, LEAGUE + 0x30) == 1, "%s: two stages after the draw", what);
    CHECK(rd32(g_mem, arr) == FIRST_STAGE, "%s: the play-off with League One stays stage 0", what);
    if (rd32(g_mem, LEAGUE + 0x30) != 1) return;
    uint32_t list = rd32(g_mem, stage + 0xa7);
    CHECK(rd32(g_mem, list + 12) == tenth, "%s: drawn %s", what, win_str(rd32(g_mem, list + 12) + 4));
    view(final);
    uint32_t winner = rd32(g_mem, list + 6u * (uint32_t)won);
    g_mem[list + 6u * (uint32_t)won + 5] = 1;
    g_mem[stage + 0xb1] = 1;
    CHECK(season_sco_pyramid_result(LEAGUE, winner, 1, 1) == 1, "%s: the result is this play-off's", what);
    CHECK((status_of(tenth) == 3) == (winner != tenth), "%s: the 10th has status %d", what, status_of(tenth));
    for (int i = 0; i < 9; i++)
        CHECK(club(i) == tenth || status_of(club(i)) != 3, "%s: %s has the status of a club that goes down", what,
              win_str(club(i) + 4));
    view(change);
    season_sco_pyramid_exchange(LEAGUE);
    CHECK(went_down == (winner == tenth ? 0 : tenth), "%s: %s goes out", what, went_down ? win_str(went_down + 4) : "no club");
    CHECK(came_up == (winner == tenth ? 0 : winner), "%s: %s comes in", what, came_up ? win_str(came_up + 4) : "no club");
}

int main(void)
{
    g_mem = calloc(1, MEM);
    if (!g_mem) return 2;
    season(0, 0, 0, 0, 0);
    season(0, 0, 0, 2, 0);
    season(3, 0, 0, 1, 0);
    season(0, 4, 0, 0, 0);
    season(0, 4, 0, 2, 0);
    season(0, 0, 5, 0, 0);
    season(0, 0, 5, 2, 0);
    season(1, 2, 3, 1, 0);
    setenv("RECOMP_TEST_SCO_PYRAMID", "human", 1);
    season(0, 0, 0, 0, club(6));
    season(2, 3, 4, 0, club(6));
    season(2, 3, 4, 0, club(9));
    if (failures) {
        fprintf(stderr, "season_sco_pyramid_game: %d failures\n", failures);
        return 1;
    }
    printf("season_sco_pyramid_game: ok\n");
    return 0;
}
