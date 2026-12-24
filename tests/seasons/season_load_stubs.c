/* What season_load.c links to and test_season_stage_past_count.c does not reach: a call of any stops the test. */
#include <stdio.h>
#include <stdlib.h>

#define STUB(name) void name(void) { fprintf(stderr, "stub called: " #name "\n"); exit(3); }
STUB(o_0048e190) STUB(o_00687b10) STUB(o_0068b720) STUB(rt_jump) STUB(season_changing_rules)
STUB(season_club_world_loaded) STUB(season_code_on) STUB(season_den2_loaded) STUB(season_divisions_loaded)
STUB(season_jap_vision_loaded) STUB(season_split_loaded) STUB(season_start_year) STUB(season_subgroups_loaded)
STUB(season_table_view_loaded) STUB(season_table_view_loaded_group)
