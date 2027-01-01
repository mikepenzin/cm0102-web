/* Saved teams: who stands in for the players that are missing (team_fill.c). Players are their places 0 to n - 1 in the
 * squad's list; nothing here reads the game's memory, so tests/rules/test_team_fill.c plays it over made-up squads. */
#ifndef RECOMP_TEAM_FILL_H
#define RECOMP_TEAM_FILL_H

#define TF_PLAYERS 75       /* the most players of a squad (picker.c PICK_MAX) */
#define TF_ELEVEN 11
#define TF_PLACES 20        /* the eleven and at most nine on the bench */
#define TF_LEFT (-2)        /* want: a player who is not in the squad any more */

/* Why a saved player is missing; FILL_MATCH is the squad screen's test (a ban, a loan, the competition's rules). */
enum { FILL_INJURED = 1, FILL_AWAY, FILL_MATCH, FILL_LEFT, FILL_LIMIT };

/* The weight of the player i in the place s: the more the better, -TF_EMPTY when he cannot take it. first 0: a player
 * to take only when no other one does. */
typedef long long (*TfWeight)(const void *ctx, int i, int first, int s);
#define W_OUT 1000000LL          /* more than 20 slots x 20 x 20 x 60 */
#define W_LOW (W_OUT * 21)
#define W_EMPTY (W_LOW * 21)

typedef struct {
    int n, slots, limit;            /* the players; 11 and the subs; the most counted players in the team, or -1 */
    const int *cannot, *counted;    /* for each player: FILL_*, or 0; 1 when the limit counts him */
    TfWeight weight;
    const void *ctx;
    int want[TF_PLACES];            /* the saved team: a player, -1 a place saved empty, or TF_LEFT */
    int swap[TF_PLACES];            /* whom the manager chose for a missing one, or -1 */
} FillTeam;

/* Fills the places place[0..rows) of the team (at most 11) with the best assignment of the players not taken.
 * limit: the most players with counted[] in the whole team, those taken before included, or -1. Each such player over it
 * goes to a row of his own that takes only such players, so exactly the rest are free for the slots, and the assignment
 * stays the best one inside the limit. */
void tf_assign(TfWeight weight, const void *ctx, int n, const int *first, const int *place, int rows, const int *counted,
               int limit, int *taken, int *team);
/* The team with its gaps filled: team[s] a player or -1, why[s] FILL_* when the saved player of s is missing. */
void tf_fill(const FillTeam *t, int *team, int *why);
/* The players that the manager can choose for the place s of a missing one, in the order of the squad. Returns their
 * count. Each of them, once chosen, is in the team of tf_fill. */
int tf_options(const FillTeam *t, int s, int *who);

#endif
