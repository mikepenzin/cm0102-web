/* Squad selection presets: the presets of every human manager and their save part (docs/specs/2026-12-31-squad-selection-presets.md). No game code
 * here; squad_presets.c fills and uses them.
 *
 * The part bosman_teams.dat of a save, version 1, little endian:
 *   +0   u32 format version (1)
 *   +4   u32 length of the part in bytes
 *   +8   u32 count of presets
 *   +12  u32 0
 *   +16  the presets, each TEAM_ROW bytes and, with TEAM_TACTIC, TEAM_TACTIC_SIZE bytes of the tactic after it:
 *        +0   u8 the human manager, counted back from the end of the staff list (0 the last): Add leagues puts new people
 *             in before the managers, so a staff id would move
 *        +1   u8 0 the first team, 1 the reserves
 *        +2   u8 1 when +4 counts from the first national side of the club list: a national side's club id moves when
 *             clubs are added
 *        +3   u8 flags: TEAM_TACTIC, and TEAM_IN_USE for the last one of its squad that was saved or chosen
 *        +4   u32 the club id, or the place among the national sides
 *        +8   32 bytes the name, 0 at its end
 *        +40  i32 x 20 the staff ids of the eleven and the bench; TEAM_EMPTY, or TEAM_GONE for a player whose id went to
 *             somebody else
 *        +120 i32 the captain, i32 x 2 the playmakers, i32 x 10 the set pieces (5 kinds, first and second choice),
 *             i32 x 11 the shootout takers, as players and not as the game's places. TEAM_EMPTY: saved with nobody.
 *             TEAM_GONE - n: the player whose id went to somebody else, n his place at +40, or TEAM_PLAYERS when he had none
 *        +216 u16 x 11 the positions of the tactic at the save
 *        +238 u16 0
 *        +240 u8 x 11 the order of the shootout that the game itself put in place of +172 since the preset was saved or
 *             chosen, as places 0 to 19 of the eleven and the bench, or -1; the first TEAM_NOT_MADE when it did not
 *        +251 u8 0
 * The part is written only when there is a preset. The bytes of a later version go back into the saves of its game as they
 * are: this version shows no preset then and saves none. */
#ifndef RECOMP_TEAMS_STORE_H
#define RECOMP_TEAMS_STORE_H

#include <stdint.h>

#define TEAM_PLAYERS 20
#define TEAM_ELEVEN 11
#define TEAM_PIECES 10
#define TEAM_NAME 32
#define TEAM_TACTIC_SIZE 0x18e3u
#define TEAM_ROW 252u
#define PRESETS_PER_SQUAD 10
#define TEAM_HUMANS 16

#define TEAM_TACTIC 1u                  /* flags */
#define TEAM_IN_USE 2u
#define TEAM_EMPTY (-1)
#define TEAM_GONE (-2)
#define TEAM_NOT_MADE 0xfeu

typedef struct { uint8_t human, reserves, national; uint32_t club; } PresetSquad;

typedef struct {
    PresetSquad squad;
    char name[TEAM_NAME];
    int32_t player[TEAM_PLAYERS], captain, playmaker[2], piece[TEAM_PIECES], shootout[TEAM_ELEVEN];
    uint16_t position[TEAM_ELEVEN];
    uint8_t made[TEAM_ELEVEN];
    uint8_t *tactic;                    /* TEAM_TACTIC_SIZE bytes, or NULL: saved without one */
    int in_use;                         /* the last one that was saved or chosen: at most one of a squad */
} Preset;

void presets_reset(void);
int presets_needed(void);
int presets_locked(void);                 /* the part is of a later version: nothing to show, nothing to save */
int presets_write(const char *host);      /* 0 on success */
/* Takes the part of the save. 1 read or kept (a later version), 0 no part, -1 damaged: no preset is taken. */
int presets_read(const char *host);

int presets_count(const PresetSquad *squad);
Preset *presets_at(const PresetSquad *squad, int n);     /* the squad's n-th preset, in the order of their first save, or NULL */
int presets_find(const PresetSquad *squad, const char *name);   /* its n, without regard to capitals, or -1 */
/* Copies the preset, its tactic too: in place of the squad's n-th, or at the end with n -1. 0 when there is no room. */
int presets_put(int n, const Preset *team);
int presets_used(const PresetSquad *squad);              /* the n of the one in use, or -1 */
void presets_use(const PresetSquad *squad, int n);      /* n -1: none; its order of the shootout is the saved one again */
void presets_remove(const PresetSquad *squad, int n);

void presets_forget_player(int32_t staff);                /* the player's id goes to somebody else */
void presets_forget_human(int human);                     /* a new human manager takes the slot */

#endif
