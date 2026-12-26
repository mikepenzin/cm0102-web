/* A match moved for a call-up stays before its competition's season change (O288: the Danish Superliga stalled one
 * season).
 *
 * The season change pass game_season_update_pass 0x5d5ae0 starts the competitions of a league table entry only on
 * the entry's update day (entry +0x15, the day of the year, compared with the game day at 0x5d5bc8; Denmark: day
 * 170), and only a competition that is ready then (vtable +0xc at 0x5d5ccb; a league is ready when every row has
 * played its matches, League::check_complete 0x689ad0, 0x689b3d..0x689b58). A competition that is not ready waits for
 * the update day of the next year, and so runs one season late from then on.
 *
 * NationalTeams::reschedule_clashing_club_fixtures 0x7777e0 calls FIXTURE_MANAGER::reschedule_club_fixtures_near_date
 * 0x5abb10 (0x77795c) for a club whose players are called up. For each fixture of the club near the date it calls
 * remove_fixture 0x5abc30, find_new_fixture_date 0x5ab510 (0x5abbd2), add_fixture 0x5aa680 with flag 1 (0x5abbdc) and
 * queue_fixture_moved_news 0x5aac70 (0x5abbeb). 0x5ab510 (thiscall (fixture) ret 4; year at fixture +0x28, day at
 * +0x2a, slice at +0x3f) looks for a free weekday up to about 20 days after the old date, else takes today + 2, with
 * no look at the season's end. In the base game the leagues end in May, well before their update days. A season game
 * has international windows in June each year (the Nations League and the qualifiers of slices 23, 28 and 29): in a
 * 2021 Select All game FC Copenhagen's last Superliga match of 2022/23 was moved on days 148, 152, 155 and 156 and
 * came after day 170, so the Superliga was not complete on its update day and started 2023/24 a year late (gate (a)
 * run 7; Denmark alone has too few call-ups to show it).
 *
 * The clash code moves matches too (den-stall-2, run 8, 2021 start, 2022/23): a call-up move put Randers FC v FC
 * Copenhagen on day 169 of 2023, the add_fixture that followed (flag 1, 0x5abbdc) found a clash and moved it with its
 * own call of 0x5ab510 (0x5aa96e) to day 171, and the Superliga missed its update day of 170 again. So the rule
 * covers the moves of 0x5ab510 that take a match away from a clash or a call-up, each with the add_fixture (flag 0)
 * and the news that follow it (SITES): the call-up move 0x5abbd2, add_fixture's move of the new fixture 0x5aa96e and
 * of a weaker stored one 0x5aaa25, and resolve_same_day_clash 0x5ae55c, 0x5ae5d8. The other calls (a date today or
 * past at 0x5aa729, an abandoned match 0x6b6084, the cup and manager calls) keep the original.
 *
 * So in a season game, for those calls: when the new date of 0x5ab510 is on or after the competition's
 * next update day, the match goes to the last free day before that update day, after the old date and not before
 * today + 2 (0x5ab929..0x5ab935). A day is free by 0x5ab510's own test (0x5ab9b6..0x5ab9f2): with the slice of
 * get_time_slice 0x5af2f0, find_fixture_clashes 0x5ad780 gives no clash, or the severity 1, or a severity below the
 * match's priority (+0x3a). An international window of the club fails it (severity 0x15, 0x776fc0). When the update
 * day is in the next year, the search goes on into the rest of the old date's year. When there is no free day and the old date is after today, the match keeps its
 * old date and slice: the leg check record that 0x5ab510 added (list 0xae2a48, round variants 3 and 4) is removed,
 * add_fixture inserts it without its clash moves (flag 0 with the try count 0xae2a40 at 10, as add_fixture does
 * after its tenth try), and no "fixture moved" news is queued. The club plays without its called-up players, as a
 * league plays at the end of its season. When the old date is today or past, the new date of 0x5ab510 stays.
 * A kept date keeps its clash, and that is harmless (lead 4 check, 27 October 2026). In a 2007 start (Select All,
 * November 2007, leg 2008/09) four Primera División (Spain) matches of the last round sat on 18 June 2009 (day 169;
 * update day 170): Sevilla v Atlético de Madrid, Barcelona v Cádiz, Real Madrid v Celta, Valencia v Murcia. Spain
 * played the Confederations Cup on days 166, 168 and 171. On the clash with Spain v South Africa (day 168, severity
 * 10 against priority 2) add_fixture moved each to day 171, so the rule kept day 169: no day lies between the old date
 * and the update day. All four matches and Spain's three matches were played, the clubs without their players on
 * duty for Spain (the team pick leaves out players on duty, get_international_duty_club 0x7757d0; the duty window of
 * a finals squad runs from 10 days before its first match, select_squad 0x76c120, so from day 156 no day would have
 * had them). The rule moves no match before its old date, as 0x5ab510 does not. No box and no forfeit: the Primera División was complete on
 * day 170 and started 2009/10 on time (exact replay, run-logs/hold-primera).
 * A cup tie has a second bound: its next round's match day (jap-cup-stall, gate (b) 2006 on ec579543). The Emperor's
 * Cup plays its rounds a week apart in December and its final on 2 January, with Japan's update day 24. In 2009 the
 * round 3 tie Yokohama F Marinos v Jubilo Iwata (day 346) was moved by clashes on days 340, 343 and 346 to days 349,
 * 356 and 363, past round 4's day 353. Each later tie of its winner was made after its own date, and add_fixture's
 * move of a past date (0x5aa729) keeps the weekday, so each round went a week on: the final came on day 26 of 2010,
 * the cup was not complete on day 24 and held edition 2009 for a year. So a covered move of a cup tie takes the last
 * free day before the next round's match day (the same search), when that day comes before the update day bound.
 * When no day is free, the move of 0x5ab510 stays (logged). The tie is found by its two clubs in a drawn tie of the
 * cup's round table (next_round_day). The bound covers one more call for cup ties only: add_fixture's move of a
 * fixture dated before today (0x5aa729). With the first fix the replay still had two round 5 ties of the Club World
 * Cup clubs made after their day 356, moved to day 363, past round 6 on day 360 (final on day 12 of 2010). Other
 * fixtures keep that call's original move.
 * "No day is free" was too strict (F172, a 2014 start, six nations, in one go): a day counts as free only when neither
 * club has a match on the day before, the day and the day after (0x5ad780 looks at all three). In December 2015
 * Kashiwa Reysol played the Club World Cup until day 353, the day of its round 4 tie of the Emperor's Cup; round 5 was
 * on day 356. Days 354 and 355 lay next to other matches, so the tie went to day 363, each later round of the winner
 * went a week on, and the cup was not complete on Japan's update day 24: it held edition 2015 for a year. So for a cup
 * tie, when no day is free, the last day (its old day too) on which neither club plays and nobody else plays in the
 * same ground is taken (near_day); its clash moves are off at its add, as for a kept date, and the moved news stays.
 * Both searches try the day just before the next round last: a winner that played the day before clashes again there.
 * The last round of a cup has no next round, and its past-date move (0x5aa729) had no bound: the update day bounds it.
 * The two legs of a tie stay in order (item 90). In a 2006 game (run set pass 2, a2006s2, day 169 of 2055) the
 * Segunda División play-off final was drawn on day 162 with its first leg on day 165 and its second on day 169, the day
 * before the league's update day 170. Cup::create_tie_fixtures adds the first leg, then the second. The first met a
 * clash, and the rule put it on day 169, the last free day before day 170, while the second leg was not yet stored; the
 * second, added next, met a clash too and the rule kept its old day 169. With both legs on one day Cup::process_fixture
 * took one as the first leg (its leg count, tie +0x32 plus +0x33, 0x51a3ce..0x51a3e5), found no second leg from the next
 * day (find_next_fixture 0x5ac920 at 0x51a610) and stopped at the box "Cup..cpp 1278" (0x51a672). Whether the box comes
 * depends on the order of the day's matches; the same save played as a normal game puts both legs on day 169 too. So
 * for a leg (the round code's digit 3 or 4, comp_util_get_round_variant 0x4b0850): a first leg's move is bounded by
 * its second leg when that is stored, and a second leg never keeps a day on or before its first leg; it then takes the
 * move of 0x5ab510, which lies after its old date, as the original would. The legs are found as process_fixture finds a
 * second leg (other_leg). A leg's past-date move (0x5aa729) is covered too.
 * The other 7 calls of 0x5ab510, the base game and RECOMP_SEASON_CODE=off keep the original (Q152).
 *
 * Test switch RECOMP_TEST_FIXTURE_HOLD (season games only): "log" prints each covered move; "1" also takes the new
 * date of each covered move later in the same year as the update day, so that the free day search and the kept date
 * act on every such move (forced case of the retest). "cup" treats every covered move of a cup tie as one past its
 * next round with no free day, so that near_day places it (tests/seasons/cup_late_tie_run.py). */
#include "win.h"
#include "../rt.h"
#include "../rt_host.h"
#include "season_bra_champ.h"
#include "season_subgroups.h"
#include "season_jap_vision.h"
#include "season_den_groups.h"
#include "season_change.h"
#include "season_names.h"
#include "fixture_season_end.h"
#include "fixture_search_day.h"
#include "duty_log.h"
#include "season_nat_qual.h"
#include "season_nl.h"
#include "season_ned_playoff.h"
#include "season_uefa_days.h"
#include "season_arg_cal.h"
#include "season_sizes_arg.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define ENTRIES 0x00b63d60u     /* league table entries, 0x48 bytes each (0x5d5bc8) */
#define ENTRY_SIZE 0x48u
#define ENTRY_COUNT 35
#define ENTRY_UPDATE_DAY 0x15u
#define COMP_OBJECTS 0x00adadfcu
#define TODAY 0x00ae2c90u       /* Date: day of the year +0, year +2 */
#define LEG_CHECKS 0x00ae2a48u  /* LLIST: count (word) +0, head +2, tail +6 */
#define ADD_TRIES 0x00ae2a40u   /* add_fixture's try count (word) */
#define FIX_COMP 0x14u          /* the competition's record */
#define FIX_YEAR 0x28u
#define FIX_DAY 0x2au
#define FIX_PRIORITY 0x3au
#define FIX_SLICE 0x3fu
#define FIX_CODE 0x30u          /* the round code (comp_util_get_round_variant 0x4b0850) */

