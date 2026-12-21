/* A guest with no manager opens a player's profile (the owner's live test of 20 December 2026: "v3.9.68
 * scout_manager..cpp 762" on the host, "Contacting Server..." on the guest).
 *
 * In a network game the host builds every player's screens, each on its player slot (s16 [0xb77c7a]). A guest that
 * joins a game with human managers in it gets Manager Status (setup_on_network_player_joined 0x838a80) before it
 * takes or resumes a manager, so its slot's human manager [0xb74c26 + slot * 0x300] is still 0. From there it can
 * open a club and a player. staff_screens_build_profile_screen 0x870700 asks the scout manager for the two players
 * to compare (0x870864 and 0x870875: SCOUT_MANAGER::get_compare_player 0x7f7920, thiscall on [0xb74448], ret 4).
 * The getter's first test (0x7f7920..0x7f793b) finds no manager on the slot and shows the error box with
 * scout_manager.cpp line 0x2fa (0x7f7964) on the host, then returns 0. The box is modal on the host: the guest waits
 * on "Contacting Server..." and the host's own screen stops until someone clicks Ok.
 *
 * Every caller of the getter already takes 0 as "no player chosen" (0x870864/0x870875 and 0x8765af/0x8765c2 of the
 * profile and compare builds, 0x879071/0x879084, 0x7633cd/0x7633dc of the menu bar, 0x888f20/0x888f2f/0x888f56 of
 * the profile's Action, 0x88c520/0x88c52f of the compare dialog: each tests the result before using it), and 0 is
 * what the original returns after the box's Ok. So while this game hosts a network game and the slot has no human
 * manager, the wrap returns 0 without the box: the original's own way on, without stopping the host. The guest gets
 * the profile with its public fields and no compare players (a manager-less slot has none). No other manager's
 * players are read. With a manager on the slot, in a single-player game, and on a joiner, the original runs.
 * 0x87065e (in 0x870650) is not reached with 0: its only caller 0x7633f2 runs only when both players are set
 * (0x7633e1, 0x7633e5). The compare dialog 0x88c460, which both 0 results open (menu item 0x434 at 0x76340b, the
 * profile's Action at 0x888fee), reads the slot's manager [+0x39] and [+0x24] before it tests it (0x88c496..0x88c4a3):
 * with no manager that is guest memory 0x24..0x3c, in the guest's thread block (RT_FS_BASE 0), of which the runtime
 * writes only offsets 0, 4, 8 and 0x18. The wrap of 0x88c460 below gives the build zeros there, so it draws no
 * picture (tests/smoke/guest_profile_run.py, check 6, and --junk-low-page). */
#include "win.h"
#include "rules.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define PLAYER_SLOT 0xb77c7au        /* s16: the player slot that has the turn */
#define PLAYER_MANAGER 0xb74c26u     /* per player slot, 0x300 bytes apart: the slot's human manager, 0 when none */
#define MASKING 0x9cc270u            /* byte: the game's attribute masking (Start New Game, "Attribute Masking" Yes) */
#define FOG 0xae2a60u                /* the unknown-player table, the fog of war */

/* What a guest with no manager knows of a player (the owner's decision of 20 December 2026, review C216 option b):
 * nothing, as a manager whose scouts know nothing of him. The game hides a player's attribute from a viewer in
 * Database::staff_is_player_attribute_visible 0x543280 (cdecl: viewer manager, staff, attribute): it shows it when
 * the viewer, the staff or the fog table [0xae2a60] is 0 (0x543285..0x5432a1), when masking [0x9cc270] is off
 * (0x5432af), or when the viewer has no fog map (0x5432bd); else by the viewer's club's knowledge level of the player
 * (0x5b02f0): 3 all (0x5432cd), 2 and 1 a pattern of attributes (0x5432d5, 0x543390), 0 none (0x543434). The
 * profile's getter 0x543440 (cdecl: viewer, staff, attribute) gives 0xf9, drawn as "-", for a hidden one (0x5434c6),
 * but with a viewer that has no fog map it gives the true value without the test (0x543485..0x54349e).
 * A screen built for a slot with no manager passes viewer 0, so the original shows every true attribute. While this
 * game hosts a network game and the slot has no manager, with the game's masking on and the rule option "No
 * attribute masking" off (no_masking.c), the test gives 0 for every attribute (level 0) and the getter 0xf9: the
 * view of a manager who knows nothing. With masking off, or the rule on, every manager sees every attribute, and so
 * does the guest. Never another manager's knowledge: the guest's view has none. The checks: no_masking.c (0x543280),
 * uncap.c (0x543440), picker.c (the runtime's own views). */
