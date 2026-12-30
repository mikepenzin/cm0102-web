/* The screen sweep (0.6.0 slice 30a, check 4 of docs/research/brief-0.6.0/slice-30a.md). Test runs only: without
 * RECOMP_SCREEN_SWEEP=1 every function here returns at once and changes nothing.
 *
 * With RECOMP_SCREEN_SWEEP=1 the human turn (testrun.c) opens one competition screen a turn, as a click on a
 * competition name does (the news item click opens comp_screens_open_comp_screen 0x48f4a0 with (record, -2, -2,
 * 0), docs/research/2026-10-14-clickable-names-inventory.md), so the main loop builds and draws it like any screen
 * of the original. Each competition object (season_change_comps) gets five screens:
 *   - views 1 to 4 of the competition screen. 0x48f4a0 pushes the screen with build 0x48fcd0, input 0x4965d0 and
 *     leave 0x4985e0 (ScreenManager::open_screen 0x7fe600 at 0x48f500), then sets slot 0 to the record and slot 1
 *     to the view 1 (ScreenManager::set_screen_param 0x7ff270 at 0x48f517, 0x48f527). The sweep sets slot 1 again.
 *     The build draws the tab of the view through the jump table at 0x49134c (0x49072d..0x490737): view 1 the
 *     stages tab (league table 0x491380 for a League_Stage, else the cup rounds 0x492980, 0x490797..0x4907a8),
 *     2 the results, 3 the fixtures 0x493ee0, 4 the schedule 0x4947a0;
 *   - the history screen, comp_screens_open_history_screen 0x498780 (record, 0), built by 0x498a30.
 * The screen of a record is only opened when [0xadadfc][record id] is the object, as the news click tests
 * (0x764470..0x7644dc). The objects of record_utils (ReserveComp, BIntComp, Under21IntComp and the others) are left
 * out: they hold the records of reserve and international squads, have no stage, and Comp::get_stage 0x48d200
 * stops at "comp.cpp 878" (0x48d289) for them. The game never opens their screen. So are the two French
 * placeholders (placeholder below), found by a sweep with France in it (2026-11-12). A pass starts at the first human
 * turn and at the first turn of each September, and takes one screen a turn, so a season's pass is spread over its
 * first months. The log names each screen
 * ("recomp: screen sweep: ... view n"), writes "recomp: screen sweep: built" at its first build and counts the
 * builds, so a run can tell that each screen was drawn. A box of the game while a screen is up is logged after
 * that screen's line (waits.c).
 *
 * RECOMP_SCREEN_SWEEP=stages opens at the first human turn the table of every group of every competition in place of
 * the views (a stage of [+0xc] of type 2; slot 2 of the screen is the stage, 0x490790), then ends the game
 * (tests/seasons/group_tables_run.py).
 *
 * RECOMP_SCREEN_SWEEP=no-rounds does the same, and each group's own count of rounds (+0xa9) is 0 while its table is
 * built: a group that its class does not know then has no rounds at all (stage_schedule.c).
 *
 * RECOMP_SCREEN_SWEEP=schedules opens the Schedule tab (view 4) of every competition at the first human turn of October
 * and of February, in the middle of a season, and then ends the program. A line for each says what the tab shows: its
 * dates, and whether it has the text "The competition has not been scheduled yet." (0x99c2bc); the first and the last
 * date on the screen are pressed, and the view that each opened is named; "stages" counts the stages with a match to
 * come, and "far" those of them with no match day near a date of the tab. From the first turn on, another line names each
 * competition that has no list for the scout duty (tests/seasons/schedule_tabs_run.py, F162, C468).
 *
 * RECOMP_SCREEN_SWEEP=qualifiers compares the tabs of the qualifying competitions of national sides with the matches, over
 * years (sweep_qualifiers below). RECOMP_SCREEN_SWEEP=finals gives a line for each match of a World Cup that was played.
 *
 * RECOMP_SCREEN_SWEEP_DUMP=<folder> also writes the picture of each history screen to <folder>/history-<record id>.bmp
 * (issue 145: the pictures show the rows that the screen draws), or of each group table to table-<record id>-<stage>.bmp. */
#include "win.h"
#include "../rt_host.h"
#include "season_change.h"
#include "season_match_dates.h"
#include "season_nat_qual.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define OPEN_COMP 0x0048f4a0u       /* cdecl (record, int, int, keep) */
#define OPEN_HISTORY 0x00498780u    /* cdecl (record, keep) */
#define SCREENS 0x00b74450u         /* the screen stack */
#define GET_SLOT 0x007ff010u        /* thiscall on SCREENS (slot): its value */
#define SET_SLOT 0x007ff270u        /* thiscall on SCREENS (slot, value, copy) */
#define COMP_OBJECTS 0x00adadfcu    /* the object of each competition record id */
#define COMP_SLOTS 0x00adadf8u
#define RESET 0x0055f7c0u          /* thiscall on a screen manager (1): before a build */
#define DRAW 0x0055f300u           /* thiscall on a screen manager (-1, -1, -1, -1): the screen draw */
#define CHANNEL 0x382au            /* S + this: s16, the channel of the turn */
#define RECORD_SIZE 0x300u         /* S + channel x this: its record */
#define REC_PLAYER 0x7d4u          /* s16: the player; 0 is the local one */
#define REC_NODE 0x7e2u            /* the current node; its first dword is the build function */
#define REC_DISPLAY 0x7fcu         /* the screen manager (Display) of the record */
#define NO_DRAW_FLAG 0x12f53du     /* Display + this: 1 while a build runs */
#define BUILD_TIME 0x12f4fau
#define VIEWS 5                     /* views 1 to 4 and the history screen */
#define MAX_OBJECTS 1024

static int on = -1;
static uint32_t objects[MAX_OBJECTS];
static int count, next_item = -1, pass_season = -1, pushed, built_comp, built_history;
static int waiting;                 /* 1: a competition screen, 2: a history screen, pushed and not built yet */

static int readable(uint32_t p) { return rt_readable(p); }

static uint32_t call(uint32_t fn, int n, const uint32_t *args)
{
    Cpu saved = cpu;
    uint32_t r = rt_callback(fn, n, args);
    if (!rt_unwinding) cpu = saved;
    return r;
}

static uint32_t call_this(uint32_t fn, uint32_t self, int n, const uint32_t *args)
{
    Cpu saved = cpu;
    cpu.ecx = self;
    uint32_t r = rt_callback(fn, n, args);
    if (!rt_unwinding) cpu = saved;
    return r;
}

