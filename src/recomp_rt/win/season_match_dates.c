/* The list of match days of a competition in a season game (C468, F162).
 *
 * Comp::build_match_date_list 0x48d500 (the Schedule tab, the scout duty) asks the competition's class for the table of each
 * stage from -1 to +0x2c - 1 (create_schedule, vtable +0x3c, 0x48d5c4). The class knows the format of 2001/02 only, so for a cup
 * whose stages come from the season code the list had the class's days: the EFL Trophy its Northern and Southern Section, the
 * AFC Champions League days on which nobody plays, a cup of a chain one round that is never played, the Russian Cup the rounds
 * before its groups alone. A cup in phases of a League class had no list at all before its first stage, and the scout duty
 * reads the first and the last row without a test (0x7aec41, 0x7f7118).
 *
 * Here such a cup gets its own days: a stage that is made gives the days of its own table, one that is not made yet the days
 * that its engine plans, and the cup's own round table (stage -1) stays where it is played. Another competition of a season
 * game gets the days of the tables that its matches were drawn from, where the class now says others for the same rounds
 * (drawn_days). The base game keeps the original's list.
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
#include "season_split.h"
#include "season_uefa_days.h"

#include <stdlib.h>
#include <string.h>

#define COMP_RECORD 0x4u
#define COMP_STAGES 0xcu
#define COMP_STAGE_NOW 0x30u
#define COMP_YEAR 0x40u
#define COMP_DRAWN 0x45u                /* the draw is made (the tab: 0x494855) */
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
    for (int i = 0; !d->every && i < d->n; i++) {            /* the groups of a stage play on the same days: one row, of the first group */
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

static int group_name(uint32_t st)
{
    int name = (int16_t)rd16(g_mem, st + STAGE_NAME);
    return name >= NAME_GROUP_A && name <= NAME_GROUP_H ? SEASON_DATES_GROUPS : name;
}

static void group_days(uint32_t st, int stage, int year, int name, SeasonDates *d)
{
    int n = (int16_t)rd16(g_mem, st + MATCH_DAY_COUNT);
    uint32_t t = rd32(g_mem, st + MATCH_DAYS);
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
    if (!own && !rt_unwinding) own = season_club_world_dates(comp, now, d);
    return own;
}

static SeasonDate row_of(uint32_t r)
{
    return (SeasonDate){(int32_t)rd32(g_mem, r), (int32_t)rd32(g_mem, r + 4), (int16_t)rd16(g_mem, r + 0xe),
                        (int16_t)rd16(g_mem, r + 0xc), (int16_t)rd16(g_mem, r + 0x10), (int16_t)rd16(g_mem, r + 0x12)};
}

static int compare(const void *a, const void *b);

/* 1 when the m rows of a table are days about the season `year` and have every round of the n rows of the class. */
static int holds_rounds(const SeasonDate *t, int m, const SeasonDate *class, int n, int year)
{
    if (n < 2 || m < n) return 0;
    for (int i = 0; i < m; i++)
        if (t[i].year < year - 1 || t[i].year > year + 2) return 0;
    for (int i = 0; i < n; i++) {
        int k = 0;
        while (k < m && (t[k].round != class[i].round || t[k].code != class[i].code)) k++;
        if (k == m) return 0;
    }
    return 1;
}

/* Any other competition of a season game whose draw is made. The class is asked again on the day of the list, and the season
 * code's answer can depend on that day (the calendar of the Irish cups, the groups of the OFC Nations Cup): then it is not the
 * table that the matches were drawn from. That table is in the object: a cup's rounds at +0xa3 (0x4c160d), a league's match
 * days at +0xba, and the same in a stage. It takes the place of the class's rows where it has each of their rounds
 * (holds_rounds). Else the class's rows stay: for a stage that is not made yet, a league whose table ends at its split, and a
 * competition of one match, which has no table there. A league with a split also gets the days after it. Returns 0 when no stage changes: the original's list stays then. */
static int drawn_days(uint32_t comp, int now, int year, uint32_t list, int count, SeasonDates *d)
{
    uint32_t stages = rd32(g_mem, comp + COMP_STAGES);
    int changed = 0;
    SeasonDate *class = malloc(sizeof *class * (size_t)count);
    if (!class) return 0;
    d->every = 1;                                               /* the class lists a day twice too */
    for (int s = -1; s < 64; s++) {
        int n = 0, was = d->n;
        for (int i = 0; i < count; i++) {
            class[n] = row_of(list + ROW_SIZE * (uint32_t)i);
            n += class[n].stage == s;
        }
        if (!n) continue;
        uint32_t st = s < 0 ? comp : s <= now && readable(stages) ? rd32(g_mem, stages + 4u * (uint32_t)s) : 0;
        int cup = class[0].code != 0;                           /* a match day has the round code 0 */
        if (readable(st) && (s < 0 || rd32(g_mem, st) == (cup ? VT_CUP_STAGE : VT_LEAGUE_STAGE))) {
            if (cup) knockout_days(st, s, year, class[0].first, d);
            else group_days(st, s, year, class[0].first, d);
        }
        int same = d->n - was == n;
        qsort(class, (size_t)n, sizeof *class, compare);
        qsort(d->row + was, (size_t)(d->n - was), sizeof *d->row, compare);
        for (int i = 0; same && i < n; i++) same = !compare(&class[i], &d->row[was + i]);
        if (holds_rounds(d->row + was, d->n - was, class, n, year)) {
            changed |= !same;
            continue;
        }
        d->n = was;
        for (int i = 0; i < n && d->n < SEASON_DATES_MAX; i++) d->row[d->n++] = class[i];
    }
    /* A league that splits after its table: the days after the split follow the table's, which are all that the class gives. */
    int day[64][2], more = d->n ? season_split_days(comp, day, 64) : 0, round = 0;
    for (int i = 0; i < d->n; i++) round += d->row[i].stage == -1;
    for (int i = 0; i < more && d->n < SEASON_DATES_MAX; i++, changed = 1)
        d->row[d->n++] = (SeasonDate){-1, round + i, day[i][0], day[i][1], d->row[0].first, 0};
    free(class);
    return changed;
}

uint32_t season_match_dates(uint32_t comp, uint32_t list, uint32_t count_at)
{
    if (!readable(comp) || !readable(count_at) || !season_code_on()) return list;
    int now = (int32_t)rd32(g_mem, comp + COMP_STAGE_NOW), year = (int16_t)rd16(g_mem, comp + COMP_YEAR);
    SeasonDates *d = calloc(1, sizeof *d);
    if (!d) return list;
    int own = planned(comp, now, d), count = readable(list) ? (int32_t)rd32(g_mem, count_at) : 0;
    int base = season_start_year() == SEASON_FIRST_YEAR && !season_changing_rules();
    int keep = !own && (!count || base || !rd32(g_mem, comp + COMP_DRAWN));
    if (rt_unwinding || keep || (!own && !drawn_days(comp, now, year, list, count, d))) {
        free(d);
        return list;
    }
    uint32_t stages = rd32(g_mem, comp + COMP_STAGES);
    for (int s = 0; own && readable(stages) && s <= now && s < 64; s++) {
        uint32_t st = rd32(g_mem, stages + 4u * (uint32_t)s);
        uint32_t vtable = readable(st) ? rd32(g_mem, st) : 0;
        if (vtable == VT_LEAGUE_STAGE) group_days(st, s, year, group_name(st), d);
        else if (vtable == VT_CUP_STAGE) knockout_days(st, s, year, season_chain_stage_name(comp, s), d);
    }
    int rounds = (int16_t)rd16(g_mem, comp + ROUND_COUNT);      /* the class's later rounds are not played (season_cup_groups.c) */
    for (int i = 0; own == 2 && i < count && d->n < SEASON_DATES_MAX; i++) {
        SeasonDate row = row_of(list + ROW_SIZE * (uint32_t)i);
        if (row.stage == -1 && row.round < rounds) d->row[d->n++] = row;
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
