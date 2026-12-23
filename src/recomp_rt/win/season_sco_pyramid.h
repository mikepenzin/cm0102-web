/* The Scottish pyramid play-off: League Two's 10th against the winner of two clubs with no division (Q284, Q337;
 * season_sco_pyramid.c). Every call does nothing in a game without GAME_MARK_SCO_PYRAMID (game_marks.h). */
#ifndef RECOMP_SEASON_SCO_PYRAMID_H
#define RECOMP_SEASON_SCO_PYRAMID_H

#include <stdint.h>

/* The stages of League Two in a season of the play-off: the play-off with League One, then this one. */
#define SCO_PYRAMID_STAGES 2

/* 1 when League Two (sco_third) plays it in the season of the rules row `season`. */
int season_sco_pyramid_season(uint32_t league, int season);

/* From season_playoffs.c cross_rules, when League Two has its play-off with League One: gives the 10th the relegation
 * play-off place. Returns the stages a season starts with: 1, the second comes with season_sco_pyramid_build. */
int season_sco_pyramid_rules(uint32_t league, int season);

/* 1 while a League Two edition holds both stages: from the draw of this play-off to the season change. */
int season_sco_pyramid_marked(uint32_t league);

/* On the day the stage of the play-off with League One was made: makes this one beside it. */
void season_sco_pyramid_build(uint32_t league);

/* A result of a stage (League +0x44): 1 when it is of this play-off, and the caller returns. */
int season_sco_pyramid_result(uint32_t league, uint32_t club, int code, int stage);

/* The sides of a round, before its draw (season_playoffs_draw_round): 1 when the cup is this stage. */
int season_sco_pyramid_draw_round(uint32_t cup, int round);

/* After the promotion chain moved the clubs of League One and League Two (0x689c80): the two clubs change places. */
void season_sco_pyramid_exchange(uint32_t lower);

/* A new game is made: without League Two in it the game has no mark, and its saves are as before. */
void season_sco_pyramid_created(void);

/* The news of the season change. */
void season_sco_pyramid_news(uint32_t league);

#endif
