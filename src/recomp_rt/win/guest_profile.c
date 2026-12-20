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
 * players are read. With a manager on the slot, in a single-player game, and on a joiner, the original runs. */
#include "win.h"

#include <stdio.h>

#define PLAYER_SLOT 0xb77c7au        /* s16: the player slot that has the turn */
#define PLAYER_MANAGER 0xb74c26u     /* per player slot, 0x300 bytes apart: the slot's human manager, 0 when none */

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
