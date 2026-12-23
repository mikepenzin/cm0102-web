/* Test only (RECOMP_TEST_PATCH_RULES=1; tests/smoke/patch_rules_run.py, signings): at a new game the transfer manager
 * is asked what the rule options of docs/research/2026-12-22-patch-rules-small.md change, and the answers go to the log.
 *   basque: TRANSFER_MANAGER::can_club_bid_for_player 0x8ce990 for the first Basque club and players of other clubs; how
 *           many it refuses with code 0x19 (not a Basque player: 0x8cebe6).
 *   loan:   TRANSFER_MANAGER::can_end_loan 0x8d0530 for a player and a club of the same nation, in the five nations
 *           whose rules can refuse: today, and on each 1st and 15th or so of the year that follows (the caller's date,
 *           argument 4), because a transfer window that is open today says yes. */
#include "win.h"
#include "rules.h"
#include "patch_rules_test.h"

#include <stdio.h>
#include <stdlib.h>

#define MANAGER_AT 0xde1f54u          /* TRANSFER_MANAGER * */
#define CLUBS 0xae23b4u
#define CLUB_COUNT 0xae235cu
#define CLUB_SIZE 0x245u
#define CLUB_NATION 0x53u
#define SQUAD 0xd7u
#define BASQUE 0x53d7f0u
#define CAN_BID 0x8ce990u
#define CAN_END_LOAN 0x8d0530u
#define DATE_NEW 0x549ef0u            /* Date::Date (day of the year from 0, year), ret 8 */
#define GAME_DATE 0xae2c90u

static uint32_t call_this(uint32_t fn, uint32_t self, int n, const uint32_t *args)
{
    Cpu saved = cpu;
    cpu.ecx = self;
    uint32_t r = rt_callback(fn, n, args);
    if (!rt_unwinding) cpu = saved;
    return r;
}

static uint32_t club_at(uint32_t i) { return rd32(g_mem, CLUBS) + CLUB_SIZE * i; }

static void basque(uint32_t manager)
{
    uint32_t clubs = rd32(g_mem, CLUB_COUNT), own = 0;
    for (uint32_t i = 0; i < clubs && !own && !rt_unwinding; i++) {
        uint32_t c = club_at(i);
        if (rd32(g_mem, c + SQUAD) && rt_callback(BASQUE, 1, &c)) own = c;
    }
    if (!own || rt_unwinding) return;
    uint32_t esp = cpu.esp;
    cpu.esp -= 0x20u;
    uint32_t why = cpu.esp + 0x10u;
    int asked = 0, refused = 0;
    for (uint32_t i = 0; i < clubs && asked < 200 && !rt_unwinding; i++) {
        uint32_t p = rd32(g_mem, club_at(i) + SQUAD);
        if (!rt_readable(p) || club_at(i) == own) continue;
        uint32_t a[4] = {p, own, why, 0};
        wr16(g_mem, why, 0);
        asked++;
        if (!(call_this(CAN_BID, manager, 4, a) & 0xffu) && rd16(g_mem, why) == 0x19) refused++;
    }
    if (rt_unwinding) return;
    cpu.esp = esp;
    fprintf(stderr, "recomp: patch rules test: basque club %u asked %d refused %d\n", rd32(g_mem, own), asked, refused);
}

static void loan(uint32_t manager, const char *name, uint32_t key)
{
    uint32_t clubs = rd32(g_mem, CLUB_COUNT), id = rd32(g_mem, key), first = 0;
    for (uint32_t i = 0; i < clubs; i++) {
        uint32_t c = club_at(i), nation = rd32(g_mem, c + CLUB_NATION), p = rd32(g_mem, c + SQUAD);
        if (!rt_readable(nation) || rd32(g_mem, nation) != id || !rt_readable(p)) continue;
        if (!first) {
            first = c;
            continue;
        }
        uint32_t a[5] = {first, p, 0, 0, 0};
        uint32_t yes = call_this(CAN_END_LOAN, manager, 5, a) & 0xffu;
        if (rt_unwinding) return;
        fprintf(stderr, "recomp: patch rules test: loan %s answers %u\n", name, yes);
        uint32_t esp = cpu.esp;
        cpu.esp -= 0x20u;
        uint32_t date = cpu.esp + 0x10u, day = rd16(g_mem, GAME_DATE), year = rd16(g_mem, GAME_DATE + 2u);
        int asked = 0, refused = 0;
        for (uint32_t d = day; d < day + 360u && !rt_unwinding; d += 15u) {
            uint32_t when[2] = {d % 365u, year + d / 365u}, b[5] = {first, p, 0, date, 0};
            call_this(DATE_NEW, date, 2, when);
            if (rt_unwinding) return;
            asked++;
            if (!(call_this(CAN_END_LOAN, manager, 5, b) & 0xffu)) refused++;
        }
        if (rt_unwinding) return;
        cpu.esp = esp;
        fprintf(stderr, "recomp: patch rules test: loan %s year %d refused %d\n", name, asked, refused);
        return;
    }
}

void patch_rules_test(void)
{
    const char *on = getenv("RECOMP_TEST_PATCH_RULES");
    uint32_t manager = rd32(g_mem, MANAGER_AT);
    if (!on || !*on || !rt_readable(manager)) return;
    static const struct { const char *name; uint32_t key; } nations[] = {
        {"France", 0x9cf300u}, {"Germany", 0x9cf314u}, {"Ireland", 0x9cf2dcu}, {"Finland", 0x9cf2fcu},
        {"Italy", 0x9cf360u}};
    basque(manager);
    for (int i = 0; i < 5 && !rt_unwinding; i++)
        loan(manager, nations[i].name, nations[i].key);
}
