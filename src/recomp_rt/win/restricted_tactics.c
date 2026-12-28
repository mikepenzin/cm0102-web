/* Rule option "Restricted tactics" (RULE_RESTRICTED_TACTICS, docs/research/2026-12-28-tactics-positions.md).
 *
 * Value 1 (on): the tactics screen gives a human manager no With Ball and Without Ball positions, no Load and no preset
 * or saved tactics; tools/recomp/restricted_tactics.py has the sites. The match engine is the original's.
 *
 * Value 2 (positions_only): no With Ball and Without Ball positions for anyone, human or computer manager, and Load,
 * presets and saved tactics stay. A tactic keeps the positions of its 11 slots for each area of the ball (+0x164), and
 * the match engine reads only the lookup that 0x5b7160 makes from them. So the tactic itself is left as it is (a save or a
 * tactic file never loses its positions), and the lookup of the tactic in the match is made from the positions
 * that the formation and its arrows give, as for a slot that nobody moved (0x5b4b70). It is made each time the game puts
 * a tactic in a match: a human manager's at the start (0x6db8a2), a computer manager's at the start and when he takes
 * another in the match (0x6e0c43; both by tools/recomp/restricted_tactics.py), and a human manager's change in the match
 * (0x8a80d0). Before 0x6ddab0 gives a computer manager's side other arrows: the original's lookup never has those either.
 *
 * RECOMP_PATCH_RULES_LOG=1: a line for the first 400 tactics, with the slots that had moved and that still count as moved. */
#include "win.h"
#include "rules.h"
#include "../rt.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define POSITIONS_ONLY 2
#define T_POSITION 0x12du        /* u16 x 11: the position of each slot */
#define T_ARROW 0x14eu           /* u16 x 11: the position its arrow points to, or the same */
#define T_AREAS 0x164u           /* 11 slots x (without the ball, with it) x 3 x 4 areas: s16 x, s16 y */
#define AREAS_SIZE 0x420u
#define T_LOOKUP 0x5ebu          /* what 0x5b7160 writes, for each half of the pitch */
#define T_LOOKUP_END 0x187bu
#define TACTIC_SIZE 0x18e3u
#define MATCH_TACTIC 0x2bu       /* MATCH_MAN: the tactic of the side in the match */
#define BUILD_LOOKUP 0x5b7160u
#define DEFAULT_PLACE 0x5b7e60u  /* cdecl (position, phase, area, out) */
#define LINE_AND_SIDE 0x5b73a0u  /* cdecl (position, s16 *line, s16 *side) */
#define SLOT_MOVED 0x5b4a60u     /* thiscall (slot): 1 when a place of the slot is not the default */
#define SCREEN_TACTIC 0xe44u     /* Tactics_Screen: its working copy of the tactic */
#define SCREEN_MATCH 4u          /* the match it was opened in, or 0 */

/* The four sites of the screen that load a tactic, then the two of its positions. */
uint32_t rt_restricted_loading(void) { return (uint32_t)(rule_value(RULE_RESTRICTED_TACTICS) == 1); }
uint32_t rt_restricted_tactics(void) { return (uint32_t)rule_on(RULE_RESTRICTED_TACTICS); }

/* The view a tactics screen opens with, and the one before it (0x8a7b37, 0x8a7b4b): the save keeps the last ones of each
 * human manager. An engine that does not know the rule can leave them on With Ball (2) or Without Ball (3), whose
 * buttons are grey here, so the screen opens on Overview (1). */
uint32_t rt_tactics_view(uint32_t view)
{
    return (view == 2 || view == 3) && rule_on(RULE_RESTRICTED_TACTICS) ? 1 : view;
}

static int positions_only(void) { return rule_value(RULE_RESTRICTED_TACTICS) == POSITIONS_ONLY; }

static uint32_t call(uint32_t fn, uint32_t self, int n, const uint32_t *args)
{
    Cpu saved = cpu;
    cpu.ecx = self;
    uint32_t r = rt_callback(fn, n, args);
    cpu = saved;
    return r;
}

static int moved_slots(uint32_t tactic)
{
    int n = 0;
    for (uint32_t slot = 0; slot < 11; slot++) n += call(SLOT_MOVED, tactic, 1, &slot) != 0;
    return n;
}

/* Every place of the tactic as the formation gives it, by the rule of 0x5b4b70: without the ball a slot stands at the
 * deeper of its position and its arrow, with it at the other. */