/* The moves of a fixture that the rule covers: the return addresses of the call of 0x5ab510, of the add_fixture that
 * follows it and of the queue_fixture_moved_news after that (0 for none). */
typedef struct {
    uint32_t new_date, add, news;
    const char *what;
    int cup_only;               /* 1: only a cup tie's next round bound applies, other fixtures keep the original */
} MoveSite;
static const MoveSite SITES[] = {
    {0x005abbd7u, 0x005abbe1u, 0x005abbf0u, "call-up"},              /* 0x5abb10: 0x5abbd2, 0x5abbdc, 0x5abbeb */
    {0x005aa973u, 0x005aa97du, 0, "clash"},                         /* add_fixture moves the new fixture: 0x5aa96e, 0x5aa978 */
    {0x005aaa2au, 0x005aaa38u, 0x005aaa4bu, "clash"},               /* add_fixture moves a weaker stored one: 0x5aaa25, 0x5aaa33, 0x5aaa46 */
    {0x005ae561u, 0x005ae56fu, 0x005ae57eu, "same-day clash"},      /* resolve_same_day_clash: 0x5ae55c, 0x5ae56a, 0x5ae579 */
    {0x005ae5ddu, 0x005ae5ebu, 0x005ae5fau, "same-day clash"},      /* resolve_same_day_clash: 0x5ae5d8, 0x5ae5e6, 0x5ae5f5 */
    {0, 0x005aeddbu, 0x005aedf1u, "nearby"},                        /* move_nearby_club_fixtures, no 0x5ab510 */
    {0x005aa72eu, 0, 0, "past date", 1},                            /* add_fixture, a date before today: 0x5aa729 */
};
#define SITE_NEARBY 5
#define SITE_COUNT ((int)(sizeof SITES / sizeof SITES[0]))

#define DATE_NEW 0x00549ef0u            /* Date::Date (day of the year, year), ret 8 */
#define DATE_WEEKDAY 0x0054a3f0u        /* Date::get_weekday, 0 Monday..6 Sunday */
#define TIME_SLICE 0x005af2f0u          /* FIXTURE_MANAGER::get_time_slice (comp, weekday), ret 8 */
#define FIND_CLASHES 0x005ad780u        /* FIXTURE_MANAGER::find_fixture_clashes (fixture, &severity, flag), ret 0xc */
#define LIST_FREE 0x0068d040u           /* LLIST::~LLIST */
#define GAME_DELETE 0x00944c94u         /* operator delete, cdecl */
#define LIST_REMOVE_NODE 0x0068d280u    /* LLIST::remove_node (node), ret 4 */

static uint32_t kept;           /* the fixture that keeps its date, from its 0x5ab510 call to its add (and news) */
static int kept_site;
static int kept_moved;          /* 1: the fixture has a new day all the same (near_day), so its news is sent */

/* RECOMP_TEST_FIXTURE_HOLD: 0 off, 1 "log", 2 "1" (forced), 3 "cup" (forced for the next round of a cup). */
static int test_mode(void)
{
    static int mode = -1;
    if (mode < 0) {
        const char *v = getenv("RECOMP_TEST_FIXTURE_HOLD");
        mode = !v ? 0 : !strcmp(v, "log") ? 1 : !strcmp(v, "1") ? 2 : !strcmp(v, "cup") ? 3 : 0;
    }
    return mode;
}

static int readable(uint32_t p) { return rt_readable(p); }

static uint32_t call_this(uint32_t fn, uint32_t self, int n, const uint32_t *args)
{
    Cpu saved = cpu;
    cpu.ecx = self;
    uint32_t r = rt_callback(fn, n, args);
    if (!rt_unwinding) cpu = saved;
    return r;
}

/* The update day of the entry that holds the competition of record rec, or -1. */
static int update_day(uint32_t rec)
{
    uint32_t table = rd32(g_mem, COMP_OBJECTS);
    if (!readable(rec) || !readable(table)) return -1;
    int32_t id = (int32_t)rd32(g_mem, rec);
    if (id < 0 || id > 0xffff) return -1;
    uint32_t obj = rd32(g_mem, table + 4u * (uint32_t)id);
    if (!readable(obj)) return -1;
    uint32_t comps[128];
    for (int e = 0; e < ENTRY_COUNT; e++) {
        int n = season_change_entry_comps(e, comps, 128);
        for (int i = 0; i < n; i++)
            if (comps[i] == obj)
                return season_arg_cal_change_day(obj, (int16_t)rd16(g_mem, ENTRIES + ENTRY_SIZE * (uint32_t)e + ENTRY_UPDATE_DAY));
    }
    return -1;
}

/* A tie of a cup round with a next round: 1 with the next round's match day in *y and *d. The cup is the object of
 * record rec (COMP_OBJECTS); a Cup holds its rounds at +0x3c (s16), the round table at +0xa3 (records of 0x68: match
 * day s16 +3, year offset s8 +5 from the year +0x40, tie count s16 +0x1a; Cup::draw_round 0x51c410, 0x51c473 and
 * 0x51c569..0x51c580), the ties of round r at [+0xad] + 4r (0x35 bytes each: home and away places s16 +0 and +2,
 * drawn +0x34; 0x51c449..0x51c4b7) and the places at +0xa7 (6 bytes each, the club +0; 0x51c485..0x51c491). The
 * fixture is a tie of round r when a drawn tie of r has its two clubs (fixture +0x1c and +0x20). A league object
 * has none of these, so no tie matches there, and its play-off brackets are searched instead (next_round_day). When
 * the next round has fixed pairs (+0xd flag 0x200, Cup::draw_round 0x51c5e4..0x51c5f1), the draw puts each winner
 * in its tie, so the bound is the next round's draw day (s16 +0, year offset s8 +2) in place of its match day.
 * Returns CUP_LAST_ROUND for a drawn tie of a cup's last round, which has no such day. */
#define CUP_LAST_ROUND 3
#define FIX_HOME 0x1cu
#define FIX_AWAY 0x20u
#define CUP_STAGE_VTABLE 0x00969468u  /* Cup_Stage (0x522e80) */
static int cup_next_round(uint32_t cup, uint32_t home, uint32_t away, int playoff, int *y, int *d)
{
    uint32_t rounds_at = rd32(g_mem, cup + 0xa3u), ties_at = rd32(g_mem, cup + 0xadu), places = rd32(g_mem, cup + 0xa7u);
    int rounds = (int16_t)rd16(g_mem, cup + 0x3cu);
    if (rounds < 2 || rounds > 32 || !readable(rounds_at) || !readable(ties_at) || !readable(places)) return 0;
    for (int r = 0; r < rounds - (playoff ? 1 : 0); r++) {
        uint32_t ties = rd32(g_mem, ties_at + 4u * (uint32_t)r);
        int n = (int16_t)rd16(g_mem, rounds_at + 0x68u * (uint32_t)r + 0x1au);
        if (!readable(ties) || n < 1 || n > 512) continue;
        for (int k = 0; k < n; k++) {
            uint32_t tie = ties + 0x35u * (uint32_t)k;
            int h = (int16_t)rd16(g_mem, tie), a = (int16_t)rd16(g_mem, tie + 2u);
            if (!g_mem[tie + 0x34u] || h < 0 || a < 0) continue;
            uint32_t ch = rd32(g_mem, places + 6u * (uint32_t)h), ca = rd32(g_mem, places + 6u * (uint32_t)a);
            if (!((ch == home && ca == away) || (ch == away && ca == home))) continue;
            if (r + 1 == rounds) return CUP_LAST_ROUND;
            uint32_t next = rounds_at + 0x68u * (uint32_t)(r + 1);
            if (playoff && (rd16(g_mem, next + 0x0du) & 0x200u)) {
                /* A play-off round of fixed pairs: the draw puts the winner in its tie (season_playoffs_draw_round,
                 * season_ned_playoff_draw_round), and Cup::draw_round builds a side that waits for a winner (slot -1)
                 * without its club (0x51c47f, 0x51c49b), so the winner must be known on the draw day. A base cup
                 * keeps the match day: its draw waits for a club that is not known yet (0x51c4e9). */
                *d = (int16_t)rd16(g_mem, next);
                *y = (int16_t)rd16(g_mem, cup + 0x40u) + (int8_t)g_mem[next + 2u];
            } else {
                *d = (int16_t)rd16(g_mem, next + 3u);
                *y = (int16_t)rd16(g_mem, cup + 0x40u) + (int8_t)g_mem[next + 5u];
            }
            return *d >= 0 && *d < 366;
        }
    }
    return 0;
}

/* neutral: 1 for a match of a national qualifying at one ground (F187). Each phase of such a qualifying is a Cup_Stage of one round
 * (season_club_chain_game.c), so the search below finds no next round: the chain gives the day. */