int guest_knows_nothing(void)
{
    if (!net_session_hosting()) return 0;
    if (rd32(g_mem, PLAYER_MANAGER + (uint32_t)(int32_t)(int16_t)rd16(g_mem, PLAYER_SLOT) * 0x300u)) return 0;
    return g_mem[MASKING] && rd32(g_mem, FOG) && !rule_on(RULE_NO_MASKING);
}

/* The profile's getter hid a player's attribute from such a guest: a line once for each slot and player. */
void guest_profile_hidden(uint32_t staff)
{
    static uint32_t told_staff;
    static int told_slot = -1;
    int slot = (int16_t)rd16(g_mem, PLAYER_SLOT);
    if (told_staff == staff && told_slot == slot) return;
    told_staff = staff;
    told_slot = slot;
    fprintf(stderr, "recomp: guest profile: channel %d knows nothing of player %#x: attributes hidden\n", slot,
            staff);
}

void o_007f7920(void);

RT_WRAP(007f7920, get_compare_player)
{
    int16_t slot = (int16_t)rd16(g_mem, PLAYER_SLOT);
    if (net_session_hosting() && !rd32(g_mem, PLAYER_MANAGER + (uint32_t)(int32_t)slot * 0x300u)) {
        static uint32_t told;   /* once for each place, not for each build of the screen */
        uint32_t ret = rd32(g_mem, cpu.esp);
        if (told != ret) {
            told = ret;
            fprintf(stderr, "recomp: guest profile: no manager on channel %d, no compare player (from %#x)\n", slot,
                    ret);
        }
        cpu.eax = 0;
        cpu.esp += 8;                /* ret 4: the return address and which */
        return;
    }
    o_007f7920();
}

/* The compare dialog's build 0x88c460 (opened with no players by the left bar's item 0x434 at 0x76340b and by the
 * profile's Action at 0x888fee) reads the slot's manager [+0x39] and [+0x24] before it tests it for 0
 * (0x88c496..0x88c4a3), and passes the first to the picture 0x41c250 and the name 0x53b640. With no manager these are
 * guest 0x39 and 0x24, in the low page of the thread block (RT_FS_BASE 0), where the game uses only fs:[0] and the
 * runtime offsets 0, 4, 8 and 0x18 (main.c), so they are 0 unless a stray write lands there; in the browser build a
 * guest address is a memory address (host/web.c), and a staff record read from other bytes there can lie past the
 * page's memory. So for a hosted slot with no manager the wrap gives the build zeros there and puts the bytes back
 * after it: the build reads no manager's club or staff, draws no picture and goes on as the original's does with 0.
 * RECOMP_TEST_LOW_PAGE=1 (a test switch, tests/smoke/guest_profile_run.py --junk-low-page) puts other bytes there
 * first for that case, as a stray write could. */
#define LOW_FROM 0x24u
#define LOW_SIZE 0x19u               /* 0x24..0x3c: the two dwords at 0x24 and 0x39 */

void o_0088c460(void);

RT_WRAP(0088c460, compare_dialog_build)
{
    static int junk = -1;
    if (junk < 0) junk = getenv("RECOMP_TEST_LOW_PAGE") && !strcmp(getenv("RECOMP_TEST_LOW_PAGE"), "1");
    if (!net_session_hosting() ||
        rd32(g_mem, PLAYER_MANAGER + (uint32_t)(int32_t)(int16_t)rd16(g_mem, PLAYER_SLOT) * 0x300u)) {
        o_0088c460();
        return;
    }
    if (junk) memset(g_mem + LOW_FROM, 0x5a, LOW_SIZE);
    uint8_t kept[LOW_SIZE];
    memcpy(kept, g_mem + LOW_FROM, LOW_SIZE);
    memset(g_mem + LOW_FROM, 0, LOW_SIZE);
    o_0088c460();
    memcpy(g_mem + LOW_FROM, kept, LOW_SIZE);
}
