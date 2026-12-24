/* Stage slots after a load (0.6.0 load sweep, docs/research/2026-10-21-load-sweep.md, O162).
 *
 * League::load 0x687b10 and Cup::load_from_disk 0x51fc00 read the stage count +0x2c and the current stage +0x30,
 * allocate the stage array +0xc with malloc when the constructor has not (League 0x688e3a..0x688e5b, Cup 0x520c8a)
 * and fill only the slots 0 to +0x30 (League 0x688ea1..0x689017). malloc does not clear, so the later slots hold
 * old heap bytes. The original reads them before it builds them in one case, Asia's World Cup play-off 0x91def0
 * (F153, season_nl_wc.c); the season code does too (the qualifying sections' stage_of in season_intl_qual.c and
 * season_wcq26.c, the Euro qualifying play-off slot of O145). In a new game those slots hold old heap bytes as well:
 * the constructors do not clear the array either (0x91838c). So a reader looks at +0x30 first, and after a load that
 * succeeds (eax 1), the slots after +0x30 are set to 0, up to the size of the block, or up to +0x2c when the block is
 * not one of the runtime's.
 *
 * Only in a season game (a start after 2001/02 or changing rules on): the base game keeps the original's bytes
 * (Q152). RECOMP_LOAD_CLEAR=off turns it off (test switch). */
#include "win.h"
#include "season_subgroups.h"
#include "season_table_view.h"
#include "season_den_groups.h"
#include "season.h"
#include "season_load.h"
#include "season_ned_playoff.h"
#include "season_divisions.h"
#include "season_split.h"
#include "season_jap_vision.h"
#include "../rt_host.h"

#include <stdlib.h>
#include <string.h>

#define STAGES 0xcu                     /* Comp ** */
#define STAGE_COUNT 0x2cu               /* s32 */
#define STAGE_NOW 0x30u                 /* s32 */
#define MAX_SLOTS 64

static int readable(uint32_t p) { return rt_readable(p); }

static int season_game(void)
{
    const char *v = getenv("RECOMP_LOAD_CLEAR");
    if (v && !strcmp(v, "off")) return 0;
    return season_code_on() && (season_start_year() != SEASON_FIRST_YEAR || season_changing_rules());
}

void season_load_clear_stages(uint32_t obj)
{
    if (!season_game() || !readable(obj)) return;
    uint32_t arr = rd32(g_mem, obj + STAGES);
    if (!readable(arr)) return;
    int32_t count = (int32_t)rd32(g_mem, obj + STAGE_COUNT), now = (int32_t)rd32(g_mem, obj + STAGE_NOW);
    int32_t slots = rt_is_block(arr) ? (int32_t)(rt_block_size(arr) / 4u) : count;
    if (slots > MAX_SLOTS) slots = MAX_SLOTS;
    if (now < -1) now = -1;
    for (int32_t i = now + 1; i < slots; i++) wr32(g_mem, arr + 4u * (uint32_t)i, 0);
}

/* Stage `stage` of a competition, or 0. Below the stage count +0x2c the slot says it. A competition may also play
 * stages past its count: the Eerste Divisie with six periods (2005/06 to 2008/09) keeps +0x2c 6 and plays its
 * play-off at stages 6 and 7 of an array of eight (season_sizes_periods.c, F124, F160). Such a stage counts up to the
 * current one (+0x30, the bound of League::update_for_date 0x6848ee and League::save 0x689912), inside the array's
 * block, and only as a stage of this competition: the same record (+4) and year (+0x40). RECOMP_TEST_NED_DROP=1 drops
 * those results as the builds before the fix did, and turns the repair of season_ned_playoff.c off, for the test of the
 * careers that they left (ned_playoff_run.py). */
