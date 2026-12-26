#!/usr/bin/env python3
"""The groups of a World Cup of 48 teams play on the right days (F192).

Usage:
    python3 tests/seasons/world_cup_days_run.py <cm0102_recomp> <game folder> [--years 2025] [--rules on,off] [--more 0]
        [--database <folder>] [--jobs 2] [--keep <folder>] [--old <cm0102_recomp> [--saved 200]] [--judge]

The original moves the matches of a round to the weekdays of its television slots (0x685640). The groups of 2026 took the slots of
the eight groups of 2002 with other days: two rounds of one group came on one day, and the last matches of some groups were played on
30 June, after the last day of the groups, one of them before the second round.

Each run plays to the summer of start year + 1 + more, with RECOMP_SCREEN_SWEEP=finals (screen_sweep.c): a line for each match that
was played. Rules, for every World Cup of 12 groups:
    - each group plays six matches in three rounds of two, and a round is over before the next one begins, three days or more between
    - both last matches of a group are on one day
    - 2026: every round on the real days (REAL); later: the same days, moved together so that each keeps its weekday
    - no group match on or after the first day of the knockout, and all 104 matches are played by the end of July
--old begins each career in another program, saves it after so many days (--saved) and plays the save on in this one.
A save of an older program from 2 April of the year on has the groups drawn, and they keep their old days: FAIL is right there.
A start in 2023 with changing rules off fails too, for another reason: a Copa America is played in the summer of 2026, and the nations
that are in both have matches moved.
--judge reads the logs of an earlier run in --keep and plays nothing. A season takes about 3 minutes.
"""
import collections
import concurrent.futures
import datetime
import os
import re
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
for d in (HERE, os.path.join(HERE, "..", "smoke"), os.path.join(HERE, "..", "fixtures")):
    sys.path.insert(0, d)
import qualifier_tabs_run  # noqa: E402

# June 2026, the two days of each round (https://en.wikipedia.org/wiki/2026_FIFA_World_Cup, local dates)
REAL = {
    "A": ((11, 11), (18, 18), (24, 24)),
    "B": ((12, 13), (18, 18), (24, 24)),
    "C": ((13, 13), (19, 19), (24, 24)),
    "D": ((12, 13), (19, 19), (25, 25)),
    "E": ((14, 14), (20, 20), (25, 25)),
    "F": ((14, 14), (20, 20), (25, 25)),
    "G": ((15, 15), (21, 21), (26, 26)),
    "H": ((15, 15), (21, 21), (26, 26)),
    "I": ((16, 16), (22, 22), (26, 26)),
    "J": ((16, 16), (22, 22), (27, 27)),
    "K": ((17, 17), (23, 23), (27, 27)),
    "L": ((17, 17), (23, 23), (27, 27)),
}
MATCH = re.compile(r"screen sweep: finals (\d+) stage (-?\d+) day (\d+): (.*) v (.*)$", re.M)
KNOCKOUT = 11


def date(year, day):
    return datetime.date(year, 1, 1) + datetime.timedelta(day)


