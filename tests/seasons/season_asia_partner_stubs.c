/* What season_nl_wc.c and season_intl_qual.c link to and test_season_asia_partner.c does not reach: a call of any stops the test. No header
 * here, so the names need no types. season_comps_on gives 0: no moved campaign, as for every World Cup but 2022. */
#include <stdio.h>
#include <stdlib.h>

#define STUB(name) void name(void) { fprintf(stderr, "stub called: " #name "\n"); exit(3); }
STUB(o_009185c0) STUB(o_00919910) STUB(rt_callback) STUB(season_nl_held_results)
STUB(season_nl_league_round) STUB(season_nl_nation_of_club) STUB(season_nl_nation_team) STUB(season_nl_path_round)
STUB(season_wcq26_europe_paths) STUB(season_wcq26_europe_template)

STUB(o_00911f00) STUB(o_00914de0) STUB(o_00920590) STUB(season_abs_day) STUB(season_cc26_round_table)
STUB(season_conmebol_days) STUB(season_conmebol_make_day) STUB(season_conmebol_round_fields) STUB(season_conmebol_span) STUB(season_day_of_year)
STUB(season_friendly_keeps_original_now) STUB(season_from_abs_day) STUB(season_from_day_of_year)
STUB(season_intl_finals_busy) STUB(season_intl_real_tie) STUB(season_intl_team_named) STUB(season_wcq26)
STUB(season_sizes_asked)

int season_comps_on(void) { return 0; }
int season_intl_on(void) { return 1; }
int season_intl_late_start(void) { return 0; }  /* the sections decide the tie, not the real one */
int season_nl_qualifying[1], season_nl_qualifying_count;