/* Builds and draws the current screen now, as one pass of ScreenManager::monitor 0x7fc7e0 does for a screen to
 * rebuild (0x7fc985..0x7fca47): the reset 0x55f7c0(1) on the record's screen manager, +0x12f53d set while the
 * build function of the current node runs, then +0x12f53d and +0x12f4fa cleared and, for the local player, the
 * draw 0x55f300(-1, -1, -1, -1). In a season jump the day loop puts its own screen up before the next pass of the
 * loop, so a pushed screen is built here. */
void screen_sweep_build_now(void)
{
    int ch = (int16_t)rd16(g_mem, SCREENS + CHANNEL);
    uint32_t rec = SCREENS + RECORD_SIZE * (uint32_t)ch;
    uint32_t disp = rd32(g_mem, rec + REC_DISPLAY), node = rd32(g_mem, rec + REC_NODE);
    if (ch < 0 || ch > 15 || !readable(disp) || !readable(node)) return;
    uint32_t build = rd32(g_mem, node), one[1] = {1};
    if (!readable(build)) return;
    call_this(RESET, disp, 1, one);
    if (rt_unwinding) return;
    wr32(g_mem, disp + NO_DRAW_FLAG, 1);
    call(build, 0, NULL);
    if (rt_unwinding) return;
    wr32(g_mem, disp + NO_DRAW_FLAG, 0);
    wr32(g_mem, disp + BUILD_TIME, 0);
    if ((int16_t)rd16(g_mem, rec + REC_PLAYER) == 0) {
        uint32_t m[4] = {0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu};
        call_this(DRAW, disp, 4, m);
    }
}

static int sweep_on(void)
{
    if (on < 0) {
        const char *v = getenv("RECOMP_SCREEN_SWEEP");
        on = v && *v == '1';
    }
    return on;
}

/* 1 when the screens of the object can open: its record's slot of [0xadadfc] holds it. */
static int openable(uint32_t obj)
{
    uint32_t rec = readable(obj) ? rd32(g_mem, obj + 4) : 0, table = rd32(g_mem, COMP_OBJECTS);
    if (!readable(rec) || !readable(table)) return 0;
    int32_t id = (int32_t)rd32(g_mem, rec), slots = (int32_t)rd32(g_mem, COMP_SLOTS);
    return id >= 0 && id < slots && rd32(g_mem, table + 4u * (uint32_t)id) == obj;
}

/* The two placeholders that FraFirst::FraFirst 0x5bb160 makes for the French CFA and the lower divisions:
 * FraCfaStubComp (vtable 0x96a994, set again by its destructor at 0x5bb580) and FraLowerStubComp (0x96a904, at
 * 0x5bb5b0). Like the objects of record_utils they have no stage (+0x2c 0, +0xc NULL), so the stages view stops at
 * "comp.cpp 878" (Comp::get_stage 0x48d200), and the game lists neither under Competitions, France. */
static int placeholder(uint32_t obj)
{
    uint32_t vt = readable(obj) ? rd32(g_mem, obj) : 0;
    return vt == 0x0096a994u || vt == 0x0096a904u;
}

static void start_pass(int season)
{
    uint32_t all[MAX_OBJECTS];
    int n = season_change_comps(all, MAX_OBJECTS);
    count = 0;
    for (int i = 0; i < n; i++)
        if (openable(all[i]) && strcmp(season_change_file(all[i]), "record_utils") && !placeholder(all[i]))
            objects[count++] = all[i];
    next_item = 0;
    pass_season = season;
    pushed = built_comp = built_history = 0;
    fprintf(stderr, "recomp: screen sweep: %d/%02d pass of %d competitions (%d objects)\n", season,
            (season + 1) % 100, count, n);
}

static void sweep_stages(void)
{
    static int done;
    const char *v = getenv("RECOMP_SCREEN_SWEEP");
    if (done++ || !v || (strcmp(v, "stages") && strcmp(v, "no-rounds"))) return;
    int no_rounds = !strcmp(v, "no-rounds");
    const char *dump = getenv("RECOMP_SCREEN_SWEEP_DUMP");
    uint32_t all[MAX_OBJECTS];
    int n = season_change_comps(all, MAX_OBJECTS), tables = 0;
    for (int i = 0; i < n; i++) {
        if (!openable(all[i]) || !strcmp(season_change_file(all[i]), "record_utils") || placeholder(all[i])) continue;
        uint32_t rec = rd32(g_mem, all[i] + 4), array = rd32(g_mem, all[i] + 0xcu);
        int stages = readable(array) ? (int32_t)rd32(g_mem, all[i] + 0x2cu) : 0;
        /* A play-off can lie past the count (the Eerste Divisie after six periods, F160): the screen shows a stage up to
         * the current one (0x48d2c8), so the sweep does too, inside the array's own block. */
        int now = (int32_t)rd32(g_mem, all[i] + 0x30u);
        if (readable(array) && now >= stages && now < 64 && rt_is_block(array) &&
            (uint32_t)(now + 1) * 4u <= rt_block_size(array)) stages = now + 1;
        for (int k = 0; k < stages; k++) {
            uint32_t st = rd32(g_mem, array + 4u * (uint32_t)k), a[4] = {rec, 0xfffffffeu, 0xfffffffeu, 0};
            if (!readable(st) || g_mem[st + 0x43u] != 2) continue;
            fprintf(stderr, "recomp: screen sweep: %s (%.51s) stage %d of %d, %d clubs\n", season_change_file(all[i]),
                    win_str(rec + 4), k, stages, (int16_t)rd16(g_mem, st + 0x3eu));
            call(OPEN_COMP, 4, a);
            if (rt_unwinding) return;
            uint32_t s[3] = {2, (uint32_t)k, 0};
            call_this(SET_SLOT, SCREENS, 3, s);
            if (rt_unwinding) return;
            /* The free stack gets 0xee: a value that the build reads and nobody wrote is then no lucky one. */
            memset(g_mem + cpu.esp - 0x8000u, 0xee, 0x8000u);
            uint16_t own = rd16(g_mem, st + 0xa9u);
            if (no_rounds) wr16(g_mem, st + 0xa9u, 0);
            screen_sweep_build_now();
            if (rt_unwinding) return;
            wr16(g_mem, st + 0xa9u, own);
            /* slot 5: the fixture list under the table (0x492457) */
            uint32_t slot = 5, list = call_this(GET_SLOT, SCREENS, 1, &slot);
            if (rt_unwinding) return;
            fprintf(stderr, "recomp: screen sweep: table %d-%d built, %s\n", (int)rd32(g_mem, rec), k,
                    list ? "with fixtures" : "no fixtures");
            if (dump && *dump) {
                char path[1024];
                snprintf(path, sizeof path, "%s/table-%d-%d.bmp", dump, (int)rd32(g_mem, rec), k);
                win_dump_screen(path);
            }
            tables++;
        }
    }
    fprintf(stderr, "recomp: screen sweep: %d group tables drawn\n", tables);
    if (rt_on_fatal) rt_on_fatal();
    exit(0);
}

