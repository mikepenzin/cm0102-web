/* Two runs that make the parts of "add leagues to a career" (docs/research/2026-12-23-add-leagues-stage2.md). Nobody
 * plays in them: the page starts the engine beside no game, takes the saved games they write and ends them. Only the
 * environment switches them on; with neither variable set nothing here runs.
 *
 * RECOMP_DONOR_LEAGUES=<nation id>,<nation id>...: create_game 0x828110 makes the game with exactly these nations
 * selected, whatever Select League(s) shows, writes it as samesave.sav and ends the program. The first id is the main
 * nation (0xae2d08), whose league gives the start date (0x830520). No manager is added: Enter Name to Manager Status come
 * after create_game, and nothing of the manager goes into the career. The flags are those of a click on SELECTED (input
 * 0x81dc30, id 0xd, 0x81e2c4..0x81e496): the nation's byte +0x11c = 2, the count of leagues to load 0xae2d00 and of
 * selected nations 0xae2d04, one more for each.
 *
 * RECOMP_SAVE_RAISED=<n>, with RECOMP_SAVE_AFTER_DAYS (testrun.c): after samesave.sav, the ids of the national teams'
 * records (the last 2 * [0xae2350] of the [0xae235c] club rows at [0xae23b4], 0x53b900) go up by n in memory and the
 * game is saved again as raised.sav. The two files differ where the save holds such an id: tools/research/merge_leagues
 * reads those places from them. The program ends then, so no day is played with the raised ids.
 *
 * RECOMP_SAVE_MAP=1: beside each save of these runs a text file <save>.map says which code wrote which bytes: "P <name>"
 * for each part that the save opens (zopen 0x9326e0) and each file that it writes with the C library (fopen 0x945b00,
 * later packed whole, 0x933610), then a line for each write to it: the address after the call, size, count. So a reader
 * of a part needs no guess where a list of it starts. "H <handle>" before a write to another part than the last line's;
 * "S <offset> <whence>" is an fseek 0x946a22 or fsetpos 0x946c06 in it (a count that is written again after its list). */
#include "win.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define NATIONS 0xae23a8u
#define NATION_COUNT 0xae2350u
#define NATION_SIZE 0x122u
#define NATION_FLAGS 0x11cu
#define SELECTED 2
#define LEAGUES_TO_LOAD 0xae2d00u
#define SELECTED_NATIONS 0xae2d04u
#define MAIN_NATION 0xae2d08u
#define LEAGUES 0xb63d60u          /* the 35 league entries: the nation +0, 0x48 bytes a row */
#define LEAGUE_ROWS 35u
#define LEAGUE_ROW 0x48u
#define CLUBS 0xae23b4u
#define CLUB_ROWS 0xae235cu
#define CLUB_SIZE 0x245u

#define ZIPDIR_FIRST 0x9326e0u     /* zipdir.cpp: its own fwrites are the packed bytes of the archive */
#define ZIPDIR_LAST 0x933a00u

static FILE *map;
static uint32_t map_open;          /* the part or file of the last line */

void leagues_run_map(const char *save)
{
    if (map) fclose(map);
    map = NULL;
    map_open = 0;
    const char *v = save ? getenv("RECOMP_SAVE_MAP") : NULL;
    if (!v || strcmp(v, "1")) return;
    char name[1200];
    snprintf(name, sizeof name, "%s/%s.map", win_user_dir, save);
    map = fopen(name, "w");
}

/* zopen or fopen gave the handle for the name. */
void leagues_run_opened(uint32_t handle, const char *name)
{
    if (!map || !handle) return;
    const char *base = name;
    for (const char *p = name; *p; p++)
        if (*p == '\\' || *p == '/') base = p + 1;
    fprintf(map, "P %x %s\n", handle, base);
    map_open = handle;
}

static void map_to(uint32_t handle)
{
    if (handle != map_open) fprintf(map, "H %x\n", handle);
    map_open = handle;
}

/* At the start of zwrite and fwrite, both cdecl (data, size, count, handle). */
void leagues_run_wrote(void)
{
    if (!map) return;
    uint32_t from = rd32(g_mem, cpu.esp), handle = rt_arg(3);
    if (from >= ZIPDIR_FIRST && from < ZIPDIR_LAST) return;
    map_to(handle);
    fprintf(map, "%x %u %u\n", from, rt_arg(1), rt_arg(2));
}

