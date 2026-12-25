/* The real round names in the game (season_round_names.h, Q370). Evidence: docs/research/2026-10-17-uefa-formats.md,
 * section "Round names".
 *
 * The round name function 0x4b4850, cdecl (buffer, size, id, flag), writes the name of a round code (or of a
 * stage id) into the caller's buffer and returns it: flag 0 the long set (0x4b48d2), flag 3 the plural set
 * (0x4b6937), any other flag the abbreviated set (0x4b7a84). A code + 1 to + 5 names a replay, a leg or a
 * decider. Its 23 calls only put the text on a screen, into a news text or into a printout (the list is in
 * the doc). The name function knows no competition, so the functions below that know theirs set it for their
 * calls. A call with no competition known, a set or season with no row, or a part the runtime does not name
 * gets the original's text.
 *
 * The text goes into the caller's buffer with its size, as the original's (no buffer of the runtime). The base
 * game (start 2001, changing rules off) and RECOMP_SEASON_CODE=off get the original's text. */
#include "season_bra_third.h"
#include "season_sizes_arg.h"
#include "season_sizes_arg_second.h"
#include "win.h"
#include "season_bel_third.h"
#include "season.h"
#include "season_change.h"
#include "season_cups.h"
#include "season_match_dates.h"
#include "season_nat_qual.h"
#include "season_mls.h"
#include "season_round_names.h"
#include "season_sizes.h"
#include "season_swe_groups.h"
#include "season_uefa.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define COMP_TABLE 0xadadfcu
#define COMP_SLOTS 0xadadf8u

static uint32_t context;                /* the competition object of the call that runs, or 0 */
static int code_only;                   /* 1: that call takes only season_round_name_code, not the English names (known_now) */

static int readable(uint32_t p) { return rt_readable(p); }

/* The competition object of a competition object, stage object or record (club_comp: +0 the id, the slot of
 * g_comp_object_table [0xadadfc]; an object has its vtable at +0 and its record at +4). */
static uint32_t comp_of(uint32_t p)
{
    if (!readable(p)) return 0;
    uint32_t rec = rd32(g_mem, p) >= 0x400000u ? rd32(g_mem, p + 4) : p;
    if (!readable(rec)) return 0;
    int32_t id = (int32_t)rd32(g_mem, rec), slots = (int32_t)rd32(g_mem, COMP_SLOTS);
    uint32_t table = rd32(g_mem, COMP_TABLE);
    if (id < 0 || id >= slots || !readable(table)) return 0;
    uint32_t obj = rd32(g_mem, table + 4u * (uint32_t)id);
    return readable(obj) && rd32(g_mem, obj + 4) == rec ? obj : 0;
}

/* The season of the rules of a competition: its own season with changing rules on, the start year with changing
 * rules off (as the formats, season_uefa_row). 0 in the base game and with the season code off. */
static int rules_season(uint32_t obj)
{
    if (!season_code_on()) return 0;
    if (!season_changing_rules()) return season_start_year() == SEASON_FIRST_YEAR ? 0 : season_start_year();
    return (int16_t)rd16(g_mem, obj + 0x40);
}

void o_004b4850(void);
void o_004b4590(void);

/* The round name function. */
static void name_round(void);
RT_WRAP(004b4850, round_name)
{
    static int log = -1;
    uint32_t buf = rt_arg(0);
    int code = (int16_t)rt_arg(2);
    name_round();
    /* Test only (tests/seasons/play_off_round_names_run.py): each name as the caller gets it. */
    if (log < 0) log = getenv("RECOMP_ROUND_NAME_LOG") != NULL;
    if (log && !rt_unwinding && readable(buf)) fprintf(stderr, "recomp: round name: %d %.60s\n", code, win_str(buf));
}