#define SCHEDULE_CLICK 0x00497dd0u  /* cdecl (widget): a date of the Schedule tab was pressed (action id 0x14, 0x497e5c) */
#define SCHEDULE_DATE 0x14
#define NOT_SCHEDULED 0x0099c2bcu   /* "The competition has not been scheduled yet." (0x494880) */
#define WIDGETS 0xba95eu            /* Display + this: widget 0; 0x18c bytes each, +8 the action id, +0x80 the text (keys.c) */
#define WIDGET_SIZE 0x18cu
#define WIDGETS_USED 0x12e9a0u      /* Display + this: s16, the widgets in use */

static uint32_t slot_value(uint32_t slot) { return call_this(GET_SLOT, SCREENS, 1, &slot); }

/* Presses date widget w of the Schedule tab: the view that the original opens, 2 the results, 3 the fixtures (4: it stays). */
static int press_date(int w)
{
    uint32_t view[3] = {1, 4, 0}, a[1] = {(uint32_t)w};
    call_this(SET_SLOT, SCREENS, 3, view);
    if (rt_unwinding) return 0;
    call(SCHEDULE_CLICK, 1, a);
    return rt_unwinding ? 0 : (int)slot_value(1);
}

#define GAME_DAY 0xae2c90u          /* s16 day of the year, s16 year */
#define FIXTURES 0xae2a58u          /* the year blocks: checks_core.c */
#define FIXTURE_TYPES 0xb64738u
#define NEXT_YEAR 0x112cu
#define BLOCK_YEAR 0x1130u
#define NEAR 3                      /* days */

static long day_number(int y, int d) { return y * 365L + (y - 1) / 4 + d; }

/* The stages (fixture +0x42) of the competition of record rec with a match on day now or after it, and in *far how many of them
 * have no match day near a date of the tab's list (count entries of 0x14 bytes: s16 day +0xc, s16 year +0xe). One match alone
 * can be far from every date (moved for a clash or the weather), a stage cannot: its other matches, back to 60 days before now,
 * count. A stage with one match in all that time says nothing, nor one with up to 4 matches that all
 * are one or two whole weeks after a date: two semi-finals can both be moved out of a week of the European cups (the EFL Cup
 * of 2025/26: drawn for 28 January and 18 February, played on 4 February and 4 March). In *past the days
 * from the last date of the tab to the last match to come (0: none after it).
 * exact (a qualifying competition of a season game, F177: its list comes from its matches): every match day of a stage must
 * be a date of the tab, or the stage is far. */
static int match_stages(uint32_t rec, uint32_t list, int count, long now, int exact, int *far, long *past)
{
    long end = 0, last = 0;
    for (int k = 0; readable(list) && k < count; k++) {
        uint32_t e = list + 0x14u * (uint32_t)k;
        long day = day_number((int16_t)rd16(g_mem, e + 0xe), (int16_t)rd16(g_mem, e + 0xc));
        if (day > end) end = day;
    }
    char coming[256] = {0}, near[256] = {0}, off[256] = {0};
    int matches[256] = {0}, late[256] = {0};
    long on_day[256][6];                /* of the first matches of a stage, for the line below */
    int types = (int8_t)g_mem[FIXTURE_TYPES], blocks = 0, stages = 0;
    uint32_t first = rd32(g_mem, FIXTURES), block = first;
    do {
        if (!readable(block)) break;
        int year = (int16_t)rd16(g_mem, block + BLOCK_YEAR);
        for (int i = 0; i < 366 * 3; i++) {
            long at = day_number(year, i / 3);
            uint32_t lists = at < now - 60 || at > now + 300 ? 0 : rd32(g_mem, block + 4u * (uint32_t)i);
            int on = 0, moved = 0;
            for (int k = 0; readable(list) && readable(lists) && k < count && !on; k++) {
                uint32_t e = list + 0x14u * (uint32_t)k;
                long after = at - day_number((int16_t)rd16(g_mem, e + 0xe), (int16_t)rd16(g_mem, e + 0xc));
                on = labs(after) <= (exact ? 0 : NEAR);
                moved |= after == 7 || after == 14;
            }
            for (int t = 0; readable(lists) && t < types; t++) {
                uint32_t l = rd32(g_mem, lists + 4u * (uint32_t)t), node = readable(l) ? rd32(g_mem, l + 2) : 0;
                for (int n = 0; readable(node) && n < 5000; node = rd32(g_mem, node + 6), n++) {
                    uint32_t f = rd32(g_mem, node);
                    if (!readable(f) || rd32(g_mem, f + 0x14) != rec) continue;
                    coming[g_mem[f + 0x42]] |= at >= now;
                    if (at >= now && at > last) last = at;
                    near[g_mem[f + 0x42]] |= on, off[g_mem[f + 0x42]] |= !on;
                    late[g_mem[f + 0x42]] += moved;
                    if (matches[g_mem[f + 0x42]] < 6) on_day[g_mem[f + 0x42]][matches[g_mem[f + 0x42]]] = at - now;
                    matches[g_mem[f + 0x42]]++;
                }
            }
        }
        block = rd32(g_mem, block + NEXT_YEAR);
    } while (block != first && ++blocks < 8);
    *past = end && last > end ? last - end : 0;
    *far = 0;
    for (int s = 0; s < 256; s++) {
        stages += coming[s];
        if (exact ? !off[s] : !coming[s] || near[s] || matches[s] < 2 || matches[s] <= 4 && late[s] == matches[s]) continue;
        fprintf(stderr, "recomp: screen sweep: %d matches of stage %d of %.51s are far from every date of the tab, in days from today:", matches[s],
                (int8_t)s, win_str(rec + 4));
        for (int i = 0; i < matches[s] && i < 6; i++) fprintf(stderr, " %ld", on_day[s][i]);
        fprintf(stderr, "\n");
        ++*far;
    }
    return stages;
}

