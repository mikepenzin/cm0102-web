/* The rows of a league stay in the league's own order after a look at its Home or Away table (season_table_view.c). */
#ifndef RECOMP_SEASON_TABLE_VIEW_H
#define RECOMP_SEASON_TABLE_VIEW_H

#include <stdint.h>

/* Around the build of the table screen: the rows of its league, and the overall view, are as before after a view was shown. */
void season_table_view_before(uint32_t league);
void season_table_view_after(void);

/* After the load of a league, or of a group. 1 when the save held the rows in a view's order. */
int season_table_view_loaded(uint32_t league);
int season_table_view_loaded_group(uint32_t group);

#endif
