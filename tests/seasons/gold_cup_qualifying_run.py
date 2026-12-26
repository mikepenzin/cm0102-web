#!/usr/bin/env python3
"""The qualifying ties of national sides are played on their days, and the Gold Cup has their winners (F187).

Usage:
    python3 tests/seasons/gold_cup_qualifying_run.py <cm0102_recomp> <game folder> [--years 2013,2015,2019-2025] [--rules on,off]
        [--more 2] [--database <folder>] [--jobs 2] [--keep <folder>] [--old <cm0102_recomp> [--saved 200]] [--judge]

The Gold Cup qualifying of 2021 and 2023 has two rounds at one ground, four days apart. The original takes two matches at one
ground on one day for a clash and spreads them over other days. Three ties of the first round met the matches of the Gold Cup there
and were moved past them, so the second round was played in August 2021, after the Gold Cup, which was made without its winners.

Each run plays to the summer of start year + 1 + more. Rules, for every edition whose ties were made:
    - every round of ties of the Gold Cup's, Oceania's, Africa's and Asia's qualifying begins at most NEAR days from its day in
      season_club_chain_rows.c
    - the last round of a Gold Cup qualifying is over before the draw of that Gold Cup, and the winner of each of its ties is
      in the field (the log names them; an older program does not, then one side of each tie has to be there)
    - from 2021 that Gold Cup has 16 teams (less the ones of the real groups that the data cannot field), and no team has two
      places from the qualifying (C557)
    - a nation that loses in the first round of a Gold Cup qualifying does not play in the second (F189)
    - a tie home and away of the Gold Cup's qualifying is played on its days: the log of the moved matches (RECOMP_TEST_FIXTURE_HOLD=log)
      has none of them. The rounds of 2021 and 2023, at one ground, are left out (F190)
    - a leg of the March ties of the UEFA Nations League that meets another match of one of its nations is moved by LEG days at most, and
      the first leg stays before the second (F191); the same for the Gold Cup's qualifying in the year before a World Cup, whose
      qualifying has a match day beside it (F193)
    - from 2024 League C of the CONCACAF Nations League, whose places go to that first round, is over by mid October, in the
      editions after the table too (C572); only the four groups of League B play six rounds to November
With changing rules off a new career has no such qualifying: the run says "none played".
--old begins each career in another program, saves it after so many days (--saved) and plays the save on in this one.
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
for d in (HERE, os.path.join(HERE, "..", "smoke")):
    sys.path.insert(0, d)
sys.path.insert(0, os.path.join(HERE, "..", "fixtures"))
import qualifier_tabs_run  # noqa: E402
import rules_report_check as rrc  # noqa: E402

TEAMS = {2021: 16, 2023: 16, 2025: 16}      # the teams of the finals, and of every one after the table (C557)
NEAR = 4            # a FIFA day of the same window
ROWS = os.path.join(HERE, "..", "..", "src", "recomp_rt", "win", "season_club_chain_rows.c")
FILES = {"GQ": "new_goldcup_qual", "OQ": "new_ofc_qual", "AQ": "new_acn_qual", "SQ": "new_asian_qual"}
PHASE = re.compile(r"club chain: (new_(?:goldcup|ofc|acn|asian)_qual) (\d+) phase (\d+): \d+ ties of \d legs \(.*?\) (\d+)\.(\d+)\.(\d+): (.*)$", re.M)
DRAW = re.compile(r"season gold cup (\d+): the draw is on (\d+)\.(\d+)\.(\d+), after the qualifying")
PLACES = re.compile(r"season gold cup (\d+): \d+ places from the qualifying:(.*)$", re.M)
MOVED = re.compile(r"fixtures: test: a (.*?) move of CONCACAF Gold Cup Qualifying from day (\d+) of (\d+) to day (\d+) of (\d+)")
LEGS = re.compile(r"fixtures: test: clash severity \d+, priority \d+, (.*) v (.*)\n(?:.*\n){0,3}?.*fixtures: test: a (.*?) move of (?:\S+ )?UEFA Nations League "
                  r"from day (\d+) of (\d+) to day (\d+) of (\d+)")
MARCH = range(60, 100)
LEG = 4
FIELD = re.compile(r"season gold cup (\d+): \d+ teams: (.*)$", re.M)
LEAGUE = re.compile(r"stage plan of (?:\S+ )?CONCACAF Nations League ending day (\d+) of (\d+): 6 rounds")
LEAGUE_B = 4        # its groups
LATE = 290          # 17 or 18 October, days of the year from 0


def planned():
    """The first day of each phase: {(file, year, phase): date}."""
    with open(ROWS, encoding="utf-8") as f:
        text = re.sub(r'"\s*\n\s*"', "", f.read())
    out = {}
    for name, year, spec in re.findall(r'\{(GQ|OQ|AQ|SQ), (\d+), "([^"]*)"', text):
        for n, phase in enumerate(spec.split("|")):
            day, month, later = re.search(r"@(\d+)\.(\d+)(\+*)", phase).groups()
            out[FILES[name], int(year), n] = datetime.date(int(year) + len(later), int(month), int(day))
    for file in FILES.values():                 # the last row of a file holds for the editions after it too
        last = max(y for f, y, _ in out if f == file)
        rows = [(n, d) for (f, y, n), d in out.items() if (f, y) == (file, last)]
        for add in range(1, 80):
            out.update({(file, last + add, n): d.replace(year=d.year + add) for n, d in rows})
    return out


def judge(log, plan, year0, rules):
    """The faults, and the rounds looked at."""
    bad, seen, last, moved = [], [], {}, collections.Counter()
    fields = {int(y): [t[2:].strip() for t in teams.split(";") if t.strip()] for y, teams in FIELD.findall(log)}
    places = {int(y): [t.strip() for t in teams.split(";") if t.strip()] for y, teams in PLACES.findall(log)}
    draws = {int(y): datetime.date(int(a), int(m), int(d)) for y, d, m, a in DRAW.findall(log)}
    for file, year, phase, d, m, y, ties in PHASE.findall(log):
        on, want = datetime.date(int(y), int(m), int(d)), plan.get((file, int(year), int(phase)))
        seen.append(f"{file[4:]} {year} round {int(phase) + 1}: {on}")
        if want and abs((on - want).days) > NEAR:
            bad.append(f"{file} {year}, round {int(phase) + 1}: played on {on}, its day is {want}")
        if file == FILES["GQ"]:
            last[int(year)] = (int(phase), on, ties)
    phases = {(f, y): max(p for g, z, p in plan if (g, z) == (f, y)) for f, y, _ in plan}
    rounds = {(int(year), int(phase)): [t.strip().split(" v ") for t in ties.split(", ")]
              for file, year, phase, _, _, _, ties in PHASE.findall(log) if file == FILES["GQ"]}
    for (year, phase), ties in rounds.items():  # one side of each tie of the round before plays on, never both (F189)
        now = {side for tie in ties for side in tie}
        for tie in rounds.get((year, phase - 1), []):
            if len(tie) == 2 and set(tie) <= now:
                bad.append(f"{FILES['GQ']} {year}: {' and '.join(tie)} met in round {phase} and both play in round {phase + 1}")
    bad += [f"Gold Cup {y}: the first round has the real nations, not the ones of the game's Nations League" for y in re.findall(
        r"national qualifying: gold cup (\d+): the real nations beside", log)]
    for (what, day, year, to, to_year), n in sorted(collections.Counter(MOVED.findall(log)).items()):
        if int(year) not in (2021, 2023):
            was, now = (datetime.date(int(y), 1, 1) + datetime.timedelta(int(d)) for d, y in ((day, year), (to, to_year)))
            if int(year) < 2029 or int(year) % 4 != 1 or abs((now - was).days) > LEG:    # the World Cup's qualifying is beside it (F193)
                bad.append(f"Gold Cup qualifying: a {what} moves {n} matches of {was} to {now}")
    ties, far = collections.defaultdict(dict), collections.Counter()
    for home, away, what, day, year, to, to_year in LEGS.findall(log):
        if int(day) in MARCH:
            was, now = (datetime.date(int(y), 1, 1) + datetime.timedelta(int(d)) for d, y in ((day, year), (to, to_year)))
            ties[year, frozenset((home, away))][was] = now
            far[was, now] += abs((now - was).days) > LEG
            moved[int(year), (now - was).days] += 1
    bad += [f"Nations League: {n} legs of {was} are played on {now}" for (was, now), n in sorted(far.items()) if n]
    for (year, pair), days in sorted(ties.items(), key=str):
        if [days[d] for d in sorted(days)] != sorted(set(days.values())):
            bad.append(f"Nations League {year}: the legs of {' and '.join(sorted(pair))} are out of order")
    for year in sorted({y for y, _ in moved}):
        seen.append(f"Nations League, March {year}, legs moved: " + ", ".join(f"{n} by {k:+d}" for (y, k), n in sorted(moved.items()) if y == year))
    if rules == "on" or year0 >= 2024:          # without the rules the edition of the start year is played again and again
        late = collections.Counter(int(y) for d, y in LEAGUE.findall(log) if int(y) >= 2024 and int(d) > LATE)
        bad += [f"Nations League {y}: {n} groups of six rounds play to November, League B has {LEAGUE_B}: League C too"
                for y, n in sorted(late.items()) if n > LEAGUE_B]
    for finals, names in places.items():        # a save between the last ties and the draw: the log has no ties
        want = 7 if finals >= 2025 else 3 if finals in (2021, 2023) else 1
        if len(names) < want and ((FILES["GQ"], finals) in phases or (FILES["GQ"], finals - 1) in phases):
            bad.append(f"Gold Cup {finals}: {len(names)} places from the qualifying of {want}")
    for year, (phase, on, ties) in last.items():
        finals = year if year % 2 else year + 1
        if phase != phases.get((FILES["GQ"], year)) or finals not in fields:
            if finals in fields:
                bad.append(f"Gold Cup {finals}: its field was made before the last round of the qualifying")
            continue
        if finals in draws and on >= draws[finals]:
            bad.append(f"Gold Cup {finals}: drawn on {draws[finals]}, the last qualifying round is on {on}")
        ties = ties.split(", ")
        for tie in ties:
            if not any(s in fields[finals] for s in tie.strip().split(" v ")):
                bad.append(f"Gold Cup {finals}: of {tie.strip()} no side is in the field")
        teams = TEAMS.get(finals, TEAMS[2025] if finals > 2025 else 0)
        teams -= log.count(f"season gold cup {finals}: the data cannot field") if teams else 0
        if teams and len(fields[finals]) != teams:
            bad.append(f"Gold Cup {finals}: {len(fields[finals])} teams of {teams}")
        if finals in places:                    # a winner with a place of its own leaves it to a loser: count the names
            if len(places[finals]) < len(ties):
                bad.append(f"Gold Cup {finals}: {len(places[finals])} places from the qualifying, {len(ties)} ties")
            bad += [f"Gold Cup {finals}: {t} has {n} places from the qualifying"
                    for t, n in collections.Counter(places[finals]).items() if n > 1]
            bad += [f"Gold Cup {finals}: {t} qualified and is not in the field" for t in places[finals] if t not in fields[finals]]
    return bad, seen


def main(argv):
    def arg(name, default):
        return argv[argv.index(name) + 1] if name in argv else default
    if len(argv) < 3 or argv[1].startswith("--"):
        print(__doc__)
        return 2
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    keep = os.path.abspath(arg("--keep", "") or tempfile.mkdtemp(prefix="gold-cup-qualifying-"))
    years = []
    for part in arg("--years", "2013,2015,2019-2025").split(","):
        first, _, last = part.partition("-")
        years += range(int(first), int(last or first) + 1)
    runs, plan, more = [(y, r) for y in years for r in arg("--rules", "on,off").split(",")], planned(), int(arg("--more", "2"))

    def one(run):
        year, rules = run
        work = os.path.join(keep, f"{year}-{rules}")
        shutil.rmtree(work, ignore_errors=True)
        if arg("--old", ""):
            return qualifier_tabs_run.reload(program, os.path.abspath(arg("--old", "")), game, year, rules, arg("--database", None), year + 1 + more, work)
        return rrc.run(program, game, year + 1 + more, year if year != 2001 else None, arg("--database", None), ["England"], [], work, 4 * 3600,
                       {"changing_rules": rules}, {}, stop_on_box=True)[0]
    codes = {}
    os.environ["RECOMP_SEASON_NL_LOG"] = "1"
    os.environ["RECOMP_TEST_FIXTURE_HOLD"] = "log"
    qualifier_tabs_run.SAVED = int(arg("--saved", "200"))
    if "--judge" not in argv:
        with concurrent.futures.ThreadPoolExecutor(int(arg("--jobs", "2"))) as pool:
            codes = dict(zip(runs, pool.map(one, runs)))
    failed = 0
    for year, rules in runs:
        path = os.path.join(keep, f"{year}-{rules}", "stderr.txt")
        if not os.path.exists(path):
            bad, seen = ["not run"], []
        else:
            with open(path, encoding="latin-1") as f:
                bad, seen = judge(f.read(), plan, year, rules)
            if codes.get((year, rules)):
                bad.append(f"the game ended with code {codes[year, rules]}")
        failed += bool(bad)
        print(f"{'FAIL' if bad else 'ok  '}  {year}, changing rules {rules}: {'; '.join(seen) or 'none played'}")
        for b in bad:
            print("      " + b)
    print(f"gold cup qualifying: {f'{failed} of {len(runs)} runs failed' if failed else 'all ok'} {keep}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