static int next_round_day(uint32_t rec, uint32_t fix, int *y, int *d, int *neutral)
{
    *neutral = 0;
    uint32_t table = rd32(g_mem, COMP_OBJECTS);
    if (!readable(rec) || !readable(table)) return 0;
    int32_t id = (int32_t)rd32(g_mem, rec);
    if (id < 0 || id > 0xffff) return 0;
    uint32_t obj = rd32(g_mem, table + 4u * (uint32_t)id);
    uint32_t home = rd32(g_mem, fix + FIX_HOME), away = rd32(g_mem, fix + FIX_AWAY);
    if (!readable(obj) || !home || !away) return 0;
    long bound = season_nat_qual_match_bound(obj, (int16_t)rd16(g_mem, fix + FIX_CODE), neutral);
    if (bound) {
        int m, md;
        season_from_abs_day(bound, y, &m, &md);
        *d = (int)(bound - season_abs_day(*y, 1, 1));
        return 1;
    }
    int cup = cup_next_round(obj, home, away, 0, y, d);             /* a cup: a league has no tie there */
    if (cup) return cup;
    /* A league's play-off is a Cup_Stage in the league's stage array (+0xc, count +0x2c), with the league's record:
     * the play-offs of season_playoffs.c and the Dutch nacompetitie (sp2021, 2022/23: FC Volendam v Sparta Rotterdam,
     * the second leg of round 0 on day 140 of 2023, was moved by add_fixture's clash move to day 143, two days after
     * the draw of round 1 on day 141, and round 1 was drawn without its winner). Stages that a league deleted keep
     * their pointers (HolFirst::start_new_season 0x5f6436..0x5f644a), and another Cup_Stage can take the freed block,
 * so a stage counts only with the league's record (+4) and year (+0x40), as bracket_of in season_ned_playoff.c.
 * Returns 2 for such a stage. */
    uint32_t stages = rd32(g_mem, obj + 0x0cu);
    int count = (int32_t)rd32(g_mem, obj + 0x2cu), slots = season_ned_playoff_slots(obj);
    /* Item 307: the Eerste Divisie with six periods (2005/06 to 2007/08 and others) has +0x2c 6 and its brackets in the
     * slots 6 and 7, so a clash move took the second leg of FC Omniworld v Haarlem from day 139 to day 143 of 2006, after
     * the draw of round 1 on day 141 (run-logs/0.7.4-s03b/d4/stderr.txt). */
    if (count < slots) count = slots;
    if (!readable(stages) || count < 1 || count > 16) return 0;
    for (int i = 0; i < count; i++) {
        uint32_t st = rd32(g_mem, stages + 4u * (uint32_t)i);
        /* The slots after the stage being built hold what the memory held before (F154): a stage is a block of the heap. */
        if (st >= RT_HEAP_BASE && readable(st) && rd32(g_mem, st) == CUP_STAGE_VTABLE && rd32(g_mem, st + 4u) == rd32(g_mem, obj + 4u) &&
            rd16(g_mem, st + 0x40u) == rd16(g_mem, obj + 0x40u) && cup_next_round(st, home, away, 1, y, d))
            return 2;
    }
    return 0;
}

static int day_severity;        /* the clash severity that free_day read last */

/* 1 when day d of year y is free for the fixture: it gets that date and the slice of get_time_slice, and
 * find_fixture_clashes finds no clash. The work space (a Date and the severity) lies below the guest stack. */
static int free_day(uint32_t manager, uint32_t fix, int y, int d)
{
    uint32_t esp = cpu.esp;
    cpu.esp -= 0x40u;
    uint32_t date = cpu.esp + 0x20u, sev = cpu.esp + 0x30u;
    uint32_t a[3] = {(uint32_t)d, (uint32_t)y, 0};
    call_this(DATE_NEW, date, 2, a);
    int weekday = rt_unwinding ? 0 : (int)call_this(DATE_WEEKDAY, date, 0, a);
    int ok = 0;
    if (!rt_unwinding) {
        wr16(g_mem, fix + FIX_YEAR, (uint16_t)y);
        wr16(g_mem, fix + FIX_DAY, (uint16_t)d);
        a[0] = rd32(g_mem, fix + FIX_COMP);
        a[1] = (uint32_t)(int16_t)weekday;
        g_mem[fix + FIX_SLICE] = (uint8_t)call_this(TIME_SLICE, manager, 2, a);
    }
    if (!rt_unwinding) {
        wr32(g_mem, sev, 0);
        a[0] = fix;
        a[1] = sev;
        a[2] = 0;
        uint32_t list = call_this(FIND_CLASHES, manager, 3, a);
        int severity = day_severity = (int32_t)rd32(g_mem, sev);
        ok = (!list && !severity) || severity == 1 || (int8_t)g_mem[fix + FIX_PRIORITY] > severity;
        if (list && !rt_unwinding) {
            call_this(LIST_FREE, list, 0, a);
            a[0] = list;
            if (!rt_unwinding) rt_callback(GAME_DELETE, 1, a);
        }
    }
    if (!rt_unwinding) cpu.esp = esp;
    return ok;
}

/* Test log (any RECOMP_TEST_FIXTURE_HOLD test mode): the severity that find_fixture_clashes gives a fixture at its
 * date, and the nations of a national side's teams (club +0x53). It calls the original once more, so only the test
 * mode. */
static void log_clash(uint32_t manager, uint32_t fix)
{
    uint32_t esp = cpu.esp;
    cpu.esp -= 0x40u;
    uint32_t sev = cpu.esp + 0x30u, a[3] = {fix, sev, 0};
    wr32(g_mem, sev, 0);
    uint32_t list = call_this(FIND_CLASHES, manager, 3, a);
    int severity = rt_unwinding ? -1 : (int32_t)rd32(g_mem, sev);
    if (list && !rt_unwinding) {
        call_this(LIST_FREE, list, 0, a);
        a[0] = list;
        if (!rt_unwinding) rt_callback(GAME_DELETE, 1, a);
    }
    if (!rt_unwinding) cpu.esp = esp;
    uint32_t h = rd32(g_mem, fix + FIX_HOME), w = rd32(g_mem, fix + FIX_AWAY);
    uint32_t hn = readable(h) ? rd32(g_mem, h + 0x53u) : 0, wn = readable(w) ? rd32(g_mem, w + 0x53u) : 0;
    fprintf(stderr, "recomp: fixtures: test: clash severity %d, priority %d, %s v %s\n", severity,
            (int8_t)g_mem[fix + FIX_PRIORITY], readable(hn) ? win_str(hn + 4u) : "?",
            readable(wn) ? win_str(wn + 4u) : "?");
}

/* The leg digit of the fixture's round code (+0x30): comp_util_get_round_variant 0x4b0850 gives code % 10 below 1000,
 * 3 for a first leg and 4 for a second (find_new_fixture_date adds its leg check only for these, 0x5ab657..0x5ab677). */
static int leg_variant(uint32_t fix)
{
    int code = (int16_t)rd16(g_mem, fix + FIX_CODE);
    return code >= 0 && code < 1000 ? code % 10 : 0;
}

/* The other leg of the tie of a leg on day d of year y (item 90): a stored fixture of the same competition (+0) and
 * clubs whose round code is the leg's code + 1 (the second leg of a first leg) or - 1 (the first leg of a second leg).
 * A league's two meetings share one code, so they never match. The search reads the store's own lists of each day
 * (fix_man_get_fixture_list_for_date 0x5ae6a0, slices 0 to 2, every fixture type, as season_friendly_dates.c side_busy
 * does) node by node and touches no list cursor: FIXTURE_MANAGER::find_next_fixture 0x5ac920 sets the cursor of each
 * list it reads to its head (0x5ac9c6), and MATCH_DAY 0x6b3c10 walks today's list with that cursor while a postponed
 * match is added again (item 84). It looks LEG_DAYS days ahead (from the next day) for a second leg, and back to its
 * own day for a first leg, within year y. The fixture of the move is not in the store then (removed before the call-up
 * move, a copy or not yet added at the clash moves), so it cannot find itself. 1 and the date in *ld when found. */
#define FIX_HOME_CLUB 0x1cu
#define FIX_AWAY_CLUB 0x20u
#define FIXTURES 0x00ae2a58u            /* the fixture manager */
#define DAY_LIST 0x005ae6a0u            /* fix_man_get_fixture_list_for_date, thiscall (Date *, slice, type) */
#define TYPE_COUNT 0x00b64738u          /* s8: the fixture types of a day (season_friendly_dates.c) */
#define LEG_DAYS 60
/* 1 when year y has a fixture block in memory (the chain +0x112c from the manager, year +0x1130, as foreign.c
 * year_block): 0x5ae6a0 goes through 0x5abf10, which for a year not in memory saves and frees another block or makes a
 * new one (0x5aa2d0, 0x5abf5e). A leg dated in the year before (the past-date move 0x5aa729) can ask for such a year. */
static int year_in_memory(int y)
{
    uint32_t b = rd32(g_mem, FIXTURES);
    for (int n = 0; readable(b) && n < 100; b = rd32(g_mem, b + 0x112cu), n++)
        if ((int16_t)rd16(g_mem, b + 0x1130u) == y) return 1;
    return 0;
}

static int other_leg(uint32_t fix, int y, int d, int forward, int *ld)
{
    uint32_t manager = rd32(g_mem, FIXTURES);
    if (!readable(manager) || !year_in_memory(y)) return 0;
    int code = (int16_t)rd16(g_mem, fix + FIX_CODE), want = forward ? code + 1 : code - 1;
    uint32_t comp = rd32(g_mem, fix), h = rd32(g_mem, fix + FIX_HOME_CLUB), w = rd32(g_mem, fix + FIX_AWAY_CLUB);
    int types = (int8_t)g_mem[TYPE_COUNT];
    if (types < 2 || types > 40) types = 2;
    for (int k = forward ? 1 : 0; k <= LEG_DAYS && !rt_unwinding; k++) {
        int day = forward ? d + k : d - k;
        if (day < 0 || day >= days_in(y)) break;
        for (int slice = 0; slice < 3 && !rt_unwinding; slice++)
            for (int type = 0; type < types && !rt_unwinding; type++) {
                uint32_t esp = cpu.esp;
                cpu.esp -= 16;
                uint32_t date = cpu.esp;
                wr16(g_mem, date, (uint16_t)day);
                wr16(g_mem, date + 2, (uint16_t)y);
                wr32(g_mem, date + 4, 0);
                uint32_t a[3] = {date, (uint32_t)slice, (uint32_t)type};
                uint32_t list = call_this(DAY_LIST, manager, 3, a);
                if (rt_unwinding) return 0;
                cpu.esp = esp;
                for (uint32_t node = readable(list) ? rd32(g_mem, list + 2) : 0, n = 0; readable(node) && n < 4000;
                     node = rd32(g_mem, node + 6), n++) {
                    uint32_t f = rd32(g_mem, node);
                    if (!readable(f) || rd32(g_mem, f) != comp || (int16_t)rd16(g_mem, f + FIX_CODE) != want) continue;
                    uint32_t fh = rd32(g_mem, f + FIX_HOME_CLUB), fw = rd32(g_mem, f + FIX_AWAY_CLUB);
                    if ((fh == h && fw == w) || (fh == w && fw == h)) {
                        *ld = day;
                        return 1;
                    }
                }
            }
    }
    return 0;
}

