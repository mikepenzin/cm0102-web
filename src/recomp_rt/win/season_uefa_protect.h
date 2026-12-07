/* Country protection in the UEFA qualifying and play-off rounds (0.7.4 slice 33, issue 68, decision L12).
 *
 * In the real draws of these rounds two clubs of one association never meet. A draw made before the round below
 * ends treats a winner to come as either club of its tie, so a club never meets the winner of a tie that holds a
 * club of its nation. The game glue is season_uefa_protect_game.c. This part has no game memory (ctest
 * season_uefa_protect): it takes the sides of a drawn round and moves sides between ties until no tie holds two
 * clubs of one nation.
 *
 * A side moves only to the place of another side of the same key in a tie of the same group. The game gives the
 * seeding as the key (a seeded club changes places only with a club of its own pot, a winner to come only with
 * another winner to come) and a Champions League path as the group. So each tie keeps its kinds of side, and each
 * path keeps its clubs. The repair first tries single swaps on the drawn round, so a draw with no clash stays as
 * it is and a draw with a clash changes as little as it can. When no single swap helps, it shuffles the sides of
 * each key and group again and repairs that, up to SEASON_PROTECT_TRIES times. When no draw without a clash is
 * found, it keeps the draw with the fewest clashes. */
#ifndef RECOMP_SEASON_UEFA_PROTECT_H
#define RECOMP_SEASON_UEFA_PROTECT_H

#include <stdint.h>

#define SEASON_PROTECT_MAX_TIES 64
#define SEASON_PROTECT_MAX_NATIONS 16  /* a winner to come of SOURCE_DEPTH 4 rounds: at most 16 clubs */
#define SEASON_PROTECT_TRIES 400

typedef struct {
    int key;                                    /* sides change places only within one key */
    int nations;                                /* 0 for a side of no known club */
    uint32_t nation[SEASON_PROTECT_MAX_NATIONS];  /* a club: its nation; a winner to come: the nations of its tie */
} SeasonProtectSide;

/* A number from 0 to n - 1 (the game's random number function in the game); a negative value stops the repair. */
typedef int (*SeasonProtectRandom)(int n, void *ctx);

/* The key of a side: -1 for a winner to come (slot < 0), else the tier byte tier (0 to 255) in a seeded round and 0
 * in another round; -3 for a club whose tier is not known (tier < 0) in a seeded round. */
int season_protect_key(int seeded, int slot, int tier);

/* 1 when the two sides share a nation (nation 0 is no nation). */
int season_protect_clash(const SeasonProtectSide *a, const SeasonProtectSide *b);

/* The number of ties of the round whose sides clash. side[2 * t] is the home side of tie t, side[2 * t + 1] the
 * away side; from[i] is the index into side of the side at place i. */
int season_protect_clashes(const SeasonProtectSide *side, const int *from, int ties);

/* Repairs the round of ties ties (at most SEASON_PROTECT_MAX_TIES). group[t] is the group of tie t. On return
 * from[i] is the index of the side that goes to place i (from[i] == i: the side stays). Returns the clashes left (0
 * when the round has none), or -1 when the random function stopped (from is then the identity). *moved gets the
 * number of sides that change place. */
int season_protect_round(const SeasonProtectSide *side, const int *group, int ties, SeasonProtectRandom rnd,
                         void *ctx, int *from, int *moved);

#endif