void o_00945b00(void);

/* fopen, cdecl (path, mode) */
RT_WRAP(00945b00, crt_fopen)
{
    uint32_t path = rt_arg(0), mode = rt_arg(1);
    o_00945b00();
    if (map && !rt_unwinding && strpbrk(win_str(mode), "wa+")) leagues_run_opened(cpu.eax, win_str(path));
}

void o_00946a22(void);

/* fseek, cdecl (file, offset, whence) */
RT_WRAP(00946a22, crt_fseek)
{
    uint32_t from = rd32(g_mem, cpu.esp);
    if (map && (from < ZIPDIR_FIRST || from >= ZIPDIR_LAST)) {
        map_to(rt_arg(0));
        fprintf(map, "S %d %u\n", (int)rt_arg(1), rt_arg(2));
    }
    o_00946a22();
}

void o_00946c06(void);

/* fsetpos, cdecl (file, position of 8 bytes) */
RT_WRAP(00946c06, crt_fsetpos)
{
    if (map) {
        map_to(rt_arg(0));
        fprintf(map, "S %d 0\n", (int)rd32(g_mem, rt_arg(1)));
    }
    o_00946c06();
}

static const char *donor(void)
{
    const char *v = getenv("RECOMP_DONOR_LEAGUES");
    return v && *v ? v : NULL;
}

static int has_league(uint32_t nation)
{
    for (uint32_t i = 0; i < LEAGUE_ROWS; i++)
        if (rd32(g_mem, LEAGUES + i * LEAGUE_ROW) == nation) return 1;
    return 0;
}

/* At the start of create_game (season.c). */
void leagues_run_select(void)
{
    const char *want = donor();
    uint32_t table = rd32(g_mem, NATIONS), count = rd32(g_mem, NATION_COUNT), n = 0, main = 0;
    if (!want || !table) return;
    for (uint32_t i = 0; i < count; i++) g_mem[table + i * NATION_SIZE + NATION_FLAGS] = 0;
    for (const char *p = want; *p;) {
        char *end;
        unsigned long id = strtoul(p, &end, 10);
        uint32_t nation = table + (uint32_t)id * NATION_SIZE;
        if (end == p || (*end && *end != ',') || id >= count || !has_league(nation) || g_mem[nation + NATION_FLAGS]) {
            fprintf(stderr, "recomp: donor: \"%s\" is not a list of nations with leagues\n", want);
            exit(2);
        }
        g_mem[nation + NATION_FLAGS] = SELECTED;
        if (!n++) main = nation;
        p = *end ? end + 1 : end;
    }
    wr32(g_mem, LEAGUES_TO_LOAD, n);
    wr32(g_mem, SELECTED_NATIONS, n);
    wr32(g_mem, MAIN_NATION, main);
    fprintf(stderr, "recomp: donor: %u nations selected (%s)\n", n, want);
}

/* After a game was made (season.c). */
void leagues_run_created(void)
{
    if (!donor()) return;
    uint32_t r = testrun_save("samesave.sav");
    fprintf(stderr, "recomp: donor: saved samesave.sav (result %u)\n", r);
    testrun_end();
}

/* After samesave.sav of a test run (testrun.c), before its end. */
void leagues_run_raised(void)
{
    const char *v = getenv("RECOMP_SAVE_RAISED");
    int by = v ? atoi(v) : 0;
    if (by <= 0) return;
    uint32_t clubs = rd32(g_mem, CLUBS), rows = rd32(g_mem, CLUB_ROWS), teams = 2 * rd32(g_mem, NATION_COUNT);
    for (uint32_t i = rows - teams; i < rows; i++) {
        uint32_t id = clubs + i * CLUB_SIZE;
        wr32(g_mem, id, rd32(g_mem, id) + (uint32_t)by);
    }
    uint32_t r = testrun_save("raised.sav");
    fprintf(stderr, "recomp: saved raised.sav, %u national teams' ids up by %d (result %u)\n", teams, by, r);
}