/* F169: asking a competition for its match dates (Comp::build_match_date_list 0x48d500: the Schedule tab 0x4948d4, the scout
 * duty 0x7aec36 and 0x7f7111) must change nothing in the game. On every human turn each competition is asked, and the game's
 * own data from before is compared with the data after: the globals, the clubs, and of each competition the object, its table
 * and its stages. Not compared: free memory, the lists themselves, and SCRATCH below, which the original's own code writes on
 * the way: the result dates of Date::add_days 0x54c5b0 and sub_days 0x54c8e0, the text buffers, and the place in the table of
 * random numbers (utils_random 0x90cfc0), which moves with every screen that is opened, as in the original. */
static const struct { uint32_t from, to; } SCRATCH[] = {
    {0xae2420u, 0xae2428u}, {0xae24c0u, 0xae24c8u}, {0xb66174u, 0xb6696cu}, {0xde1f5cu, 0xde2734u}};
static int scratch(uint32_t at)
{
    for (size_t i = 0; i < sizeof SCRATCH / sizeof SCRATCH[0]; i++)
        if (at >= SCRATCH[i].from && at < SCRATCH[i].to) return 1;
    return 0;
}
#define MATCH_DATES 0x0048d500u     /* thiscall on a competition (int *count): a new block, or 0 */
#define FREE 0x009452cau            /* cdecl (block) */
#define GLOBALS 0x00987000u         /* the .data section */
#define GLOBALS_END 0x00de463cu
#define CLUBS 0x00ae23b4u
#define CLUB_COUNT 0x00ae235cu
#define CLUB_SIZE 0x245u
#define STAGES 0xcu                 /* the stages of any competition; the count at +0x2c (season_cup_engine.c) */
typedef struct { uint32_t at, size; const char *what; int comp; uint8_t *was; } Part;

static int add_part(Part *part, int n, uint32_t at, uint32_t size, const char *what, int comp)
{
    if (n >= 8 * MAX_OBJECTS || !size || !readable(at) || !readable(at + size - 1)) return n;
    part[n] = (Part){at, size, what, comp, malloc(size)};
    if (!part[n].was) return n;
    memcpy(part[n].was, g_mem + at, size);
    return n + 1;
}

/* A competition or a stage: the whole block, whose size differs by class (a Cup_Stage 0xb2 bytes, a
 * League_Stage 0xee). A stage slot can still hold the address of a block that is freed (the African Nations Cup): not compared. */
static int add_block(Part *part, int n, uint32_t at, const char *what, int comp)
{
    return rt_heap_live(at) ? add_part(part, n, at, rt_block_size(at), what, comp) : n;
}

/* The scout duty also reads the first and the last row of the list without a test (0x7aec41, 0x7f7118), so on every day a
 * competition must have a list. One line for each that has none, on the first day of it. */
static void ask_dates(const uint32_t *all, int n, int y, int m, int d)
{
    static uint32_t without[MAX_OBJECTS];
    static int none;
    static Part part[8 * MAX_OBJECTS];
    int parts = add_part(part, 0, GLOBALS, GLOBALS_END - GLOBALS, "the globals", -1), asked = 0;
    parts = add_part(part, parts, rd32(g_mem, CLUBS), rd32(g_mem, CLUB_COUNT) * CLUB_SIZE, "the clubs", -1);
    for (int i = 0; i < n; i++) {
        int clubs = (int16_t)rd16(g_mem, all[i] + 0x3eu), stages = (int32_t)rd32(g_mem, all[i] + 0x2cu);
        parts = add_block(part, parts, all[i], "the object", i);
        if (clubs > 0 && clubs <= 64) parts = add_part(part, parts, rd32(g_mem, all[i] + 0xb1u), (uint32_t)clubs * 0x3bu, "the table", i);
        uint32_t list = rd32(g_mem, all[i] + STAGES);
        for (int k = 0; readable(list) && k < stages && k < 32; k++)
            parts = add_block(part, parts, rd32(g_mem, list + 4u * (uint32_t)k), "a stage", i);
    }
    for (int i = 0; i < n; i++) {
        if (!openable(all[i]) || !strcmp(season_change_file(all[i]), "record_utils") || placeholder(all[i])) continue;
        uint32_t esp = cpu.esp;
        cpu.esp -= 16;
        uint32_t a[1] = {cpu.esp}, list = call_this(MATCH_DATES, all[i], 1, a);
        if (!rt_unwinding && list) call(FREE, 1, &list);
        if (rt_unwinding) return;
        cpu.esp = esp;
        asked++;
        int known = list != 0 || none == MAX_OBJECTS;
        for (int k = 0; k < none; k++) known |= without[k] == all[i];
        if (known) continue;
        without[none++] = all[i];
        fprintf(stderr, "recomp: screen sweep: no list of match dates for a scout on %02d.%02d.%04d: %s\n", d, m, y, season_change_file(all[i]));
    }
    static int told;
    for (int i = 0; i < parts; i++) {
        for (uint32_t k = 0; k < part[i].size && told < 200; k++)
            if (part[i].was[k] != g_mem[part[i].at + k] && !scratch(part[i].at + k)) {
                fprintf(stderr, "recomp: screen sweep: asking for the match dates on %02d.%02d.%04d changes %s +0x%x of %s: %d to %d\n", d, m, y,
                        part[i].what, k, part[i].comp < 0 ? "the game" : season_change_file(all[part[i].comp]), part[i].was[k],
                        g_mem[part[i].at + k]);
                told++;
                k |= 3;
            }
        free(part[i].was);
    }
    static int days;
    if (!(days++ % 30))
        fprintf(stderr, "recomp: screen sweep: %d competitions asked for their match dates on %02d.%02d.%04d, %d parts compared\n", asked, d, m, y, parts);
}

