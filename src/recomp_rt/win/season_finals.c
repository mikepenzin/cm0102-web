/* Finals series and title play-offs of a few clubs in the game (season_finals.h). */
#include "win.h"
#include "season_finals.h"
#include "season_po_shapes.h"
#include "season_shape.h"

#include <stdio.h>

static int readable(uint32_t p) { return rt_readable(p); }

static const char *club_name(uint32_t club) { return readable(club) ? win_str(club + 4) : "?"; }

static int seed_of(const uint32_t *club, int n, uint32_t c)
{
    for (int i = 0; c && i < n; i++)
        if (club[i] == c) return i;
    return -1;
}

int season_finals_days(const FinPlan *p, int start)
{
    int days = 0;
    while (start < p->n) {
        int end = fin_batch_end(p, start), two = 0;
        if (end <= start) break;
        for (int t = start; t < end; t++) two |= p->tie[t].legs == 2;
        days += 5 + (two ? 4 : 0);
        start = end;
    }
    return days;
}

void season_finals_form(uint32_t league, int season, const FinPlan *p)
{
    char text[96] = "";
    if (p) fin_plan_text(p, text, sizeof text);
    season_shape_form(league, season, p ? text : NULL);
}

int season_finals_results(uint32_t league, const FinPlan *p, int upto, int index0, const uint32_t *club, int n,
                          int *win, int *lose)
{
    for (int t = 0; t < FIN_TIES_MAX; t++) win[t] = lose[t] = -1;
    for (int t = 0; t < upto && t < p->n; t++) {
        uint32_t w, s;
        if (!season_po_knockout_winners(season_po_stage_at(league, index0 + t), &w, &s)) return 0;
        win[t] = seed_of(club, n, w);
        lose[t] = seed_of(club, n, s);
        if (win[t] < 0 || lose[t] < 0) return 0;
    }
    return 1;
}

int season_finals_build(uint32_t league, const FinPlan *p, int start, int index0, const uint32_t *club, int n,
                        const int *win, const int *lose, int name, const char *tag)
{
    int end = fin_batch_end(p, start);
    for (int t = start; t < end; t++) {
        int s[2];
        if (!fin_tie_list(p, t, win, lose, s) || s[0] >= n || s[1] >= n) return -1;
        uint32_t two[2] = {club[s[0]], club[s[1]]};
        int legs = p->tie[t].legs;
        int neutral = p->tie[t].host == FIN_NEUTRAL, level = p->tie[t].level;
        if (!season_po_knockout_make_level(league, index0 + t, two, 2, 1, legs, name,
                                           neutral ? SEASON_PO_VENUE_NEUTRAL : SEASON_PO_VENUE_HOME,
                                           level == FIN_LEVEL_HOME ? SEASON_PO_LEVEL_HOME :
                                           level == FIN_LEVEL_AWAY_HOST ? SEASON_PO_LEVEL_AWAY_HOST :
                                                                          SEASON_PO_LEVEL_PENALTIES))
            return -1;
        fprintf(stderr, "recomp: %s: %d: tie %d of %d drawn on day %d: %.40s (place %d) v %.40s (place %d), %d leg%s%s%s\n",
                tag, (int16_t)rd16(g_mem, league + 0x40u), t + 1, p->n, (int16_t)rd16(g_mem, 0x00ae2c90u),
                club_name(two[0]), s[0] + 1, club_name(two[1]), s[1] + 1, legs, legs == 2 ? "s" : "",
                neutral ? ", neutral ground" : "",
                level == FIN_LEVEL_HOME ? ", level: the home side" :
                level == FIN_LEVEL_AWAY_HOST ? ", level: away goals, then the second leg's home side" : "");
    }
    return end;
}

int season_finals_final(uint32_t league, const FinPlan *p, int index0, uint32_t *win, uint32_t *second)
{
    *win = *second = 0;
    return p->n > 0 && season_po_knockout_winners(season_po_stage_at(league, index0 + p->n - 1), win, second);
}
