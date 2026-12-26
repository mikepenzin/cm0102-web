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
 * (drawn_days). A qualifying competition gets the days of its matches (stored_days, F177), and so does a World Cup of 48 teams, whose
 * ties each have a day of their own (C591). The base game keeps the original's
 * list.
 *
 * A row, 0x14 bytes (0x48d6fc..0x48d72c, 0x48d955..0x48d987): s32 stage, s32 round, s32 competition id, s16 day of the year,
 * s16 year, s16 stage name, s16 round code. A made stage: a League_Stage's match days are at +0xba, 0x41 bytes each (day +0, year
 * after the cup's +2, 0x48d615..0x48d61d), their count at +0xa9, its name at +0x3a; a Cup_Stage's rounds at +0xa3, 0x68 bytes
 * each (day +3, year +5, code +7, legs +0x21, days to the second leg +0x22; with bit 0x100 of +0xd the other weekdays of the
 * round are in 8 slots of 7 bytes, weekday +0x27 and kind +0x29: 3 a match day, 0xff the end, 0x48d7a1..0x48d877). */
#include "win.h"
#include "../host.h"
#include "season.h"
#include "season_change.h"
#include "season_intl.h"
#include "season_match_dates.h"
#include "season_split.h"
#include "season_uefa_days.h"
#include "season_wc48.h"

#include <fcntl.h>
#include <stdio.h>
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
    if (!own && !rt_unwinding) own = season_cc26_dates(comp, now, d);
    if (!own && !rt_unwinding) own = season_nl_dates(comp, d);
    return own;
}

static SeasonDate row_of(uint32_t r)
{
    return (SeasonDate){(int32_t)rd32(g_mem, r), (int32_t)rd32(g_mem, r + 4), (int16_t)rd16(g_mem, r + 0xe),
                        (int16_t)rd16(g_mem, r + 0xc), (int16_t)rd16(g_mem, r + 0x10), (int16_t)rd16(g_mem, r + 0x12)};
}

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

/* F177: a qualifier of two national sides moves on its own to a FIFA day when it is made (season_friendly_dates.c), and the table
 * of its stage keeps the day before the move. So the days come from the fixture store: year blocks in a ring, 3 slices a day, a
 * list for each type (checks_core.c). The ring holds two years; set_year 0x5aa2d0 writes the year it leaves to
 * fixtures_<year>.tmp (0x5ac060: the count, then the fixtures of 0x4f bytes), and load_fixtures 0x5ac3b0 reads it again. A year
 * that is not in the ring is read from that file here, with host calls: asking the game for it would change the ring. */
#define FIXTURES 0xae2a58u
#define FIXTURE_TYPES 0xb64738u         /* s8 */
#define NEXT_YEAR 0x112cu
#define BLOCK_YEAR 0x1130u
#define FIXTURE_SIZE 0x4fu
#define RECORDS 0xae23d0u               /* the competition records, 0x6b bytes each (0x5ac4d3) */
#define RECORD_SIZE 0x6bu
#define RECORD_NATION 0x5du             /* 0 for an international competition (0x48dd70) */
#define CLUBS 0xae23b4u                 /* 0x245 bytes each (0x5ac497) */
#define CLUB_SIZE 0x245u
#define GAME_DATE 0xae2c90u             /* s16 day of the year, s16 year */
#define STORED_MAX 1000
#define STAGE_DAYS 128
#define FIX_DAY 0x2au                   /* s16 */
#define FIX_EDITION 0x2cu               /* s16: the year +0x40 of the competition when the match was made */
#define FIX_ROUND 0x30u                 /* s16 round code, 0 for a match day of a table (fixture_season_end.c) */
#define FIX_STAGE 0x42u                 /* s8 */
typedef struct { long day; int stage, code; } Stored;
/* finals: a World Cup of 48 teams. first: Oceania's first ties have a stage of its own year, the one before +0x40, because they are played in it (season_ofc_first.c build),
 * and the stage is gone after the draw of the groups. The section's cycle has four years, so no other edition has that year. For another
 * competition it is the edition. other: matches of clubs, or a finals tournament. */