static void name_round(void)
{
    uint32_t buf = rt_arg(0), size = rt_arg(1);
    int code = (int16_t)rt_arg(2), flag = (int8_t)rt_arg(3);
    int set = flag == 0 ? SEASON_ROUND_NAME_LONG : flag == 3 ? SEASON_ROUND_NAME_PLURAL : SEASON_ROUND_NAME_ABBREVIATED;
    uint32_t comp = code_only ? 0 : context;     /* the competition whose own names may stand here */
    int part = code % 10, season = comp ? rules_season(comp) : 0;
    /* The words of a replay, a leg or a decider, as the original's names write them: "Quarter Final First
     * Leg" (0x4b48ff on), "Quarter Final First Legs" (plural), "Qtr Final Leg 1", "2nd Rnd Decider"
     * (abbreviated). Part 5 (decider) exists only below 160 in the original (0x4b4981); parts 1 and 2 (replays)
     * only below 160 too; codes 251 and 252 give the original's box, so they go to the original. */
    static const char *const words[3][6] = {
        {"", " Replay", " Second Replay", " First Leg", " Second Leg", " Decider"},
        {"", " Replays", " Second Replays", " First Legs", " Second Legs", " Deciders"},
        {"", " Replay", " Replay 2", " Leg 1", " Leg 2", " Decider"}};
    const char *name = NULL;
    int named_part = part == 0 || part == 3 || part == 4 || ((part == 1 || part == 2 || part == 5) && code < 160);
    if (season && named_part && code > 0 && code < 1000 && readable(buf) && size >= 2 && size <= 0x1000)
        name = season_round_name(season_change_file(comp), code - part, season, set);
    /* Slice 25 (Q370): the stage name id of the league phase (0x41f, "Group A" in the original's table) reads
     * "League Phase" in a season with a league phase (season_uefa.c). */
    if (!name && season && readable(buf) && size >= 2 && size <= 0x1000) {
        name = season_uefa_stage_name(comp, season, code);
        if (name) part = 0;
    }
    if (!name && readable(buf) && size >= 2 && size <= 0x1000) {
        name = season_mls_stage_name(comp, code);     /* the Division Series and one table of the MLS, 2027-28 */
        if (name) part = 0;
    }
    if (!name && readable(buf) && size >= 2 && size <= 0x1000) {
        name = season_arg_stage_name(comp, code);     /* 0.7.2 gap row 48: the Argentine zones */
        if (name) part = 0;
    }
    if (!name && readable(buf) && size >= 2 && size <= 0x1000) {
        /* 0.7.2 gap row 33: the fifth and sixth periods of the Eerste Divisie */
        name = season_sizes_period_name(code, set == SEASON_ROUND_NAME_ABBREVIATED);
        if (name) part = 0;
    }
    if (!name && readable(buf) && size >= 2 && size <= 0x1000) {
        name = season_swe_groups_name(code);             /* issue 106: Norra and Sodra */
        if (!name) name = season_bel_third_name(code);   /* 0.7.4 slice 13b: VV and ACFF */
        if (name) part = 0;
    }
    if (!name && readable(buf) && size >= 2 && size <= 0x1000) {
        name = season_bra_third_name(code);              /* 0.7.4 slice 21b: the groups of the Série C */
        if (!name) name = season_cup_phases_name(code);  /* 0.7.4 slice 24: the one table of a cup */
        if (name) part = 0;
    }
    if (!name) {
        int as = context && rules_season(context) ? season_round_name_code(season_change_file(context), code) : code;
        if (as != code) wr32(g_mem, cpu.esp + 12u, (uint32_t)as);       /* F168: the third argument */
        o_004b4850();
        return;
    }
    int w = set == SEASON_ROUND_NAME_LONG ? 0 : set == SEASON_ROUND_NAME_PLURAL ? 1 : 2;
    snprintf(win_str(buf), size, "%s%s", name, words[w][part]);
    rt_ret_cdecl(buf);
}

/* The functions that know their competition set the context for their calls of the name function, and put the
 * one before back after the call, also when the call unwinds. The recompiler reads each RT_WRAP line as it is,
 * so they are written out in full. */
static void with_comp(uint32_t comp, void (*original)(void))
{
    uint32_t saved = context;
    int only = code_only;
    context = comp_of(comp), code_only = 0;
    original();
    context = saved, code_only = only;
}

/* The language of the game's texts [0x9eb2dc], which langlib_sprintf 0x66f4e0 reads at 0x66f552: -1 and 0 no table; 0, 1, 11
 * and 12 are English (0x535930). */
static int text_in_english(void)
{
    int32_t l = (int32_t)rd32(g_mem, 0x9eb2dcu);
    return l <= 1 || l == 11 || l == 12;
}

/* The same for the calls that know their competition only since F168. The names of the table and of the stages are English
 * (C533): in another language these calls keep the original's name, which the player's language has, and take only the code.
 * A call inside one that knew its competition before keeps what that one has. */
