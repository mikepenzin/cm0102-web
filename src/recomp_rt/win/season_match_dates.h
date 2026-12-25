/* The match days of a cup whose stages the season code plays, for Comp::build_match_date_list 0x48d500 (season_match_dates.c). */
#ifndef RECOMP_SEASON_MATCH_DATES_H
#define RECOMP_SEASON_MATCH_DATES_H

#include <stdint.h>

#define SEASON_DATES_MAX 1000           /* the rows of the original's buffer (0x48d547: 0x4e20 bytes, 0x14 a row) */
#define SEASON_DATES_GROUPS 0x41f       /* a stage name: the tab shows "Group Stage" (0x4b0251, 0x4b02cf) */

typedef struct {
    int stage, round;
    int year, day;                      /* day of the year from 0 */
    int first, code;                    /* the stage name (0: none) and the round code */
} SeasonDate;
typedef struct {
    int n, every;                       /* every: keep a row that is there already */
    SeasonDate row[SEASON_DATES_MAX];
} SeasonDates;

/* A match day: month 0 to 11. A knockout round is one row (code) or, with a second leg gap days on, two (code + 3 and + 4). */
void season_dates_add(SeasonDates *d, int stage, int round, int year, int month, int day, int first, int code);
void season_dates_round(SeasonDates *d, int stage, int round, int year, int month, int day, int legs, int gap, int first, int code);

/* The stages of a cup that are planned and not made yet (the slots after `now`), each from the engine that plays them. They
 * return 0 when the engine does not play the cup's stages this season, 1 when it does, and 2 when the cup's own round table is
 * played before the stages. */
int season_cup_forms_dates(uint32_t cup, int now, SeasonDates *d);      /* season_cup_forms_game.c */
int season_cup_phases_dates(uint32_t obj, int now, SeasonDates *d);     /* season_cup_phases.c */
int season_cup_groups_dates(uint32_t cup, int now, SeasonDates *d);     /* season_cup_groups.c */
int season_chain_dates(uint32_t cup, int now, SeasonDates *d);          /* season_club_chain_game.c */
int season_club_world_dates(uint32_t cup, int now, SeasonDates *d);     /* season_kind_club_world.c */
/* The zone's name for a stage of a chain that is a knockout of one zone, or 0. */
int season_chain_stage_name(uint32_t cup, int stage);

/* After the original: list its list (0 none) and count_at its count. Returns the list to give back. */
uint32_t season_match_dates(uint32_t comp, uint32_t list, uint32_t count_at);
#endif