typedef struct { uint32_t rec; int edition, first, n, other, finals; Stored *day; } Store;

static int by_stage_day(const void *a, const void *b)
{
    const Stored *x = a, *y = b;
    if (x->stage != y->stage) return x->stage < y->stage ? -1 : 1;
    if (!x->code != !y->code) return x->code ? 1 : -1;
    return x->day < y->day ? -1 : x->day > y->day;
}

static void store_day(Store *o, long day, int stage, int code, uint32_t home, uint32_t away)
{
    if (!o->n && !o->finals && !season_fifa_qualifier(o->rec, home, away)) o->other = 1;
    if (o->other) return;
    for (int i = 0; i < o->n; i++)
        if (o->day[i].day == day && o->day[i].stage == stage && !o->day[i].code == !code) return;
    if (o->n < STORED_MAX) o->day[o->n++] = (Stored){day, stage, code};
}

static int le32(const uint8_t *b) { return (int32_t)((uint32_t)b[0] | (uint32_t)b[1] << 8 | (uint32_t)b[2] << 16 | (uint32_t)b[3] << 24); }

static int le16(const uint8_t *b) { return (int16_t)(b[0] | b[1] << 8); }

static void file_year(Store *o, int year)
{
    static uint8_t buf[FIXTURE_SIZE * 4096];
    char name[32], host[2048];
    snprintf(name, sizeof name, "fixtures_%d.tmp", year);
    int fd = win_existing_file(name, host, sizeof host) ? host_open(host, O_RDONLY, 0) : -1;
    if (fd < 0) return;
    int left = host_read(fd, buf, 4) == 4 ? le32(buf) : 0, id = (int)((o->rec - rd32(g_mem, RECORDS)) / RECORD_SIZE);
    uint32_t clubs = rd32(g_mem, CLUBS);
    long day0 = season_abs_day(year, 1, 1);
    while (left > 0 && !o->other) {
        int n = left < 4096 ? left : 4096;
        if (host_read(fd, buf, (uint32_t)n * FIXTURE_SIZE) != (long)n * (long)FIXTURE_SIZE) break;
        for (const uint8_t *f = buf; f < buf + (uint32_t)n * FIXTURE_SIZE; f += FIXTURE_SIZE)
            if (le32(f) == id && (le16(f + FIX_EDITION) == o->edition || le16(f + FIX_EDITION) == o->first))
                store_day(o, day0 + le16(f + FIX_DAY), (int8_t)f[FIX_STAGE], le16(f + FIX_ROUND), clubs + (uint32_t)le32(f + 0xc) * CLUB_SIZE,
                          clubs + (uint32_t)le32(f + 0x10) * CLUB_SIZE);
        left -= n;
    }
    host_close(fd);
}

static void memory_year(Store *o, uint32_t block, int year)
{
    int types = (int8_t)g_mem[FIXTURE_TYPES];
    long day0 = season_abs_day(year, 1, 1);
    for (int i = 0; i < 366 * 3; i++) {
        uint32_t lists = rd32(g_mem, block + 4u * (uint32_t)i);
        for (int t = 0; readable(lists) && t < types; t++) {
            uint32_t l = rd32(g_mem, lists + 4u * (uint32_t)t), node = readable(l) ? rd32(g_mem, l + 2) : 0;
            for (int k = 0; readable(node) && k < 5000 && !o->other; node = rd32(g_mem, node + 6), k++) {
                uint32_t f = rd32(g_mem, node);
                int edition = readable(f) && rd32(g_mem, f + 0x14) == o->rec ? (int16_t)rd16(g_mem, f + FIX_EDITION) : 0;
                if (edition && (edition == o->edition || edition == o->first))
                    store_day(o, day0 + i / 3, (int8_t)g_mem[f + FIX_STAGE], (int16_t)rd16(g_mem, f + FIX_ROUND), rd32(g_mem, f + 0x1c), rd32(g_mem, f + 0x20));
            }
        }
    }
}

/* The days on which each stage has a match of this edition in the store, each once, by stage, table or cup round, and day. 0 for
 * another competition than a qualifying one or a World Cup of 48 teams. */