static void default_places(uint32_t tactic)
{
    Cpu saved = cpu;
    cpu.esp -= 16;
    uint32_t out = cpu.esp, at = tactic + T_AREAS;
    for (uint32_t slot = 0; slot < 11; slot++) {
        uint32_t own = rd16(g_mem, tactic + T_POSITION + 2 * slot), arrow = rd16(g_mem, tactic + T_ARROW + 2 * slot);
        uint32_t place[2] = {own, arrow};
        if (own != arrow) {
            uint32_t a[3] = {own, out, out + 4}, b[3] = {arrow, out + 8, out + 12};
            call(LINE_AND_SIDE, 0, 3, a);
            call(LINE_AND_SIDE, 0, 3, b);
            if ((int16_t)rd16(g_mem, out + 8) < (int16_t)rd16(g_mem, out)) {      /* 0x5b4c80 */
                place[0] = arrow;
                place[1] = own;
            }
        }
        for (uint32_t phase = 0; phase < 2; phase++)
            for (uint32_t x = 0; x < 3; x++)
                for (uint32_t y = 0; y < 4; y++, at += 4) {
                    uint32_t a[4] = {place[phase], phase, x | y << 16, out};
                    call(DEFAULT_PLACE, 0, 4, a);
                    wr32(g_mem, at, rd32(g_mem, out));
                }
    }
    cpu = saved;
}

/* 1 when two copies of a tactic differ outside the lookup. For the log. */
static int other_than_lookup(const uint8_t *a, const uint8_t *b)
{
    return memcmp(a, b, T_LOOKUP) || memcmp(a + T_LOOKUP_END, b + T_LOOKUP_END, TACTIC_SIZE - T_LOOKUP_END);
}

/* A side of a match (MATCH_MAN) has just got a copy of its tactic. */
void rt_match_tactic(uint32_t match_man)
{
    if (!positions_only()) return;
    uint32_t tactic = rd32(g_mem, match_man + MATCH_TACTIC);
    static int logged;
    int log = logged < 400 && getenv("RECOMP_PATCH_RULES_LOG"), moved = log ? moved_slots(tactic) : 0;
    uint8_t areas[AREAS_SIZE], was[TACTIC_SIZE];
    memcpy(areas, g_mem + tactic + T_AREAS, AREAS_SIZE);
    if (log) memcpy(was, g_mem + tactic, TACTIC_SIZE);
    default_places(tactic);
    call(BUILD_LOOKUP, tactic, 0, NULL);
    int left = log ? moved_slots(tactic) : 0;
    memcpy(g_mem + tactic + T_AREAS, areas, AREAS_SIZE);
    if (!log) return;
    logged++;
    fprintf(stderr, "recomp: patch rules: tactic positions of a side: %d slots had moved, %d in the match, the lookup %s, the rest %s\n",
            moved, left, memcmp(was + T_LOOKUP, g_mem + tactic + T_LOOKUP, T_LOOKUP_END - T_LOOKUP) ? "changed" : "kept",
            other_than_lookup(was, g_mem + tactic) ? "changed" : "kept");
}

/* Formation::build_position_lookup, thiscall. apply_changes 0x8a80d0 calls it on the screen's copy before it puts that in
 * the match and lets the players move (0x6bbb60, 0x6bbf60). */
void o_005b7160(void);
RT_WRAP(005b7160, build_position_lookup)
{
    uint32_t tactic = cpu.ecx;
    if (rd32(g_mem, cpu.esp) != 0x8a80f7u || !positions_only() || !rd32(g_mem, tactic - SCREEN_TACTIC + SCREEN_MATCH)) {
        o_005b7160();
        return;
    }
    uint8_t areas[AREAS_SIZE];
    memcpy(areas, g_mem + tactic + T_AREAS, AREAS_SIZE);
    default_places(tactic);
    o_005b7160();
    memcpy(g_mem + tactic + T_AREAS, areas, AREAS_SIZE);
    if (getenv("RECOMP_PATCH_RULES_LOG")) fprintf(stderr, "recomp: patch rules: tactic positions left out of a change in the match\n");
}

/* Tactics_Screen::is_formation_slot_customised, thiscall (slot): the box around a slot that was moved. Its moves do not
 * count here, so it gets none. */
void o_008a9fa0(void);
RT_WRAP(008a9fa0, is_formation_slot_customised)
{
    if (positions_only()) {
        cpu.eax = 0;
        cpu.esp += 4 + 4;
        return;
    }
    o_008a9fa0();
}
