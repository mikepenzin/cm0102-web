/* What season_wcq26.c links to and test_season_wcq26_groups.c does not reach: a call of any stops the test. No header
 * here, so the names need no types. */
#include <stdio.h>
#include <stdlib.h>

#define STUB(name) void name(void) { fprintf(stderr, "stub called: " #name "\n"); exit(3); }
STUB(o_00913f60) STUB(o_00917320) STUB(o_00918200) STUB(o_00918dd0) STUB(o_00918ec0) STUB(o_00919e30)
STUB(o_0091e2e0) STUB(o_0091e840) STUB(o_0091f0d0) STUB(o_0091fa80) STUB(o_00920d10) STUB(o_00920eb0)
STUB(season_cc26_on) STUB(season_cc26_tournament) STUB(season_intl_late_start) STUB(season_intl_oceania_tie_dates)
STUB(season_intl_oceania_wait) STUB(season_intl_real_tie) STUB(season_intl_team_named) STUB(season_nl_day_of_year)
STUB(season_nl_held_results) STUB(season_nl_league_round) STUB(season_nl_nation_of_club) STUB(season_nl_nation_team)
STUB(season_nl_path_round) STUB(season_ofc_first_pool) STUB(season_ofc_first_waiting)