static int stored(uint32_t comp, const SeasonDates *d, Stored *out)
{
    const char *file = season_change_file(comp);
    int edition = (int16_t)rd16(g_mem, comp + COMP_YEAR), oceania = file && !strcmp(file, "wc_oceania_league");
    Store o = {rd32(g_mem, comp + COMP_RECORD), edition, edition - oceania, 0, 0, season_wc48(comp), out};
    if (!d->n || !readable(o.rec) || readable(rd32(g_mem, o.rec + RECORD_NATION))) return 0;
    int year = o.edition, last = (int16_t)rd16(g_mem, GAME_DATE + 2);
    for (int i = 0; i < d->n; i++) {
        if (d->row[i].year < year) year = d->row[i].year;
        if (d->row[i].year > last) last = d->row[i].year;
    }
    if (o.first < year) year = o.first;
    year--, last += 2;                  /* a match can lie in another year than the table's (CONCACAF, 2024: June 2025) */
    for (; year <= last && !o.other; year++) {
        uint32_t first = rd32(g_mem, FIXTURES), block = first;
        int b = 0;
        while (readable(block) && (int16_t)rd16(g_mem, block + BLOCK_YEAR) != year && b++ < 100) {
            block = rd32(g_mem, block + NEXT_YEAR);
            if (block == first) block = 0;
        }
        if (readable(block)) memory_year(&o, block, year);
        else file_year(&o, year);
    }
    if (o.other) return 0;
    qsort(out, (size_t)o.n, sizeof *out, by_stage_day);
    return o.n;
}

/* Which day of the store each of the n days of a table went to: in order, with the fewest days of moves in all. to[i] is the
 * index in s, or -1 (more days in the table than in the store). used[j]: s[j] has a day of the table. */
static void pair_days(const long *t, int n, const Stored *s, int m, int *to, int *used)
{
    static long cost[STAGE_DAYS + 1][STAGE_DAYS + 1];
    const long far = 1L << 40;
    int skip = n > m ? n - m : 0, drop = m > n ? m - n : 0;     /* only the longer one leaves days out */
    for (int i = 0; i <= n; i++)
        for (int j = 0; j <= m; j++) {
            cost[i][j] = i || j ? far : 0;
            if (i && j && cost[i - 1][j - 1] + labs(t[i - 1] - s[j - 1].day) < cost[i][j]) cost[i][j] = cost[i - 1][j - 1] + labs(t[i - 1] - s[j - 1].day);
            if (i && skip && cost[i - 1][j] < cost[i][j]) cost[i][j] = cost[i - 1][j];
            if (j && drop && cost[i][j - 1] < cost[i][j]) cost[i][j] = cost[i][j - 1];
        }
    for (int j = 0; j < m; j++) used[j] = 0;
    for (int i = n, j = m; i > 0 || j > 0;) {
        if (i && j && cost[i][j] == cost[i - 1][j - 1] + labs(t[i - 1] - s[j - 1].day)) to[--i] = --j, used[j] = 1;
        else if (i && skip && cost[i][j] == cost[i - 1][j]) to[--i] = -1;
        else j--;
    }
}

static int found;                       /* the last list has the days of a qualifier of its competition */

/* The vtable of stage s of the competition when it is made, else 0. */
static uint32_t made(uint32_t comp, int s)
{
    uint32_t stages = rd32(g_mem, comp + COMP_STAGES), st = 0;
    if (s >= 0 && s <= (int32_t)rd32(g_mem, comp + COMP_STAGE_NOW) && readable(stages)) st = rd32(g_mem, stages + 4u * (uint32_t)s);
    return readable(st) ? rd32(g_mem, st) : 0;
}

/* The rows of one kind: 0 the match days of a table, 1 every round of a cup, else the rounds with that code. */
static int of_kind(int code, int cup) { return cup > 1 ? code == cup : (code != 0) == cup; }

