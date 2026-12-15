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

/* A save of the original from a database of other names (not marked): which record of the save takes each missing key
 * name in the key match. names[0..count) are the long names of the save's records (the club comps, then the nation
 * comps, as [0xae23d0]), ids their record ids (+0), place their continent (+0x59) and nation (+0x5d) as
 * season_comp_place gives them, and file_of their file (0 club_comp.dat, 1 nation_comp.dat); the stock_ arrays the
 * same of the 3.9.68 data of the game folder. For each missing key name: the stock record of that name gives a record
 * id, and the save's record of that id in the same file, with the same place, takes the name, unless that record has
 * a key name of its own, or took one already. out gets the index of each such record and the key name; returns their
 * count (at most max). */
typedef struct {
    uint32_t index;
    char name[52];
} SeasonKeyMap;

int season_key_comps_map(const char *const *names, const int32_t *ids, const int64_t *place,
                         const unsigned char *file_of, int count, const char *const *stock_names,
                         const int32_t *stock_ids, const int64_t *stock_place, const unsigned char *stock_file_of,
                         int stock_count, const char *(*name_at)(uint32_t), SeasonKeyMap *out, int max);

/* The place of a competition record (0x6b bytes): its continent (+0x59) and nation (+0x5d), each below 0 as -1 (the
 * 3.9.68 data writes -2 for none, a newer database -1; docs/research/2026-10-14-game-creation-inventory.md). */
int64_t season_comp_place(const unsigned char *record);

#endif
