/* Rule option "30 players for European cups" (RULE_EUROPEAN_SQUAD_30, docs/research/2026-12-22-patch-rules-squads.md).
 *
 * A club registers 25 players for the three European club cups, in three stages (SQUAD_MANAGER::
 * process_euro_registration 0x85a9b0: 4 August, 1 September and before the later rounds). Staff +0x6d is a player's
 * state: 0 not registered, 1 chosen by the human now, 2 registered, 4 registered and now to be left out, 8 and 0x10 not
 * eligible.
 * - A human's club: send_euro_registration_news 0x85b020 puts the most players of the stage into the news, and the
 *   registration screen takes it from there. The four 25s of the news read rt_euro_squad (tools/recomp/squad_rules.py).
 *   At the third the button first marks up to two registered players who are not in its best 25 with 4 (0x85ace2).
 * - A computer's club, and the human's own button for it: select_euro_registered_players 0x85aae0 picks 11 and 14 by
 *   position from masks on its stack, which have no room for more. The wrap below adds the best players left. */
#include "win.h"
#include "rules.h"
#include "patch_rules_test.h"
#include "squad_size.h"
#include "../rt.h"

#include <stdio.h>
#include <stdlib.h>

#define SQUAD_ROOM 50                /* what 0x541f90 gives */
#define STAFF_COUNT 0xae2364u
#define CONTRACTS 0xae1050u
#define EURO_STATE 0x6du
#define PLAYER_DATA 0x61u            /* staff: the player row; +0x05 its current ability (picker.c) */

uint32_t rt_euro_squad(void) { return rule_on(RULE_EUROPEAN_SQUAD_30) ? 30u : 25u; }

/* The most players of a stage: the human's button (auto_pick) fills stage 1, a computer's club registers 20 then
 * (0x85ab25) and has the rest left for stage 2; stage 3 adds two (0x85b0b7). */
static int euro_squad_target(int stage, int auto_pick, int before)
{
    if (stage == 1) return auto_pick ? 30 : 25;
    if (stage == 3) return before + 2 < 30 ? before + 2 : 30;
    return 30;
}

static uint32_t contract(uint32_t function, uint32_t staff)
{
    Cpu saved = cpu;
    uint32_t a[1] = {staff};
    cpu.ecx = rd32(g_mem, CONTRACTS);
    uint32_t r = rt_callback(function, 1, a);
    if (!rt_unwinding) cpu = saved;
    return r;
}

/* As 0x85ab61..0x85aba5: a real player, whose contract is not of type 5, who is not on loan here (or whose loan lets
 * him play, rule_loans.c), and who is eligible. */
int european_squad_can_register(uint32_t staff)
{
    if (rd32(g_mem, staff) >= rd32(g_mem, STAFF_COUNT) || g_mem[staff + EURO_STATE]) return 0;
    if (!rt_readable(rd32(g_mem, staff + PLAYER_DATA))) return 0;
    uint32_t own = contract(0x4cf5a0u, staff);
    if (rt_unwinding || (own && (g_mem[own + 0x35u] & 0x3fu) == 5)) return 0;
    uint32_t loan = contract(0x4cf6d0u, staff);
    return !rt_unwinding && (!loan || rt_ai_loan_euro(loan));
}

/* already: those registered before this pick (a 4 of an earlier press goes back to 2, 0x85abd5; a 1 is a choice not
 * confirmed yet). Else those who will be registered: a 4 is out when the human confirms (0x47ae2f). */
static int registered(uint32_t squad, int already)
{
    int n = 0;
    for (uint32_t i = 0; i < SQUAD_ROOM; i++) {
        uint32_t p = rd32(g_mem, squad + 4 * i);
        uint8_t state = p ? g_mem[p + EURO_STATE] : 0;
        if (p && rd32(g_mem, p) < rd32(g_mem, STAFF_COUNT) && state && !(state & 0x18) &&
            state != (already ? 1 : 4)) n++;
    }
    return n;
}

/* select_euro_registered_players 0x85aae0, thiscall (club, stage, 1 for the human's button), ret 0xc: al = the count */
void o_0085aae0(void);
static void euro_choice(uint32_t club, int stage, int auto_pick);

/* The original reads the 50 slots: for a club above 50 they hold those registered and the best of the others for it
 * (squad_size.c, F208). */
RT_WRAP(0085aae0, euro_players)
{
    uint32_t club = rt_arg(0), keep[SQUAD_SLOTS + SQUAD_EXTRA];
    int stage = (int8_t)rt_arg(1), auto_pick = rt_arg(2) != 0, moved = squad_size_euro_before(club, keep);
    if (rt_unwinding) return;
    euro_choice(club, stage, auto_pick);
    if (moved && !rt_unwinding) squad_size_euro_after(club, keep);
}

static void euro_choice(uint32_t club, int stage, int auto_pick)
{
    if (!rule_on(RULE_EUROPEAN_SQUAD_30)) {
        o_0085aae0();
        return;
    }
    uint32_t esp = cpu.esp, squad = esp - 4 * SQUAD_ROOM - 0x40u, a[3] = {club, squad, 0};
    Cpu entry = cpu;
    cpu.esp = squad - 0x40u;
    rt_callback(0x541f90u, 3, a);
    if (rt_unwinding) return;
    cpu = entry;
    int before = registered(squad, 1);
    o_0085aae0();
    if (rt_unwinding) return;
    Cpu done = cpu;                                  /* the original's frame is gone: take the squad again */
    cpu.esp = squad - 0x40u;
    rt_callback(0x541f90u, 3, a);
    if (rt_unwinding) return;
    int target = euro_squad_target(stage, auto_pick, before), have = registered(squad, 0), added = 0;
    int back = 0;                    /* nobody else to register: a 4 goes back to 2, not out for no one (C406) */
    while (have + added < target) {
        uint32_t best = 0;
        int most = -1;
        for (uint32_t i = 0; i < SQUAD_ROOM && !rt_unwinding; i++) {
            uint32_t p = rd32(g_mem, squad + 4 * i);
            if (!p || (back ? rd32(g_mem, p) >= rd32(g_mem, STAFF_COUNT) || g_mem[p + EURO_STATE] != 4 : !european_squad_can_register(p))) continue;
            int ability = (int16_t)rd16(g_mem, rd32(g_mem, p + PLAYER_DATA) + 5u);
            if (ability > most) most = ability, best = p;
        }
        if (rt_unwinding) return;
        if (!best && back++) break;
        if (!best) continue;
        g_mem[best + EURO_STATE] = auto_pick && !back ? 1 : 2;       /* 0x85ada3 */
        added++;
    }
    cpu = done;
    cpu.eax = (cpu.eax & 0xffffff00u) | ((cpu.eax + (uint32_t)added) & 0xffu);
    if (getenv("RECOMP_SQUAD_RULES_LOG"))
        fprintf(stderr, "recomp: european squad: club %u stage %d: %d before, %d registered\n", rd32(g_mem, club), stage,
                before, have + added);
    if (stage == 2 && !auto_pick) patch_rules_test_euro(club);
    if (!rt_unwinding) {                             /* the test only calls and puts back */
        cpu = done;
        cpu.eax = (cpu.eax & 0xffffff00u) | ((cpu.eax + (uint32_t)added) & 0xffu);
    }
}