/* Puts the m days of the store that the match days (cup 0) or the cup rounds (cup 1, or one round code) of a stage have in their rows of d. Both
 * can be in one stage: Asia plays its first ties in stage 0, and the draw puts a group there. A day of the table without a match of its own goes, but
 * - before the career: a round that was played before the first day may have no match in the store;
 * - from today on, after the last match that is made: a round that is still to be made. But a table has all its matches at once, and
 *   after the draw a stage that is made as a table has no cup rounds of the class to come, nor the other way round.
 * Returns 1 when a row changes. */
static int stage_days(uint32_t comp, int stage, int cup, const Stored *s, int m, SeasonDates *d)
{
    long now = season_abs_day((int16_t)rd16(g_mem, GAME_DATE + 2), 1, 1) + (int16_t)rd16(g_mem, GAME_DATE);
    long career = season_abs_day(season_start_year(), 7, 1), t[STAGE_DAYS];
    int row[STAGE_DAYS], to[STAGE_DAYS], used[STAGE_DAYS], n = 0, changed = 0, all = 0;
    uint32_t is = made(comp, stage);
    if (is == VT_LEAGUE_STAGE) all = cup ? rd32(g_mem, comp + COMP_DRAWN) != 0 : m > 0;
    if (is == VT_CUP_STAGE) all = !cup && rd32(g_mem, comp + COMP_DRAWN);
    for (int i = 0; i < d->n && n < STAGE_DAYS; i++) {
        const SeasonDate *r = &d->row[i];
        long day = season_abs_day(r->year, 1, 1) + r->day;
        int k = 0;
        if (r->stage != stage || !of_kind(r->code, cup)) continue;
        while (k < n && t[k] < day) k++;
        if (k < n && t[k] == day) continue;
        memmove(t + k + 1, t + k, sizeof *t * (size_t)(n - k)), memmove(row + k + 1, row + k, sizeof *row * (size_t)(n - k));
        t[k] = day, row[k] = i, n++;
    }
    if ((!n && !m) || m > STAGE_DAYS) return 0;
    pair_days(t, n, s, m, to, used);
    SeasonDate like[STAGE_DAYS];
    for (int k = 0; k < n; k++) like[k] = d->row[row[k]];
    int keep = 0, month, dom;
    for (int i = 0; i < d->n; i++) {
        SeasonDate r = d->row[i];
        if (r.stage == stage && of_kind(r.code, cup)) {
            long day = season_abs_day(r.year, 1, 1) + r.day;
            int k = 0;
            while (k < n && t[k] != day) k++;
            if (k < n && to[k] < 0 && day >= career && (day < now || all || (m && day <= s[m - 1].day))) {
                changed = 1;
                continue;
            }
            if (k < n && to[k] >= 0 && s[to[k]].day != day) {
                season_from_abs_day(s[to[k]].day, &r.year, &month, &dom);
                r.day = (int)(s[to[k]].day - season_abs_day(r.year, 1, 1)), changed = 1;
            }
        }
        d->row[keep++] = r;
    }
    d->n = keep;
    for (int j = 0; j < m && d->n < SEASON_DATES_MAX; j++) {       /* a round on more days than its table has */
        int k = 0;
        if (used[j]) continue;
        for (int i = 1; i < n; i++)
            if (labs(t[i] - s[j].day) < labs(t[k] - s[j].day)) k = i;
        SeasonDate r = n ? like[k] : (SeasonDate){.stage = stage, .first = cup ? 0 : SEASON_DATES_GROUPS, .code = s[j].code};
        season_from_abs_day(s[j].day, &r.year, &month, &dom);
        r.day = (int)(s[j].day - season_abs_day(r.year, 1, 1));
        d->row[d->n++] = r, changed = 1;
    }
    return changed;
}