/* 1 when neither club of the fixture has another match on day d of year y, and nobody else plays in its ground (+0x18,
 * as 0x5adfce..0x5adfdc). The fixture itself, still stored on its old day at some moves, does not count. The lists are
 * read as in other_leg. */
#define FIX_GROUND 0x18u
static int day_unused(uint32_t manager, uint32_t fix, int y, int d, int neutral)
{
    if (!year_in_memory(y)) return 0;
    uint32_t h = rd32(g_mem, fix + FIX_HOME), w = rd32(g_mem, fix + FIX_AWAY), ground = neutral ? 0 : rd32(g_mem, fix + FIX_GROUND);
    int types = (int8_t)g_mem[TYPE_COUNT];
    if (types < 2 || types > 40) types = 2;
    for (int slice = 0; slice < 3; slice++)
        for (int type = 0; type < types; type++) {
            uint32_t esp = cpu.esp;
            cpu.esp -= 16;
            uint32_t date = cpu.esp;
            wr16(g_mem, date, (uint16_t)d);
            wr16(g_mem, date + 2, (uint16_t)y);
            wr32(g_mem, date + 4, 0);
            uint32_t a[3] = {date, (uint32_t)slice, (uint32_t)type};
            uint32_t list = call_this(DAY_LIST, manager, 3, a);
            if (rt_unwinding) return 0;
            cpu.esp = esp;
            for (uint32_t node = readable(list) ? rd32(g_mem, list + 2) : 0, n = 0; readable(node) && n < 4000;
                 node = rd32(g_mem, node + 6), n++) {
                uint32_t f = rd32(g_mem, node);
                if (!readable(f) || f == fix) continue;
                uint32_t fh = rd32(g_mem, f + FIX_HOME), fw = rd32(g_mem, f + FIX_AWAY);
                if (rd32(g_mem, f) == rd32(g_mem, fix) && fh == h && fw == w &&
                    rd16(g_mem, f + FIX_CODE) == rd16(g_mem, fix + FIX_CODE))
                    continue;
                if (fh == h || fh == w || fw == h || fw == w || (ground && rd32(g_mem, f + FIX_GROUND) == ground))
                    return 0;
            }
        }
    return 1;
}

/* 1 when the fixture can be played on day d of year y though a club plays the day before or after (F172). A day
 * that the original closes (severity 0x13: Christmas Day and others, 0x5adcbf) or that lies in an international window
 * of a club (0x776fc0 gives 0; 0x5adb71 asks it only when no match clashes, so it is asked here) stays closed.
 * neutral: the ties of a round at one ground share it on one day, as they really did (F187). */
#define TEAMS 0x00b74318u               /* the national teams */
#define WINDOW_FREE 0x00776fc0u         /* thiscall (fixture), ret 4: 0 when a club's players are called up */
static int near_day(uint32_t manager, uint32_t fix, int y, int d, int neutral)
{
    if (free_day(manager, fix, y, d)) return 1;
    if (rt_unwinding || day_severity == 0x13 || day_severity == 0x15 || !day_unused(manager, fix, y, d, neutral)) return 0;
    uint32_t a[1] = {fix};
    uint32_t open = call_this(WINDOW_FREE, rd32(g_mem, TEAMS), 1, a);
    return !rt_unwinding && open;
}

void o_005ab510(void);

/* A match that a shared stadium moves to another weekday keeps that day when only weaker matches clash there
 * (item 218). find_fixture_clashes 0x5ad780 gives severity 20 when two clubs that share a stadium play at home on one
 * day, and add_fixture 0x5aa680 then calls resolve_same_day_clash 0x5ae380 (0x5aa8c5). That function moves the
 * weaker club's match to another weekday of the same week (0x5ae43d..0x5ae47b: Wednesday to Tuesday), then checks
 * the new day (0x5ad780 at 0x5ae52e, 0x5ae5ab) and, on any clash, moves the match again with find_new_fixture_date
 * 0x5ab510 (0x5ae55c, 0x5ae5d8). It does not compare the clash with the match's priority, as add_fixture does
 * (0x5aa939: the new match moves only when the top severity is at least its priority +0x3a, else the weaker stored
 * match moves, 0x5aaa25). In a 2025 start (run set pass 5, a2025s1, leg 1) the league phase draw put AC Milan v
 * VfL Wolfsburg and Internazionale v 1.FC Heidenheim 1846 on 7 September 2039 (day 249). Milan v Wolfsburg went to
 * Tuesday 6 September, met Hoffenheim v Wolfsburg (Bundesliga, priority 2) the next day, and 0x5ab510 took it to
 * 31 August (day 242), the day before UEFA's second registration (process_euro_registration 0x85a9b0, 1 September).
 * Wolfsburg had registered no player, the eligibility check gave code 8 to 41 of 50 (0x5832e0, 0x5833e1), and the
 * match stopped at "match_eng..cpp 652" (init_match 0x6b8aca) with 9 players.
 * So at those two calls, when the top severity of the new day (the caller's [esp+0x10]) is below the match's
 * priority, the match stays on its new day; add_fixture (0x5ae56a, 0x5ae5e6) then inserts it and deals with each
 * listed match by its own rule (the loop from 0x5aa9b4): a friendly is cancelled (0x5c6570), a priority 9 match
 * removed (0x5aa9e0), any other moved (0x5aaa25). The match keeps the original's move when add_fixture would not
 * insert it: a match of the six minor competitions of 0x7e6f20 (add_fixture returns 0 at 0x5aa9f8 on a stored clash,
 * and 0x5ae380 drops its result, so the copy on its stack would be lost), a priority 9 match (the check at
 * 0x5aa8ee..0x5aa92c may drop it), or a try count 0xae2a40 at 10 (add_fixture skips its clash code, 0x5aa882, and
 * the clash would stay). It keeps the move too when the new day is before today + 2 (0x5ab510's own bound,
 * 0x5ab92d), and, for a day after the old one, when the match is a leg (item 90) or the day reaches the
 * competition's update day (the season-end rule above). Both clashing matches were on the old day, so the old day
 * is that of the match add_fixture was given (0x5ae380's first argument, the caller's [esp+0x2e4]). Real life: UEFA
 * solves league phase stadium and city clashes in the match calendar, within the competition's match week, Tuesday
 * and Wednesday for the Champions League (Principles set by the UEFA Club Competitions Committee for the 2025/26
 * season, Stadium and city clashes, sections 1 and 3, editorial.uefa.com, read 10 November 2026). Season games only,
 * as the other covered moves. */
static const uint32_t MINOR_COMPS[] = {0x009cf794u, 0x009cf684u, 0x009cf798u, 0x009cf6b0u, 0x009cf5d8u, 0x009cf548u};
static uint32_t kept_home, kept_away;   /* the clubs of the last match that keeps its day, for the log below */

static int same_day_keeps(uint32_t fix, uint32_t ret)
{
    if ((ret != 0x005ae561u && ret != 0x005ae5ddu) || !readable(fix) || !season_game_changes()) return 0;
    uint32_t caller = cpu.esp + 8u;                             /* 0x5ae380's esp: the return address, the fixture */
    int top = (int32_t)rd32(g_mem, caller + 0x10u);             /* the top severity of the new day */
    int priority = (int8_t)g_mem[fix + FIX_PRIORITY];
    uint32_t rec = rd32(g_mem, fix + FIX_COMP), given = rd32(g_mem, caller + 0x2e4u);
    if (top >= priority || priority == 9 || (int16_t)rd16(g_mem, ADD_TRIES) >= 10 || !readable(rec) ||
        !readable(given))
        return 0;
    for (int i = 0; i < (int)(sizeof MINOR_COMPS / sizeof MINOR_COMPS[0]); i++)
        if (rd32(g_mem, rec) == rd32(g_mem, MINOR_COMPS[i])) return 0;
    int year = (int16_t)rd16(g_mem, fix + FIX_YEAR), day = (int16_t)rd16(g_mem, fix + FIX_DAY);
    int old_year = (int16_t)rd16(g_mem, given + FIX_YEAR), old_day = (int16_t)rd16(g_mem, given + FIX_DAY);
    int today_year = (int16_t)rd16(g_mem, TODAY + 2u), today = (int16_t)rd16(g_mem, TODAY);
    int min_year = today_year, min_day = today + 2;
    if (min_day >= days_in(min_year)) min_day -= days_in(min_year), min_year++;
    if (before(year, day, min_year, min_day)) return 0;
    if (before(old_year, old_day, year, day)) {
        int last = update_day(rec), v = leg_variant(fix);
        if (v == 3 || v == 4 || year != old_year || (last >= 0 && old_day < last && day >= last)) return 0;
    }
    kept_home = rd32(g_mem, fix + FIX_HOME), kept_away = rd32(g_mem, fix + FIX_AWAY);
    fprintf(stderr, "recomp: fixtures: a same-day clash move of %.40s keeps day %d of %d (clash severity %d, "
                    "priority %d)\n", win_str(rec + 4), day, year, top, priority);
    return 1;
}

int match_day_test_day(void);   /* match_day_place.c */

