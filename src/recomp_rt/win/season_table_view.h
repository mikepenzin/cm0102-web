/* The rows of a league in the league's own order after a look at its Home or Away table (season_table_view.c). */
#ifndef RECOMP_SEASON_TABLE_VIEW_H
#define RECOMP_SEASON_TABLE_VIEW_H

#include <stdint.h>

/* The rows back in the league's order, and the view overall. 1 when they were in a view's order. */
int season_table_view_restore(uint32_t league);

/* As above for every league of the game: before the season change. */
void season_table_view_restore_all(void);

#endif
