/* The quarter-finals of a Gold Cup whose groups are short (L28: a team that the data cannot field leaves its place
 * empty, so a group can hold one, two or three teams). A place of the bracket that the group's table does not hold is
 * empty (0), never the bytes behind the table: the Cup_Stage keeps the pointer, and its save (0x523eb0, at 0x524093)
 * reads the club's id through it (docs/research/2026-12-21-memory-crashes.md). The class and its groups are made up
 * here; the brackets are the game's. */
#include "win.h"
#include "season_intl.h"
#include "season_change.h"
#include "season_nat_qual.h"
#include "season_nl.h"
#include "season_shape.h"
#include "season_club_chain_game.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

Cpu cpu;
uint8_t *g_mem;
int rt_unwinding;

#define MEM 0x200000u
#define SELF 0x10000u
#define STAGES 0x11000u
#define STAGE(i) (0x12000u + 0x200u * (uint32_t)(i))
#define ROWS(i) (0x14000u + 0x400u * (uint32_t)(i))
#define VTABLE 0x18000u
#define TEMPLATE_FN 0x18800u
#define CLUB(g, r) (0x20000u + 0x1000u * (uint32_t)(g) + 0x100u * (uint32_t)(r))
#define POISON 0xdeadbeefu
#define HEAP 0x100000u
#define ENTRIES 0x19000u
#define ROUNDS 0x19100u
#define TIES(r) (0x19200u + 0x200u * (uint32_t)(r))

static int groups, class_draw, made, drawn;
static uint32_t heap_at, taken[8];

int season_gold_cup_of(uint32_t self) { return self == SELF; }
int season_gold_cup_groups(uint32_t self) { (void)self; return groups; }
void f_005e18a0(void);
void o_005e18a0(void) { class_draw++; }


/* What the file needs beyond the knockout: no Copa of the season table, no dates, no venues. */
int season_intl_on(void) { return 1; }
int season_lng_nation_is(int id, const char *name) { (void)id, (void)name; return 0; }
const SeasonIntlEdition *season_intl_edition(const char *f, int y) { (void)f, (void)y; return NULL; }
const SeasonIntlEdition *season_intl_table_edition(const char *f, int y) { (void)f, (void)y; return NULL; }
const SeasonIntlEdition *season_intl_rule_edition(const char *f, int y) { (void)f, (void)y; return NULL; }
int season_gold_cup_pens(uint32_t self) { (void)self; return 0; }
int season_gold_cup_teams(uint32_t self) { (void)self; return 12; }
int season_gold_cup_third(uint32_t self) { (void)self; return 0; }
int season_gold_cup_in_game(void) { return 0; }
int season_intl_copa_beside_gold(int year) { (void)year; return 0; }
uint32_t season_gold_cup_entrants(uint32_t self) { (void)self; return 0; }
int season_club_world_history_thunk(void) { return 0; }
void season_intl_shift_more(int days) { (void)days; }
int season_intl_shift_now(void) { return 0; }
int season_intl_rest_delay(const char *f, int y, int d, int m, int w) { (void)f, (void)y, (void)d, (void)m, (void)w; return 0; }
void season_intl_twin_venues(uint32_t r, uint32_t o) { (void)r, (void)o; }
void season_nl_league_round(uint32_t r, int i, SeasonNlDate d, int y) { (void)r, (void)i, (void)d, (void)y; }
void season_shape_form(uint32_t c, int s, const char *f) { (void)c, (void)s, (void)f; }
void rt_call(uint32_t fn) { (void)fn; }
void o_0040f590(void) {}
void o_005e1cd0(void) {}
void o_005e2340(void) {}
void o_005e2500(void) {}

/* The row's points per match decide the thirds; the test's rows hold them at +4. */
double season_chain_row_score(uint32_t stage, uint32_t row) { (void)stage; return g_mem[row + 4]; }

/* malloc, new, free, the template function, the Cup_Stage ctor (0x522e00: its third argument is the team list) and
 * its start. */
