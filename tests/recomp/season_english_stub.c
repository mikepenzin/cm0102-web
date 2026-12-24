/* A game in English for a test of one source file: the name in memory is the English name (season_english.c). */
#include "win.h"
#include "season_english.h"

const char *season_english(uint32_t at) { return win_str(at); }
const char *season_english_text(uint32_t at, const char *text) { return (void)at, text; }
void season_english_forget(void) {}
