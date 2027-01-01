/* Saved teams: the teams of every human manager and their save part (docs/specs/2026-12-31-saved-teams.md). No game code
 * here; saved_teams.c fills and uses them.
 *
 * The part bosman_teams.dat of a save, version 1, little endian:
 *   +0   u32 format version (1)
 *   +4   u32 length of the part in bytes
 *   +8   u32 count of teams
 *   +12  u32 0
 *   +16  the teams, each TEAM_ROW bytes and, with TEAM_TACTIC, TEAM_TACTIC_SIZE bytes of the tactic after it:
 *        +0   u8 the human manager, counted back from the end of the staff list (0 the last): Add leagues puts new people
 *             in before the managers, so a staff id would move
 *        +1   u8 0 the first team, 1 the reserves
 *        +2   u8 1 when +4 counts from the first national side of the club list: a national side's club id moves when
 *             clubs are added
 *        +3   u8 flags: TEAM_TACTIC, and TEAM_TACTIC_OFF when the kept tactic stays out
 *        +4   u32 the club id, or the place among the national sides
 *        +8   32 bytes the name, 0 at its end
 *        +40  i32 x 20 the staff ids of the eleven and the bench; TEAM_EMPTY, or TEAM_GONE for a player whose id went to
 *             somebody else
 *        +120 i32 the captain, i32 x 2 the playmakers, i32 x 10 the set pieces (5 kinds, first and second choice),
 *             i32 x 11 the shootout takers, as players and not as the game's places
 *        +216 u16 x 11 the positions of the tactic at the save
 *        +238 u16 0
 * The part is written only when there is a team. The bytes of a later version go back into the saves of its game as they
 * are: this version shows no team then and saves none. */
#ifndef RECOMP_TEAMS_STORE_H
#define RECOMP_TEAMS_STORE_H

#include <stdint.h>

#define TEAM_PLAYERS 20
#define TEAM_ELEVEN 11
#define TEAM_PIECES 10
#define TEAM_NAME 32
#define TEAM_TACTIC_SIZE 0x18e3u
#define TEAM_ROW 240u
#define TEAMS_PER_SQUAD 6
#define TEAM_HUMANS 16

#define TEAM_TACTIC 1u                  /* flags */
#define TEAM_TACTIC_OFF 2u
#define TEAM_EMPTY (-1)
#define TEAM_GONE (-2)

typedef struct { uint8_t human, reserves, national; uint32_t club; } TeamSquad;

typedef struct {
    TeamSquad squad;
    char name[TEAM_NAME];
    int32_t player[TEAM_PLAYERS], captain, playmaker[2], piece[TEAM_PIECES], shootout[TEAM_ELEVEN];
    uint16_t position[TEAM_ELEVEN];
    uint8_t *tactic;                    /* TEAM_TACTIC_SIZE bytes, or NULL: saved without one */
    int use_tactic;                     /* 0: the tactic is kept, but the team comes without it */
} SavedTeam;

void teams_reset(void);
int teams_needed(void);
int teams_locked(void);                 /* the part is of a later version: nothing to show, nothing to save */
int teams_write(const char *host);      /* 0 on success */
/* Takes the part of the save. 1 read or kept (a later version), 0 no part, -1 damaged: no team is taken. */
int teams_read(const char *host);

int teams_count(const TeamSquad *squad);
SavedTeam *teams_at(const TeamSquad *squad, int n);     /* the squad's n-th team, in the order of their first save, or NULL */
int teams_find(const TeamSquad *squad, const char *name);   /* its n, without regard to capitals, or -1 */
/* Copies the team, its tactic too: in place of the squad's n-th, or at the end with n -1. 0 when there is no room. */
int teams_put(int n, const SavedTeam *team);
void teams_remove(const TeamSquad *squad, int n);

void teams_forget_player(int32_t staff);                /* the player's id goes to somebody else */
void teams_forget_human(int human);                     /* a new human manager takes the slot */

#endif
