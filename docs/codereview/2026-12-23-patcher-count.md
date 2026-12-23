# Review: claude/patcher-count @ 8bd35293

23 December 2026 (UTC), by the fourth reviewer. Documents only, one light pass. Against origin/main 969a9841 (its parent; no conflict).

**Verdict:** ready to merge. No finding.

**The count is right:** 71 rows, none twice: 41 there before, 24 built, 5 left out, 1 to do. The table per folder adds up to the same. Compared by a script with the 14 folders' own READMEs, in both directions: no patch
missing from the count, none in it that a README does not name. The 25 single patches and the 273 in folders of `rules-competitions` are right too.

**Against the code:**
- Every option the table names is in rules_list.h or options.c, and the values named (`no_foreign_limits_in`, `substitutes`, `marking_limit`, `more_regens`, `retirements`, `pause_minor_injury`) are there.
- `fixsuperkeepers`: 0x96d808 holds 71.0 as a float, and the exe reads it in two places only, 0x706d1b and 0x706dec, as the row says.
- `remove3playerlimit` and the England patch change the same byte, 0x579c65.
- `RemoveSecondNameRequirement`: first_name.c, no option.
- `RemoveLoanProtection`: the research note says so, and id 24 of the rules is kept free for it.
- `EnsureCashDoesNotResetToZero`: 0x5986e3 and 0x5986e8 read the two halves of a 64 bit value; original_faults.c has the budgets above 2,147 million.

**The registration dates** (sweep-europe): right. 0x9058e0 gives 0x549f70 the weekdays 4, 4 and 1, and 0x54a2d0 moves a date by at most 3 days to that weekday.

**Not checked:** whether each option does all that its patch does (the document says itself that this was not compared), and the measured numbers of the save comparison in web/README.md.
