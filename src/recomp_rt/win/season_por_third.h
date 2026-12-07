/* Portugal's third tier after its series (0.7.4 slice 12, issue 173): the second stages and play-offs of the Segunda
 * Divisão B, the Campeonato Nacional de Seniores, the Campeonato de Portugal and Liga 3, and their ties with the
 * Segunda Liga. See season_por_third.c. */
#ifndef RECOMP_SEASON_POR_THIRD_H
#define RECOMP_SEASON_POR_THIRD_H

#include <stdint.h>

/* After the class's zone or group builder of a season (PorSecondB::create_zone_stage 0x7d2870, slot 1): the stage
 * count of the season's second stage. */
void season_por_third_setup(uint32_t obj);

/* advance_stage (the empty function 0x5a8f60): 1 when the object is Portugal's third tier in a season with a second
 * stage (the stage is built, waits, or the season is settled). */
int season_por_third_advance(uint32_t obj);

/* The result handler 0x686940: 1 when the result is of a stage of the second stage (dropped: the settle reads the
 * stages when they are complete). */
int season_por_third_result(uint32_t obj, int stage);

/* After each set_up_rules of the Segunda Liga (season_playoffs_rules, and season_divisions.c after its places of a
 * Liga 3 season): the relegation play-off places +0xc0 of a season with a tie with the tier below (1, or 2 in
 * 2016/17), else 0, and the row's direct places +0xc1. */
void season_por_third_upper_rules(uint32_t obj);

/* 1 while the object holds stages of the second stage beyond its base slots. */
int season_por_third_live(uint32_t obj);

/* For season_playoffs_hold: entry e (the game year `year`) holds Portugal's tier 3 of an edition before `year` with a
 * second stage this season: 2 while it is live (the entry waits; *file gets its file), 1 when it is settled (the entry
 * changes its season on a day after its update day), 0 for none. */
int season_por_third_unfinished(int e, int year, const char **file);

#endif
