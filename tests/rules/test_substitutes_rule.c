/* Test of the rule option substitutes (src/recomp_rt/win/substitutes_rule.c): which competition gets which counts.
 * Each case gives the counts that a fixture has (named, used) and what the option makes of them. */
#include "substitutes_rule.h"

#include <stdio.h>

static int failures;

static void expect(int value, const char *file, int final, int named, int used, int want_named, int want_used)
{
    int n = named, u = used;
    substitutes_rule(value, file, final, &n, &u);
    if (n != want_named || u != want_used) {
        printf("FAIL value %d %s%s: %d named %d used -> %d, %d, want %d, %d\n", value, file, final ? " final" : "",
               named, used, n, u, want_named, want_used);
        failures++;
    }
}

int main(void)
{
    /* Off: nothing changes, whatever the competition. */
    expect(SUBS_OFF, "eng_prm", 0, 5, 3, 5, 3);
    expect(SUBS_OFF, "?", 1, 0, 0, 0, 0);
    /* 7 on the bench: every competition, the substitutes used stay. */
    expect(SUBS_7, "eng_prm", 0, 5, 3, 7, 3);
    expect(SUBS_7, "?", 0, 5, 2, 7, 2);
    /* 9 on the bench and 5 used: every competition, or every one but England's. */
    expect(SUBS_9_5, "eng_prm", 0, 5, 3, 9, 5);
    expect(SUBS_9_5, "world_cup", 1, 7, 3, 9, 5);
    expect(SUBS_9_5_NOT_ENGLAND, "eng_fa_cup", 0, 5, 3, 5, 3);
    expect(SUBS_9_5_NOT_ENGLAND, "ita_ser_a", 0, 7, 3, 9, 5);
    expect(SUBS_9_5_NOT_ENGLAND, "?", 0, 5, 3, 9, 5);
    /* One country. */
    expect(SUBS_ENGLAND, "eng_third", 0, 5, 3, 9, 5);
    expect(SUBS_ENGLAND, "sco_prm", 0, 5, 3, 5, 3);
    expect(SUBS_ITALY, "ita_super", 0, 7, 3, 9, 5);
    expect(SUBS_ITALY, "eng_prm", 0, 5, 3, 5, 3);
    /* Brazil and the Copa Libertadores: 9 on the bench, the substitutes used stay. */
    expect(SUBS_BRAZIL, "bra_reg_rio", 0, 7, 3, 9, 3);
    expect(SUBS_BRAZIL, "conmebol_liber", 0, 7, 3, 7, 3);
    expect(SUBS_LIBERTADORES, "conmebol_liber", 0, 7, 3, 9, 3);
    expect(SUBS_LIBERTADORES, "conmebol_merc", 0, 7, 3, 7, 3);
    /* The two French finals: the last round of the cup, and the super cup's one match. */
    expect(SUBS_FRENCH_FINALS, "fra_cup", 0, 5, 3, 5, 3);
    expect(SUBS_FRENCH_FINALS, "fra_cup", 1, 5, 3, 9, 5);
    expect(SUBS_FRENCH_FINALS, "fra_lge_cup", 1, 5, 3, 5, 3);
    expect(SUBS_FRENCH_FINALS, "fra_super", 0, 5, 3, 9, 5);
    /* The option only adds: a season with more keeps its own. */
    expect(SUBS_7, "ita_ser_a", 0, 9, 5, 9, 5);
    expect(SUBS_BRAZIL, "bra_cup", 0, 9, 5, 9, 5);
    /* A value that this version does not know changes nothing. */
    expect(99, "eng_prm", 0, 5, 3, 5, 3);
    printf(failures ? "substitutes rule: %d failures\n" : "substitutes rule: ok\n", failures);
    return failures != 0;
}