/* A match that stays on its day needs no leg check: the record that 0x5ab510 added goes when the list grew by one. */
static void drop_leg_check(uint16_t legs)
{
    if (rd16(g_mem, LEG_CHECKS) != (uint16_t)(legs + 1u)) return;
    uint32_t a[1] = {rd32(g_mem, LEG_CHECKS + 6u)};
    call_this(LIST_REMOVE_NODE, LEG_CHECKS, 1, a);
}

/* F187: one day for a match at one ground: its old day (or the last day before the bound), up to GROUND_BACK days before it, then the days
 * up to the bound. The first pass asks for no match of a side on the day before and after, the second takes a day next to one. The ground
 * itself is never a clash. 1 with the day in the fixture and its time slice set. */
#define GROUND_BACK 3
static int ground_free(uint32_t manager, uint32_t fix, int y, int d)
{
    if (d < 1 || d + 1 >= days_in(y)) return 0;
    if (free_day(manager, fix, y, d)) return 1;
    if (rt_unwinding || day_severity == 0x13 || day_severity == 0x15) return 0;
    for (int k = -1; k <= 1; k++)
        if (!day_unused(manager, fix, y, d + k, 1)) return 0;
    return !rt_unwinding;
}

static int ground_day(uint32_t manager, uint32_t fix, int year, int day, int by, int bd, int *ty, int *td)
{
    uint8_t slice = g_mem[fix + FIX_SLICE];
    int y = year, from = day;
    if (!before(year, day, by, bd)) y = by, from = bd - 1;
    for (int pass = 0; pass < 2; pass++)
        for (int k = 0; k <= GROUND_BACK || before(y, from + k - GROUND_BACK, by, bd); k++) {
            int d = k <= GROUND_BACK ? from - k : from + k - GROUND_BACK;
            if (d < 1 || d + 1 >= days_in(y) || !before((int16_t)rd16(g_mem, TODAY + 2u), (int16_t)rd16(g_mem, TODAY), y, d)) {
                if (k <= GROUND_BACK) continue;
                break;
            }
            int ok = pass ? near_day(manager, fix, y, d, 1) : ground_free(manager, fix, y, d);
            if (rt_unwinding) return 0;
            if (ok) {
                wr16(g_mem, fix + FIX_YEAR, (uint16_t)y);
                wr16(g_mem, fix + FIX_DAY, (uint16_t)d);
                *ty = y, *td = d;
                return 1;
            }
        }
    g_mem[fix + FIX_SLICE] = slice;
    return 0;
}

/* F191, F193: a leg of a tie of two nations that meets another match of a side goes to the nearest free day. From 2025 on a nation can
 * have a March tie of the UEFA Nations League and two matches of a qualifying group in one window. Both have priority 10, so add_fixture
 * moves the tie, which is made last (0x5aa939, 0x5aa96e). 0x5ab510 takes a day by its weekday, not by its distance: every Wednesday and
 * Tuesday of its range first, then the weekends, then the other days (the table at 0x5ab593..0x5ab5c5, the loops at 0x5ab8ad to
 * 0x5aba4a). In March 2031 the second legs of 25 March went to Tuesday 1 April, past the free Thursday 27 March. The two rounds of the
 * Gold Cup's qualifying beside the World Cup's (March 2033) the same way. "Free" is the original's own check (free_day): no match of a
 * side on the day before, the day and the day after. With no free day the move of 0x5ab510 stays. */
static int near_leg(uint32_t manager, uint32_t fix, int year, int day, int second)
{
    uint32_t rec = rd32(g_mem, fix + FIX_COMP);
    if (!readable(rec) || (rec != season_nl_record() && !season_nat_qual_record(rec))) return 0;
    int first = -1;                                             /* the first leg may have gone past the second one's own day */
    if (second && !(day + 14 < days_in(year) && other_leg(fix, year, day + 14, 0, &first))) first = -1;
    if (rt_unwinding) return 0;
    int to_year = (int16_t)rd16(g_mem, fix + FIX_YEAR), to_day = (int16_t)rd16(g_mem, fix + FIX_DAY);
    uint8_t slice = g_mem[fix + FIX_SLICE];
    int by, bd, neutral, kind = next_round_day(rec, fix, &by, &bd, &neutral);
    if (rt_unwinding) return 0;
    for (int k = 0; k < NEAR_TRIES; k++) {
        int d = day + near_leg_day(second, k);
        if (d < 1 || d + 1 >= days_in(year) || d <= first || (kind && kind != CUP_LAST_ROUND && !before(year, d, by, bd))) continue;
        if (before(year, d, (int16_t)rd16(g_mem, TODAY + 2u), (int16_t)rd16(g_mem, TODAY) + 2)) continue;      /* 0x5ab92d */
        int ok = free_day(manager, fix, year, d);
        if (rt_unwinding) return 0;
        if (!ok) continue;
        fprintf(stderr, "recomp: fixtures: a leg of %.40s goes from day %d of %d to day %d, the nearest free one (the clash move gave day %d "
                        "of %d)\n", win_str(rec + 4), day, year, d, to_day, to_year);
        return 1;
    }
    wr16(g_mem, fix + FIX_YEAR, (uint16_t)to_year);
    wr16(g_mem, fix + FIX_DAY, (uint16_t)to_day);
    g_mem[fix + FIX_SLICE] = slice;
    return 0;
}

