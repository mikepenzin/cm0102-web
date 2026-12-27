#!/usr/bin/env python3
"""Every Gold Cup of a career is played to its end, and the next one comes two years later (F199).

Usage: python3 tests/seasons/gold_cup_winner_check.py <save>... [--from 2003]

Reads the saves of season games (the last save of world_cup_days_run.py --keep, for example). FAIL when a Gold Cup that is over
at the save's day has no winner in the history or a wrong number of matches, or when none was played two years after another.
The number of matches is that of its groups (each team meets the others of its group once) and 7 or 8 after them, the last being
the third place match. --from leaves out the editions before a year: a repaired career keeps the one that stopped.
"""
import collections
import datetime
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "future"))
import history_check as h  # noqa: E402


def groups(matches):
    """The groups of the edition: teams joined by the matches of the first two rounds of each team."""
    played, group = collections.Counter(), {}
    for _, a, b in matches:
        if played[a] < 2 and played[b] < 2:
            joined = group.get(a, {a}) | group.get(b, {b})
            for team in joined:
                group[team] = joined
        played[a] += 1
        played[b] += 1
    return {frozenset(g) for g in group.values()}


def check(path, first):
    g = h.Game(path)
    today = datetime.date(g.date[0], 1, 1) + datetime.timedelta(g.date[1])
    winners = {row[3]: row[4][0] for row in h.table(g) if row[2].endswith("Gold Cup")}
    editions = collections.defaultdict(list)
    for cid, matches in h.fixtures(g).items():
        if g.comps.get(cid, {"name": ""})["name"].endswith("Gold Cup"):
            for m in matches:
                editions[datetime.date.fromordinal(m[0]).year].append(tuple(m[:3]))
    bad, said = [], []
    for year in sorted(y for y in editions if y > g.start and y >= first and (y < today.year or today.month > 8)):
        want = sum(len(x) * (len(x) - 1) // 2 for x in groups(sorted(editions[year])))
        said.append(f"{year} {winners.get(year, 'no winner')} ({len(editions[year])} matches)")
        if year not in winners:
            bad.append(f"{year} has no winner after {len(editions[year])} matches")
        elif len(editions[year]) - want not in (7, 8):
            bad.append(f"{year} has {len(editions[year])} matches, {want} of them in its groups")
        if (year + 2, 9) <= (today.year, today.month) and year + 2 not in editions:
            bad.append(f"no Gold Cup in {year + 2}")
    if not said:
        bad.append("no Gold Cup to look at")
    print(("FAIL " if bad else "ok   ") + f"{path}: {', '.join(said)}" + "".join(f"\n     {line}" for line in bad))
    return not bad


def main():
    args, first = sys.argv[1:], 0
    if "--from" in args:
        at = args.index("--from")
        first = int(args[at + 1])
        del args[at:at + 2]
    if not args:
        sys.exit(__doc__)
    ok = [check(path, first) for path in args]
    print("gold cup winners: " + ("all ok" if all(ok) else "FAIL"))
    sys.exit(0 if all(ok) else 1)


if __name__ == "__main__":
    main()