static void sweep_schedules(void)
{
    static int passes = -1;
    if (passes < 0) {
        const char *v = getenv("RECOMP_SCREEN_SWEEP");
        passes = v && !strcmp(v, "schedules") ? 0 : 2;
    }
    int y = 0, m = 0, d = 0;
    if (passes > 1 || !win_game_date(&y, &m, &d)) return;
    uint32_t all[MAX_OBJECTS];
    int n = season_change_comps(all, MAX_OBJECTS), tabs = 0;
    ask_dates(all, n, y, m, d);
    if (rt_unwinding || (passes == 0 ? m < 10 : m < 2 || m > 6)) return;
    passes++;
    const char *dump = getenv("RECOMP_SCREEN_SWEEP_DUMP");
    for (int i = 0; i < n; i++) {
        if (!openable(all[i]) || !strcmp(season_change_file(all[i]), "record_utils") || placeholder(all[i])) continue;
        uint32_t rec = rd32(g_mem, all[i] + 4), a[4] = {rec, 0xfffffffeu, 0xfffffffeu, 0}, view[3] = {1, 4, 0};
        call(OPEN_COMP, 4, a);
        if (rt_unwinding) return;
        call_this(SET_SLOT, SCREENS, 3, view);
        if (rt_unwinding) return;
        screen_sweep_build_now();
        if (rt_unwinding) return;
        uint32_t disp = rd32(g_mem, SCREENS + RECORD_SIZE * (uint32_t)(int16_t)rd16(g_mem, SCREENS + CHANNEL) + REC_DISPLAY);
        int used = (int16_t)rd16(g_mem, disp + WIDGETS_USED), dates = 0, first = -1, last = -1, not_scheduled = 0;
        for (int w = 0; w < used; w++) {
            uint32_t at = disp + WIDGETS + WIDGET_SIZE * (uint32_t)w;
            if (rd32(g_mem, at + 8) == SCHEDULE_DATE) {
                if (!dates++) first = w;
                last = w;
            }
            if (!strcmp(win_str(at + 0x80), win_str(NOT_SCHEDULED))) not_scheduled = 1;
        }
        if (dump && *dump) {
            char path[1024];
            snprintf(path, sizeof path, "%s/schedule-%d-%d.bmp", dump, m, (int)rd32(g_mem, rec));
            win_dump_screen(path);
        }
        int exact = season_match_dates_found();
        uint32_t list = slot_value(0x1a);
        int count = rt_unwinding ? 0 : (int)slot_value(0x1b), one = 0, two = 0;
        if (rt_unwinding) return;
        if (dates) one = press_date(first);
        if (rt_unwinding) return;
        if (dates) two = press_date(last);
        if (rt_unwinding) return;
        long now = day_number((int16_t)rd16(g_mem, GAME_DAY + 2), (int16_t)rd16(g_mem, GAME_DAY));
        long past = 0;
        int far = 0, stages = match_stages(rec, list, count, now, exact, &far, &past);
        fprintf(stderr, "recomp: screen sweep: schedule %02d.%02d.%04d %s (%.51s): %s, drawn %u, list %s %d, %d on the screen, "
                        "pressed %d %d, stages %d, far %d, past %ld\n", d, m, y, season_change_file(all[i]), win_str(rec + 4),
                not_scheduled ? "not scheduled" : "dates", rd32(g_mem, all[i] + 0x45), list ? "yes" : "no", count, dates, one, two, stages, far, past);
        tabs++;
    }
    fprintf(stderr, "recomp: screen sweep: %d schedule tabs drawn on %02d.%02d.%04d\n", tabs, d, m, y);
    if (passes < 2) return;
    if (rt_on_fatal) rt_on_fatal();
    exit(0);
}

/* RECOMP_SCREEN_SWEEP=qualifiers (F177, tests/seasons/qualifier_tabs_run.py): the days of every qualifying competition of
 * national sides, over years. On every human turn the matches of the days since the last turn are noted when they have a result
 * (goals +0x43 not -1): "played". On three days a month, and on the turn after a draw or a new stage, each competition is asked
 * for its list as the Schedule tab asks, and a line gives what differs:
 *   lost    a day on which a match of a stage was played, of this edition (+0x2c), and that the list does not have
 *   never   a day of the list before today, since the first turn, on which the stage played no match
 *   ahead   a day from today on with a match of a stage that the list does not have
 *   empty   a day of the list from today on, no later than the last match that is made, without a match; only years in memory */
#define QDAYS 60000
typedef struct { uint32_t rec; int stage, edition, code; long day; } Played;
static Played played[QDAYS];
static int plays;
typedef struct { uint32_t rec; int stage, edition, code; long day; int result; } Match;

/* The edition of its competition that a match belongs to: the year +0x40 of the object when a match with the year `edition` was seen first.
 * The two differ where a stage has a year of its own (Oceania's first ties: season_ofc_first.c). */
static int edition_of(uint32_t rec, int edition)
{
    static struct { uint32_t rec; int edition, of; } seen[4000];
    static int count;
    for (int i = 0; i < count; i++) if (seen[i].rec == rec && seen[i].edition == edition) return seen[i].of;
    uint32_t obj = rd32(g_mem, rd32(g_mem, COMP_OBJECTS) + 4u * rd32(g_mem, rec));
    int of = readable(obj) ? (int16_t)rd16(g_mem, obj + 0x40) : edition;
    if (count < 4000) seen[count].rec = rec, seen[count].edition = edition, seen[count++].of = of;
    return of;
}

/* RECOMP_SCREEN_SWEEP=finals (F192, tests/seasons/world_cup_days_run.py): a match of the World Cup with a result, on its day
 * and at its ground (id, -1 none), with its round code (0x8c the third place, 0x96 the final). */
static void finals_match(uint32_t f, uint32_t rec, int year, long at)
{
    uint32_t obj = rd32(g_mem, rd32(g_mem, COMP_OBJECTS) + 4u * rd32(g_mem, rec)), t[2] = {rd32(g_mem, f + 0x1c), rd32(g_mem, f + 0x20)};
    if (!readable(obj) || strcmp(season_change_file(obj), "world_cup") || !readable(t[0]) || !readable(t[1]) || g_mem[f + 0x43] == 0xff) return;
    fprintf(stderr, "recomp: screen sweep: finals %d stage %d day %ld ground %d code %d: %.50s v %.50s\n", (int16_t)rd16(g_mem, f + 0x2c), (int8_t)g_mem[f + 0x42],
            at - day_number(year, 0), (int32_t)rd32(g_mem, f + 4), (int16_t)rd16(g_mem, f + 0x30), win_str(t[0] + 4), win_str(t[1] + 4));
}

