/* A saved game that lacks a key competition name (0.6.1 item 10, season_load_check.c). */
#ifndef RECOMP_SEASON_LOAD_CHECK_H
#define RECOMP_SEASON_LOAD_CHECK_H

#include <stdint.h>

/* The number of key ids of the competitions that set_key_ids 0x601a40 would report with the box "index.cpp 5809"
 * when names[0..count) are the long names of the club comp and nation comp records. name_at gives the text of a
 * name address of cm0102.exe (NULL when it has none). */
int season_key_comps_missing(const char *const *names, int count, const char *(*name_at)(uint32_t));

/* 1 when a save with no season part and a missing key competition name shows that the Bosman Edition wrote it, so
 * the names were lost with the part (0.6.0, items 4 and 10); 0 for a save that the original wrote from a database
 * of other names (an update or an edited database), which then loads as the original would. file is the name of
 * the save file (no folder), parts[0..nparts) the names of the rows of its container, names[0..count) the long
 * names of its club comp and nation comp records. The marks are in season_load_check.c. */
int season_save_bosman_marked(const char *file, const char *const *parts, int nparts, const char *const *names,
                              int count, const char *(*name_at)(uint32_t));

#endif
