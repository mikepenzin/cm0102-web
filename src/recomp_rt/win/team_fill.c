/* Saved teams: the stand-ins for missing players, and the best assignment of players to places for every pick
 * (picker.c). No game memory here. */
#include "team_fill.h"

#include <limits.h>
#include <string.h>

#define COLUMNS (TF_PLAYERS + TF_ELEVEN)    /* the players and one "empty" column per place */
#define ROWS (TF_ELEVEN + TF_PLAYERS)       /* the places and one "stays out" row per player over the limit */
#define W_NEVER (W_EMPTY * 1000)

/* The assignment of rows (slots) to columns of the highest total weight, exactly: the Hungarian method
 * on the cost -weight (rows <= columns, O(rows^2 x columns)). col_of[r] is the column of row r. */
static void hungarian(int rows, int cols, long long w[][COLUMNS], int *col_of)
{
    long long u[ROWS + 1] = {0}, v[COLUMNS + 1] = {0}, minv[COLUMNS + 1];
    int p[COLUMNS + 1] = {0}, way[COLUMNS + 1] = {0}, used[COLUMNS + 1];
    for (int i = 1; i <= rows; i++) {
        p[0] = i;
        int j0 = 0;
        for (int j = 0; j <= cols; j++) { minv[j] = LLONG_MAX; used[j] = 0; }
        do {
            used[j0] = 1;
            int i0 = p[j0], j1 = 0;
            long long delta = LLONG_MAX;
            for (int j = 1; j <= cols; j++) {
                if (used[j]) continue;
                long long cur = -w[i0 - 1][j - 1] - u[i0] - v[j];
                if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
                if (minv[j] < delta) { delta = minv[j]; j1 = j; }
            }
            for (int j = 0; j <= cols; j++)
                if (used[j]) { u[p[j]] += delta; v[j] -= delta; }
                else minv[j] -= delta;
            j0 = j1;
        } while (p[j0]);
        do { int j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
    }
    for (int j = 1; j <= cols; j++)
        if (p[j]) col_of[p[j] - 1] = j - 1;
}

void tf_assign(TfWeight weight, const void *ctx, int n, const int *first, const int *place, int rows, const int *counted,
               int limit, int *taken, int *team)
{
    static long long w[ROWS][COLUMNS];
    int cols = 0, col_cand[COLUMNS], col_of[ROWS], out = 0;
    for (int p = 0; p < n; p++)
        if (!taken[p]) col_cand[cols++] = p;
    int players = cols;
    for (int r = 0; r < rows; r++) col_cand[cols++] = -1;        /* empty */
    for (int r = 0; r < rows; r++)
        for (int k = 0; k < cols; k++)
            w[r][k] = col_cand[k] < 0 ? -W_EMPTY : weight(ctx, col_cand[k], first[col_cand[k]], place[r]);
    for (int p = 0; limit >= 0 && p < n; p++) out += counted[p];
    out = limit >= 0 && out > limit ? out - limit : 0;
    for (int r = rows; r < rows + out; r++)
        for (int k = 0; k < cols; k++) w[r][k] = col_cand[k] >= 0 && counted[col_cand[k]] ? 0 : -W_NEVER;
    hungarian(rows + out, cols, w, col_of);
    for (int r = 0; r < rows; r++) {
        int k = col_of[r], s = place[r];
        team[s] = -1;
        if (k < players && w[r][k] > -W_EMPTY) {
            team[s] = col_cand[k];
            taken[col_cand[k]] = 1;
        }
    }
}


static int able(const FillTeam *t, int i, int s) { return t->weight(t->ctx, i, 1, s) > -W_EMPTY; }

static int find(const int *team, int from, int to, int i)
{
    for (int s = from; s < to; s++)
        if (team[s] == i) return s;
    return -1;
}

static int counted_in(const FillTeam *t, const int *team)
{
    int n = 0;
    for (int s = 0; s < t->slots; s++) n += team[s] >= 0 && t->counted[team[s]];
    return n;
}

/* The players whose places are settled before anybody is found for the others, in this order:
 * 1. the saved players who can play;
 * 2. the limit: the last counted ones over it stay out, the bench first. So it is known who is missing before a choice;
 * 3. the manager's choices (but not the one for the place skip), place by place. One of the bench leaves his place there,
 *    and he still counts, so that makes no room: who is out by the limit stays out. A choice from outside that the limit
 *    has no room for is none; tf_options never offers such a one.
 * chosen[s]: the player of s is the manager's choice. */
static void settle(const FillTeam *t, int skip, int *team, int *why, int *chosen)
{
    for (int s = 0; s < TF_PLACES; s++) {
        int i = s < t->slots ? t->want[s] : -1;
        team[s] = -1;
        why[s] = chosen[s] = 0;
        if (i == TF_LEFT) why[s] = FILL_LEFT;
        else if (i >= 0 && t->cannot[i]) why[s] = t->cannot[i];
        else if (i >= 0 && find(team, 0, s, i) < 0) team[s] = i;
    }
    int room = t->limit - counted_in(t, team);
    for (int s = t->slots - 1; s >= 0 && t->limit >= 0 && room < 0; s--) {
        if (team[s] < 0 || !t->counted[team[s]]) continue;
        why[s] = FILL_LIMIT;
        team[s] = -1;
        room++;
    }
    for (int s = 0; s < t->slots; s++) {
        int i = t->swap[s];
        if (!why[s] || s == skip || i < 0 || t->cannot[i] || !able(t, i, s)) continue;
        int at = find(team, 0, t->slots, i), costs = at < 0 && t->limit >= 0 && t->counted[i];
        if ((at >= 0 && (at < TF_ELEVEN || s >= TF_ELEVEN)) || (costs && room < 1)) continue;
        if (at >= 0) team[at] = -1;
        team[s] = i;
        chosen[s] = 1;
        room -= costs;
    }
}

/* The best assignment for the empty places from..to - 1. movable[i]: he has a place on the bench, and may come up from it. */
static void complete(const FillTeam *t, int from, int to, const int *first, const int *movable, int *team)
{
    int place[TF_PLACES], rows = 0, taken[TF_PLAYERS], counted[TF_PLAYERS], limit = t->limit;
    for (int s = from; s < to; s++)
        if (team[s] < 0) place[rows++] = s;
    /* tf_assign takes every counted player for one who is in the team or free. So who cannot play is no counted one here,
     * and one of the bench, who counts wherever he stands, takes his room before. */
    for (int i = 0; i < t->n; i++) {
        int in = find(team, 0, t->slots, i) >= 0;
        taken[i] = t->cannot[i] || (in && !movable[i]);
        counted[i] = t->counted[i] && !t->cannot[i] && !movable[i];
        if (limit >= 0 && t->counted[i] && movable[i]) limit--;
    }
    tf_assign(t->weight, t->ctx, t->n, first, place, rows, counted, limit, taken, team);
}

void tf_fill(const FillTeam *t, int *team, int *why)
{
    int chosen[TF_PLACES], first[TF_PLAYERS] = {0}, movable[TF_PLAYERS] = {0};
    settle(t, -1, team, why, chosen);
    /* The eleven: the saved bench first, then the squad. */
    for (int s = TF_ELEVEN; s < t->slots; s++) {
        if (t->want[s] >= 0) first[t->want[s]] = 1;
        if (team[s] >= 0 && !chosen[s]) movable[team[s]] = 1;
    }
    complete(t, 0, TF_ELEVEN, first, movable, team);
    for (int s = TF_ELEVEN; s < t->slots; s++)
        if (team[s] >= 0 && find(team, 0, TF_ELEVEN, team[s]) >= 0) team[s] = -1;
    for (int i = 0; i < t->n; i++) { first[i] = 1; movable[i] = 0; }
    complete(t, TF_ELEVEN, t->slots, first, movable, team);
}

int tf_options(const FillTeam *t, int s, int *who)
{
    int now[TF_PLACES], why[TF_PLACES], settled[TF_PLACES], chosen[TF_PLACES], n = 0, count = 0;
    tf_fill(t, now, why);
    settle(t, s, settled, why, chosen);
    if (!why[s]) return 0;
    /* What is under the limit already: the settled ones, and the stand-ins in the rest of the eleven, so that a choice never
     * costs another place its only man. The bench's stand-ins give way. */
    for (int i = 0; i < t->n; i++)
        count += t->counted[i] && (find(settled, 0, t->slots, i) >= 0 || (find(now, 0, TF_ELEVEN, i) >= 0 && now[s] != i));
    for (int i = 0; i < t->n; i++) {
        int bench = find(settled, TF_ELEVEN, t->slots, i) >= 0;
        if (t->cannot[i] || now[s] == i || !able(t, i, s)) continue;
        if (find(now, 0, TF_ELEVEN, i) >= 0 || find(settled, 0, TF_ELEVEN, i) >= 0) continue;
        if (s >= TF_ELEVEN && (bench || find(now, TF_ELEVEN, t->slots, i) >= 0)) continue;
        if (t->limit >= 0 && t->counted[i] && !bench && count >= t->limit) continue;
        who[n++] = i;
    }
    return n;
}
