/* ctest season_uefa_protect (0.7.4 slice 33, issue 68): the repair of season_uefa_protect.c over many drawn
 * rounds. Each round is made with no clash first (so a draw without a clash exists), then its sides are shuffled
 * inside each key and group, as a draw of the game can leave them. After the repair: no tie holds two clubs of one
 * nation (a winner to come counts as both clubs of its tie), each place holds a side of its own key, each side stays
 * in its group, and the result is a permutation. A round with no clash stays as it is. A round that cannot be
 * repaired keeps a permutation and reports its clashes. */
#include "season_uefa_protect.h"

#include <stdio.h>
#include <string.h>

static int fails;
#define CHECK(c, ...)                                                                                   \
    do {                                                                                                \
        if (!(c)) {                                                                                     \
            if (fails < 20) printf("FAIL %s:%d: ", __FILE__, __LINE__), printf(__VA_ARGS__), printf("\n"); \
            fails++;                                                                                    \
        }                                                                                               \
    } while (0)

#define SIDES (2 * SEASON_PROTECT_MAX_TIES)

static int lcg(int n, void *ctx)
{
    unsigned *s = ctx;
    *s = *s * 1103515245u + 12345u;
    return (int)((*s >> 8) % (unsigned)n);
}

static int stop_after(int n, void *ctx)
{
    int *left = ctx;
    return --*left < 0 ? -1 : 0 % n;
}

/* A nation for a club: many small nations, a few with more clubs (as a qualifying round has). */
static uint32_t pick_nation(unsigned *s, int big)
{
    int r = lcg(100, s);
    if (r < big) return 1u + (uint32_t)lcg(4, s);          /* nations 1 to 4: many clubs */
    return 5u + (uint32_t)lcg(50, s);
}

static void club(SeasonProtectSide *x, int key, uint32_t nation)
{
    memset(x, 0, sizeof *x);
    x->key = key, x->nations = 1, x->nation[0] = nation;
}

static void pending(SeasonProtectSide *x, uint32_t a, uint32_t b)
{
    memset(x, 0, sizeof *x);
    x->key = -1, x->nations = 2, x->nation[0] = a, x->nation[1] = b;
}

/* Fills ties with no clash. seeded: home side key 1, away side key 2 (else key 0); pend: the share of away sides in
 * percent that are winners to come; paths: two groups (the first half of the ties a group of its own). */
static int make_round(unsigned *s, SeasonProtectSide *side, int *group, int ties, int seeded, int pend, int paths,
                     int big)
{
    for (int t = 0; t < ties; t++) {
        group[t] = paths && t >= ties / 2;
        int tries = 0;
        do {
            club(&side[2 * t], seeded ? 1 : 0, pick_nation(s, big));
            if (lcg(100, s) < pend)
                pending(&side[2 * t + 1], pick_nation(s, big), pick_nation(s, big));
            else
                club(&side[2 * t + 1], seeded ? 2 : 0, pick_nation(s, big));
        } while (season_protect_clash(&side[2 * t], &side[2 * t + 1]) && ++tries < 100);
        if (tries >= 100) return 0;
    }
    return 1;
}

/* Shuffles the sides inside each key and group (the draw of the game). */
static void scramble(unsigned *s, SeasonProtectSide *side, const int *group, int ties)
{
    int places = 2 * ties;
    for (int k = places - 1; k > 0; k--) {
        int m = lcg(k + 1, s);
        if (side[k].key != side[m].key || group[k / 2] != group[m / 2]) continue;
        SeasonProtectSide x = side[k];
        side[k] = side[m], side[m] = x;
    }
}

static void check_result(const SeasonProtectSide *side, const int *group, int ties, const int *from, const char *what)
{
    int places = 2 * ties, used[SIDES] = {0};
    for (int i = 0; i < places; i++) {
        CHECK(from[i] >= 0 && from[i] < places, "%s: place %d takes side %d", what, i, from[i]);
        if (from[i] < 0 || from[i] >= places) return;
        CHECK(!used[from[i]], "%s: side %d at two places", what, from[i]);
        used[from[i]] = 1;
        CHECK(side[from[i]].key == side[i].key, "%s: place %d of key %d takes a side of key %d", what, i, side[i].key,
              side[from[i]].key);
        CHECK(group[from[i] / 2] == group[i / 2], "%s: side %d leaves its group", what, from[i]);
    }
}

