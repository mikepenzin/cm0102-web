/* The Intertoto Cup of a loaded game frees only what it allocated (a crash report of 1 December 2026).
 *
 * The competitions of a game are made by operator new 0x944cf1, the Intertoto Cup with 0xb6 bytes (0x831521), which
 * the CRT does not clear. Its constructor (IntertotoCup::IntertotoCup 0x632fb0) sets the entrant list +0xa7 (in
 * collect_entrants 0x6336c0, at 0x63381e), the round table +0xa3 (0x633066) and the stage arrays +0xad only for a new
 * cup: when Cup::load_from_disk 0x51fc00 (called at 0x633035) reads the cup of a saved game, the constructor returns
 * at once (0x63303c), and the load (0x51fc00..0x520224) writes none of the three. They keep what the block held
 * before. The next IntertotoCup::start_new_season 0x633920 frees them (0x63393a, 0x633953, 0x6339a1) and sets them
 * again, and the destructor 0x6331c0 frees them too (0x6331f7, 0x63320a, 0x63324a). After 2008 the changing rules
 * keep the cup idle (season_uefa.c, season_change_skip), so its start_new_season no longer runs and the three
 * fields of a loaded game stay as they were until the game is freed. A player's 2017 game ended so when the game
 * was freed for a restart (restart_game 0x68dbc0, free_game_data 0x82ffa3): "free of 0x621682a, which is not a heap
 * block", caller 0x6331fc.
 *
 * Here the three fields are 0 before the constructor runs. A new cup sets them as before; a loaded one keeps 0
 * until its next start_new_season, which then frees nothing (each free is skipped for 0). RECOMP_INTERTOTO_LOAD=keep
 * turns this off. */
#include "win.h"
#include <stdlib.h>
#include <string.h>

void o_00632fb0(void);

RT_WRAP(00632fb0, intertoto_ctor)
{
    const char *v = getenv("RECOMP_INTERTOTO_LOAD");
    uint32_t self = cpu.ecx;
    if (self && !(v && !strcmp(v, "keep"))) {
        wr32(g_mem, self + 0xa3, 0);
        wr32(g_mem, self + 0xa7, 0);
        wr32(g_mem, self + 0xad, 0);
    }
    o_00632fb0();
}