uint32_t rt_callback(uint32_t fn, int n, const uint32_t *args)
{
    (void)n;
    if (fn == 0x00944e46u || fn == 0x00944cf1u) {
        uint32_t p = heap_at;
        heap_at += (args[0] + 15u) & ~15u;
        return p;
    }
    if (fn == 0x0051c410u) {            /* the draw deals the entries anew: here two sides change
                                         * places, so the empty places of the report's cup meet in tie 1 */
        uint16_t x = rd16(g_mem, TIES(0) + 0x35u), y = rd16(g_mem, TIES(0) + 3 * 0x35u + 2u);
        drawn++;
        wr16(g_mem, TIES(0) + 0x35u, y);
        wr16(g_mem, TIES(0) + 3 * 0x35u + 2u, x);
        return 0;
    }
    if (fn == TEMPLATE_FN) {
        wr16(g_mem, args[1], 3);
        wr16(g_mem, args[2], 0);
        return HEAP - 0x1000u;
    }
    if (fn == 0x00522e00u) {
        made++;
        for (int k = 0; k < 8; k++) taken[k] = rd32(g_mem, args[2] + 4u * (uint32_t)k);
        /* the entries and the ties of the first two rounds, with the links of map_fixture_tree 0x518790: tie t goes to
         * tie t / 2, an even one to the first side (+8 set) */
        wr32(g_mem, cpu.ecx + 0xa7u, ENTRIES);
        wr32(g_mem, cpu.ecx + 0xadu, ROUNDS);
        wr32(g_mem, ROUNDS, TIES(0));
        wr32(g_mem, ROUNDS + 4u, TIES(1));
        for (uint32_t k = 0; k < 8; k++) wr32(g_mem, ENTRIES + 6u * k, taken[k]);
        for (uint32_t t = 0; t < 4; t++) {
            wr16(g_mem, TIES(0) + 0x35u * t, 2 * t);
            wr16(g_mem, TIES(0) + 0x35u * t + 2u, 2 * t + 1);
            wr16(g_mem, TIES(0) + 0x35u * t + 6u, t / 2);
            wr16(g_mem, TIES(0) + 0x35u * t + 8u, !(t & 1));
        }
        for (uint32_t t = 0; t < 2; t++) wr32(g_mem, TIES(1) + 0x35u * t, 0xffffffffu);
        return cpu.ecx;
    }
    return 0;
}

static int failures;
#define CHECK(cond, ...) do { if (!(cond)) { failures++; fprintf(stderr, "FAIL %s:%d: ", __FILE__, __LINE__); \
    fprintf(stderr, __VA_ARGS__); fputc('\n', stderr); } } while (0)

/* A cup of `n` groups with `sizes` teams each: group A is the object, the others its stages. Behind each table lie
 * bytes that are no club, as behind a block of the game's heap. */
static void cup(int year, int n, const int *sizes)
{
    memset(g_mem, 0, MEM);
    heap_at = HEAP;
    groups = n;
    class_draw = made = drawn = 0;
    for (int k = 0; k < 8; k++) taken[k] = 1;
    wr32(g_mem, SELF, VTABLE);
    wr32(g_mem, VTABLE + 0x3cu, TEMPLATE_FN);
    wr32(g_mem, SELF + 0xcu, STAGES);
    wr32(g_mem, SELF + 0x2cu, (uint32_t)n);
    wr16(g_mem, SELF + 0x40u, (uint16_t)year);
    for (int g = 0; g < n; g++) {
        uint32_t stage = g ? STAGE(g) : SELF;
        if (g) wr32(g_mem, STAGES + 4u * (uint32_t)(g - 1), stage);
        wr16(g_mem, stage + 0x3eu, (uint16_t)sizes[g]);
        wr32(g_mem, stage + 0xb1u, ROWS(g));
        for (int r = 0; r < 4; r++) {
            uint32_t row = ROWS(g) + 0x3bu * (uint32_t)r;
            wr32(g_mem, row, r < sizes[g] ? CLUB(g, r) : POISON);
            g_mem[row + 4] = r < sizes[g] ? (uint8_t)(10 - 2 * r - g) : 0xff;   /* the thirds: A before B before C */
        }
    }
    cpu.ecx = SELF;
    f_005e18a0();
}