/* The same: the days of the World Cup's Schedule tab, each as stage:day:round code, when they are others than on the turn before (C591). */
static void finals_tab(long now)
{
    static char last[8192];
    char text[8192] = "";
    uint32_t all[MAX_OBJECTS];
    int comps = season_change_comps(all, MAX_OBJECTS);
    for (int i = 0; i < comps; i++) {
        if (!readable(all[i]) || !openable(all[i]) || strcmp(season_change_file(all[i]), "world_cup")) continue;
        uint32_t esp = cpu.esp;
        cpu.esp -= 16;
        uint32_t at = cpu.esp, list = season_schedule_tab_list(all[i], at);
        if (rt_unwinding) return;
        int count = list ? (int)rd32(g_mem, at) : 0, edition = (int16_t)rd16(g_mem, all[i] + 0x40);
        size_t n = (size_t)snprintf(text, sizeof text, "%d:", edition);
        for (int r = 0; r < count && n < sizeof text - 40; r++) {
            uint32_t e = list + 0x14u * (uint32_t)r;
            n += (size_t)snprintf(text + n, sizeof text - n, " %d:%ld:%d", (int)rd32(g_mem, e),
                                  day_number((int16_t)rd16(g_mem, e + 0xe), (int16_t)rd16(g_mem, e + 0xc)) - day_number(edition, 0), (int16_t)rd16(g_mem, e + 0x12));
        }
        if (list) call(FREE, 1, &list);
        if (rt_unwinding) return;
        cpu.esp = esp;
        if (strcmp(text, last)) fprintf(stderr, "recomp: screen sweep: finals tab on day %ld of %s\n", now - day_number(edition, 0), text);
        memcpy(last, text, sizeof last);
        return;
    }
}

static int matches_between(long from, long to, Match *out, int max)
{
    int types = (int8_t)g_mem[FIXTURE_TYPES], n = 0, blocks = 0;
    uint32_t first = rd32(g_mem, FIXTURES), block = first;
    do {
        if (!readable(block)) break;
        int year = (int16_t)rd16(g_mem, block + BLOCK_YEAR);
        for (int i = 0; i < 366 * 3; i++) {
            long at = day_number(year, i / 3);
            uint32_t lists = at < from || at > to ? 0 : rd32(g_mem, block + 4u * (uint32_t)i);
            for (int t = 0; readable(lists) && t < types; t++) {
                uint32_t l = rd32(g_mem, lists + 4u * (uint32_t)t), node = readable(l) ? rd32(g_mem, l + 2) : 0;
                for (int k = 0; readable(node) && k < 5000; node = rd32(g_mem, node + 6), k++) {
                    uint32_t f = rd32(g_mem, node), rec = readable(f) ? rd32(g_mem, f + 0x14) : 0;
                    if (!readable(rec) || readable(rd32(g_mem, rec + 0x5d))) continue;
                    if (!out) {
                        finals_match(f, rec, year, at);
                        continue;
                    }
                    if (!season_fifa_qualifier(rec, rd32(g_mem, f + 0x1c), rd32(g_mem, f + 0x20))) continue;
                    Match m = {rec, (int8_t)g_mem[f + 0x42], (int16_t)rd16(g_mem, f + 0x2c), (int16_t)rd16(g_mem, f + 0x30), at, g_mem[f + 0x43] != 0xff};
                    int j = 0;
                    while (j < n && (out[j].rec != rec || out[j].stage != m.stage || out[j].edition != m.edition || out[j].code != m.code || out[j].day != at)) j++;
                    if (j < n) out[j].result |= m.result;
                    else if (n < max) out[n++] = m;
                }
            }
        }
        block = rd32(g_mem, block + NEXT_YEAR);
    } while (block != first && ++blocks < 8);
    for (int i = 0; i < n; i++) out[i].edition = edition_of(out[i].rec, out[i].edition);
    return n;
}

static int year_loaded(int year)
{
    uint32_t first = rd32(g_mem, FIXTURES), block = first;
    for (int b = 0; readable(block) && b < 8; b++) {
        if ((int16_t)rd16(g_mem, block + BLOCK_YEAR) == year) return 1;
        block = rd32(g_mem, block + NEXT_YEAR);
        if (block == first) break;
    }
    return 0;
}

static int day_year(long day)
{
    int year = 1980;
    while (day_number(year + 1, 0) <= day) year++;
    return year;
}

static void day_text(char *to, size_t size, int stage, long day, long now) { size_t n = strlen(to); snprintf(to + n, size - n, " %d:%+ld", stage, day - now); }

static int no_tab(uint32_t obj)
{
    const char *file = season_change_file(obj);
    return !strcmp(file, "friendly") || !strcmp(file, "record_utils");
}

/* The days of a list for the stages that have no match yet, kept until they have: then a line "planned" gives how many of the
 * days were right, and how far the others were from the nearest match of the stage. */
