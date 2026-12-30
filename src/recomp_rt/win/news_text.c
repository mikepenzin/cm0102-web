/* News items of a match that write no text (issues 161 and 162 of 0.7.3).
 *
 * NewsItem::write_text 0x77bc80, thiscall (manager, String *text, full, flag), ret 0x10, clears the text (0x77bd30) and
 * writes it by the item's type. Type 16, the result of a match in a competition (0x77e2e2), reads the fixture from
 * slot 5 on (comp_util_read_fixture_from_news_slots 0x4b0010) and calls slot +0x48 of the competition,
 * build_fate_news_text (0x77e370). Each class writes only the stages that the original gives it. For another stage
 * it returns with no text: WcOceaniaLeague 0x91e990 needs the round code 0xa0 above stage 1 (0x91eb2b), and the
 * tournament of season_wcq26.c plays stages 2 and 3 with code 0.
 *
 * The text stays a null pointer. The news list then shows "(null)", and the News filter passes the null to
 * search_text_contains 0x806260 (0x7887f6, 0x788826, 0x78897e, 0x7889a3), which stops with the box "search_eng.cpp
 * 881" (0x8063da, line 0x371). Reported save: two items of 31 March 2222, competition 437, stage 3, code 0.
 *
 * In a season game such an item takes the shared match text of Comp::build_fate_news_text 0x48c6d0, which writes the
 * result of any fixture (0x48c6d9: argument 5 set, 0x4b0b80 for the full text and 0x4b4420 for the headline). The
 * item in the save does not change, so the items of an older save read correctly too. The base game keeps the
 * original (season_intl_on, Q152).
 *
 * F151: the item of a group without a tie (fates 6 and 7 through, -2 out) in a class that takes Comp's own text. */
#include "win.h"
#include "news_text.h"
#include "season_intl.h"
#include "../rt.h"

#include <stdio.h>

#define TYPE_GROUP 12u                  /* League::announce_team_status 0x686720: no fixture */
#define TYPE_MATCH 16u
#define COMPS 0x00adadfcu               /* the competition objects, by id */
#define READ_FIXTURE 0x004b0010u        /* cdecl (item, fixture, signed char *slot) */
#define COMP_FATE_TEXT 0x0048c6d0u      /* thiscall, 10 arguments, ret 0x28 */
#define GROUP_NEWS 0x004b4590u          /* cdecl (team, group code, competition record, fate, full, text) */
#define FIRST_SLOT 5u                   /* 0x77e314 */
#define FIXTURE_SIZE 0x100u             /* the reader writes fields up to +0x4c */
#define LOG_LIMIT 20
#define EMPTY_LOG_LIMIT 500             /* a fault: the test reads these lines */
#define OCEANIA_VTABLE 0x00970d78u      /* WcOceaniaLeague */
#define OCEANIA_FINALS 3                /* the finals of the tournament of season_wcq26.c */
#define NAME_SEMI_FINAL 0x82u           /* round name codes of comp_util 0x4b4850 */
#define NAME_FINAL 0x96u
#define NAME_PLAYOFF 0xa0u

#define SLOT(item, k) ((item) + 5u + 4u * (uint32_t)(k))   /* NewsItem::get_slot 0x785845 */

static int readable(uint32_t p) { return rt_readable(p); }

/* The fates of a club in a group that comp_util_write_group_qualify_news 0x4b4590 writes (0x4b4597 to 0x4b45ad). */
static int group_fate(int fate) { return fate == 6 || fate == 7 || fate == -2; }

/* The arguments of the call at 0x77e370, in the order of the callee. */
static void write_match_text(uint32_t item, uint32_t comp, uint32_t text, uint32_t full)
{
    Cpu saved = cpu;
    cpu.esp -= FIXTURE_SIZE + 0x10u;
    uint32_t fixture = cpu.esp + 0x10u, slot_at = fixture + FIXTURE_SIZE - 4u;
    wr32(g_mem, slot_at, FIRST_SLOT);
    uint32_t read[3] = {item, fixture, slot_at};
    rt_callback(READ_FIXTURE, 3, read);
    if (rt_unwinding) return;
    int next = (int8_t)rd8(g_mem, slot_at);
    /* Both rounds of the tournament take the name code of round 0 (season_nl_path_round), so the finals take their own
     * name here. Only this copy of the fixture changes. */
    if (rd32(g_mem, comp) == OCEANIA_VTABLE && (int8_t)rd8(g_mem, fixture + 0x42u) == OCEANIA_FINALS &&
        rd16(g_mem, fixture + 0x30u) == NAME_SEMI_FINAL)
        wr16(g_mem, fixture + 0x30u, NAME_FINAL);
    /* The full text of a final with stage code 0 says that the team won the competition (0x4b2808, 0x4b2815). A final
     * that reaches this function is a play-off path of a qualifying section, which wins one place, so it takes the
     * stage name "Playoff" (0x4b521e). The headline 0x4b4420 names the round only. */
    if (full && (int16_t)rd16(g_mem, fixture + 0x30u) / 10 == NAME_FINAL / 10 && !rd16(g_mem, fixture + 0x32u))
        wr16(g_mem, fixture + 0x32u, NAME_PLAYOFF);
    uint32_t args[10] = {rd32(g_mem, SLOT(item, 0)), (uint32_t)(int8_t)rd8(g_mem, SLOT(item, 2)),
                         (uint32_t)(int8_t)rd8(g_mem, fixture + 0x42u), rd16(g_mem, fixture + 0x32u), fixture,
                         rd16(g_mem, SLOT(item, next)), rd32(g_mem, SLOT(item, 4)),
                         (uint32_t)(int8_t)rd8(g_mem, SLOT(item, 3)), full, text};
    cpu.ecx = comp;
    rt_callback(COMP_FATE_TEXT, 10, args);
    if (!rt_unwinding) cpu = saved;
}

