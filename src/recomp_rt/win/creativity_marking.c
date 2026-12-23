/* The rule option "Creativity and marking fixes" (0.8.0 slice 11, GitHub issue 130; tools/recomp/creativity_marking.py
 * has the trace). Off, both hooks give the original's result. No hook draws a random number. */
#include "win.h"
#include "rules.h"
#include "../rt.h"

#include <stdio.h>
#include <stdlib.h>

/* MATCH_PLAYER::calc_match_attributes 0x6ec010 at 0x6eda39: 1 reads Creativity for a CA of 125 or more. */
uint32_t rt_creativity_fix(void)
{
    return (uint32_t)rule_on(RULE_CREATIVITY_MARKING);
}

/* MATCH_PLAYER::calc_ratings 0x6eecb0 at 0x6ef644 (Positioning) and 0x6ef6d8 (Marking): the byte to store for the
 * truncated sum. Its reader 0x6f44a0 takes the byte as signed, so 127 is the most that it can hold. */
uint32_t rt_marking_byte(uint32_t sum)
{
    static const int32_t limits[] = {127, 100, 75};     /* RULE_MARKING_LIMIT: off, 100, 75 (chosen at a new game) */
    int limit = rule_value(RULE_MARKING_LIMIT);
    static int logged;
    if ((int32_t)sum > 75 && logged < 200 && getenv("RECOMP_PATCH_RULES_LOG")) {
        int on = limit || rule_on(RULE_CREATIVITY_MARKING);
        logged++;
        fprintf(stderr, "recomp: patch rules: marking %d stored as %d\n", (int32_t)sum,
                on && (int32_t)sum > limits[limit] ? limits[limit] : (int8_t)sum);
    }
    if ((int32_t)sum > limits[limit] && (limit || rule_on(RULE_CREATIVITY_MARKING))) return (uint32_t)limits[limit];
    return sum & 0xffu;
}