static void known_now(uint32_t comp, void (*original)(void))
{
    uint32_t saved = context;
    int only = code_only;
    code_only = saved ? only : !text_in_english();
    context = comp_of(comp);
    original();
    context = saved, code_only = only;
}

void o_004bfa30(void);
void o_00491380(void);
void o_00492980(void);
void o_00493ee0(void);
void o_004947a0(void);
void o_00495050(void);
void o_007d8120(void);
void o_0048cab0(void);
void o_00586fa0(void);
void o_004bffc0(void);
void o_0049d380(void);
void o_004b0b80(void);

/* comp_util_format_comp_stage_round_label, cdecl (record, stage, round, style, out, size) */
RT_WRAP(004bfa30, label_round_name) { with_comp(rt_arg(0), o_004bfa30); }
/* comp_screens_draw_league_table_tab, cdecl (comp, top, bottom) */
void table_gd_end(void);
void season_table_view_before(uint32_t league);     /* season_table_view.c: the build sorts the league's rows for a view */
void season_table_view_after(void);
RT_WRAP(00491380, table_tab_round_name) { season_table_view_before(rt_arg(0)); with_comp(rt_arg(0), o_00491380); table_gd_end(); season_table_view_after(); }   /* the GD column's area ends with the build (table_gd.c) */
/* Two tabs that the original draws only for a competition with a cup's rounds or with a schedule, and tests by +0x45 alone (not 0
 * once the draw is made). The Friendly competition (Friendly::Friendly 0x5c1f80 sets vtable 0x96ae7c at 0x5c1fee) has neither,
 * but a click on "Friendly" in a fixture list opens its screen, and in a game of the October 2026 data (2025/26) its bytes at
 * +0x45 are not 0. With +0x45 0 both tabs show the original's own text ("The draw has not yet been made.", 0x492b97 to 0x492c3d;
 * "The competition has not been scheduled yet.", 0x49485a), as they do for Friendly with the 2001 data. So +0x45 reads 0 during
 * the draw and is put back after it, but only where the tab would read what is not there:
 * - The rounds tab 0x492980 reads the round table +0xa3 (0x492bb0..0x492bbd). Its object is a stage that is no league table
 *   (0x490793..0x4907a8); in the browser Friendly's was read past the end of the memory ("memory access out of bounds", a guarded
 *   native screen sweep, 2026-11-12; the desktop build read zeros there).
 * - The schedule tab 0x4947a0 never reads +0xa3, which only a Cup has: a league keeps its table order there, or 0, and a
 *   competition with groups 0. It asks Comp::build_match_date_list 0x48d500, which asks the competition's own create_schedule
 *   (vtable +0x3c, 0x48d5c4). Where that is Comp's 0x48c6a0, which makes none, the list is NULL and the count stays at 1000
 *   (0x48d556, 0x48d9d5), so the tab read rows at address 0. (F162: the test of +0xa3 stood here too, and the tab of every league
 *   said that it was not scheduled, from 12 November to 24 December 2026.) */
#define FRIENDLY_VTABLE 0x0096ae7cu
#define CREATE_SCHEDULE 0x3cu           /* vtable + this */
#define COMP_NO_SCHEDULE 0x0048c6a0u    /* Comp::create_schedule: xor eax, eax; ret 0x10 */
static void view_undrawn(uint32_t comp, int undrawn, void (*original)(void))
{
    uint32_t drawn = undrawn ? rd32(g_mem, comp + 0x45) : 0;
    if (undrawn) wr32(g_mem, comp + 0x45, 0);
    with_comp(comp, original);
    if (undrawn) wr32(g_mem, comp + 0x45, drawn);
}

static int no_rounds(uint32_t comp)
{
    return readable(comp) && (rd32(g_mem, comp) == FRIENDLY_VTABLE || !readable(rd32(g_mem, comp + 0xa3)));
}

static int no_schedule(uint32_t comp)
{
    uint32_t vtable = readable(comp) ? rd32(g_mem, comp) : 0;
    /* F177: nor a qualifying with no two teams (the Gold Cup's of 2015 in the 3.9.68 data): its list has the day of the class's own round */
    return readable(vtable) && (rd32(g_mem, vtable + CREATE_SCHEDULE) == COMP_NO_SCHEDULE || season_nat_qual_nothing(comp));
}