def judge(log):
    """The faults, and the finals looked at."""
    groups, late, seen, bad = collections.defaultdict(lambda: collections.defaultdict(list)), collections.defaultdict(list), [], []
    for year, stage, day, home, away in MATCH.findall(log):
        year, stage, on = int(year), int(stage), date(int(year), int(day))
        if stage < KNOCKOUT:
            groups[year][stage].append((on, home, away))
        else:
            late[year].append(on)
    for year, stages in sorted(groups.items()):
        if len(stages) != 12:
            continue
        moved = set()                               # the days between this edition and 2026
        for stage, matches in sorted(stages.items()):
            name, rounds, played = f"World Cup {year}, group {chr(ord('A') + stage + 1)}", [], collections.Counter()
            matches.sort()
            if len(matches) != 6:
                bad.append(f"{name}: {len(matches)} matches")
                continue
            for on, home, away in matches:          # the round is the one of the teams, not of the day
                played.update((home, away))
                rounds.append((max(played[home], played[away]), on))
            days = [sorted(on for r, on in rounds if r == k) for k in (1, 2, 3)]
            text = ", ".join("/".join(sorted({f"{d.day}.{d.month}" for d in r})) for r in days)
            if any(len(r) != 2 for r in days) or any((b[0] - a[-1]).days < 3 for a, b in zip(days, days[1:])):
                bad.append(f"{name}: the rounds are not one after the other: {text}")
                continue
            if days[2][0] != days[2][1]:
                bad.append(f"{name}: the last matches are on two days: {text}")
            real = [[datetime.date(2026, 6, d) for d in r] for r in REAL[name[-1]]]
            off = {(on.timetuple().tm_yday - want.timetuple().tm_yday) for a, b in zip(days, real) for on, want in zip(a, b)}
            moved |= off
            if year == 2026 and off != {0}:
                bad.append(f"{name}: {text}, in real life {', '.join('/'.join(str(d.day) for d in sorted(set(r))) for r in real)}")
        if year != 2026 and len(moved) > 1:
            bad.append(f"World Cup {year}: the groups are not moved together: {sorted(moved)} days from those of 2026")
        last = max(m[0] for s in stages.values() for m in s)
        ko = sorted(late[year])
        if len(ko) != 32 or ko[-1] > datetime.date(year, 7, 31):
            bad.append(f"World Cup {year}: {len(ko)} matches of the knockout, the last on {ko[-1] if ko else '-'}")
        if ko and ko[0] <= last:
            bad.append(f"World Cup {year}: a knockout match on {ko[0]}, the groups end on {last}")
        seen.append(f"{year}: groups to {last}" + (f", knockout {ko[0]} to {ko[-1]}" if ko else ""))
    return bad, seen


def main(argv):
    def arg(name, default):
        return argv[argv.index(name) + 1] if name in argv else default
    if len(argv) < 3 or argv[1].startswith("--"):
        print(__doc__)
        return 2
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    keep = os.path.abspath(arg("--keep", "") or tempfile.mkdtemp(prefix="world-cup-days-"))
    runs = [(int(y), r) for y in arg("--years", "2025").split(",") for r in arg("--rules", "on,off").split(",")]
    more, old = int(arg("--more", "0")), arg("--old", "")
    qualifier_tabs_run.SWEEP["RECOMP_SCREEN_SWEEP"] = "finals"
    qualifier_tabs_run.SAVED = int(arg("--saved", "200"))

    def one(run):
        year, rules = run
        work = os.path.join(keep, f"{year}-{rules}")
        shutil.rmtree(work, ignore_errors=True)
        if old:
            return qualifier_tabs_run.reload(program, os.path.abspath(old), game, year, rules, arg("--database", None), year + 1 + more, work)
        return qualifier_tabs_run.start(program, game, year, rules, arg("--database", None), year + 1 + more, work, qualifier_tabs_run.SWEEP)
    codes, failed = {}, 0
    if "--judge" not in argv:
        with concurrent.futures.ThreadPoolExecutor(int(arg("--jobs", "2"))) as pool:
            codes = dict(zip(runs, pool.map(one, runs)))
    for year, rules in runs:
        path = os.path.join(keep, f"{year}-{rules}", "stderr.txt")
        bad, seen = ["not run"], []
        if os.path.exists(path):
            with open(path, encoding="latin-1") as f:
                bad, seen = judge(f.read())
            if not seen:
                bad.append("no World Cup of 12 groups was played")
            if codes.get((year, rules)):
                bad.append(f"the game ended with code {codes[year, rules]}")
        failed += bool(bad)
        print(f"{'FAIL' if bad else 'ok  '}  {year}, changing rules {rules}: {'; '.join(seen)}")
        for b in bad:
            print("      " + b)
    print(f"world cup days: {f'{failed} of {len(runs)} runs failed' if failed else 'all ok'} {keep}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