static uint32_t stage_at(uint32_t comp, int stage)
{
    int32_t count = (int32_t)rd32(g_mem, comp + STAGE_COUNT), now = (int32_t)rd32(g_mem, comp + STAGE_NOW);
    uint32_t arr = rd32(g_mem, comp + STAGES);
    static int drop = -1;
    if (drop < 0) drop = getenv("RECOMP_TEST_NED_DROP") && !strcmp(getenv("RECOMP_TEST_NED_DROP"), "1");
    if (stage < 0 || !readable(arr) || (drop && stage >= count)) return 0;
    if (stage >= count &&
        (stage > now || !rt_is_block(arr) || 4u * (uint32_t)stage + 4u > rt_block_size(arr))) return 0;
    uint32_t st = rd32(g_mem, arr + 4u * (uint32_t)stage);
    if (stage < count) return st;
    return readable(st) && rd32(g_mem, st + 4u) == rd32(g_mem, comp + 4u) &&
           rd16(g_mem, st + 0x40u) == rd16(g_mem, comp + 0x40u) ? st : 0;
}

/* The stage test of League::add_result 0x685d30 (0x685dc4..0x685de7, boxes league.cpp 3214 and 3215) and
 * Cup::process_fixture 0x51a150 (0x51a1cd..0x51a1ed, box Cup.cpp 1139): on a competition that is not itself a stage
 * (+0x44 0xff), a fixture's stage byte +0x42 that is not 0xff must lie in 0..+0x30 (the current stage). Past that,
 * the original shows its boxes, and Comp::get_fixture_match_importance 0x48e190 later calls through the slot
 * +0xc[byte] with no test at all (0x48e19c..0x48e1b2): a slot never made is a call to 0, an index past the array a
 * call to whatever follows it (reports 8mrr5t and 4amle8, docs/research/2026-12-10-report-triage.md). This only says
 * which competition and which stage, once per competition and stage, before the original runs: it changes nothing. */
void season_stage_fixture_check(uint32_t comp, uint32_t fixture, const char *where)
{
    static uint32_t seen[32];
    static int seen_n;
    if (!readable(comp) || !readable(fixture) || g_mem[comp + 0x44u] != 0xffu) return;
    uint8_t byte = g_mem[fixture + 0x42u];
    if (byte == 0xffu) return;
    int stage = (int8_t)byte;
    int32_t count = (int32_t)rd32(g_mem, comp + STAGE_COUNT), now = (int32_t)rd32(g_mem, comp + STAGE_NOW);
    uint32_t slot = stage_at(comp, stage);
    if (stage <= now && slot) return;
    uint32_t key = comp ^ ((uint32_t)byte << 24);
    for (int i = 0; i < seen_n; i++)
        if (seen[i] == key) return;
    if (seen_n < 32) seen[seen_n++] = key;
    uint32_t rec = rd32(g_mem, comp + 4u);
    fprintf(stderr, "recomp: stage test: %s: %.40s %d: a fixture of stage %d (day %d of %d), stage count %d, current "
                    "stage %d, slot %08x%s\n", where, readable(rec) ? win_str(rec + 4u) : "?",
            (int16_t)rd16(g_mem, comp + 0x40u), stage, (int16_t)rd16(g_mem, fixture + 0x2au),
            (int16_t)rd16(g_mem, fixture + 0x28u), count, now, slot, stage > now ? ": past the current stage" : "");
}

/* A fixture of a stage that the competition does not have (owner's decision of 10 December 2026, (4) of
 * docs/research/2026-12-10-goldcup-stage.md): on a competition that is not itself a stage (+0x44 0xff), a stage byte
 * +0x42 from 0 for which stage_at finds no stage: past the stages made, or an empty slot. A save made after
 * the stages were lost (reports 4amle8 and 8mrr5t) keeps such fixtures, and the original shows its box (League::add_result
 * 0x685e08..0x685ebe, Cup::process_fixture 0x51a208..0x51a261), or calls through the empty slot
 * (Comp::get_fixture_match_importance 0x48e19c..0x48e1b2). The callers drop the fixture: no result, no box. One log
 * line per competition (its name and year, the stage). RECOMP_BOX_FIXES=off keeps the original's way (test switch). */
