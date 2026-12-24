/* The Database size of a first start in the browser: Normal, not Minimum.
 *
 * Config::set_defaults 0x5d7bc0 (thiscall, this in ecx, the option word at +0x04) picks the defaults from the PC. It asks
 * os_get_cpu_speed_class 0x7a1750 for the speed: that loads cpuinf32.dll, which the game does not ship, and
 * without it takes 150 MHz (0x7a17c4), the slowest class, 2 (200 MHz or less, 0x7a17fd). The slowest class, or less than
 * 63 MB of memory (0x5d7bdc), gets Database: Minimum (bit 2, 0x5d7be5); every other PC gets Normal (bit 1, 0x5d7be1). So
 * each first start here had Minimum, whatever the device, and players missed players (the owner's decision, see
 * docs/research/2026-12-24-first-start-database.md).
 *
 * The wrap changes the size alone, the low 3 bits (the bits that create_game 0x828110 gives to the trims of a new game,
 * 0x828376..0x828395). The other defaults that go by the speed (0x10000, 0x80000) stay. The defaults have two callers:
 * - Config::Config 0x5d72c0 (0x5d72ea), before it reads game.cfg over the whole word (0x5d7643): a size that is saved
 *   there, chosen or not, stays.
 * - Reset in the Game Settings box (0x825a12), which shows the row before Ok.
 * A save has the size of its game in itself (0xdd7114, 0x82e800) and its trimmed tables: no load reads this word.
 *
 * On a PC the original's default stays. RECOMP_FIRST_DATABASE=normal or minimum sets it for a test, in every build. */
#include "win.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define SIZE_BITS 7u
#define SIZE_NORMAL 1u

static int normal_first(void)
{
    const char *v = getenv("RECOMP_FIRST_DATABASE");
    if (v && *v) return !strcmp(v, "normal");
#ifdef __EMSCRIPTEN__
    return 1;
#else
    return 0;
#endif
}

void o_005d7bc0(void);

RT_WRAP(005d7bc0, config_defaults)
{
    uint32_t word = cpu.ecx + 4;
    o_005d7bc0();
    if (rt_unwinding || !normal_first()) return;
    wr32(g_mem, word, (rd32(g_mem, word) & ~SIZE_BITS) | SIZE_NORMAL);
    fprintf(stderr, "recomp: the defaults: Database Normal\n");
}
