/* Squad selection presets: the stand-ins for missing players, and the best assignment of players to places for every pick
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


static int find(const int *team, int from, int to, int i)
{
    for (int s = from; s < to; s++)
        if (team[s] == i) return s;
    return -1;
}

/* The saved players who can play, in their places; then the last counted ones over the limit stay out, the bench first. */
static void settle(const FillTeam *t, int *team, int *why)
{
    int room = t->limit;
    for (int s = 0; s < TF_PLACES; s++) {
        int i = s < t->slots ? t->want[s] : -1;
        team[s] = -1;
        why[s] = 0;
        if (i == TF_LEFT) why[s] = FILL_LEFT;
        else if (i >= 0 && t->cannot[i]) why[s] = t->cannot[i];
        else if (i >= 0 && find(team, 0, s, i) < 0) {
            team[s] = i;
            room -= t->counted[i];
        }
    }
    for (int s = t->slots - 1; s >= 0 && t->limit >= 0 && room < 0; s--) {
        if (team[s] < 0 || !t->counted[team[s]]) continue;
        why[s] = FILL_LIMIT;
        team[s] = -1;
        room++;
    }
}

/* The best assignment for the empty places from..to - 1 that had a player in the preset. movable[i]: he has a place on the
 * bench, and may come up from it. */
static void complete(const FillTeam *t, int from, int to, const int *first, const int *movable, int *team)
{
    int place[TF_PLACES], rows = 0, taken[TF_PLAYERS], counted[TF_PLAYERS], limit = t->limit;
    for (int s = from; s < to; s++)
        if (team[s] < 0 && t->want[s] != -1) place[rows++] = s;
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
    int first[TF_PLAYERS] = {0}, movable[TF_PLAYERS] = {0};
    settle(t, team, why);
    /* The eleven: the saved bench first, then the squad. */
    for (int s = TF_ELEVEN; s < t->slots; s++) {
        if (t->want[s] >= 0) first[t->want[s]] = 1;
        if (team[s] >= 0) movable[team[s]] = 1;
    }
    complete(t, 0, TF_ELEVEN, first, movable, team);
    for (int s = TF_ELEVEN; s < t->slots; s++)
        if (team[s] >= 0 && find(team, 0, TF_ELEVEN, team[s]) >= 0) team[s] = -1;
    for (int i = 0; i < t->n; i++) { first[i] = 1; movable[i] = 0; }
    complete(t, TF_ELEVEN, t->slots, first, movable, team);
}