/* Comp::build_match_date_list, thiscall (int *count) ret 4: the list of the schedule tab and of the scout duty (0x7aec36,
 * 0x7f7111). A cup whose stages the season code plays gets their days (season_match_dates.c). For the tab a list that stays NULL has no
 * rows, not the 1000 of 0x48d556. (The scout duty reads the last row of the list whatever the count, so there the count stays.) */
void o_0048d500(void);
static int schedule_tab;
static uint32_t tab_early;               /* tab_opens: the competition whose +0x45 is 1 only for the tab */
RT_WRAP(0048d500, match_date_list)
{
    uint32_t comp = cpu.ecx, count = rt_arg(0);
    int early = readable(comp) && comp == tab_early;
    if (early) wr32(g_mem, comp + 0x45, 0);         /* the list needs to know that the groups are not drawn */
    season_sizes_listing(1);
    o_0048d500();
    if (!rt_unwinding) cpu.eax = season_match_dates(comp, cpu.eax, count);
    season_sizes_listing(0);
    if (early) wr32(g_mem, comp + 0x45, 1);
    if (schedule_tab && !rt_unwinding && !cpu.eax && readable(count)) wr32(g_mem, count, 0);
}

/* Comp::get_first_schedule_date, thiscall (Date *) ret 4: the staff of a club (0x5d03e1, 0x5d045f) and the board (0x697e20,
 * 0x697ea4) ask the class for the schedule of stage -1 at 0x48f38a and take its first day: a question too (F169). */
void o_0048f340(void);
RT_WRAP(0048f340, first_schedule_date)
{
    season_sizes_listing(1);
    o_0048f340();
    season_sizes_listing(0);
}

/* F177: 1 when a list of the competition would have days of its matches. */
static int has_matches(uint32_t comp)
{
    uint32_t rec = rd32(g_mem, comp + 4);
    if (!readable(rec) || readable(rd32(g_mem, rec + 0x5d))) return 0;      /* +0x5d: the nation; only an international one */
    Cpu saved = cpu;
    cpu.esp -= 16;
    uint32_t a[1] = {cpu.esp};
    cpu.ecx = comp;
    uint32_t list = rt_callback(0x0048d500u, 1, a);
    int has = season_match_dates_found();
    if (!rt_unwinding && list) rt_callback(0x009452cau, 1, &list);
    if (!rt_unwinding) cpu = saved;
    return has;
}

/* F177: the first ties of Asia and Oceania are played before the draw of the groups sets +0x45, and without it the tab says that nothing
 * is scheduled. So it is 1 while the tab is drawn when there are matches (none: the competition has no schedule). Returns 1 when it was set. */
static int tab_opens(uint32_t comp, int none)
{
    int early = !none && readable(comp) && !rd32(g_mem, comp + 0x45) && has_matches(comp);
    if (rt_unwinding) return 0;
    schedule_tab = 1;
    if (early) wr32(g_mem, comp + 0x45, 1), tab_early = comp;
    return early;
}

static void tab_closes(uint32_t comp, int early)
{
    if (early) wr32(g_mem, comp + 0x45, 0);
    schedule_tab = 0, tab_early = 0;
}

