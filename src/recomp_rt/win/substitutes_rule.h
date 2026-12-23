/* The rule option substitutes: the counts of a match by competition (substitutes_rule.c). */
#ifndef RECOMP_SUBSTITUTES_RULE_H
#define RECOMP_SUBSTITUTES_RULE_H

/* The values of the row SUBSTITUTES in rules_list.h, in the order of its words. The save holds them: never change one. */
enum {
    SUBS_OFF, SUBS_7, SUBS_9_5, SUBS_9_5_NOT_ENGLAND, SUBS_ENGLAND, SUBS_BRAZIL, SUBS_ITALY, SUBS_FRENCH_FINALS,
    SUBS_LIBERTADORES
};

/* Raises *named (the bench) and *used to the option's counts for a match of the competition of this class file, never
 * below what they are. final: the match is the last round of its cup. An unknown value changes nothing. */
void substitutes_rule(int value, const char *file, int final, int *named, int *used);

#endif
