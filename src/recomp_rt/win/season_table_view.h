/* The rows of a league in the league's own order after a look at its Home or Away table (season_table_view.c). */
#ifndef RECOMP_SEASON_TABLE_VIEW_H
#define RECOMP_SEASON_TABLE_VIEW_H

#include <stdint.h>

/* The rows back in the league's order, and the view overall. 1 when they were in a view's order. */
int season_table_view_restore(uint32_t league);

/* After the load of a league, or of a group. 1 when the save held the rows in a view's order. */
int season_table_view_loaded(uint32_t league);
int season_table_view_loaded_group(uint32_t group);

/* As above for every league of the game: before the season change. */
void season_table_view_restore_all(void);

/* A table screen was built: its league may have the order of a view. */
void season_table_view_shown(void);

/* Before the daily update of a league: after a table screen every league, else this one (a group is in no list). */
void season_table_view_update(uint32_t league);

#endif
