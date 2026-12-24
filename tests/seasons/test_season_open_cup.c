/* The lower clubs of the US Open Cup (F164). UsaOpenCup::collect_entrants 0x90b530 takes 10 clubs each of the American
 * A-League [0x9cf594] and the D3-Pro League [0x9cf598] and boxes "comp_util..cpp 241" (0x4afbec) with fewer. With
 * changing rules off a start from 2023 moves clubs of the A-League into the MLS and fills no place, so 9 are left. The
 * wrap of season_mls.c lends the missing places to the best clubs of the nation without a league, for the call only. */
#include "win.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

Cpu cpu;
uint8_t *g_mem;
int rt_unwinding;
int season_clubs_reserve_name(const char *name) { return strstr(name, "Reserves") != NULL; }
int season_closed_all_star(uint32_t club) { return !strcmp((const char *)g_mem + club + 4, "MLS All-Stars"); }
int season_sizes_on(void) { return 1; }
void f_0090b530(void);

enum { CLUB = 0x245, COMP = 0x6b, NATION = 0x53, DIVISION = 0x57, REPUTATION = 0x80 };
#define CLUBS 0x100000u
#define COMPS 0x80000u
#define USA 0x90000u
#define CANADA 0x90200u
enum { MLS = 1, A_LEAGUE, D3, LOWER, PREMIER, MEXICAN, DIVISIONS };

static int failures, clubs, calls, found[2], mls;
static uint32_t in[2][50];
static uint32_t comp(int id) { return id ? COMPS + (uint32_t)id * COMP : 0; }

static uint32_t club(const char *name, uint32_t nation, int division, int reputation)
{
    uint32_t at = CLUBS + (uint32_t)clubs * CLUB;
    memset(g_mem + at, 0, CLUB);
    wr32(g_mem, at, (uint32_t)clubs++);
    strcpy((char *)g_mem + at + 4, name);
    wr32(g_mem, at + NATION, nation);
    wr32(g_mem, at + DIVISION, comp(division));
    wr16(g_mem, at + REPUTATION, (uint16_t)reputation);
    wr32(g_mem, 0xae235cu, (uint32_t)clubs);
    return at;
}

/* What 0x90b58e..0x90b5ec reads: the clubs of the two divisions, and 0x90b731 those of the MLS. */
void o_0090b530(void)
{
    calls++;
    found[0] = found[1] = mls = 0;
    for (int i = 0; i < clubs; i++) {
        uint32_t at = CLUBS + (uint32_t)i * CLUB, division = rd32(g_mem, at + DIVISION);
        if (division == comp(A_LEAGUE)) in[0][found[0]++] = at;
        if (division == comp(D3)) in[1][found[1]++] = at;
        mls += division == comp(MLS);
    }
}

static int has(int list, uint32_t at)
{
    for (int i = 0; i < found[list]; i++)
        if (in[list][i] == at) return 1;
    return 0;
}

static void check(int ok, const char *what) { if (!ok) failures++, printf("FAIL %s\n", what); }

static void many(const char *name, int n, int division)
{
    char text[40];
    for (int i = 0; i < n; i++) snprintf(text, sizeof text, "%s %d", name, i), club(text, USA, division, 100);
}

static void run(void)
{
    uint8_t *before = malloc((size_t)clubs * CLUB);
    memcpy(before, g_mem + CLUBS, (size_t)clubs * CLUB);
    f_0090b530();
    check(!memcmp(before, g_mem + CLUBS, (size_t)clubs * CLUB), "the clubs keep their own divisions after the call");
    free(before);
}

int main(void)
{
    g_mem = calloc(1, 0xb00000);
    if (!g_mem) return 2;
    cpu.esp = 0xa0000;
    wr32(g_mem, 0xae23b4u, CLUBS);
    wr32(g_mem, 0xae23d0u, COMPS);
    wr32(g_mem, 0xae2378u, DIVISIONS);
    wr32(g_mem, 0x9cf590u, MLS);
    wr32(g_mem, 0x9cf594u, A_LEAGUE);
    wr32(g_mem, 0x9cf598u, D3);
    wr32(g_mem, 0x9cf764u, LOWER);
    wr32(g_mem, 0x9cf6b8u, PREMIER);
    for (int i = 0; i < DIVISIONS; i++) {
        wr32(g_mem, COMPS + (uint32_t)i * COMP, (uint32_t)i);
        wr32(g_mem, COMPS + (uint32_t)i * COMP + 0x5d, i == MEXICAN ? CANADA : USA);
    }
    many("MLS club", 28, MLS);
    uint32_t late = club("Stand-in of the MLS", USA, MLS, 5000);     /* one of those hidden for the call */
    many("A-League club", 9, A_LEAGUE);
    many("D3 club", 8, D3);
    uint32_t small = club("Small club", USA, LOWER, 10), good = club("Good club", USA, 0, 900);
    uint32_t second = club("Second club", USA, PREMIER, 800), third = club("Third club", USA, LOWER, 700);
    uint32_t reserve = club("Good club Reserves", USA, 0, 2000), foreign = club("Toronto Lynx", CANADA, LOWER, 2000);
    uint32_t stars = club("MLS All-Stars", USA, 0, 3000), folded = club("Miami Fusion FC", USA, 0, 3000);
    uint32_t other = club("Club of another league", USA, MEXICAN, 3000);
    uint32_t team = club("United States", USA, 0, 9000);     /* the last rows: 2 national teams a nation */
    club("United States U21", USA, 0, 9000);
    wr32(g_mem, 0xae2350u, 1);
    run();
    check(calls == 1, "the original runs once");
    check(found[0] == 10 && found[1] == 10, "10 clubs of each of the two divisions");
    check(has(0, good), "the best club takes the place in the A-League");
    check(has(1, second) && has(1, third), "the next two take those of the D3-Pro League");
    check(!has(1, small) && !has(0, small), "a small club takes none");
    uint32_t none[] = {reserve, foreign, stars, folded, other, late, team};
    for (int i = 0; i < 7; i++) check(!has(0, none[i]) && !has(1, none[i]), (const char *)g_mem + none[i] + 4);
    check(mls == 12, "the cup still sees 12 clubs of the MLS");
    clubs = 0;                                          /* enough clubs: nothing is lent */
    many("A-League club", 22, A_LEAGUE);
    many("D3 club", 10, D3);
    good = club("Good club", USA, 0, 900);
    wr32(g_mem, 0xae2350u, 0);
    run();
    check(found[0] == 22 && found[1] == 10 && !has(0, good) && !has(1, good), "with 10 clubs nothing changes");
    clubs = 0;                                          /* the 3.9.68 data from 2023: no club is free, D3 has 20 */
    many("MLS club", 29, MLS);
    many("A-League club", 9, A_LEAGUE);
    many("D3 club", 19, D3);
    good = club("Good club", USA, D3, 900);
    run();
    check(found[0] == 10 && has(0, good) && found[1] == 19 && !has(1, good), "the best club of D3 takes the place");
    check(mls == 12, "and no club of the MLS");
    clubs = 0;                                          /* no lower club is left: the clubs that the cup leaves out */
    many("MLS club", 11, MLS);
    uint32_t inside = club("In the cup", USA, MLS, 9000);
    many("Late club", 17, MLS);
    many("D3 club", 10, D3);
    run();
    check(found[0] == 10 && found[1] == 10, "MLS clubs after the 12th fill an empty division");
    check(mls == 12 && !has(0, inside), "and the first 12 stay in their places");
    if (!failures) printf("season_open_cup: ok\n");
    return failures != 0;
}
