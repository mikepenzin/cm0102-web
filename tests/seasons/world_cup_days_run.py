#!/usr/bin/env python3
"""The groups (F192) and the knockout (F194, F196) of a World Cup of 48 teams play on the right days.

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
    - the round of 32 on the days of the 16 real matches (ROUND_32), moved with the groups: each tie on the day of its place in the
      bracket, and no nation with fewer days of rest before it, or between it and the round of 16, than in 2026
    - the matches after them on the days of 2026 too, 9 to 19 July (LATER), moved with the groups, the match for third place on
      18 July and the final on 19 July (F197)
    - the awards of the World Cup are given once, after the final (judged where the log has the lines of season intl)
    - every knockout match has a ground, and two matches of one day never the same (not judged in the log of a program without grounds)
    - from the draw of the groups on the Schedule tab has the days on which each stage and round plays, and no other (not judged in the log of a
      program without its lines)
    - no group match on or after the first day of the knockout, and all 104 matches are played by the end of July
--old begins each career in another program, saves it after so many days (--saved) and plays the save on in this one.
A save of an older program from 2 April of the year on has the groups drawn, and they keep their old days: FAIL is right there. The same
for one from the end of the groups on, which has its round of 32: the log has no groups then, and only the Schedule tab is judged. Until its round of 16 is
made (6 July) the tab lacks 8 July, a day to which the older program moves half of that round: FAIL is right there too.
With changing rules off a save of a program before F195 can hold a Copa America and an OFC Nations Cup in the summer of a World Cup:
matches of the nations in both are moved, and FAIL is right there too.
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
MATCH = re.compile(r"screen sweep: finals (\d+) stage (-?\d+) day (\d+)(?: ground (-?\d+))?(?: code (\d+))?: (.*) v (.*)$", re.M)
AWARDS = re.compile(r"season intl: world_cup (\d+) awards on day (\d+), (\d+) of 2 given$", re.M)
TAB = re.compile(r"screen sweep: finals tab on day (-?\d+) of (\d+):(.*)$", re.M)
DRAWN = 100             # 10 or 11 April: the groups are drawn on 2 April and have their matches
KNOCKOUT = 11
# The round of 32 of 2026 (F194): the number of the match, its day in June (31 is 1 July), the groups of its two sides (a
# third can come from five groups), and the round of 16: its day, the matches its two sides come from.
ROUND_32 = {
    73: (28, "A", "B"), 74: (29, "E", "ABCDF"), 75: (29, "F", "C"), 76: (29, "C", "F"),
    77: (30, "I", "CDFGH"), 78: (30, "E", "I"), 79: (30, "A", "CEFHI"), 80: (31, "L", "EHIJK"),
    81: (31, "D", "BEFIJ"), 82: (31, "G", "AEHIJ"), 83: (32, "K", "L"), 84: (32, "H", "J"),
    85: (32, "B", "EFGIJ"), 86: (33, "J", "H"), 87: (33, "K", "DEIJL"), 88: (33, "D", "G"),
}
ROUND_16 = {
    89: (34, 74, 77), 90: (34, 73, 75), 91: (35, 76, 78), 92: (35, 79, 80),
    93: (36, 83, 84), 94: (36, 81, 82), 95: (37, 86, 88), 96: (37, 85, 87),
}
# The matches after them: the day, the matches the two sides come from (103: the losers, 104: the winners).
LATER = {
    97: (39, 89, 90), 98: (40, 93, 94), 99: (41, 91, 92), 100: (41, 95, 96),
    101: (44, 97, 98), 102: (45, 99, 100), 103: (48, 101, 102), 104: (49, 101, 102),
}
ROUND_CODE = {103: 0x8c, 104: 0x96}     # the third place and the final (F197)


def date(year, day):
    return datetime.date(year, 1, 1) + datetime.timedelta(day)


def judge_round_32(year, stages, late, shift, codes):
    """The round of 32 on its real days, moved with the groups, and the days of rest on both sides of it."""
    start = datetime.date(year, 5, 31) + datetime.timedelta(shift)
    group = {n: chr(ord("A") + s + 1) for s, ms in stages.items() for m in ms for n in m[1:]}
    last = {n: max(m[0] for m in ms if n in m[1:]) for ms in stages.values() for n in {x for m in ms for x in m[1:]}}
    played, rounds = collections.Counter(), collections.defaultdict(list)
    for on, home, away in sorted(late):
        played.update((home, away))
        rounds[max(played[home], played[away])].append((on, home, away))
    ties, next_ties = rounds[1], [m for m in rounds[2]]
    count = collections.Counter(m[0] for m in ties)
    text = ", ".join(f"{n} on {d.day}.{d.month}" for d, n in sorted(count.items()))
    want = {start + datetime.timedelta(d): sum(x[0] == d for x in ROUND_32.values()) for d in range(28, 34)}
    if count != want:
        return [f"World Cup {year}, round of 32: {text}, in place of {', '.join(f'{n} on {d.day}.{d.month}' for d, n in want.items())}"]

    def fits(tie, number):
        day, one, two = ROUND_32[number]
        a, b = group[tie[1]], group[tie[2]]
        return tie[0] == start + datetime.timedelta(day) and ((a in one and b in two) or (b in one and a in two))

    def place(numbers, left):                       # each match of the real round is one tie, and the winners meet as there
        if not numbers:
            of = {n: k for k, t in left[1].items() for n in t[1:]}
            pairs = {frozenset(v[1:]): k for k, v in ROUND_16.items()}
            met = [(t, pairs.get(frozenset((of[t[1]], of[t[2]])))) for t in next_ties]
            return (left[1], met) if all(k for t, k in met) else None
        for t in left[0]:
            if fits(t, numbers[0]):
                got = place(numbers[1:], ([x for x in left[0] if x != t], {**left[1], numbers[0]: t}))
                if got:
                    return got
        return None
    got = place(sorted(ROUND_32), (ties, {}))
    if not got:
        return [f"World Cup {year}, round of 32: the ties are not on the days of their real matches: "
                + ", ".join(f"{group[h]}-{group[a]} {d.day}.{d.month}" for d, h, a in ties)]
    bad, real_last = [], {g: days[2][0] for g, days in REAL.items()}
    for number, (on, home, away) in got[0].items():
        for n in (home, away):
            if (on - last[n]).days < ROUND_32[number][0] - real_last[group[n]]:
                bad.append(f"World Cup {year}: {n} has {(on - last[n]).days} days before the round of 32")
    of = {n: k for k, t in got[0].items() for n in t[1:]}
    for (on, home, away), number in got[1]:
        for n in (home, away):
            rest, real = (on - got[0][of[n]][0]).days, ROUND_16[number][0] - ROUND_32[of[n]][0]
            if rest < real:
                bad.append(f"World Cup {year}: {n} has {rest} days before the round of 16, in real life {real}")
    sides = {number: set(tie[1:]) for tie, number in got[1]}
    left = sorted(m for r, ms in rounds.items() if r > 2 for m in ms)
    for number, (day, one, two) in LATER.items():
        tie = next((m for m in left if codes[m] in (0, ROUND_CODE.get(number, codes[m])) and any(m[a] in sides.get(one, ()) and m[b] in sides.get(two, ()) for a, b in ((1, 2), (2, 1)))), None)
        if not tie:
            bad.append(f"World Cup {year}: match {number} was not played")
            continue
        left.remove(tie)
        sides[number] = set(tie[1:])
        want = start + datetime.timedelta(day)
        if tie[0] != want:
            bad.append(f"World Cup {year}: match {number} on {tie[0].day}.{tie[0].month}, in place of {want.day}.{want.month}")
    return bad


def judge_tab(log, year, played, begun=False):
    """The Schedule tab, on every turn from the draw of the groups on: the days on which each stage and round plays, and no other (C591, C592).
    begun: the log begins after the groups, so only the knockout is looked at, from the first turn on."""
    asked = [(int(day), {tuple(map(int, r.split(":"))) for r in rows.split() if not begun or r.startswith(f"{KNOCKOUT}:")})
             for day, y, rows in TAB.findall(log) if int(y) == year]
    if begun and asked:
        asked = [(day, {x for x in tab if x[1] >= asked[0][0]}) for day, tab in asked]
    in_force = [t for t, after in zip(asked, asked[1:] + [None]) if not after or after[0] > DRAWN]
    bad = []
    for day, tab in in_force:
        away, more = played - tab, tab - played
        if away or more:
            text = [f"stage {s} {t}: " + ", ".join(f"{d.day}.{d.month}" for d in sorted(date(year, x) for st, x, _ in rows if st == s))
                    for t, rows in (("lacks", away), ("has beside them", more)) for s in sorted({st for st, _, _ in rows})]
            bad.append(f"World Cup {year}, the Schedule tab from {date(year, day)}: {'; '.join(text)}")
    return bad[:3]


def judge(log):
    """The faults, and the finals looked at."""
    awards = [(int(y), int(d), int(n)) for y, d, n in AWARDS.findall(log)]
    groups, late, seen, bad = collections.defaultdict(lambda: collections.defaultdict(list)), collections.defaultdict(list), [], []
    codes = {}
    grounds = collections.defaultdict(lambda: collections.defaultdict(list))   # none in the log of an older program
    for year, stage, day, ground, code, home, away in MATCH.findall(log):
        year, stage, on = int(year), int(stage), date(int(year), int(day))
        if stage < KNOCKOUT:
            groups[year][stage].append((on, home, away))
        else:
            late[year].append((on, home, away))
            codes[on, home, away] = int(code or 0)
            grounds[year][on].append(ground)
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
        ko = sorted(m[0] for m in late[year])
        if len(ko) != 32 or ko[-1] > datetime.date(year, 7, 31):
            bad.append(f"World Cup {year}: {len(ko)} matches of the knockout, the last on {ko[-1] if ko else '-'}")
        if ko and ko[0] <= last:
            bad.append(f"World Cup {year}: a knockout match on {ko[0]}, the groups end on {last}")
        if len(moved) == 1 and len(ko) == 32:
            bad += judge_round_32(year, stages, late[year], moved.pop(), codes)
        given = [(date(y, d), n) for y, d, n in awards if y == year]
        if "season intl:" in log and (len(given) != 1 or given[0][1] != 2 or not ko or given[0][0] <= ko[-1]):
            text = ", ".join(f"{n} of 2 on {d}" for d, n in given) or "none"
            bad.append(f"World Cup {year}: the awards: {text}, the final on {ko[-1] if ko else '-'}")
        for on, at in sorted(grounds[year].items()):
            if "-1" in at or (at[0] and len(set(at)) < len(at)):
                bad.append(f"World Cup {year}: {len(at)} knockout matches on {on}, at the grounds {', '.join(at)} (-1: none)")
        bad += judge_tab(log, year, {(int(s), int(d), int(c or 0)) for y, s, d, _, c, *_ in MATCH.findall(log) if int(y) == year})
        seen.append(f"{year}: groups to {last}" + (f", knockout {ko[0]} to {ko[-1]}" if ko else ""))
    for year in sorted(set(late) - set(groups)):
        bad += judge_tab(log, year, {(int(s), int(d), int(c or 0)) for y, s, d, _, c, *_ in MATCH.findall(log) if int(y) == year}, True)
        seen.append(f"{year}: only the knockout, {len(late[year])} matches")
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
    qualifier_tabs_run.SWEEP["RECOMP_SEASON_INTL_LOG"] = "1"      # the line of the awards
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
