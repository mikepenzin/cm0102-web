#!/usr/bin/env python3
"""check_squads.py <career.sav> <merged.sav> <the engine's save>: does each player of the save that the engine wrote stand in the squad of his own club (savio.unseated),
and do those whom the merged save has as lent, also those that the donor brought, still stand in their own club's squad too? Prints how many stood in none in the career
itself, which are no fault, and each fault; the exit code is 1 when there is one. The page's check: squads, web/leagueschecks.js."""
import sys

import savio

if __name__ == "__main__":
    career, merged, done = map(savio.Save, sys.argv[1:4])
    before = set(savio.unseated(career)); new = [v for v in savio.unseated(done) if v not in before]; lost = savio.lost_loans(merged, done)
    print("before", len(before), "| in no squad", new[:6] or "none", "| lent, not in their own club's squad", lost[:6] or "none", f"({len(new) + len(lost)} faults)" if new or lost else "")
    sys.exit(bool(new or lost))
