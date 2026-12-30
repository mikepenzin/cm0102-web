/* The marks of a game: what a new game was made with, where a rule came after other games had begun. A game made before
 * the rule has no mark and keeps the rules it began with, so a career in play never changes under its player. */
#ifndef RECOMP_GAME_MARKS_H
#define RECOMP_GAME_MARKS_H

#include <stdint.h>

#define GAME_MARK_SCO_PYRAMID 1u        /* the Scottish pyramid play-off (season_sco_pyramid.c) */
/* The cup has begun a season with its league phase (season_cup_engine.c, form_of): set as the season is set up. */
#define GAME_MARK_TUR_LEAGUE_PHASE 2u
#define GAME_MARK_GRE_LEAGUE_PHASE 4u

int game_mark(uint32_t mark);
void game_marks_reset(void);
void game_marks_new_game(int changing_rules);   /* before create_game makes its competitions */
void game_marks_add(uint32_t mark);              /* a rule that a game in play takes from now on */
void game_marks_drop(uint32_t mark);             /* once it is made: a game without what the mark is about */
int game_marks_part_needed(void);
int game_marks_write(const char *host);         /* 0 on success */
int game_marks_read(const char *host);          /* 1 read, 0 no part (no marks), -1 damaged (no marks) */

#endif