RT_WRAP(005ab510, fixture_new_date)
{
    uint32_t fix = rt_arg(0), manager = cpu.ecx, ret = rd32(g_mem, cpu.esp);
    if (same_day_keeps(fix, ret)) {
        kept = 0;
        cpu.esp += 8;                                   /* ret 4: the return address and the fixture */
        return;
    }
    int site = 0;
    while (site < SITE_COUNT && SITES[site].new_date != ret) site++;
    if (site == SITE_COUNT || !season_game_changes() || !readable(fix)) {
        o_005ab510();
        int to = ret == 0x006b3d64u && !rt_unwinding ? match_day_test_day() : -1;     /* a test only */
        if (to >= 0) wr16(g_mem, fix + FIX_DAY, (uint16_t)to);
        return;
    }
    if (test_mode()) {
        log_clash(manager, fix);
        if (rt_unwinding) return;
    }
    kept = 0;               /* a kept fixture's add and news come before the next covered move (none nests there) */
    int year = (int16_t)rd16(g_mem, fix + FIX_YEAR), day = (int16_t)rd16(g_mem, fix + FIX_DAY);
    uint8_t slice = g_mem[fix + FIX_SLICE];
    uint16_t legs = rd16(g_mem, LEG_CHECKS);
    o_005ab510();
    if (rt_unwinding) return;
    uint32_t rec = rd32(g_mem, fix + FIX_COMP);
    int own_leg = leg_variant(fix), beside = (own_leg == 3 || own_leg == 4) && (ret == 0x005aa973u || ret == 0x005aaa2au) &&
                                             near_leg(manager, fix, year, day, own_leg == 4);
    if (rt_unwinding) return;
    int last = update_day(rec);
    int new_year = (int16_t)rd16(g_mem, fix + FIX_YEAR), new_day = (int16_t)rd16(g_mem, fix + FIX_DAY);
    /* The weaker match that add_fixture moves after a kept same-day move (0x5aaa25): one of its clubs is a club
     * of the kept match. */
    uint32_t mh = rd32(g_mem, fix + FIX_HOME), mw = rd32(g_mem, fix + FIX_AWAY);
    if (ret == 0x005aaa2au && kept_home && (mh == kept_home || mh == kept_away || mw == kept_home || mw == kept_away))
        fprintf(stderr, "recomp: fixtures: after a kept same-day move, a match of %.40s moves from day %d of %d to "
                        "day %d of %d\n", win_str(rec + 4), day, year, new_day, new_year);
    if (test_mode())
        fprintf(stderr, "recomp: fixtures: test: a %s move of %.40s from day %d of %d to day %d of %d (update "
                        "day %d)\n", SITES[site].what, win_str(rec + 4), day, year, new_day, new_year, last);
    if (beside) return;
    if (test_mode() == 2 && new_year == year && new_day > day) last = new_day;
    int last_year = day < last ? year : year + 1;
    /* A cup tie stays before its next round's match day (jap-cup-stall). */
    int change = last, change_year = last_year;     /* the season change, before the next round takes its place */
    int round_year, round_day, neutral, kind = next_round_day(rec, fix, &round_year, &round_day, &neutral);
    int final = kind == CUP_LAST_ROUND;             /* a cup's last round: only the update day bounds it */
    int cup_tie = kind && !final && before(year, day, round_year, round_day);
    if (neutral && kind == 1 && !before(new_year, new_day, round_year, round_day)) {     /* F187: also a day before the old one */
        int to_year, to_day;
        int found = ground_day(manager, fix, year, day, round_year, round_day, &to_year, &to_day);
        if (rt_unwinding) return;
        if (found) {
            kept = SITES[site].add ? fix : 0;
            kept_site = site;
            kept_moved = to_year != year || to_day != day;
            if (!kept_moved) drop_leg_check(legs);
            if (rt_unwinding) return;
            fprintf(stderr, "recomp: fixtures: a match of %.40s at one ground goes to day %d of %d, before its next round on day %d (the %s "
                            "move gave day %d of %d)\n", win_str(rec + 4), to_day, to_year, round_day, SITES[site].what, new_day, new_year);
            return;
        }
        wr16(g_mem, fix + FIX_YEAR, (uint16_t)new_year);
        wr16(g_mem, fix + FIX_DAY, (uint16_t)new_day);
    }
    if (cup_tie && (last < 0 || SITES[site].cup_only || before(round_year, round_day, last_year, last)))
        last_year = round_year, last = round_day;
    else
        cup_tie = 0;
    /* A leg stays before the other leg of its tie (item 90; the bounds above are later days). */
    int variant = leg_variant(fix);                         /* 3 a first leg, 4 a second leg */
    int leg_year = year, leg_day, leg = variant == 3 && other_leg(fix, year, day, 1, &leg_day) && !rt_unwinding;
    int prev_year = year, prev_day, prev = variant == 4 && !rt_unwinding && other_leg(fix, year, day, 0, &prev_day);
    if (rt_unwinding) return;
    if (test_mode())
        fprintf(stderr, "recomp: fixtures: test: other leg %d (day %d of %d), previous leg %d (day %d of %d); comp %d "
                        "code %d clubs %d %d\n", leg, leg ? leg_day : -1, leg ? leg_year : -1, prev, prev ? prev_day : -1,
                prev ? prev_year : -1, (int32_t)rd32(g_mem, fix), (int16_t)rd16(g_mem, fix + FIX_CODE),
                (int32_t)rd32(g_mem, fix + 0x10u), (int32_t)rd32(g_mem, fix + 0xcu));
    if (SITES[site].cup_only && !cup_tie && !leg && !final) return;
    if (leg && (last < 0 || before(leg_year, leg_day, last_year, last) || (leg_year == last_year && leg_day == last))) {
        last_year = leg_year, last = leg_day;
        cup_tie = 0;            /* the other leg bounds it: no fallback past it */
    } else {
        leg = 0;
    }
    if (last < 0) return;
    if (test_mode() == 3 && cup_tie && kind == 1) new_year = last_year, new_day = last;
    uint8_t new_slice = g_mem[fix + FIX_SLICE];
    if (before(new_year, new_day, last_year, last)) return;
    int today_year = (int16_t)rd16(g_mem, TODAY + 2u), today = (int16_t)rd16(g_mem, TODAY);
    const char *name = win_str(rec + 4);
    /* The last free day before the update day, after the old date and not before today + 2 (0x5ab92d). */
    int min_year = today_year, min_day = today + 2;
    if (min_day >= days_in(min_year)) min_day -= days_in(min_year), min_year++;
    int first_year = year, first = day + 1, gap = cup_tie && kind == 1;
    if (first >= days_in(first_year)) first = 0, first_year++;
    if (before(first_year, first, min_year, min_day)) first_year = min_year, first = min_day;
    int y, d;
    for (int k = 0; search_day(first_year, first, last_year, last, gap, k, &y, &d); k++) {
        if (free_day(manager, fix, y, d) && !(test_mode() == 3 && gap)) {
            fprintf(stderr, "recomp: fixtures: a match of %.40s moves from day %d of %d to day %d of %d, before its "
                            "%s on day %d (the %s move gave day %d of %d)\n",
                    name, day, year, d, y, leg ? "other leg" : cup_tie ? (kind == 2 ? "next draw" : "next round") : "season change", last,
                    SITES[site].what,
                    new_day, new_year);
            return;
        }
        if (rt_unwinding) return;
    }
    const char *bound = leg ? "other leg" : gap ? "next round" : cup_tie ? "next draw" : "season change";
    /* A cup tie takes a day next to another match of its clubs before it goes past the bound (F172, near_day). Its old
     * day counts too when it is still to come. */
    if (gap || (final && !leg)) {
        if (before(today_year, today, year, day)) first_year = year, first = day;
        for (int k = 0; search_day(first_year, first, last_year, last, gap, k, &y, &d); k++) {
            int ok = near_day(manager, fix, y, d, neutral);
            if (rt_unwinding) return;
            if (!ok) continue;
            kept = SITES[site].add ? fix : 0;       /* the past-date move goes on into add_fixture's clash code */
            kept_site = site;
            kept_moved = y != year || d != day;
            if (!kept_moved) drop_leg_check(legs);
            if (rt_unwinding) return;
            fprintf(stderr, "recomp: fixtures: a match of %.40s %s day %d of %d, next to another match (old day %d of %d), "
                            "before its %s on day %d (the %s move gave day %d of %d)\n",
                    name, kept_moved ? "goes to" : "stays on", d, y, day, year, gap ? "next round" : "season change", last,
                    SITES[site].what, new_day, new_year);
            return;
        }
    }
    /* A league's play-off tie with no free day before the next draw is not moved past it: it goes on as a league
     * match before the update day (the branches below), mostly keeping its old day before the draw. A cup tie goes
     * past its next round only when that is before the season change (its days lie in an international window). */
    if (cup_tie && kind == 1 && (change < 0 || before(new_year, new_day, change_year, change))) {
        wr16(g_mem, fix + FIX_YEAR, (uint16_t)new_year);
        wr16(g_mem, fix + FIX_DAY, (uint16_t)new_day);
        g_mem[fix + FIX_SLICE] = new_slice;
        fprintf(stderr, "recomp: fixtures: a match of %.40s goes to day %d of %d after its next round on day %d of %d "
                        "(no free day before it, old day %d of %d)\n",
                name, new_day, new_year, last, last_year, day, year);
        return;
    }
    if (!before(today_year, today, year, day)) {
        wr16(g_mem, fix + FIX_YEAR, (uint16_t)new_year);
        wr16(g_mem, fix + FIX_DAY, (uint16_t)new_day);
        g_mem[fix + FIX_SLICE] = new_slice;
        fprintf(stderr, "recomp: fixtures: a match of %.40s goes to day %d of %d after its %s on day %d "
                        "(no free day before it, the old day %d of %d is not in the future)\n",
                name, new_day, new_year, bound, last, day, year);
        return;
    }
    /* A kept date on or before the previous leg of its tie would put the legs out of order (item 90): the first
     * leg was moved to this day while this second leg was not yet stored. The match then takes the move of 0x5ab510,
     * which lies after its old date, as the original would. */
    if (prev && !before(prev_year, prev_day, year, day)) {
        wr16(g_mem, fix + FIX_YEAR, (uint16_t)new_year);
        wr16(g_mem, fix + FIX_DAY, (uint16_t)new_day);
        g_mem[fix + FIX_SLICE] = new_slice;
        fprintf(stderr, "recomp: fixtures: a match of %.40s goes to day %d of %d after its %s on day %d (its first leg "
                        "is on day %d of %d, its old day %d of %d)\n",
                name, new_day, new_year, bound, last, prev_day, prev_year, day, year);
        return;
    }
    wr16(g_mem, fix + FIX_YEAR, (uint16_t)year);
    wr16(g_mem, fix + FIX_DAY, (uint16_t)day);
    g_mem[fix + FIX_SLICE] = slice;
    drop_leg_check(legs);
    if (rt_unwinding) return;
    kept = fix;
    kept_site = site;
    kept_moved = 0;
    fprintf(stderr, "recomp: fixtures: a match of %.40s stays on day %d of %d (no free day before its %s "
                    "on day %d; the %s move gave day %d of %d)\n",
            name, day, year, bound, last, SITES[site].what, new_day, new_year);
}

/* The moves by one day that set the date with no call of 0x5ab510 (den-stall-2, lead 4 under O259):
 *   - move_nearby_club_fixtures 0x5ae9d0 moves a club's fixture two days after a new international one a day later
 *     (0x5aed12: add_days 1 on a copy at its esp+0x38, the old one at esp+0x88), then remove_fixture (0x5aedc8),
 *     add_fixture (copy, 0) (0x5aedd6) and the moved news (0x5aedec). Its branch for a fixture two days before
 *     moves it a day earlier (0x5aeb5f, sub_days), which cannot cross.
 *   - League::move_fixtures_for_tv 0x685640 sets a TV date at its esp+0x1c and esp+0x1e (0x685894..0x685964, a
 *     weekday near the old date), copies the fixture to esp+0x50 (0x685aae), sends the TV news to both clubs
 *     (News::send_to_club_manager 0x7861e0 at 0x685bf3 and 0x685c0b), then removes the fixture (0x685c23), writes
 *     the TV date into the copy (0x685c28..0x685c3a) and adds it with flag 1 (0x685c79).
 * Either can take a match on the day before its competition's update day to that day or later. A move of one day has
 * no free day between, so the match keeps its date: the nearby move gets the old date back in its copy at the
 * remove, with no news and no clash moves at its add; the TV move gets the old date back in its date variable at the
 * first TV news, and neither TV news is sent.
 *
 * The nearby move never takes a match that is not in the future, or to a day that is not (item 194). In a 2002 game
 * (run set pass 4, a2002s2, day 195 of 2054) the Conference League draw of the day added the tie of clubs 2234 and
 * 6416: first leg day 198, second leg day 203. A clash moved the second leg to day 200, and the nearby move of that
 * add (0x5aab27, the new fixture's year in memory) moved the first leg a day earlier, to day 197. The nearby move of
 * that add found Scottish League Cup 2771 v 6416 on day 195, today, two days before, and moved it to day 194: its
 * remove (0x5aec0e) freed the store's copy of today's match, and its add met a date before today (0x5aa729), went to
 * day 200 and moved the stored second leg (0x5aaa25) to day 198. The store gave the second leg the freed block. The
 * day's match code still held the old block and wrote today's match back into it (a trace showed the second leg's
 * block holding the League Cup match of day 195 before the friendlies of the day were added), so the second leg left
 * the store. On day 197 Cup::process_fixture found no second leg after the first (find_next_fixture 0x5ac920 at
 * 0x51a610) and stopped at the box "Cup..cpp 1278" (0x51a672). The original moves only by a day and checks clashes
 * (0x5ad780), not the date against today. So when the old date or the new date is today or before, the remove, the
 * add and the news of that move are skipped (both branches: 0x5aec0e, 0x5aec1c, 0x5aec32 and 0x5aedc8, 0x5aedd6,
 * 0x5aedec), and the match stays where it is. */
static int tv_kept;
static uint32_t nearby_skip;    /* the copy of a nearby move that is not made, from its remove to its news */
static int nearby_skips;        /* the nearby moves not made, for the test of item 194 */