/* comp_screens_draw_cup_rounds_tab, cdecl (comp, top, bottom) */
RT_WRAP(00492980, rounds_tab_round_name) { view_undrawn(rt_arg(0), no_rounds(rt_arg(0)), o_00492980); }
/* comp_screens_draw_fixtures_tab, cdecl (comp, top, bottom): calls 0x4bffc0 */
RT_WRAP(00493ee0, fixtures_tab_round_name) { with_comp(rt_arg(0), o_00493ee0); }
/* comp_screens_draw_schedule_tab, cdecl (comp, top, bottom): calls 0x4bffc0; the comment above */
RT_WRAP(004947a0, schedule_tab_round_name)
{
    uint32_t comp = rt_arg(0), none = no_schedule(comp);
    int early = tab_opens(comp, (int)none);
    if (rt_unwinding) return;
    view_undrawn(comp, (int)none, o_004947a0);
    tab_closes(comp, early);
}
/* The list as the tab gets it, for the check of F177 (screen_sweep.c). 0 where the tab says that nothing is scheduled yet (0x494855). */
uint32_t season_schedule_tab_list(uint32_t comp, uint32_t count_at)
{
    if (no_schedule(comp)) return 0;
    int early = tab_opens(comp, 0);
    uint32_t list = 0, a[1] = {count_at};
    if (!rt_unwinding && rd32(g_mem, comp + 0x45)) {
        Cpu saved = cpu;
        cpu.ecx = comp;
        list = rt_callback(0x0048d500u, 1, a);
        if (!rt_unwinding) cpu = saved;
    }
    tab_closes(comp, early);
    return list;
}
/* comp_screens_draw_average_points_tab, cdecl (comp, top, bottom) */
RT_WRAP(00495050, points_tab_round_name)
{
    season_arg_second_averages_draw(rt_arg(0));     /* audit H of 0.7.4: not the clubs that are in the Primera */
    with_comp(rt_arg(0), o_00495050);
    season_arg_second_averages_draw(0);
}
/* printouts_write_league_tables, cdecl (record, file) */
RT_WRAP(007d8120, printout_round_name) { with_comp(rt_arg(0), o_007d8120); }
/* Comp::write_progress_text, thiscall: the progress of a club in a competition (calls 0x4bffc0) */
RT_WRAP(0048cab0, progress_round_name) { with_comp(cpu.ecx, o_0048cab0); }
/* EuropeanCup::write_progress_text, thiscall (calls 0x4bffc0) */
RT_WRAP(00586fa0, cl_progress_round_name) { with_comp(cpu.ecx, o_00586fa0); }
/* F168: three screens name the round of a fixture through 0x4bffc0, cdecl (stage, round, out, size, style), which knows no
 * competition: the results and fixtures of a competition (comp_screens_draw_comp_screen, the fixture in esi at 0x490e8e), of a
 * day (build_day_fixtures_screen, esi at 0x718604) and the latest scores (refresh_latest_scores_rows, ebx at 0x724810). The
 * fixture has its competition's record at +0x14. */
#define FIX_COMP 0x14u
#define COMP_SCREEN_RET 0x00490e93u
#define DAY_FIXTURES_RET 0x00718609u
#define LATEST_SCORES_RET 0x00724815u
RT_WRAP(004bffc0, fixture_round_name)
{
    uint32_t ret = rd32(g_mem, cpu.esp);
    uint32_t fixture = ret == COMP_SCREEN_RET || ret == DAY_FIXTURES_RET ? cpu.esi : ret == LATEST_SCORES_RET ? cpu.ebx : 0;
    if (readable(fixture)) known_now(rd32(g_mem, fixture + FIX_COMP), o_004bffc0);
    else o_004bffc0();
}
/* comp_screens_add_stage_selector, cdecl (comp, stage, y): the menus of stages, groups and rounds (calls 0x4bffc0) */
RT_WRAP(0049d380, stage_menu_round_name) { known_now(rt_arg(0), o_0049d380); }
/* comp_util_write_cup_tie_result_news, cdecl (club, fixture, flag, outcome, arg5): the round at 0x4b0e68 */
RT_WRAP(004b0b80, tie_news_round_name)
{
    uint32_t fixture = rt_arg(1);
    if (readable(fixture)) known_now(rd32(g_mem, fixture + FIX_COMP), o_004b0b80);
    else o_004b0b80();
}
/* The group text of a news item, cdecl (club, stage, comp record, fate, full, out): from Comp's own fate text
 * (news_text.c, F151) and the Champions League's (0x584550, at 0x584707 and 0x584837) */
RT_WRAP(004b4590, group_news_round_name) { with_comp(rt_arg(2), o_004b4590); }

/* The rules report (season_uefa.c): the label of a round of a competition through the label function 0x4bfa30
 * (a wrap above sets the competition), style 1 (long names) or 3 (abbreviated names, 0x4bfc14). Test runs
 * only. Writes at most size bytes to out. */
void season_round_name_label(uint32_t obj, int code, int style, char *out, int size)
{
    snprintf(out, (size_t)size, "-");
    if (!readable(obj) || !readable(rd32(g_mem, obj + 4))) return;
    uint32_t saved_esp = cpu.esp;
    cpu.esp -= 0x400;
    uint32_t buf = cpu.esp + 0x10;
    g_mem[buf] = 0;
    uint32_t a[6] = {rd32(g_mem, obj + 4), 0, (uint32_t)code, (uint32_t)style, buf, 0x100};
    Cpu saved = cpu;
    rt_callback(0x004bfa30u, 6, a);
    if (rt_unwinding) return;
    cpu = saved;
    snprintf(out, (size_t)size, "%.120s", win_str(buf));
    cpu.esp = saved_esp;
}
