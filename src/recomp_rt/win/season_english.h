/* The English name of a record in a game in another language (season_english.c, F161). Every comparison of a record's
 * name with a name of the season code's tables reads the record with it. */
#ifndef SEASON_ENGLISH_H
#define SEASON_ENGLISH_H

#include <stdint.h>

/* The name at an address: the long name (+4) or the short name (+0x38) of a club, a competition, a continent, a
 * nation, a stadium, a city or an award. In English, or for any other address, win_str(at). */
const char *season_english(uint32_t at);
/* The same for a text that the record at the address had before, in any of the ten languages: a career can change its
 * language after a rename kept it (season_change_data_name). */
const char *season_english_text(uint32_t at, const char *text);
/* Before and after each data load (season_comps.c). */
void season_english_forget(void);

#endif