void o_005abc30(void);
RT_WRAP(005abc30, fixture_remove)
{
    uint32_t ret = rd32(g_mem, cpu.esp), old = rt_arg(0);
    if ((ret == 0x005aec13u || ret == 0x005aedcdu) && season_game_changes() && readable(old)) {
        uint32_t copy = cpu.esp + 8u + 0x38u;           /* the caller's esp after the call, + 0x38 */
        int year = (int16_t)rd16(g_mem, old + FIX_YEAR), day = (int16_t)rd16(g_mem, old + FIX_DAY);
        int new_year = (int16_t)rd16(g_mem, copy + FIX_YEAR), new_day = (int16_t)rd16(g_mem, copy + FIX_DAY);
        int today_year = (int16_t)rd16(g_mem, TODAY + 2u), today = (int16_t)rd16(g_mem, TODAY);
        if (!before(today_year, today, year, day) || !before(today_year, today, new_year, new_day)) {
            nearby_skip = copy;
            nearby_skips++;
            fprintf(stderr, "recomp: fixtures: a match of %.40s stays on day %d of %d (the nearby move gave day %d "
                            "of %d, today is day %d of %d)\n", win_str(rd32(g_mem, old + FIX_COMP) + 4), day, year,
                    new_day, new_year, today, today_year);
            rt_ret_stdcall(0, 1);
            return;
        }
    }
    if (ret != 0x005aedcdu || !season_game_changes() || !readable(old)) {
        if (ret == 0x005abbcbu && duty_log_on()) {      /* the call-up move 0x5abb10 (0x5abbc6) */
            o_005abc30();
            if (!rt_unwinding) duty_log_remove(old, (int)cpu.eax);
            return;
        }
        o_005abc30();
        return;
    }
    uint32_t copy = cpu.esp + 8u + 0x38u;               /* the caller's esp after the call, + 0x38 */
    int year = (int16_t)rd16(g_mem, old + FIX_YEAR), day = (int16_t)rd16(g_mem, old + FIX_DAY);
    int new_year = (int16_t)rd16(g_mem, copy + FIX_YEAR), new_day = (int16_t)rd16(g_mem, copy + FIX_DAY);
    int last = update_day(rd32(g_mem, old + FIX_COMP));
    int last_year = day < last ? year : year + 1;
    int today_year = (int16_t)rd16(g_mem, TODAY + 2u), today = (int16_t)rd16(g_mem, TODAY);
    o_005abc30();
    if (rt_unwinding || last < 0 || before(new_year, new_day, last_year, last) || !before(today_year, today, year, day))
        return;
    wr16(g_mem, copy + FIX_YEAR, (uint16_t)year);
    wr16(g_mem, copy + FIX_DAY, (uint16_t)day);
    g_mem[copy + FIX_SLICE] = g_mem[old + FIX_SLICE];
    kept = copy;
    kept_site = SITE_NEARBY;
    kept_moved = 0;
    fprintf(stderr, "recomp: fixtures: a match of %.40s stays on day %d of %d (the nearby move gave day %d of %d, on or "
                    "after its season change on day %d)\n", win_str(rd32(g_mem, old + FIX_COMP) + 4), day, year,
            new_day, new_year, last);
}

void o_007861e0(void);
RT_WRAP(007861e0, fixture_tv_news)
{
    uint32_t ret = rd32(g_mem, cpu.esp);
    if ((ret != 0x00685bf8u && ret != 0x00685c10u) || !season_game_changes()) {
        o_007861e0();
        return;
    }
    uint32_t frame = cpu.esp + 12u, fix = frame + 0x50u;       /* the caller's esp after the call (ret 8) */
    if (ret == 0x00685bf8u) {
        tv_kept = 0;
        int year = (int16_t)rd16(g_mem, fix + FIX_YEAR), day = (int16_t)rd16(g_mem, fix + FIX_DAY);
        int new_year = (int16_t)rd16(g_mem, frame + 0x1eu), new_day = (int16_t)rd16(g_mem, frame + 0x1cu);
        int last = update_day(rd32(g_mem, fix + FIX_COMP));
        int last_year = day < last ? year : year + 1;
        int today_year = (int16_t)rd16(g_mem, TODAY + 2u), today = (int16_t)rd16(g_mem, TODAY);
        if (last >= 0 && !before(new_year, new_day, last_year, last) && before(today_year, today, year, day)) {
            wr16(g_mem, frame + 0x1eu, (uint16_t)year);
            wr16(g_mem, frame + 0x1cu, (uint16_t)day);
            tv_kept = 1;
            fprintf(stderr, "recomp: fixtures: a match of %.40s stays on day %d of %d (the TV move gave day %d of %d, on "
                            "or after its season change on day %d)\n", win_str(rd32(g_mem, fix + FIX_COMP) + 4), day,
                    year, new_day, new_year, last);
        }
    }
    if (tv_kept) {
        if (ret == 0x00685c10u) tv_kept = 0;
        rt_ret_stdcall(0, 2);
        return;
    }
    o_007861e0();
}

/* add_fixture 0x5aa680 (its wrap is in season_kind_cup_breaks.c): the call at 0x5abbdc for a kept fixture inserts
 * it on its old date with flag 0 and the try count at 10, so the clash code does not move it again. The add of a
 * nearby move that is not made (0x5aec1c, 0x5aedd6) does nothing: the match was not removed. */
void o_005aa680(void);

/* The test of item 194 (RECOMP_TEST_NEARBY_TODAY=1, tests/seasons/fixture_nearby_today_run.py). At the first add
 * of a fixture on a day with matches of today that the move acts on (not a friendly: Friendly::is_friendly_competition
 * 0x5c6710, the check at 0x5aea25; the home side's nation in play, 0x5aea6f), it calls
 * FIXTURE_MANAGER::move_nearby_club_fixtures 0x5ae9d0 (thiscall (Fixture *), ret 4) for a copy of such a match dated
 * two days before today, as an add of a match on that day would. The move takes each side's match two days after
 * the copy (found by 0x5acbe0 from 0x5aec3e), the match of today, one day later when no other match clashes
 * there (0x5ad780): the original's remove frees the match of today while the day may still hold it. The
 * test tries the matches of today in turn until the move acts on one (a skip of item 194, or the match moved), and
 * the log says whether that match is still on today. It does not depend on which fixtures a save draws. */
#define NEARBY_MOVE 0x005ae9d0u
#define FIX_SIZE 0x4fu
#define NEARBY_SKIPS 0x005c6710u        /* Friendly::is_friendly_competition, thiscall (comp record) */
#define NEARBY_SKIPS_THIS 0x00ae2c74u
#define TEST_TRIES 32

/* The matches of day d of year y that the move acts on, into out (at most max); or 1 when m is among them. */
static int matches_on(uint32_t manager, int y, int d, uint32_t m, uint32_t *out, int max)
{
    int types = (int8_t)g_mem[TYPE_COUNT], k = 0;
    if (types < 2 || types > 40) types = 2;
    for (int slice = 0; slice < 3 && !rt_unwinding; slice++)
        for (int type = 0; type < types && !rt_unwinding; type++) {
            uint32_t esp = cpu.esp;
            cpu.esp -= 16;
            uint32_t date = cpu.esp;
            wr16(g_mem, date, (uint16_t)d);
            wr16(g_mem, date + 2, (uint16_t)y);
            wr32(g_mem, date + 4, 0);
            uint32_t a[3] = {date, (uint32_t)slice, (uint32_t)type};
            uint32_t list = call_this(DAY_LIST, manager, 3, a);
            cpu.esp = esp;
            if (rt_unwinding) return 0;
            for (uint32_t node = readable(list) ? rd32(g_mem, list + 2) : 0, n = 0; readable(node) && n < 4000;
                 node = rd32(g_mem, node + 6), n++) {
                uint32_t f = rd32(g_mem, node);
                if (!readable(f)) continue;
                if (m) {
                    if (f == m) return 1;
                    continue;
                }
                uint32_t club = rd32(g_mem, f + FIX_HOME_CLUB), nation = readable(club) ? rd32(g_mem, club + 0x53u) : 0;
                uint32_t rec = rd32(g_mem, f + FIX_COMP), arg[1] = {rec};
                if (k < max && readable(nation) && g_mem[nation + 0x11cu] && readable(rec) &&
                    !call_this(NEARBY_SKIPS, rd32(g_mem, NEARBY_SKIPS_THIS), 1, arg) && !rt_unwinding)
                    out[k++] = f;
            }
        }
    return m ? 0 : k;
}

static void nearby_today_test(void)
{
    static int state = -1;                      /* -1 not read, 0 off or done, 1 waits, 2 runs */
    if (state < 0) {
        const char *v = getenv("RECOMP_TEST_NEARBY_TODAY");
        state = v && *v == '1';
    }
    if (state != 1) return;
    uint32_t manager = rd32(g_mem, FIXTURES);
    int y = (int16_t)rd16(g_mem, TODAY + 2u), d = (int16_t)rd16(g_mem, TODAY);
    if (!readable(manager) || !year_in_memory(y) || d < 2) return;
    state = 2;
    uint32_t cand[TEST_TRIES];
    int n = matches_on(manager, y, d, 0, cand, TEST_TRIES);
    for (int i = 0; i < n && !rt_unwinding; i++) {
        uint32_t m = cand[i];
        if (!matches_on(manager, y, d, m, NULL, 0) || (int16_t)rd16(g_mem, m + FIX_DAY) != d) continue;
        int skips = nearby_skips;
        uint32_t esp = cpu.esp;
        cpu.esp -= 0x100u;
        uint32_t copy = cpu.esp;
        memcpy(g_mem + copy, g_mem + m, FIX_SIZE);
        wr16(g_mem, copy + FIX_DAY, (uint16_t)(d - 2));
        uint32_t a[1] = {copy};
        char name[48];
        snprintf(name, sizeof name, "%.40s", win_str(rd32(g_mem, m + FIX_COMP) + 4));
        call_this(NEARBY_MOVE, manager, 1, a);
        cpu.esp = esp;
        if (rt_unwinding) return;
        int kept = matches_on(manager, y, d, m, NULL, 0) && (int16_t)rd16(g_mem, m + FIX_DAY) == d;
        if (kept && nearby_skips == skips) continue;           /* the move did not act on this match */
        fprintf(stderr, "recomp: test nearby today: a match of %s on day %d of %d, the nearby move of a copy on day "
                        "%d (try %d)\n", name, d, y, d - 2, i + 1);
        fprintf(stderr, "recomp: test nearby today: the match of today %s\n", kept ? "stays on today" : "is moved");
        state = 0;
        return;
    }
    state = 1;
}

