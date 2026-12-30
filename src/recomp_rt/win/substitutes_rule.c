/* The rule option substitutes (rules_list.h): how many substitutes a match names and uses, for every competition or for
 * some. season_kind_subs.c puts the counts into each fixture as it is made.
 *
 * The option only adds. With changing_rules on, a competition can have more than the option gives (5 used in Italy, 9
 * on the bench in England), and a player who asks for more substitutes must not get fewer: the match gets the larger of
 * the season's number and the option's. */
#include "substitutes_rule.h"

#include <string.h>

#define BENCH_MAX 9                 /* the match engine holds no more (CM3_MATCH_ENGINE::init_match 0x6b7feb) */

static int of(const char *file, const char *country) { return !strncmp(file, country, 4); }

void substitutes_rule(int value, const char *file, int final, int *named, int *used)
{
    int bench = 0, on = 0;
    switch (value) {
    case SUBS_7: bench = 7; break;
    case SUBS_9_5: bench = BENCH_MAX, on = 5; break;
    case SUBS_9_5_NOT_ENGLAND: if (!of(file, "eng_")) bench = BENCH_MAX, on = 5; break;
    case SUBS_ENGLAND: if (of(file, "eng_")) bench = BENCH_MAX, on = 5; break;
    case SUBS_ITALY: if (of(file, "ita_")) bench = BENCH_MAX, on = 5; break;
    case SUBS_BRAZIL: if (of(file, "bra_")) bench = BENCH_MAX; break;
    case SUBS_LIBERTADORES: if (!strcmp(file, "conmebol_liber")) bench = BENCH_MAX; break;
    case SUBS_FRENCH_FINALS:
        if (!strcmp(file, "fra_super") || (final && !strcmp(file, "fra_cup"))) bench = BENCH_MAX, on = 5;
        break;
    }
    if (*named < bench) *named = bench;
    if (*used < on) *used = on;
}
