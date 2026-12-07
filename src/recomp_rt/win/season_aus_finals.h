/* The NSL and A-League finals series by season (0.7.4 slice 19, items X04 and P73). See season_aus_finals.c. */
#ifndef RECOMP_SEASON_AUS_FINALS_H
#define RECOMP_SEASON_AUS_FINALS_H

#include <stdint.h>

/* After AusNsl::set_up_rules 0x411ce0 with the size engine on (season_sizes_asia_rules): the stages of the season's
 * finals series, or the class's two. */
void season_aus_finals_rules(uint32_t obj);

#endif