static int stored_days(uint32_t comp, const Stored *all, int count, SeasonDates *d)
{
    int changed = 0;
    for (int k = -2; k < 128; k++) {
        int stage = k < 0 ? -1 : k / 2, cup = k & 1, at = 0, m = 0;
        while (at < count && (all[at].stage != stage || (all[at].code != 0) != cup)) at++;
        if (cup && season_wc48(comp)) {         /* a round at a time: else a later round takes the day of one with more days than its table has */
            for (; at < count && all[at].stage == stage && all[at].code; at += m) {
                for (m = 0; at + m < count && all[at + m].stage == stage && all[at + m].code == all[at].code;) m++;
                changed |= stage_days(comp, stage, all[at].code, all + at, m, d);
            }
            continue;
        }
        while (at + m < count && all[at + m].stage == stage && (all[at + m].code != 0) == cup) m++;
        changed |= stage_days(comp, stage, cup, all + at, m, d);
    }
    found = 1;
    return changed;
}

/* The confederation of a qualifying competition of national sides (before a draw there is no match that tells), -1 for another. */
int season_qualifying_conf(uint32_t comp)
{
    static const struct { const char *file; int conf; } FILES[] = {
        {"wc_african_cup", SEASON_CONF_AFRICA}, {"new_acn_qual", SEASON_CONF_AFRICA}, {"wc_asia_league", SEASON_CONF_ASIA},
        {"new_asian_qual", SEASON_CONF_ASIA}, {"wc_europe_league", SEASON_CONF_EUROPE}, {"euro_champ_qual", SEASON_CONF_EUROPE},
        {"new_uefa_nations_league", SEASON_CONF_EUROPE}, {"wc_concacaf_cup", SEASON_CONF_NORTH_AMERICA},
        {"new_goldcup_qual", SEASON_CONF_NORTH_AMERICA}, {"new_concacaf_nations_league", SEASON_CONF_NORTH_AMERICA},
        {"wc_oceania_league", SEASON_CONF_OCEANIA}, {"new_ofc_qual", SEASON_CONF_OCEANIA}, {"wc_south_american_league", SEASON_CONF_SOUTH_AMERICA}};
    const char *file = season_change_file(comp);
    for (size_t i = 0; file && i < sizeof FILES / sizeof *FILES; i++)
        if (!strcmp(file, FILES[i].file)) return FILES[i].conf;
    return -1;
}

/* A career that starts in the middle of a cycle does not play what is left of some editions. A table has all its matches at once, and
 * a stage is made when the one before it ends, so none will come and the days from today on go
 * - of the whole edition, where its days began before today and it has no match (a 2005 start, the World Cup of 2006);
 * - of a stage that is made as a table, the same (a 2003 start: the groups of the European Championship, whose play-offs it does
 *   play); the first group is the competition's own table, stage -1;
 * - of the stages to come, where every match was played before the career (a 2001 start: Oceania's play-off of November 2001). A chain
 *   makes its stages by the date. */
static int never_played(uint32_t comp, const Stored *all, int count, SeasonDates *d)
{
    long now = season_abs_day((int16_t)rd16(g_mem, GAME_DATE + 2), 1, 1) + (int16_t)rd16(g_mem, GAME_DATE), career = season_abs_day(season_start_year(), 7, 1);
    int drawn = rd32(g_mem, comp + COMP_DRAWN) != 0, last = (int32_t)rd32(g_mem, comp + COMP_STAGE_NOW), begun[66] = {0}, has[66] = {0}, cup[66] = {0}, any = 0, keep = 0;
    int over = drawn && count && !season_chain_draw_day(comp, last + 1);
    for (int i = 0; i < count; i++) {
        if (all[i].stage >= -1 && all[i].stage < 64) has[all[i].stage + 1] = 1;
        over &= all[i].day < career;
    }
    for (int i = 0; i < d->n; i++) {
        int s = d->row[i].stage + 1, past = season_abs_day(d->row[i].year, 1, 1) + d->row[i].day < now;
        any |= past;
        if (s >= 0 && s < 65) begun[s] |= past, cup[s] |= d->row[i].code != 0;
    }
    int was = d->n;
    for (int i = 0; i < was; i++) {
        SeasonDate r = d->row[i];
        int s = r.stage + 1 < 0 || r.stage > 63 ? 65 : r.stage + 1, table = s ? made(comp, r.stage) == VT_LEAGUE_STAGE : drawn && !cup[0];
        int gone = count ? !has[s] && ((table && begun[s]) || (over && r.stage > last)) : any;
        if (!gone || season_abs_day(r.year, 1, 1) + r.day < now) d->row[keep++] = r;
    }
    d->n = keep;
    return keep < was;
}

