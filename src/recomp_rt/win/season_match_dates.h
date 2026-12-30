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
long season_chain_draw_day(uint32_t cup, int stage);                    /* the day on which a chain draws a stage, 0 for another cup */
int season_club_world_dates(uint32_t cup, int now, SeasonDates *d);     /* season_kind_club_world.c */
int season_cc26_dates(uint32_t cup, int now, SeasonDates *d);           /* season_concacaf26.c */
/* C591: the rows of the rounds up to the semi-finals of the World Cup's knockout of 48 get the days of their ties.
 * groups_end: the last day with a group match (from 1 January 1970), 0 when none is made. Returns 1 when a row changes. */
int season_wc48_dates(uint32_t comp, long groups_end, SeasonDates *d);  /* season_wc48.c */
/* The Nations Leagues (season_nl.c), F177. waits: 1 from the end of an edition to the draw of the next one, while the object still has the
 * stages of the edition that is over; dates: then the days of the next one, 0 at any other time; draw_abs: the day of that draw, else 0. */
int season_nl_waits(uint32_t comp);
int season_nl_dates(uint32_t comp, SeasonDates *d);
long season_nl_draw_abs(uint32_t comp);
void season_nl_march_dates(uint32_t comp, int now, SeasonDates *d);
/* The zone's name for a stage of a chain that is a knockout of one zone, or 0. */
int season_chain_stage_name(uint32_t cup, int stage);

/* After the original: list its list (0 none) and count_at its count. Returns the list to give back. */
uint32_t season_match_dates(uint32_t comp, uint32_t list, uint32_t count_at);
/* F177: 1 when the list made last has the days of matches of a qualifying competition that are in the fixture store. */
int season_match_dates_found(void);
/* The list as the Schedule tab gets it, for the check of F177 (season_round_names_game.c, screen_sweep.c): 0 where the tab says that nothing is scheduled. */
uint32_t season_schedule_tab_list(uint32_t comp, uint32_t count_at);
int season_qualifying_conf(uint32_t comp);    /* SEASON_CONF_... of a qualifying competition of national sides, -1 for another */
/* 1 for a match of two national sides (clubs) in a competition (record) that is no finals tournament (season_friendly_dates.c). */
int season_fifa_qualifier(uint32_t record, uint32_t home, uint32_t away);
/* The days that a draw on day `made` would give the n match days own[] of a stage of a qualifying competition of confederation conf (SEASON_CONF_AFRICA...; from 1 January 1970, in
 * order, each once), in plan[]: the stage plan of season_friendly_dates.c. The same for a tie of two legs. They only read. A
 * match of two sides that have another match near such a day can still go to another one. */
void season_fifa_plan_days(int conf, long made, const long *own, int n, long *plan);
void season_fifa_plan_legs(int conf, long made, long leg1, long leg2, long *one, long *two);
#endif