int main(void)
{
    SeasonProtectSide side[SIDES];
    int group[SEASON_PROTECT_MAX_TIES], from[SIDES];
    int rounds = 0, repaired = 0, untouched = 0, sides_moved = 0;
    static const int SIZES[] = {2, 3, 5, 8, 10, 12, 17, 20, 24, 29, 32, 40, 48, 64};
    for (unsigned seed = 1; seed <= 3000; seed++) {
        unsigned s = seed * 2654435761u;
        int ties = SIZES[seed % (sizeof SIZES / sizeof SIZES[0])];
        int seeded = seed % 2, pend = (int)(seed % 3) * 25, paths = seed % 5 == 0 && ties >= 4;
        int big = 20 + (int)(seed % 4) * 10;
        if (!make_round(&s, side, group, ties, seeded, pend, paths, big)) continue;
        scramble(&s, side, group, ties);
        char what[96];
        snprintf(what, sizeof what, "seed %u (%d ties, seeded %d, pending %d%%, paths %d)", seed, ties, seeded, pend,
                 paths);
        int ident[SIDES];
        for (int i = 0; i < 2 * ties; i++) ident[i] = i;
        int before = season_protect_clashes(side, ident, ties), moved = -1;
        unsigned r = seed;
        int left = season_protect_round(side, group, ties, lcg, &r, from, &moved);
        check_result(side, group, ties, from, what);
        CHECK(left == 0, "%s: %d clashes left of %d", what, left, before);
        CHECK(season_protect_clashes(side, from, ties) == left, "%s: the count of clashes", what);
        if (before == 0) {
            CHECK(moved == 0, "%s: a round with no clash moved %d sides", what, moved);
            untouched++;
        } else {
            CHECK(moved > 0, "%s: %d clashes and no side moved", what, before);
            repaired++;
            sides_moved += moved;
        }
        rounds++;
    }
    CHECK(rounds > 2500 && repaired > 1000, "%d rounds, %d repaired", rounds, repaired);

    /* The issue 68 case: Celtic (nation 7) at home in the third qualifying round against the winner to come of
     * Rangers (nation 7) v Levadia (nation 9), one other tie. */
    club(&side[0], 0, 7);
    pending(&side[1], 7, 9);
    club(&side[2], 0, 11);
    club(&side[3], 0, 12);
    memset(group, 0, sizeof group);
    unsigned r = 5;
    int moved = 0;
    int left = season_protect_round(side, group, 2, lcg, &r, from, &moved);
    CHECK(left == 0, "issue 68: %d clashes left", left);
    CHECK(!season_protect_clash(&side[from[0]], &side[from[1]]) &&
              !season_protect_clash(&side[from[2]], &side[from[3]]),
          "issue 68: Celtic meets the winner of Rangers v Levadia");
    check_result(side, group, 2, from, "issue 68");

    /* No draw without a clash: every club of one nation. The result is a permutation with its clashes. */
    for (int t = 0; t < 6; t++) club(&side[2 * t], 0, 3), club(&side[2 * t + 1], 0, 3);
    left = season_protect_round(side, group, 6, lcg, &r, from, &moved);
    CHECK(left == 6, "one nation: %d clashes left, want 6", left);
    check_result(side, group, 6, from, "one nation");

    /* Paths: the only fix would move a club into the other path, so none is made. */
    group[0] = 0, group[1] = 1;
    club(&side[0], 0, 4), club(&side[1], 0, 4), club(&side[2], 0, 5), club(&side[3], 0, 6);
    left = season_protect_round(side, group, 2, lcg, &r, from, &moved);
    CHECK(left == 1 && moved == 0, "paths: %d left, %d moved", left, moved);

    /* Keys: the only fix would put a seeded club against a seeded club, so none is made. */
    group[1] = 0;
    club(&side[0], 1, 4), club(&side[1], 2, 4), club(&side[2], 1, 5), club(&side[3], 2, 4);
    left = season_protect_round(side, group, 2, lcg, &r, from, &moved);
    CHECK(left == 1, "keys: %d left, want 1 (nation 4 holds both away places)", left);
    check_result(side, group, 2, from, "keys");

    /* The random function stops: the round stays as drawn. */
    club(&side[0], 0, 4), club(&side[1], 0, 4), club(&side[2], 0, 5), club(&side[3], 0, 6);
    int stop = 0;
    left = season_protect_round(side, group, 2, stop_after, &stop, from, &moved);
    CHECK(left == -1 && moved == 0 && from[0] == 0 && from[1] == 1 && from[2] == 2 && from[3] == 3,
          "stop: %d left, %d moved", left, moved);

    /* The keys of protect_round: a winner to come keeps its tie in both draws; in a seeded round a known club, also a
     * known winner, keeps its tier, so a known winner of a high tier never takes the place of a winner to come. */
    CHECK(season_protect_key(1, -1, -1) == -1 && season_protect_key(0, -1, -1) == -1, "key of a winner to come");
    CHECK(season_protect_key(1, 5, 3) == 3 && season_protect_key(1, 6, 0) == 0, "key of a club in a seeded round");
    CHECK(season_protect_key(1, 5, 3) != season_protect_key(1, -1, -1), "a club and a winner to come share a key");
    CHECK(season_protect_key(1, 5, 255) != season_protect_key(1, -1, -1), "tier 0xff and a winner to come share a key");
    CHECK(season_protect_key(0, 5, 3) == 0 && season_protect_key(0, 6, 7) == 0, "key of a club in an open round");
    CHECK(season_protect_key(1, 5, -1) == -3, "key of a club of no known tier");

    printf("season_uefa_protect: %d rounds (%d with clashes repaired, %d sides moved; %d with none untouched), %d "
           "fails\n", rounds, repaired, sides_moved, untouched, fails);
    return fails ? 1 : 0;
}