/* Comp::build_fate_news_text, thiscall (team, fate, stage, group code, fixture, .., .., .., full, text), ret 0x28: slot
 * 18 of 102 classes. With no fixture (0x48c6d7) it knows the fates 0, 1, 2, 3 and 5 and writes "ERROR: No league fate
 * yet for ..." for any other (0x48ca7d). In the original only the cups with groups of their own meet the fates of a
 * group, and those have their own slot 18. A season gives groups to other cups too (the UEFA Cup from 2004/05, vtable
 * 0x970790; the EFL Trophy; the cups of season_club_cups.c), whose item (type 12, 0x77defe) came here with fate 6.
 * These fates take the shared group text, as the Nations League's do in season_nl.c. */
void o_0048c6d0(void);

RT_WRAP(0048c6d0, comp_fate_text)
{
    int fate = (int8_t)rt_arg(1);
    if (!season_intl_on() || rt_arg(4) || !group_fate(fate)) {
        o_0048c6d0();
        return;
    }
    uint32_t args[6] = {rt_arg(0), rt_arg(3) & 0xffffu, rd32(g_mem, cpu.ecx + 4u), (uint32_t)fate, rt_arg(8), rt_arg(9)};
    static int logged;
    if (logged++ < LOG_LIMIT)
        fprintf(stderr, "recomp: news: group text of fate %d, code %u, %.40s\n", fate, args[1],
                readable(args[2]) ? (const char *)g_mem + args[2] + 4u : "?");
    Cpu saved = cpu;
    rt_callback(GROUP_NEWS, 6, args);
    if (rt_unwinding) return;
    cpu = saved;
    rt_ret_stdcall(0, 10);
}

/* The item of a group (type 12, the arguments of the call at 0x77defe). A class writes only the group codes and fates
 * that the original gives it: WcEuropeLeague 0x918b00 stops at code 0x3f1 (0x918b12), and the 2026 shape has twelve
 * groups up to code 0x3f3 (season_wcq26.c). The fates of a group go to the shared group text, the others to Comp's. */
static void write_group_text(uint32_t item, uint32_t comp, uint32_t text, uint32_t full)
{
    Cpu saved = cpu;
    int fate = (int8_t)rd8(g_mem, SLOT(item, 3));
    uint32_t team = rd32(g_mem, SLOT(item, 0)), code = rd16(g_mem, SLOT(item, 4));
    if (group_fate(fate)) {
        uint32_t args[6] = {team, code, rd32(g_mem, comp + 4u), (uint32_t)fate, full, text};
        rt_callback(GROUP_NEWS, 6, args);
    } else if (fate == 0 || fate == 1 || fate == 2 || fate == 3 || fate == 5) {
        uint32_t args[10] = {team, (uint32_t)fate, (uint32_t)(int8_t)rd8(g_mem, SLOT(item, 2)), code, 0, 0,
                             rd32(g_mem, SLOT(item, 5)), 0, full, text};
        cpu.ecx = comp;
        rt_callback(COMP_FATE_TEXT, 10, args);
    }
    if (!rt_unwinding) cpu = saved;
}

void news_text_written(uint32_t item, uint32_t text, uint32_t full)
{
    static int shared_logged, empty_logged;
    if (!season_intl_on() || !readable(text) || rd32(g_mem, text)) return;
    uint32_t type = rd32(g_mem, item), comps = rd32(g_mem, COMPS), id = rd32(g_mem, SLOT(item, 1));
    uint32_t comp = (type == TYPE_MATCH || type == TYPE_GROUP) && readable(comps) ? rd32(g_mem, comps + 4u * id) : 0;
    if (readable(comp)) {
        if (type == TYPE_MATCH) write_match_text(item, comp, text, full);
        else write_group_text(item, comp, text, full);
        if (rt_unwinding) return;
    }
    uint32_t written = rd32(g_mem, text);
    if (written ? shared_logged++ < LOG_LIMIT : empty_logged++ < EMPTY_LOG_LIMIT)
        fprintf(stderr, "recomp: news: item of type %u, competition %u wrote no text: %s%.120s\n", type, id,
                written ? "shared text: " : "still empty", written ? (const char *)g_mem + written : "");
}