#define PLANS 6000
static Played plan[PLANS];
static long plan_seen[PLANS];           /* the day on which the list had it first */
static int plans;
static void planned_days(uint32_t rec, int edition, uint32_t list, int count, const Match *m, int n, long now)
{
    static Played all[QDAYS + 8000];            /* the match days of this competition, every edition */
    static int done[PLANS];
    int have = 0;
    for (int k = 0; k < plays; k++) if (played[k].rec == rec) all[have++] = played[k];
    for (int k = 0; k < n; k++) if (m[k].rec == rec) all[have++] = (Played){rec, m[k].stage, m[k].edition, m[k].code, m[k].day};
    for (int i = 0; i < plans; i++) done[i] = 0;
    for (int i = 0; i < plans; i++) {
        Played p = plan[i];
        int made = 0, right = 0, days = 0, over = p.edition != edition;
        long most = 0, end = 0;
        char off_text[500] = "";
        if (done[i] || p.rec != rec) continue;
        for (int k = 0; k < have; k++)
            if (all[k].edition == p.edition && all[k].stage == p.stage && all[k].code == p.code && ++made && all[k].day > end) end = all[k].day;
        if (!made && !over) continue;
        for (int j = i; j < plans; j++) {
            if (plan[j].rec != rec || plan[j].edition != p.edition || plan[j].stage != p.stage || plan[j].code != p.code) continue;
            if (!over && (plan[j].day > end + 14 || !year_loaded(day_year(plan[j].day)))) continue;     /* made later (a stage that gets its groups after its ties), or not in memory */
            long off = 9999, near = 0;
            for (int k = 0; k < have; k++)
                if (all[k].edition == p.edition && all[k].stage == p.stage && all[k].code == p.code && labs(all[k].day - plan[j].day) < off) off = labs(all[k].day - plan[j].day), near = all[k].day;
            if (off) {
                size_t t = strlen(off_text);
                snprintf(off_text + t, sizeof off_text - t, " %ld/%ld:%+ld", plan_seen[j] - now, plan[j].day - now, near ? near - plan[j].day : 9999);
            }
            days++, right += !off, done[j] = 1;
            if (off > most) most = off;
        }
        if (days) fprintf(stderr, "recomp: screen sweep: planned %s edition %d stage %d round %d: %d match days made, %d planned, %d right, %d wrong, up to %ld days%s%s\n",
                season_change_file(rd32(g_mem, rd32(g_mem, COMP_OBJECTS) + 4u * rd32(g_mem, rec))), p.edition, p.stage, p.code, made, days, right, days - right, most, *off_text ? " | first seen/day:off" : "", off_text);
    }
    int keep = 0;
    for (int i = 0; i < plans; i++) if (!done[i]) plan_seen[keep] = plan_seen[i], plan[keep++] = plan[i];
    plans = keep;
    for (int r = 0; r < count && plans < PLANS; r++) {
        uint32_t e = list + 0x14u * (uint32_t)r;
        long on = day_number((int16_t)rd16(g_mem, e + 0xe), (int16_t)rd16(g_mem, e + 0xc));
        Played p = {rec, (int)rd32(g_mem, e), edition, (int16_t)rd16(g_mem, e + 0x12), on};
        int has = on < now;
        for (int k = 0; k < have && !has; k++) has = all[k].edition == edition && all[k].stage == p.stage && all[k].code == p.code;
        for (int i = 0; i < plans && !has; i++) has = plan[i].rec == rec && plan[i].edition == edition && plan[i].stage == p.stage && plan[i].code == p.code && plan[i].day == on;
        if (!has) plan_seen[plans] = now, plan[plans++] = p;
    }
}

static void sweep_qualifiers(void)
{
    static int mode = -1;
    static long last, begin;
    static uint32_t state[MAX_OBJECTS];
    static Match m[8000];
    if (mode < 0) {
        const char *v = getenv("RECOMP_SCREEN_SWEEP");
        mode = v && !strcmp(v, "finals") ? 2 : v && !strcmp(v, "qualifiers");
    }
    int y = 0, mo = 0, d = 0;
    if (!mode || !win_game_date(&y, &mo, &d)) return;
    long now = day_number((int16_t)rd16(g_mem, GAME_DAY + 2), (int16_t)rd16(g_mem, GAME_DAY));
    if (now == last) return;
    if (!last) begin = last = now;
    if (mode == 2) {
        matches_between(last, now - 1, NULL, 0);
        last = now;
        finals_tab(now);
        return;
    }
    int n = matches_between(last, now - 1, m, 8000);
    for (int i = 0; i < n; i++) {
        if (!m[i].result) fprintf(stderr, "recomp: screen sweep: qualifiers: no result on %02d.%02d.%04d, stage %d of %.51s\n", d, mo, y, m[i].stage, win_str(m[i].rec + 4));
        else if (plays < QDAYS) played[plays++] = (Played){m[i].rec, m[i].stage, m[i].edition, m[i].code, m[i].day};
    }
    last = now;
    uint32_t all[MAX_OBJECTS];
    int comps = season_change_comps(all, MAX_OBJECTS), due = d == 1 || d == 11 || d == 21, ready = 0;
    for (int i = 0; i < comps; i++) {
        uint32_t rec = readable(all[i]) ? rd32(g_mem, all[i] + 4) : 0;
        if (!readable(rec) || !openable(all[i]) || readable(rd32(g_mem, rec + 0x5d)) || no_tab(all[i])) continue;
        uint32_t is = rd32(g_mem, all[i] + 0x45) * 1000u + rd32(g_mem, all[i] + 0x30) + 1u;
        int drawn = state[i] != is;
        state[i] = is;
        if (!due && !drawn) continue;
        if (!ready++) n = matches_between(now, now + 800, m, 8000);
        int own = season_qualifying_conf(all[i]) >= 0;          /* those too that never play: their days must not pass */
        int edition = (int16_t)rd16(g_mem, all[i] + 0x40);
        for (int k = 0; k < n && !own; k++) own = m[k].rec == rec && m[k].edition == edition;
        for (int k = 0; k < plays && !own; k++) own = played[k].rec == rec && played[k].edition == edition;
        if (!own) continue;
        uint32_t esp = cpu.esp;
        cpu.esp -= 16;
        uint32_t at = cpu.esp, list = season_schedule_tab_list(all[i], at);
        if (rt_unwinding) return;
        int count = list ? (int)rd32(g_mem, at) : 0;
        /* The tab is asked with +0x45 at 1 (tab_opens): that must not change the days. */
        uint32_t a[1] = {at}, other = list ? call_this(MATCH_DATES, all[i], 1, a) : 0;
        if (rt_unwinding) return;
        if (list && (!other || (int)rd32(g_mem, at) != count || memcmp(g_mem + list, g_mem + other, 0x14u * (size_t)count)))
            fprintf(stderr, "recomp: screen sweep: qualifiers: other days in the tab than in the list, %02d.%02d.%04d, %.51s\n", d, mo, y, win_str(rec + 4));
        if (other) call(FREE, 1, &other);
        if (rt_unwinding) return;
        cpu.esp = esp;
        char text[4][400] = {"", "", "", ""};
        int bad[4] = {0}, days = 0;
        for (int k = 0; k < plays + n; k++) {
            uint32_t of = k < plays ? played[k].rec : m[k - plays].rec;
            int stage = k < plays ? played[k].stage : m[k - plays].stage, has = 0;
            long day = k < plays ? played[k].day : m[k - plays].day;
            if (of != rec || (k < plays ? played[k].edition : m[k - plays].edition) != edition) continue;
            for (int r = 0; r < count; r++) {
                uint32_t e = list + 0x14u * (uint32_t)r;
                long on = day_number((int16_t)rd16(g_mem, e + 0xe), (int16_t)rd16(g_mem, e + 0xc));
                has |= (int)rd32(g_mem, e) == stage && on == day;
            }
            days++;
            if (!has) bad[k < plays ? 0 : 2]++, day_text(text[k < plays ? 0 : 2], sizeof text[0], stage, day, now);
        }
        for (int r = 0; r < count; r++) {
            uint32_t e = list + 0x14u * (uint32_t)r;
            int stage = (int)rd32(g_mem, e), has = 0;
            long on = day_number((int16_t)rd16(g_mem, e + 0xe), (int16_t)rd16(g_mem, e + 0xc)), end = 0;
            for (int k = 0; k < plays; k++) has |= played[k].rec == rec && played[k].edition == edition && played[k].stage == stage && played[k].day == on;
            for (int k = 0; k < n; k++)
                if (m[k].rec == rec && m[k].edition == edition && m[k].stage == stage) {
                    has |= m[k].day == on;
                    if (m[k].day > end) end = m[k].day;
                }
            if (has || on < begin || (on >= now && (on > end || !year_loaded((int16_t)rd16(g_mem, e + 0xe))))) continue;
            bad[on < now ? 1 : 3]++, day_text(text[on < now ? 1 : 3], sizeof text[0], stage, on, now);
        }
        fprintf(stderr, "recomp: screen sweep: qualifiers %04d-%02d-%02d %s (%.51s) edition %d drawn %u stage %d rows %d days %d: lost %d never %d ahead %d empty %d%s%s%s%s%s%s%s%s\n",
                y, mo, d, season_change_file(all[i]), win_str(rec + 4), (int16_t)rd16(g_mem, all[i] + 0x40), rd32(g_mem, all[i] + 0x45),
                (int32_t)rd32(g_mem, all[i] + 0x30), count, days, bad[0], bad[1], bad[2], bad[3], bad[0] ? " | lost" : "", text[0],
                bad[1] ? " | never" : "", text[1], bad[2] ? " | ahead" : "", text[2], bad[3] ? " | empty" : "", text[3]);
        planned_days(rec, edition, list, count, m, n, now);
        if (list) call(FREE, 1, &list);
        if (rt_unwinding) return;
    }
}

