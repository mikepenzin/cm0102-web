/* The Database size of a first start in the browser: the page's choice for the device (web/firstsize.js), Normal, not Minimum.
 *
 * Config::set_defaults 0x5d7bc0 (thiscall, this in ecx, the option word at +0x04) picks the defaults from the PC. It asks
 * os_get_cpu_speed_class 0x7a1750 for the speed: that loads cpuinf32.dll, which the game does not ship, and
 * without it takes 150 MHz (0x7a17c4), the slowest class, 2 (200 MHz or less, 0x7a17fd). The slowest class, or less than
 * 63 MB of memory (0x5d7bdc), gets Database: Minimum (bit 2, 0x5d7be5); every other PC gets Normal (bit 1, 0x5d7be1). So
 * each first start here had Minimum, whatever the device, and players missed players. Why, and what it costs:
 * docs/research/2026-12-24-first-start-database.md.
 *
 * The wrap changes the size alone, the low 3 bits (the bits that create_game 0x828110 gives to the trims of a new game,
 * 0x828376..0x828395). The other defaults that go by the speed (0x10000, 0x80000) stay. The defaults have two callers:
 * - Config::Config 0x5d72c0 (0x5d72ea), before it reads game.cfg over the whole word (0x5d7643): a size that is saved
 *   there, chosen or not, stays.
 * - Reset in the Game Settings box (0x825a12), which shows the row before Ok.
 * A save has the size of its game in itself (0xdd7114, 0x82e800) and its trimmed tables: no load reads this word.
 *
 * On a PC the original's default stays. RECOMP_FIRST_DATABASE=normal, minimum or maximum sets the size, in every build:
 * the page sets it, and tests do. In the browser without it: Normal.
 *
 * The line under the rows of the Game Settings box (build 0x823950, first_database_line, called from the wrap in print_pdf.c)
 * says what Maximum gives and costs. It shows in the browser while there is no game.cfg: in the box of a first start,
 * which writes the file on Ok and on Cancel. A player who started before never sees it. */
#include "win.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define SIZE_BITS 7u
#define SIZE_NORMAL 1u
#define SIZE_MINIMUM 2u
#define SIZE_MAXIMUM 4u

/* The size of a first start, 0: the original's own default. */
static uint32_t first_size(void)
{
    const char *v = getenv("RECOMP_FIRST_DATABASE");
    if (v && !strcmp(v, "normal")) return SIZE_NORMAL;
    if (v && !strcmp(v, "maximum")) return SIZE_MAXIMUM;
    if (v && !strcmp(v, "minimum")) return SIZE_MINIMUM;
#ifdef __EMSCRIPTEN__
    return SIZE_NORMAL;
#else
    return 0;
#endif
}

void o_005d7bc0(void);

RT_WRAP(005d7bc0, config_defaults)
{
    uint32_t word = cpu.ecx + 4;
    o_005d7bc0();
    uint32_t size = first_size();
    if (rt_unwinding || !size) return;
    wr32(g_mem, word, (rd32(g_mem, word) & ~SIZE_BITS) | size);
    fprintf(stderr, "recomp: the defaults: Database %s\n", size == SIZE_NORMAL ? "Normal" : size == SIZE_MAXIMUM ? "Maximum" : "Minimum");
}

void first_database_line(void)
{
    char path[1200];
    if (!first_size()) return;
    snprintf(path, sizeof path, "%s/game.cfg", win_user_dir);
    FILE *f = fopen(path, "rb");
    if (f) { fclose(f); return; }
    options_screen_line(165, 490, 734, 508,
                        "Database: Maximum has far more players, but days take about twice as long and saves are larger.");
}