/* F187: add_fixture takes two matches at one ground on one day for a clash (severity 0x14, 0x5ad780) and spreads them
 * (resolve_same_day_clash 0x5ae380: a weekday on, then 0x5ab510). In the Gold Cup qualifying of July 2021 (6 ties at one ground, a 2019
 * start) three ties went from day 182 to days 186, 187 and 194, met the matches of the Gold Cup there and went on to days 208 and 207, so
 * round 2 (6 July) was played on 5 August and the Gold Cup was made without its winners. In real life a round was two or three matches
 * at the ground on one day. 1 when the fixture, a match of a national qualifying at one ground, keeps its day: the ground is the
 * worst clash, and neither side plays on the day before, the day and the day after. */
static int shares_ground(uint32_t manager, uint32_t fix)
{
    if (!season_game_changes() || !readable(fix) || !readable(rd32(g_mem, fix + FIX_COMP))) return 0;
    int by, bd, neutral, y = (int16_t)rd16(g_mem, fix + FIX_YEAR), d = (int16_t)rd16(g_mem, fix + FIX_DAY);
    if (next_round_day(rd32(g_mem, fix + FIX_COMP), fix, &by, &bd, &neutral) != 1 || !neutral || !before(y, d, by, bd) ||
        !before((int16_t)rd16(g_mem, TODAY + 2u), (int16_t)rd16(g_mem, TODAY), y, d) || d < 1 || d + 1 >= days_in(y))
        return 0;
    uint8_t slice = g_mem[fix + FIX_SLICE];
    int shares = !free_day(manager, fix, y, d) && day_severity == 0x14 && !rt_unwinding && ground_free(manager, fix, y, d);
    g_mem[fix + FIX_SLICE] = slice;
    return shares && !rt_unwinding;
}

/* F190. The first friendly of two national sides on day d of year y in which one of the two sides plays, or 0. Its competition is the one
 * of the Friendly object (+4, as 0x5c6710 and 0x5c6596 read it). The lists are read as in other_leg. */
#define FRIENDLY_OBJECT 0x00ae2c74u
#define FRIENDLY_CANCEL 0x005c6570u     /* Friendly::on_friendly_fixture_cancelled, thiscall (Fixture *, Club * with no news), ret 8 */
static uint32_t friendly_on(uint32_t manager, int y, int d, uint32_t home, uint32_t away)
{
    uint32_t object = rd32(g_mem, FRIENDLY_OBJECT), rec = readable(object) ? rd32(g_mem, object + 4u) : 0;
    int types = (int8_t)g_mem[TYPE_COUNT];
    if (!readable(rec) || !year_in_memory(y)) return 0;
    if (types < 2 || types > 40) types = 2;
    for (int slice = 0; slice < 3; slice++)
        for (int type = 0; type < types; type++) {
            uint32_t esp = cpu.esp;
            cpu.esp -= 16;
            uint32_t date = cpu.esp;
            wr16(g_mem, date, (uint16_t)d);
            wr16(g_mem, date + 2, (uint16_t)y);
            wr32(g_mem, date + 4, 0);
            uint32_t a[3] = {date, (uint32_t)slice, (uint32_t)type};
            uint32_t list = call_this(DAY_LIST, manager, 3, a);
            if (rt_unwinding) return 0;
            cpu.esp = esp;
            for (uint32_t node = readable(list) ? rd32(g_mem, list + 2) : 0, n = 0; readable(node) && n < 4000; node = rd32(g_mem, node + 6), n++) {
                uint32_t f = rd32(g_mem, node);
                if (!readable(f) || rd32(g_mem, f + FIX_COMP) != rec) continue;
                uint32_t h = rd32(g_mem, f + FIX_HOME_CLUB), w = rd32(g_mem, f + FIX_AWAY_CLUB);
                if (h == home || h == away || w == home || w == away) return f;
            }
        }
    return 0;
}

/* F190. A tie of a national qualifying is drawn ten days before it is played, the friendlies of its window are arranged 12 weeks before
 * (0x5cbb00). add_fixture moves the new match when the worst clash is not below its priority (0x5aa939): a friendly of two nations has 9
 * and a cup tie 4, so round two of the Gold Cup's qualifying for 2025 left 21 and 25 March for 26 March and 2 April. A World Cup
 * qualifier has 10, and there the friendly goes (0x5aa9b4 to 0x5aa9d0). The same here, with the same call: the friendlies of both sides on
 * the day before, the day and the day after (the days that 0x5ad780 looks at), when they are still to come. */
static void clear_friendlies(uint32_t manager, uint32_t fix)
{
    if (!season_game_changes() || !readable(fix) || !readable(rd32(g_mem, fix + FIX_COMP)) || !season_nat_qual_record(rd32(g_mem, fix + FIX_COMP)))
        return;
    uint32_t home = rd32(g_mem, fix + FIX_HOME_CLUB), away = rd32(g_mem, fix + FIX_AWAY_CLUB);
    int year = (int16_t)rd16(g_mem, fix + FIX_YEAR), day = (int16_t)rd16(g_mem, fix + FIX_DAY);
    for (int k = -1; k <= 1; k++) {
        int y = year, d = day + k;
        if (d < 0) d += days_in(--y);
        else if (d >= days_in(y)) d -= days_in(y++);
        if (!before((int16_t)rd16(g_mem, TODAY + 2u), (int16_t)rd16(g_mem, TODAY), y, d)) continue;
        for (int tries = 0; tries < 2; tries++) {                /* one of each side */
            uint32_t f = friendly_on(manager, y, d, home, away);
            if (!f || rt_unwinding) break;
            fprintf(stderr, "recomp: fixtures: a friendly on day %d of %d is off, a match of %.40s is on day %d\n", d, y,
                    win_str(rd32(g_mem, fix + FIX_COMP) + 4), day);
            uint32_t a[2] = {f, 0};
            call_this(FRIENDLY_CANCEL, rd32(g_mem, FRIENDLY_OBJECT), 2, a);
            if (rt_unwinding) return;
        }
    }
}

void fixture_season_end_add_fixture(void)
{
    /* 0.7.3 item 291 and 0.7.4 S14: a round of two zones or subgroups with no match here (one club twice) */
    if (season_arg_second_drop_fixture(rt_arg(0)) || season_subgroups_drop_fixture(rt_arg(0)) ||
        season_jap_vision_drop_fixture(rt_arg(0)) || season_den2_drop_fixture(rt_arg(0)) ||
        season_bra_champ_drop_fixture(rt_arg(0))) {
        rt_ret_stdcall(1, 2);
        return;
    }
    uint32_t ret = rd32(g_mem, cpu.esp);
    nearby_today_test();
    if (nearby_skip && rt_arg(0) == nearby_skip && (ret == 0x005aec21u || ret == 0x005aeddbu)) {
        rt_ret_stdcall(1, 2);                   /* a nearby move that is not made (item 194): the match stays */
        return;
    }
    clear_friendlies(cpu.ecx, rt_arg(0));
    if (rt_unwinding) return;
    int ground = rt_arg(1) && rt_arg(0) != kept && shares_ground(cpu.ecx, rt_arg(0));
    if (rt_unwinding) return;
    if (ground) {
        uint32_t fix = rt_arg(0);
        fprintf(stderr, "recomp: fixtures: a match of %.40s shares its ground on day %d of %d\n", win_str(rd32(g_mem, fix + FIX_COMP) + 4),
                (int16_t)rd16(g_mem, fix + FIX_DAY), (int16_t)rd16(g_mem, fix + FIX_YEAR));
        wr32(g_mem, cpu.esp + 8u, 0);
        wr16(g_mem, ADD_TRIES, 10);
        o_005aa680();
        if (!rt_unwinding) wr16(g_mem, ADD_TRIES, 0);
        return;
    }
    if (!kept || rt_arg(0) != kept || rd32(g_mem, cpu.esp) != SITES[kept_site].add) {
        o_005aa680();
        return;
    }
    uint16_t tries = rd16(g_mem, ADD_TRIES);
    if (!SITES[kept_site].news) kept = 0;       /* no news call follows */
    wr32(g_mem, cpu.esp + 8u, 0);
    wr16(g_mem, ADD_TRIES, 10);
    o_005aa680();
    if (!rt_unwinding) wr16(g_mem, ADD_TRIES, tries);
}

/* queue_fixture_moved_news 0x5aac70 (thiscall (moved, cause, old date) ret 0xc): no news for a kept fixture. */
void o_005aac70(void);

RT_WRAP(005aac70, fixture_moved_news)
{
    if (rd32(g_mem, cpu.esp) == 0x005abbf0u) duty_log_moved(rt_arg(0), rt_arg(2));     /* the call-up move 0x5abbeb */
    if (nearby_skip && rt_arg(0) == nearby_skip &&
        (rd32(g_mem, cpu.esp) == 0x005aec37u || rd32(g_mem, cpu.esp) == 0x005aedf1u)) {
        nearby_skip = 0;                        /* no news for a nearby move that is not made (item 194) */
        rt_ret_stdcall(0, 3);
        return;
    }
    if (kept && rt_arg(0) == kept && rd32(g_mem, cpu.esp) == SITES[kept_site].news) {
        kept = 0;
        if (kept_moved) {                       /* near_day: the match has a new day */
            o_005aac70();
            return;
        }
        rt_ret_stdcall(0, 3);
        return;
    }
    o_005aac70();
}
