/* The list of match days of a cup whose stages the season code plays (C468, F162).
 *
 * Comp::build_match_date_list 0x48d500 (the Schedule tab, the scout duty) asks the competition's class for the table of each
 * stage from -1 to +0x2c - 1 (create_schedule, vtable +0x3c, 0x48d5c4). The class knows the format of 2001/02 only, so for a cup
 * whose stages come from the season code the list had the class's days: the EFL Trophy its Northern and Southern Section, the
 * AFC Champions League days on which nobody plays, a cup of a chain one round that is never played, the Russian Cup the rounds
 * before its groups alone. A cup in phases of a League class had no list at all before its first stage, and the scout duty
 * reads the first and the last row without a test (0x7aec41, 0x7f7118).
 *
 * Here such a cup gets its own days: a stage that is made gives the days of its own table, one that is not made yet the days
 * that its engine plans, and the cup's own round table (stage -1) stays where it is played. Every other competition keeps
 * the original's list. The base game has none of these cups (each engine tests it), so its list is the original's.
 *
 * A row, 0x14 bytes (0x48d6fc..0x48d72c, 0x48d955..0x48d987): s32 stage, s32 round, s32 competition id, s16 day of the year,
 * s16 year, s16 stage name, s16 round code. A made stage: a League_Stage's match days are at +0xba, 0x41 bytes each (day +0, year
 * after the cup's +2, 0x48d615..0x48d61d), their count at +0xa9, its name at +0x3a; a Cup_Stage's rounds at +0xa3, 0x68 bytes
 * each (day +3, year +5, code +7, legs +0x21, days to the second leg +0x22; with bit 0x100 of +0xd the other weekdays of the
 * round are in 8 slots of 7 bytes, weekday +0x27 and kind +0x29: 3 a match day, 0xff the end, 0x48d7a1..0x48d877). */
#include "win.h"
#include "season.h"
#include "season_change.h"
#include "season_match_dates.h"
#include "season_uefa_days.h"

#include <stdlib.h>
#include <string.h>

#define COMP_RECORD 0x4u
#define COMP_STAGES 0xcu
#define COMP_STAGE_NOW 0x30u
#define COMP_YEAR 0x40u
#define STAGE_NAME 0x3au
#define ROUND_COUNT 0x3cu
#define ROUNDS 0xa3u
#define ROUND_SIZE 0x68u
#define MATCH_DAY_COUNT 0xa9u
#define MATCH_DAYS 0xbau
#define MATCH_DAY_SIZE 0x41u
#define VT_LEAGUE_STAGE 0x0096d0f0u
#define VT_CUP_STAGE 0x00969468u
#define NAME_GROUP_A 0x43d              /* Group A to Group H: "Phase 1 Group Stage" on the tab (0x4b028f) */
#define NAME_GROUP_H 0x444
#define ROW_SIZE 0x14u
#define F_MALLOC 0x00944e46u
#define F_FREE 0x009452cau

static int readable(uint32_t p) { return rt_readable(p); }

static uint32_t call_cdecl(uint32_t fn, uint32_t arg)
{
    Cpu saved = cpu;
    uint32_t r = rt_callback(fn, 1, &arg);
    if (!rt_unwinding) cpu = saved;
    return r;
}

static void add(SeasonDates *d, int stage, int round, long abs, int first, int code)
{
    int y, m, day;
    season_from_abs_day(abs, &y, &m, &day);
    SeasonDate row = {stage, round, y, (int)(abs - season_abs_day(y, 1, 1)), first, code};
    for (int i = 0; i < d->n; i++) {            /* the groups of a stage play on the same days: one row, of the first group */
        const SeasonDate *r = &d->row[i];
        if (r->year == row.year && r->day == row.day && r->first == first && r->code == code) return;
    }
    if (d->n < SEASON_DATES_MAX) d->row[d->n++] = row;
}

void season_dates_add(SeasonDates *d, int stage, int round, int year, int month, int day, int first, int code)
{
    add(d, stage, round, season_abs_day(year, month + 1, day), first, code);
}

void season_dates_round(SeasonDates *d, int stage, int round, int year, int month, int day, int legs, int gap, int first, int code)
{
    long abs = season_abs_day(year, month + 1, day);
    add(d, stage, round, abs, first, legs == 2 ? code + 3 : code);
    if (legs == 2) add(d, stage, round, abs + gap, first, code + 4);
}

static void group_days(uint32_t st, int stage, int year, SeasonDates *d)
{
    int n = (int16_t)rd16(g_mem, st + MATCH_DAY_COUNT), name = (int16_t)rd16(g_mem, st + STAGE_NAME);
    uint32_t t = rd32(g_mem, st + MATCH_DAYS);
    if (name >= NAME_GROUP_A && name <= NAME_GROUP_H) name = SEASON_DATES_GROUPS;
    for (int i = 0; readable(t) && i < n && i < 128; i++, t += MATCH_DAY_SIZE)
        add(d, stage, i, season_abs_day(year + (int16_t)rd16(g_mem, t + 2), 1, 1) + (int16_t)rd16(g_mem, t), name, 0);
}