/* The quarter-finals taken are `want`: "1A" is a club, "--" an empty place. */
static void expect(const char *name, const char *const want[8])
{
    CHECK(made == 1 && !class_draw, "%s: %d knockout stages, %d draws of the class", name, made, class_draw);
    for (int k = 0; k < 8; k++) {
        uint32_t club = want[k][0] == '-' ? 0 : CLUB(want[k][1] - 'A', want[k][0] - '1');
        CHECK(taken[k] == club, "%s: place %d (%s) is %#x, not %#x", name, k, want[k], taken[k], club);
    }
}

/* An empty place leaves its tie (-1) and counts as out, and the other team stands in the semi-final; no tie holds an
 * entry with no club, which would move the round on day after day (0x51c4e9, 0x51c9ab). */
static void through(const char *name, int empty)
{
    int out = 0;
    for (uint32_t t = 0; t < 4; t++) {
        int a = (int16_t)rd16(g_mem, TIES(0) + 0x35u * t), b = (int16_t)rd16(g_mem, TIES(0) + 0x35u * t + 2u);
        int semi = (int16_t)rd16(g_mem, TIES(1) + 0x35u * (t / 2) + 2u * (t & 1));
        CHECK(a >= 0 || b >= 0, "%s: tie %u has no team", name, t);
        CHECK((a < 0 || taken[a]) && (b < 0 || taken[b]), "%s: tie %u waits for a team that never comes", name, t);
        CHECK(semi == (a < 0 ? b : b < 0 ? a : -1), "%s: tie %u: entry %d in the semi-final", name, t, semi);
        out += (a < 0) + (b < 0);
    }
    for (uint32_t k = 0; k < 8; k++)
        CHECK(g_mem[ENTRIES + 6u * k + 5u] == (taken[k] ? 0 : 0xff), "%s: the result of entry %u", name, k);
    CHECK(drawn == (empty > 0), "%s: %d draws before the set-up", name, drawn);
    CHECK(out == empty, "%s: %d empty sides, not %d", name, out, empty);
}

int main(void)
{
    g_mem = calloc(1, MEM);
    if (!g_mem) return 2;
    const int full4[4] = {3, 3, 3, 3}, short4[4] = {1, 2, 1, 2};
    cup(2003, 4, full4);
    expect("2003 full", (const char *const[8]){"1C", "2D", "1B", "2A", "1A", "2B", "1D", "2C"});
    /* The report of 18 December 2026: 6 teams of 12, one in A and in C. */
    cup(2003, 4, short4);
    expect("2003 short", (const char *const[8]){"1C", "2D", "1B", "--", "1A", "2B", "1D", "--"});
    through("2003 short", 2);
    /* A group of one, 10 teams: the best third takes the free place, so every quarter-final is played. */
    cup(2003, 4, (const int[4]){1, 3, 3, 3});
    expect("2003, A of one", (const char *const[8]){"1C", "2D", "1B", "3B", "1A", "2B", "1D", "2C"});
    through("2003, A of one", 0);
    /* A group with no team at all, 4 teams in all: the empty places go to different ties. */
    cup(2003, 4, (const int[4]){0, 2, 1, 1});
    through("2003, four teams", 4);

    const int full3[3] = {4, 4, 4}, no_c[3] = {4, 3, 2}, pairs[3] = {2, 2, 2}, one[3] = {4, 4, 1};
    cup(2005, 3, full3);
    expect("2005 full", (const char *const[8]){"1A", "2B", "1B", "3A", "2C", "2A", "1C", "3B"});
    cup(2005, 3, no_c);
    expect("2005, C of two", (const char *const[8]){"1A", "2B", "1B", "3A", "2C", "2A", "1C", "3B"});
    cup(2005, 3, pairs);
    expect("2005, no thirds", (const char *const[8]){"1A", "2B", "1B", "--", "2C", "2A", "1C", "--"});
    through("2005, no thirds", 2);
    cup(2005, 3, one);
    expect("2005, C of one", (const char *const[8]){"1A", "2B", "1B", "3A", "4A", "2A", "1C", "3B"});
    through("2005, C of one", 0);
    if (!failures) printf("season_copa_knockout: ok\n");
    return failures != 0;
}