int season_stage_fixture_missing(uint32_t comp, uint32_t fixture, const char *where)
{
    static uint32_t seen[32];
    static int seen_n;
    const char *off = getenv("RECOMP_BOX_FIXES");
    if (off && !strcmp(off, "off")) return 0;
    if (!readable(comp) || !readable(fixture) || g_mem[comp + 0x44u] != 0xffu) return 0;
    int stage = (int8_t)g_mem[fixture + 0x42u];
    if (stage < 0) return 0;                    /* 0xff the competition's own; other bytes below 0: the original's way */
    int32_t count = (int32_t)rd32(g_mem, comp + STAGE_COUNT);
    if (readable(stage_at(comp, stage))) {
        /* A second leg whose first leg an older build dropped: this one goes the same way, the tie stays open. */
        if (stage < count) return 0;
        season_ned_playoff_count(fixture);
        if (!season_ned_playoff_lost_leg(comp, fixture)) return 0;
        fprintf(stderr, "recomp: stage test: %s: %.40s %d stage %d: a second leg with no result of its first leg is "
                        "dropped (F160)\n", where, win_str(rd32(g_mem, comp + 4u) + 4u),
                (int16_t)rd16(g_mem, comp + 0x40u), stage);
        return 1;
    }
    for (int i = 0; i < seen_n; i++)
        if (seen[i] == comp) return 1;
    if (seen_n < 32) seen[seen_n++] = comp;
    uint32_t rec = rd32(g_mem, comp + 4u);
    fprintf(stderr, "recomp: stage test: %s: %.40s %d has no stage %d (stage count %d): its fixtures of that stage are "
                    "dropped, with no result\n", where, readable(rec) ? win_str(rec + 4u) : "?",
            (int16_t)rd16(g_mem, comp + 0x40u), stage, count);
    return 1;
}

/* Comp::get_fixture_match_importance, thiscall (fixture, a1, a2) ret 0xc: a fixture of a missing stage is asked of the
 * competition itself, as the original asks for a fixture of its own (byte 0xff, 0x48e198..0x48e1b2). */
void o_0048e190(void);
RT_WRAP(0048e190, comp_fixture_importance)
{
    uint32_t comp = cpu.ecx;
    if (season_stage_fixture_missing(comp, rd32(g_mem, cpu.esp + 4u), "Comp::get_fixture_match_importance")) {
        rt_jump(rd32(g_mem, rd32(g_mem, comp) + 0x54u));
        return;
    }
    o_0048e190();
}

/* League::load, thiscall (by_comp_id) ret 4, eax 1 when the file loads. */
void o_00687b10(void);
RT_WRAP(00687b10, league_load)
{
    uint32_t obj = cpu.ecx;
    o_00687b10();
    if (!rt_unwinding && cpu.eax) season_load_clear_stages(obj);
    if (!rt_unwinding && cpu.eax) season_divisions_loaded(obj);    /* the 3. Liga stage slot */
    if (!rt_unwinding && cpu.eax) season_club_world_loaded(obj);   /* the table of a Form K parent */
    if (!rt_unwinding && cpu.eax) season_table_view_loaded(obj);   /* before the orders below: a save made on the Away table */
    if (!rt_unwinding && cpu.eax) season_split_loaded(obj);        /* the table order after a split (slice 7) */
    if (!rt_unwinding && cpu.eax) season_subgroups_loaded(obj);    /* the table order of a subgroups season (S14) */
    if (!rt_unwinding && cpu.eax) season_jap_vision_loaded(obj);   /* the table order of Japan 2026 (slice 22) */
    if (!rt_unwinding && cpu.eax) season_den2_loaded(obj);         /* the Danish 2nd Divisions (slice 15b) */
}

/* League_Stage::load_from_file, thiscall (file) ret 4: a group of a league (0x689008) or of a cup (0x520eb3). */
void o_0068b720(void);
RT_WRAP(0068b720, league_stage_load)
{
    uint32_t obj = cpu.ecx;
    o_0068b720();
    if (!rt_unwinding) season_table_view_loaded_group(obj);
}
