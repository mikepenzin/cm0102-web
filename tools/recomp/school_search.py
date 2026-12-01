"""The search code School (src/recomp_rt/win/school_search.c).

The player search of Find (the search 0x805xxx that compares the typed text with its codes "contract", "big club",
"skive", "awol", "Sedgeford", "Retiring", "Retired", "School", "Recurring" at 0xa7dee0..0xa7df30) tests the text
against "School" (0xa7df24, a case-sensitive compare at 0x805546..0x805576). On a match it walks every person
(0x6e bytes each, count [0xae2364], 0x80559a..0x8055cb) and lists one whose type byte +0x5f fits (0x80559a..0x8055ad)
and whose age byte +0x18 is under 18 (cmp with bl = 0x12 at 0x8055af, jge 0x8055c0 at 0x8055b2: skip). The jump
becomes rt_school_skip: with the option school_wonderkids off it is the original's test; on, it skips everyone who is
not 19 or younger with a potential ability of 180 or more (player record [person+0x61], +0x07).
"""

INSNS = {
    0x8055B2: ("jge 0x8055c0", "if (rt_school_skip(ebp, !cc_l(F))) goto L_8055c0;"),
}
