/* The I liga's promotion play-off after the Ekstraklasa's spring stage (0.6.2 open item 104, season_pol_playoff.c). */
#ifndef RECOMP_SEASON_POL_PLAYOFF_H
#define RECOMP_SEASON_POL_PLAYOFF_H

#include <stdint.h>

/* For season_playoffs_hold: the I liga of league table entry e with an edition before year. 0: none; 1: its play-off
 * is complete; 2: it is not, and *file is "pol_second". Read only. */
int season_pol_playoff_unfinished(int e, int year, const char **file);

/* F152, a game with changing rules off: called by the wrap of PolSecond::create_play_off_stage 0x7cc290 before the
 * original. 1: a place of the play-off is still open and the Ekstraklasa's last stage has matches to come, so the
 * play-off is not made today (+0x30 is -1 again, the next day asks once more). 0: go on. */
int season_pol_playoff_waits(uint32_t second);

#endif