void screen_sweep_turn(void)
{
    sweep_qualifiers();
    if (rt_unwinding) return;
    sweep_schedules();
    sweep_stages();
    if (!sweep_on()) return;
    int y = 0, m = 0, d = 0;
    if (!win_game_date(&y, &m, &d)) return;
    int season = m >= 7 ? y : y - 1;
    if (next_item < 0 && (pass_season < 0 || (season != pass_season && m >= 9))) start_pass(season);
    if (next_item < 0) return;
    if (next_item >= count * VIEWS) {
        fprintf(stderr, "recomp: screen sweep: %d/%02d done: %d screens, %d competition screen builds, %d history "
                        "builds\n", pass_season, (pass_season + 1) % 100, pushed, built_comp, built_history);
        next_item = -1;
        return;
    }
    uint32_t obj = objects[next_item / VIEWS];
    int view = next_item % VIEWS + 1;
    next_item++;
    if (!openable(obj)) return;                 /* gone since the pass started */
    uint32_t rec = rd32(g_mem, obj + 4);
    fprintf(stderr, "recomp: screen sweep: %d/%02d on %02d.%02d.%04d: %s (%.51s) view %d\n", pass_season,
            (pass_season + 1) % 100, d, m, y, season_change_file(obj), win_str(rec + 4), view);
    pushed++;
    waiting = view <= 4 ? 1 : 2;
    if (view <= 4) {
        uint32_t a[4] = {rec, 0xfffffffeu, 0xfffffffeu, 0};
        call(OPEN_COMP, 4, a);
        if (rt_unwinding) return;
        if (view > 1) {
            uint32_t s[3] = {1, (uint32_t)view, 0};
            call_this(SET_SLOT, SCREENS, 3, s);
            if (rt_unwinding) return;
        }
    } else {
        uint32_t a[2] = {rec, 0};
        call(OPEN_HISTORY, 2, a);
        if (rt_unwinding) return;
    }
    screen_sweep_build_now();
    const char *dump = view == 5 && !rt_unwinding ? getenv("RECOMP_SCREEN_SWEEP_DUMP") : NULL;
    if (dump && *dump) {
        char path[1024];
        snprintf(path, sizeof path, "%s/history-%d.bmp", dump, (int)rd32(g_mem, rec));
        win_dump_screen(path);
    }
}

/* RECOMP_COMP_MENU_TEST=1 (tests/seasons/comp_menu_run.py, issue 163): at the first start report the history screen of
 * each competition opens and builds, and a line names the items that comp_screens_add_related_comps_menu 0x49d070
 * added to its arrow menu. display.c passes each item's text from the widget create at 0x49d212. */
static int menu_test_on;
static char menu_items[1024];

void screen_sweep_menu_item(uint32_t text)
{
    size_t n = strlen(menu_items);
    if (menu_test_on && n < sizeof menu_items - 1)
        snprintf(menu_items + n, sizeof menu_items - n, "%s%.51s", n ? "|" : "", win_str(text));
}

void rt_comp_menu_test(void)
{
    static int done;
    if (done || !getenv("RECOMP_COMP_MENU_TEST")) return;
    done = 1;
    uint32_t all[MAX_OBJECTS];
    int n = season_change_comps(all, MAX_OBJECTS);
    menu_test_on = 1;
    for (int i = 0; i < n && !rt_unwinding; i++) {
        if (!openable(all[i]) || !strcmp(season_change_file(all[i]), "record_utils")) continue;
        uint32_t rec = rd32(g_mem, all[i] + 4), a[2] = {rec, 0};
        menu_items[0] = 0;
        call(OPEN_HISTORY, 2, a);
        if (rt_unwinding) break;
        screen_sweep_build_now();
        if (rt_unwinding) break;
        fprintf(stderr, "recomp: comp menu: %.51s [%.51s]: %s\n", win_str(rec + 4), win_str(rec + 0x38), menu_items);
    }
    menu_test_on = 0;
    fprintf(stderr, "recomp: comp menu: done\n");
}

void o_0048fcd0(void);
void o_00498a30(void);

/* The builds of the two screens: counted while the sweep runs, else the original as it is. */
static void built(int kind)
{
    if (!sweep_on() || next_item < 0) return;
    if (kind == 1) built_comp++;
    else built_history++;
    if (waiting == kind) {                      /* the first build of the screen pushed last */
        fprintf(stderr, "recomp: screen sweep: built\n");
        waiting = 0;
    }
}

RT_WRAP(0048fcd0, sweep_comp_build)
{
    built(1);
    o_0048fcd0();
}

RT_WRAP(00498a30, sweep_history_build)
{
    built(2);
    o_00498a30();
}