static void set_day(SeasonDate *r, long day)
{
    int month, dom;
    season_from_abs_day(day, &r->year, &month, &dom);
    r->day = (int)(day - season_abs_day(r->year, 1, 1));
}

/* The day that a stage with its first day `first` will be made: the draw day of the groups of Asia and Oceania (update_for_date
 * 0x913140 and 0x91f3d0 draw them on day +0xb6 of year +0x40 + +0xb8 while +0x45 is 0), that of a chain (season_chain_draw_day), else the day after the last match of the stages that end before it, and never
 * before today. */
static long made_day(uint32_t comp, const SeasonDates *d, int stage, long first, long now)
{
    const char *file = season_change_file(comp);
    long at = now, chain = season_chain_draw_day(comp, stage), draw = season_nl_draw_abs(comp);
    if (chain > at) at = chain;
    if (draw > at) at = draw;
    if (file && (!strcmp(file, "wc_asia_league") || !strcmp(file, "wc_oceania_league")) && !rd32(g_mem, comp + COMP_DRAWN)) {
        long draw = season_abs_day((int16_t)rd16(g_mem, comp + COMP_YEAR) + (int16_t)rd16(g_mem, comp + 0xb8u), 1, 1) + (int16_t)rd16(g_mem, comp + 0xb6u);
        if (draw > at && draw < first) at = draw;
    }
    for (int s = -1; s < 64; s++) {
        long last = 0;
        for (int i = 0; i < d->n && s != stage; i++) {
            long day = season_abs_day(d->row[i].year, 1, 1) + d->row[i].day;
            if (d->row[i].stage == s && day > last) last = day;
        }
        if (last && last < first && last + 1 > at) at = last + 1;
    }
    return at;
}

/* The draw day of the round whose first leg has the round code `code`, 0 when its stage is not made: Cup::draw_round 0x51c410 draws a
 * round on the day of the year +0 (year offset +2) of its record. */
static long round_draw(uint32_t comp, int stage, int code)
{
    uint32_t stages = rd32(g_mem, comp + COMP_STAGES), st = comp;
    if (stage >= 0) st = stage <= (int32_t)rd32(g_mem, comp + COMP_STAGE_NOW) && readable(stages) ? rd32(g_mem, stages + 4u * (uint32_t)stage) : 0;
    if (!readable(st) || (stage >= 0 && rd32(g_mem, st) != VT_CUP_STAGE) || season_nl_waits(comp)) return 0;
    int n = (int16_t)rd16(g_mem, st + ROUND_COUNT);
    uint32_t t = rd32(g_mem, st + ROUNDS);
    for (int i = 0; readable(t) && i < n && i < 32; i++, t += ROUND_SIZE)
        if ((int16_t)rd16(g_mem, t + 7) + 3 == code)
            return season_abs_day((int16_t)rd16(g_mem, comp + COMP_YEAR) + (int8_t)g_mem[t + 2], 1, 1) + (int16_t)rd16(g_mem, t);
    return 0;
}

/* The stages without a match, all[] the days of the store: the draw will put their match days on FIFA days by a plan, so the
 * tab has the days of that plan. Returns 1 when a row changes. */
/* The play-off with another confederation (Asia's stage 12, Oceania's stage 2) when the stages before it end on or after its real draw
 * day, 7 days before its first leg: tie_dates_of (season_intl_qual.c) then plays it 8 and 12 days after the day on which it is made
 * (the World Cup of 2010: Asia's own play-off ends on 22 October 2009, the real first leg was on the 10th). That day, else 0. */
static long late_tie(uint32_t comp, const SeasonDates *d, int stage, long leg)
{
    const char *file = season_change_file(comp);
    long last = 0;
    if (!file || !((!strcmp(file, "wc_asia_league") && stage == 12) || (!strcmp(file, "wc_oceania_league") && stage == 2))) return 0;
    for (int i = 0; i < d->n; i++) {
        long day = season_abs_day(d->row[i].year, 1, 1) + d->row[i].day;
        if (d->row[i].stage < stage && day > last) last = day;
    }
    return last && last + 1 >= leg - 7 ? last + 1 : 0;
}

