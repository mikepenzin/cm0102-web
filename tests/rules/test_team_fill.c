/* Squad selection presets: who stands in for a missing player, and the limit on foreign, non-EU or older
 * players (src/recomp_rt/win/team_fill.c). Usage: team_fill_test */
#include "team_fill.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static int bad;
#define CHECK(c) do { if (!(c)) { if (bad++ < 40) printf("line %d: %s\n", __LINE__, #c); } } while (0)

static int rating[TF_PLAYERS], keeper[TF_PLAYERS], cannot[TF_PLAYERS], counted[TF_PLAYERS];
static int team[TF_PLACES], why[TF_PLACES];

static long long weigh(const void *ctx, int i, int first, int s)
{
    (void)ctx;
    if (!s && !keeper[i]) return -W_EMPTY;
    return rating[i] - (first ? 0 : W_OUT);
}

/* Players 0 to 10 are the saved eleven, 11 to 15 the saved bench, the others are free, the lower number the better. */
static FillTeam squad(int n, int limit)
{
    FillTeam t = {.n = n, .slots = 16, .limit = limit, .cannot = cannot, .counted = counted, .weight = weigh};
    memset(cannot, 0, sizeof cannot);
    memset(counted, 0, sizeof counted);
    memset(keeper, 0, sizeof keeper);
    keeper[0] = keeper[11] = 1;
    for (int i = 0; i < n; i++) rating[i] = 1000 - i;
    rating[11] = 1;                                         /* the second goalkeeper: nobody's first choice in the field */
    for (int s = 0; s < TF_PLACES; s++) t.want[s] = s < 16 ? s : -1;
    return t;
}

static int place_of(const FillTeam *t, int i)
{
    for (int s = 0; s < t->slots; s++)
        if (team[s] == i) return s;
    return -1;
}

static int many(const FillTeam *t)
{
    int n = 0;
    for (int s = 0; s < t->slots; s++) n += team[s] >= 0 && counted[team[s]];
    return n;
}

static void one_too_many(void)
{
    FillTeam t = squad(24, 2);
    counted[3] = counted[5] = counted[9] = counted[20] = 1;
    tf_fill(&t, team, why);                                 /* the last of them is out, one from the bench plays */
    CHECK(why[9] == FILL_LIMIT && team[9] == 12 && team[3] == 3 && team[5] == 5 && team[12] == 16 && many(&t) == 2);
}

/* A place saved empty stays empty: nobody was taken away there. */
static void empty_stays_empty(void)
{
    FillTeam t = squad(24, -1);
    t.want[7] = t.want[13] = -1;
    cannot[4] = FILL_INJURED;
    tf_fill(&t, team, why);
    CHECK(team[7] < 0 && team[13] < 0 && !why[7] && !why[13] && team[4] == 12 && team[12] == 7);
    for (int s = TF_ELEVEN; s < 16; s++) t.want[s] = -1;
    tf_fill(&t, team, why);
    CHECK(team[4] == 7 && team[7] < 0 && team[11] < 0);
}

/* Nobody can keep goal: the place stays empty. */
static void no_keeper(void)
{
    FillTeam t = squad(24, -1);
    cannot[0] = cannot[11] = FILL_INJURED;
    tf_fill(&t, team, why);
    CHECK(why[0] == FILL_INJURED && team[0] < 0 && why[11] == FILL_INJURED && team[11] == 16);
}

/* A player who cannot play takes no room under the limit. */
static void injured_take_no_room(void)
{
    FillTeam t = squad(24, 2);
    counted[3] = counted[4] = counted[5] = counted[16] = 1;
    cannot[4] = cannot[5] = FILL_INJURED;
    rating[16] = 2000;
    for (int s = TF_ELEVEN; s < 16; s++) cannot[t.want[s]] = FILL_AWAY;
    tf_fill(&t, team, why);
    CHECK(many(&t) == 2 && place_of(&t, 16) >= 0 && place_of(&t, 16) < TF_ELEVEN);
}

/* A stand-in that the game takes never puts out a saved player who can play. */
static void bench_keeps_its_place(void)
{
    FillTeam t = squad(24, 2);
    counted[3] = counted[14] = counted[16] = 1;
    cannot[6] = FILL_AWAY;
    for (int s = TF_ELEVEN; s < 16; s++) rating[s] = 10;
    rating[16] = 2000;
    for (int s = TF_ELEVEN; s < 16; s++)
        if (s != 14) t.want[s] = TF_LEFT;
    keeper[17] = 1;
    tf_fill(&t, team, why);
    CHECK(!why[14] && place_of(&t, 14) >= 0 && place_of(&t, 16) < 0 && many(&t) == 2);
}

static void sound(const FillTeam *t)
{
    CHECK(t->limit < 0 || many(t) <= t->limit);
    for (int s = 0; s < t->slots; s++) {
        int i = t->want[s];
        CHECK(team[s] < 0 || !cannot[team[s]]);
        for (int k = 0; k < s; k++) CHECK(team[s] < 0 || team[k] != team[s]);
        if (i >= 0 && !why[s]) CHECK(place_of(t, i) >= 0);
        if (i == -1) CHECK(team[s] < 0 && !why[s]);
        if (i >= 0 && why[s] != FILL_LIMIT) CHECK(why[s] == cannot[i]);
        if (i >= 0 && why[s] == FILL_LIMIT) CHECK(t->limit >= 0 && counted[i] && place_of(t, i) < 0);
    }
}

/* Made-up squads: nobody twice, nobody who cannot play, never over the limit, every saved player who can play is there. */
static void any_squad(unsigned seed)
{
    srand(seed);
    int n = 12 + rand() % 50, pool[TF_PLAYERS];
    FillTeam t = squad(n, rand() % 5 ? rand() % 7 : -1);
    t.slots = 11 + rand() % 10;
    int share = 1 + rand() % 9, ill = rand() % 5;
    for (int i = 0; i < n; i++) {
        rating[i] = rand() % 1000;
        keeper[i] = rand() % 8 == 0;
        counted[i] = rand() % 10 < share;
        cannot[i] = rand() % 10 < ill ? 1 + rand() % 3 : 0;
        pool[i] = i;
    }
    for (int i = n - 1; i > 0; i--) { int k = rand() % (i + 1), p = pool[i]; pool[i] = pool[k]; pool[k] = p; }
    for (int s = 0; s < TF_PLACES; s++) {
        int r = rand() % 12;
        t.want[s] = s >= t.slots || !r ? -1 : r == 1 || s >= n ? TF_LEFT : pool[s];
    }
    tf_fill(&t, team, why);
    sound(&t);
}

int main(void)
{
    one_too_many();
    empty_stays_empty();
    no_keeper();
    injured_take_no_room();
    bench_keeps_its_place();
    for (unsigned seed = 1; seed <= 3000; seed++) any_squad(seed);
    printf(bad ? "team fill: %d FAILED\n" : "team fill: all ok\n", bad);
    return bad != 0;
}
