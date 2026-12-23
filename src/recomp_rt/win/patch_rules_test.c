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

#define EURO_PLAYERS 0x85aae0u        /* thiscall (club, stage, 1 for the button Auto-pick), ret 0xc */
#define SQUAD_MANAGER_AT 0xdd7ef0u
#define EURO_STATE 0x6du

/* The button Auto-pick of the registration screen (0x47b182 to 0x47b1b1) for this club, at the first registration with
 * nobody registered, at the second with 20 and 25, and at the third with 23 to 30; "end" is what OK leaves (0x47ae1c: 1
 * becomes 2, 4 becomes 0). The third also with nobody else to register and with one other ("others" 0 and 1, -1 for the
 * club's own players): the rest are not eligible then (0x10). The states go back afterwards. */
void patch_rules_test_euro(uint32_t club)
{
    static int busy;
    const char *on = getenv("RECOMP_TEST_EURO_BUTTON");
    if (!on || !*on || busy) return;
    busy = 1;
    static const struct { int stage, before; } cases[] = {{1, 0}, {2, 20}, {2, 25}, {3, 23}, {3, 25}, {3, 26}, {3, 27}, {3, 28},
                                                          {3, 29}, {3, 30}};
    uint8_t was[50];
    uint32_t squad[50];
    int can = 0;
    for (int i = 0; i < 50; i++) {
        squad[i] = rd32(g_mem, club + SQUAD + 4u * (uint32_t)i);
        if (!rt_readable(squad[i])) squad[i] = 0;
        was[i] = squad[i] ? g_mem[squad[i] + EURO_STATE] : 0;
        if (was[i] == 2) can++;
    }
    for (unsigned j = 0; j < 3 * sizeof cases / sizeof *cases && !rt_unwinding; j++) {
        unsigned k = j % (sizeof cases / sizeof *cases);
        int others = (int)(j / (sizeof cases / sizeof *cases)) - 1, left = others;
        if (can < cases[k].before || (others >= 0 && cases[k].stage != 3)) continue;
        for (int i = 0, n = 0; i < 50; i++)
            if (squad[i] && !(was[i] & 0x18)) g_mem[squad[i] + EURO_STATE] = was[i] == 2 && n++ < cases[k].before ? 2 : 0;
        for (int want = 2; others >= 0 && want >= 0; want -= 2)      /* the one other: a player who can register */
            for (int i = 0; i < 50; i++)
                if (squad[i] && was[i] == want && !g_mem[squad[i] + EURO_STATE] && left-- <= 0)
                    g_mem[squad[i] + EURO_STATE] = 0x10;
        uint32_t a[3] = {club, (uint32_t)cases[k].stage, 1};
        call_this(EURO_PLAYERS, rd32(g_mem, SQUAD_MANAGER_AT), 3, a);
        if (rt_unwinding) return;
        int kept = 0, in = 0, out = 0;
        for (int i = 0; i < 50; i++) {
            uint8_t s = squad[i] ? g_mem[squad[i] + EURO_STATE] : 0;
            kept += s == 2, in += s == 1, out += s == 4;
        }
        fprintf(stderr, "recomp: patch rules test: euro button club %u could %d stage %d others %d before %d out %d in %d end %d\n",
                rd32(g_mem, club), can, cases[k].stage, others, cases[k].before, out, in, kept + in);
    }
    for (int i = 0; i < 50; i++)
        if (squad[i]) g_mem[squad[i] + EURO_STATE] = was[i];
    busy = 0;
}