/* Before the draw of Oceania's groups the class (0x91e2e0) gives each match day its own day (0x68a160) and, for each group, another one
 * later in the week (0x68a1c0), which no match gets: every match is made on the first. Returns 1 when a row goes. */
static int first_days(uint32_t comp, SeasonDates *d)
{
    const char *file = season_change_file(comp);
    int keep = 0, was = d->n;
    if (!file || strcmp(file, "wc_oceania_league") || rd32(g_mem, comp + COMP_DRAWN)) return 0;
    qsort(d->row, (size_t)was, sizeof d->row[0], compare);
    for (int i = 0; i < was; i++) {
        SeasonDate r = d->row[i];
        int has = 0;
        for (int k = 0; k < keep && !r.code; k++) has |= !d->row[k].code && d->row[k].stage == r.stage && d->row[k].round == r.round;
        if (!has) d->row[keep++] = r;
    }
    d->n = keep;
    return keep < was;
}

static int planned_days(uint32_t comp, int conf, const Stored *all, int count, SeasonDates *d)
{
    long now = season_abs_day((int16_t)rd16(g_mem, GAME_DATE + 2), 1, 1) + (int16_t)rd16(g_mem, GAME_DATE);
    int changed = 0;
    for (int stage = -1; stage < 64; stage++) {
        long own[STAGE_DAYS], plan[STAGE_DAYS];
        int n = 0, has = 0;
        for (int i = 0; i < count; i++) has |= all[i].stage == stage && !all[i].code;
        for (int i = 0; i < d->n && !has; i++) {
            const SeasonDate *r = &d->row[i];
            long day = season_abs_day(r->year, 1, 1) + r->day;
            int k = 0;
            if (r->stage != stage || r->code || day < now) continue;
            while (k < n && own[k] < day) k++;
            if (n == STAGE_DAYS || (k < n && own[k] == day)) continue;
            memmove(own + k + 1, own + k, sizeof *own * (size_t)(n - k)), own[k] = day, n++;
        }
        if (n) season_fifa_plan_days(conf, made_day(comp, d, stage, own[0], now), own, n, plan);
        for (int i = 0; i < d->n && n; i++) {
            SeasonDate *r = &d->row[i];
            long day = season_abs_day(r->year, 1, 1) + r->day;
            for (int k = 0; k < n; k++)
                if (r->stage == stage && !r->code && own[k] == day && plan[k] != day) {
                    set_day(r, plan[k]), changed = 1;
                    break;
                }
        }
    }
    for (int at = 0; at < 2 * d->n; at++) {     /* the two legs of a round: code + 3 and + 4 (season_dates_round), a late tie last */
        int i = at % d->n;
        SeasonDate *a = &d->row[i];
        int has = a->code % 10 != 3;
        for (int k = 0; k < count && !has; k++) has = all[k].stage == a->stage && all[k].code == a->code;
        for (int k = 0; k < d->n && !has; k++) {
            SeasonDate *b = &d->row[k];
            long one = season_abs_day(a->year, 1, 1) + a->day, two = season_abs_day(b->year, 1, 1) + b->day, x, y;
            if (b->stage != a->stage || b->round != a->round || b->code != a->code + 1 || one < now || two <= one || two - one > 60) continue;
            long made = made_day(comp, d, a->stage, one, now), draw = round_draw(comp, a->stage, a->code), late = late_tie(comp, d, a->stage, one);
            if (!late != (at < d->n)) break;
            if (late) made = late, draw = 0, one = late + 8, two = one + 4, set_day(a, one), set_day(b, two), changed = 1;
            season_fifa_plan_legs(conf, draw > made ? draw : made, one, two, &x, &y);
            if (x != one || y != two) set_day(a, x), set_day(b, y), changed = 1;
            break;
        }
    }
    return changed;
}