static void knockout_days(uint32_t st, int stage, int year, int name, SeasonDates *d)
{
    int n = (int16_t)rd16(g_mem, st + ROUND_COUNT);
    uint32_t t = rd32(g_mem, st + ROUNDS);
    for (int i = 0; readable(t) && i < n && i < 32; i++, t += ROUND_SIZE) {
        long abs = season_abs_day(year + (int8_t)g_mem[t + 5], 1, 1) + (int16_t)rd16(g_mem, t + 3);
        int y, m, day, code = (int16_t)rd16(g_mem, t + 7);
        season_from_abs_day(abs, &y, &m, &day);
        for (uint32_t s = t + 0x27; (rd16(g_mem, t + 0xd) & 0x100) && s < t + 0x27 + 56 && g_mem[s + 2] != 0xff; s += 7) {
            int oy, om, od;
            if (g_mem[s + 2] != 3) continue;
            season_weekday_date(y, m - 1, day, (int8_t)g_mem[s], &oy, &om, &od);
            season_dates_add(d, stage, i, oy, om, od, name, code);
        }
        season_dates_round(d, stage, i, y, m - 1, day, g_mem[t + 0x21], g_mem[t + 0x22], name, code);
    }
}

static int compare(const void *a, const void *b)
{
    const SeasonDate *x = a, *y = b;
    if (x->year != y->year) return x->year - y->year;
    if (x->day != y->day) return x->day - y->day;
    if (x->first != y->first) return x->first - y->first;
    if (x->code != y->code) return x->code - y->code;
    return x->stage != y->stage ? x->stage - y->stage : x->round - y->round;
}

static int planned(uint32_t comp, int now, SeasonDates *d)
{
    int own = season_cup_forms_dates(comp, now, d);             /* in the order of season_cup_groups_advance */
    if (!own && !rt_unwinding) own = season_cup_phases_dates(comp, now, d);
    if (!own && !rt_unwinding) own = season_cup_groups_dates(comp, now, d);
    if (!own && !rt_unwinding) own = season_chain_dates(comp, now, d);
    return own;
}

uint32_t season_match_dates(uint32_t comp, uint32_t list, uint32_t count_at)
{
    if (!readable(comp) || !readable(count_at) || !season_code_on()) return list;
    int now = (int32_t)rd32(g_mem, comp + COMP_STAGE_NOW), year = (int16_t)rd16(g_mem, comp + COMP_YEAR);
    SeasonDates *d = calloc(1, sizeof *d);
    if (!d) return list;
    int own = planned(comp, now, d);
    if (!own || rt_unwinding) {
        free(d);
        return list;
    }
    uint32_t stages = rd32(g_mem, comp + COMP_STAGES);
    for (int s = 0; readable(stages) && s <= now && s < 64; s++) {
        uint32_t st = rd32(g_mem, stages + 4u * (uint32_t)s);
        uint32_t vtable = readable(st) ? rd32(g_mem, st) : 0;
        if (vtable == VT_LEAGUE_STAGE) group_days(st, s, year, d);
        else if (vtable == VT_CUP_STAGE) knockout_days(st, s, year, season_chain_stage_name(comp, s), d);
    }
    int rounds = (int16_t)rd16(g_mem, comp + ROUND_COUNT);      /* the class's later rounds are not played (season_cup_groups.c) */
    for (int i = 0, n = own == 2 && readable(list) ? (int32_t)rd32(g_mem, count_at) : 0; i < n && d->n < SEASON_DATES_MAX; i++) {
        uint32_t r = list + ROW_SIZE * (uint32_t)i;
        if ((int32_t)rd32(g_mem, r) != -1 || (int32_t)rd32(g_mem, r + 4) >= rounds) continue;
        d->row[d->n++] = (SeasonDate){-1, (int32_t)rd32(g_mem, r + 4), (int16_t)rd16(g_mem, r + 0xe), (int16_t)rd16(g_mem, r + 0xc),
                                      (int16_t)rd16(g_mem, r + 0x10), (int16_t)rd16(g_mem, r + 0x12)};
    }
    uint32_t t = d->n ? call_cdecl(F_MALLOC, ROW_SIZE * (uint32_t)d->n) : 0;
    if (rt_unwinding || !readable(t)) {
        free(d);
        return list;
    }
    qsort(d->row, (size_t)d->n, sizeof d->row[0], compare);
    uint32_t id = rd32(g_mem, rd32(g_mem, comp + COMP_RECORD));
    for (int i = 0; i < d->n; i++) {
        uint32_t r = t + ROW_SIZE * (uint32_t)i;
        wr32(g_mem, r, (uint32_t)d->row[i].stage), wr32(g_mem, r + 4, (uint32_t)d->row[i].round), wr32(g_mem, r + 8, id);
        wr16(g_mem, r + 0xc, (uint16_t)d->row[i].day), wr16(g_mem, r + 0xe, (uint16_t)d->row[i].year);
        wr16(g_mem, r + 0x10, (uint16_t)d->row[i].first), wr16(g_mem, r + 0x12, (uint16_t)d->row[i].code);
    }
    wr32(g_mem, count_at, (uint32_t)d->n);
    free(d);
    if (readable(list)) call_cdecl(F_FREE, list);
    return t;
}
