/* Finals series and title play-offs of a few clubs in the game (0.7.4 slice 19): the ties of a plan of
 * season_finals_plan.h, each a knockout of 2 clubs (season_po_knockout_make, slice 4) at stage index0 + its tie number
 * of the league's stage array. The callers (season_kor_stages.c, season_aus_finals.c, season_jap_title.c) own the
 * rules of their nation; this file only builds and reads. The base game never calls it. */
#ifndef RECOMP_SEASON_FINALS_H
#define RECOMP_SEASON_FINALS_H

#include <stdint.h>

#include "season_finals_plan.h"

/* The days that the ties from `start` on need at least: for each batch 5 days, 4 more when it holds a tie of two legs
 * (the draw the day after the batch, the match on day 4, the second leg on day 8, as season_po_knockout_make). */
int season_finals_days(const FinPlan *p, int start);

/* Notes the form of a plan for the format-row check (season_shape_form, fin_plan_text); NULL: no finals are played. */
void season_finals_form(uint32_t league, int season, const FinPlan *p);

/* The winners and losers (as seeds of club[0..n-1]) of ties 0 to upto - 1, from their stages. Returns 0 when a tie
 * is not complete or its clubs are not in club[]. */
int season_finals_results(uint32_t league, const FinPlan *p, int upto, int index0, const uint32_t *club, int n,
                          int *win, int *lose);

/* Builds the batch of ties from `start` (fin_batch_end) at stages index0 + t. Returns the end of the batch, or -1 when
 * a stage was not made (the stages before it are in the array, +0x30 counts them). tag: the log's name. */
int season_finals_build(uint32_t league, const FinPlan *p, int start, int index0, const uint32_t *club, int n,
                        const int *win, const int *lose, int name, const char *tag);

/* The winner and the loser of the plan's last tie (the final), or 0. */
int season_finals_final(uint32_t league, const FinPlan *p, int index0, uint32_t *win, uint32_t *second);

#endif
