/* Stage slots after a load (0.6.0 load sweep, season_load.c). */
#pragma once
#include <stdint.h>

/* After a League or Cup load that succeeds: the stage slots after +0x30 are set to 0 (a season game only). */
void season_load_clear_stages(uint32_t obj);
/* After a League load: the table of a Club World Championship parent of Form K (season_kind_club_world.c). */
void season_club_world_loaded(uint32_t obj);

/* Before League::add_result and Cup::process_fixture: a log line when the fixture names a stage past the competition's
 * current one, or one it does not have (the original's boxes league.cpp 3214/3215 and Cup.cpp 1139). Logs only. */
void season_stage_fixture_check(uint32_t comp, uint32_t fixture, const char *where);

/* A fixture of a stage that the competition does not have (a save damaged before): 1, and one log line per competition,
 * when the caller drops it (League::add_result, Cup::process_fixture, Comp::get_fixture_match_importance). */
int season_stage_fixture_missing(uint32_t comp, uint32_t fixture, const char *where);