/* The rows of the stages that are made: every one, or (only_new) those that d has no row of (a match day of a
 * table and a cup round are two things: stage_days). */
static void made_stages(uint32_t comp, int now, int year, int only_new, SeasonDates *d)
{
    uint32_t stages = rd32(g_mem, comp + COMP_STAGES);
    for (int s = 0; readable(stages) && s <= now && s < 64; s++) {
        uint32_t st = rd32(g_mem, stages + 4u * (uint32_t)s);
        uint32_t vtable = readable(st) ? rd32(g_mem, st) : 0;
        int has = 0;
        for (int i = 0; only_new && i < d->n; i++) has |= d->row[i].stage == s && (d->row[i].code != 0) == (vtable == VT_CUP_STAGE);
        if (has) continue;
        if (vtable == VT_LEAGUE_STAGE) group_days(st, s, year, group_name(st), d);
        else if (vtable == VT_CUP_STAGE) knockout_days(st, s, (int16_t)rd16(g_mem, st + COMP_YEAR), season_chain_stage_name(comp, s), d);
    }
}

uint32_t season_match_dates(uint32_t comp, uint32_t list, uint32_t count_at)
{
    found = 0;
    if (!readable(comp) || !readable(count_at) || !season_code_on()) return list;
    int now = (int32_t)rd32(g_mem, comp + COMP_STAGE_NOW), year = (int16_t)rd16(g_mem, comp + COMP_YEAR);
    SeasonDates *d = calloc(1, sizeof *d);
    if (!d) return list;
    int own = planned(comp, now, d), count = readable(list) ? (int32_t)rd32(g_mem, count_at) : 0;
    int base = season_start_year() == SEASON_FIRST_YEAR && !season_changing_rules();
    int keep = !own && (!count || base || !rd32(g_mem, comp + COMP_DRAWN));
    int international = readable(rd32(g_mem, comp + COMP_RECORD)) && !readable(rd32(g_mem, rd32(g_mem, comp + COMP_RECORD) + RECORD_NATION));
    int changed = own || (!keep && drawn_days(comp, now, year, list, count, d));
    if (international && !changed) {
        d->n = 0;
        for (int i = 0; i < count && i < SEASON_DATES_MAX; i++) d->row[d->n++] = row_of(list + ROW_SIZE * (uint32_t)i);
    }
    if (own && !season_nl_waits(comp)) made_stages(comp, now, year, 0, d);
    int rounds = (int16_t)rd16(g_mem, comp + ROUND_COUNT);      /* the class's later rounds are not played (season_cup_groups.c) */
    for (int i = 0; own == 2 && i < count && d->n < SEASON_DATES_MAX; i++) {
        SeasonDate row = row_of(list + ROW_SIZE * (uint32_t)i);
        if (row.stage == -1 && row.round < rounds) d->row[d->n++] = row;
    }
    int before = d->n;
    if (international && !base && !own) made_stages(comp, now, year, 1, d), season_nl_march_dates(comp, now, d);
    static Stored days[STORED_MAX];
    int matches = international && !rt_unwinding ? stored(comp, d, days) : 0;
    changed |= d->n > before && (count || matches);
    int conf = international && (count || matches) && !rt_unwinding ? season_qualifying_conf(comp) : -1;
    if (!rt_unwinding && season_wc48(comp)) {
        long groups_end = 0;
        for (int i = 0; i < matches; i++)
            if (!days[i].code && days[i].day > groups_end) groups_end = days[i].day;
        changed |= season_wc48_dates(comp, groups_end, d);
    }
    if (conf >= 0) changed |= never_played(comp, days, matches, d);
    if (matches && !rt_unwinding) changed |= stored_days(comp, days, matches, d);
    /* The original game (2001, changing rules off) has no plan of FIFA days, but it moves matches too: Oceania's of April 2005. */
    if (conf >= 0) changed |= first_days(comp, d);
    if (conf >= 0 && !base) changed |= planned_days(comp, conf, days, matches, d);
    if (!changed || rt_unwinding) {
        free(d);
        return list;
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

int season_match_dates_found(void) { return found; }
