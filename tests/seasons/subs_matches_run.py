#!/usr/bin/env python3
"""The substitutes and the bench that the matches of finals and of the MLS allow (F216, F217).

Usage:
    python3 tests/seasons/subs_matches_run.py <cm0102_recomp> <game folder> [--database <folder>] [--only <name>,...]
        [--jobs 2] [--keep <folder>] [--judge]

test_season_subs.c checks the lookup; this check plays, because some classes of the original write a fixture's counts themselves:
the finals of the A-League (0x4124e0) and of the two French cups (0x5bb100) have fixed numbers, and the MLS packs them when it makes
its league (0x9086e0). Each run is a career with changing rules on and RECOMP_MATCH_SUBS_LOG=1 (season_kind_subs.c), a line for each
match with the named and the used substitutes that it allows. The runs, start season and last season, and what they expect are RUNS.
--judge reads the logs of an earlier run in --keep and plays nothing. A season takes 3 to 6 minutes.
"""
import collections
import concurrent.futures
import os
import re
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
for d in (HERE, os.path.join(HERE, "..", "smoke"), os.path.join(HERE, "..", "fixtures")):
    sys.path.insert(0, d)
import rules_report_check as rrc  # noqa: E402

LINE = re.compile(r"recomp: match subs: (\S+) round (-?\d+) allows (\d+) and (\d+):")
FINAL, LEAGUE = "final", "league"      # round 150, round 0; the A-League's finals are every round but 0
# name: (first season, last season, nations, {(file, part): the (named, used) of its matches, in the order of the seasons})
RUNS = {
    "france-2006": (2006, 2007, ["England", "France"], {
        ("fra_cup", FINAL): [(5, 3), (7, 3)], ("fra_lge_cup", FINAL): [(7, 3), (7, 3)]}),
    "france-2018": (2018, 2020, ["England", "France"], {
        ("fra_cup", FINAL): [(7, 3), (9, 5), (9, 5)], ("fra_lge_cup", FINAL): [(7, 3), (9, 5)]}),
    "australia-usa-2010": (2010, 2011, ["England", "Australia", "United States"], {
        ("aus_nsl", FINAL): [(5, 3)], ("aus_nsl", LEAGUE): [(4, 3)], ("usa_mls", LEAGUE): [(5, 3)]}),
    "australia-usa-2020": (2020, 2021, ["England", "Australia", "United States"], {
        ("aus_nsl", FINAL): [(7, 5)], ("aus_nsl", LEAGUE): [(7, 5)], ("usa_mls", LEAGUE): [(9, 5)]}),
}


def play(program, game, database, name, work):
    first, last, nations, _ = RUNS[name]
    shutil.rmtree(work, ignore_errors=True)
    code = rrc.run(program, game, last, first, database, nations, [], work, 4 * 3600, {"changing_rules": "on"},
                   {"RECOMP_MATCH_SUBS_LOG": "1", "RECOMP_SEASON_SUBS_LOG": "1"}, stop_on_box=True)[0]
    with open(os.path.join(work, "code.txt"), "w") as f:
        f.write(str(code))
    for d in ("user", "home"):
        shutil.rmtree(os.path.join(work, d), ignore_errors=True)


def judge(name, work):
    path = os.path.join(work, "code.txt")
    if not os.path.exists(path):
        return ["not run"]
    with open(path) as f:
        code = f.read().strip()
    bad = [] if code == "0" else [f"the career ended with code {code}"]
    seen = collections.defaultdict(list)
    with open(os.path.join(work, "stderr.txt"), encoding="latin-1") as f:
        for line in f:
            if "message box" in line:
                bad.append(line.strip())
            m = LINE.match(line)
            if m:
                part = LEAGUE if m[2] == "0" else FINAL if m[2] == "150" or m[1] == "aus_nsl" else ""
                seen[m[1], part].append((int(m[3]), int(m[4])))
    for (file, part), want in RUNS[name][3].items():
        got = seen[file, part]
        # One final a season is compared one by one; a league and the A-League's finals have one count in all their matches.
        right = got == want if len(want) > 1 or file.startswith("fra_") else bool(got) and set(got) == set(want)
        text = ", ".join(f"{n} x {a} named {b} used" for (a, b), n in collections.Counter(got).items()) or "no match"
        print(f"  {'ok  ' if right else 'FAIL'} {file} {part}: {text}")
        if not right:
            bad.append(f"{file} {part}: {got[:4]}, want {want}")
    return bad


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2

    def arg(name, default):
        return argv[argv.index(name) + 1] if name in argv else default
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    keep = os.path.abspath(arg("--keep", "") or tempfile.mkdtemp(prefix="cm0102-subs-"))
    os.makedirs(keep, exist_ok=True)
    names = [n for n in arg("--only", ",".join(RUNS)).split(",") if n]
    if "--judge" not in argv:
        with concurrent.futures.ThreadPoolExecutor(int(arg("--jobs", "2"))) as pool:
            list(pool.map(lambda n: play(program, game, arg("--database", "") or None, n, os.path.join(keep, n)), names))
    failed = 0
    for name in names:
        print(name)
        bad = judge(name, os.path.join(keep, name))
        failed += bool(bad)
        for b in bad:
            print("      ", b)
    print("substitutes in matches:", f"{failed} of {len(names)} runs failed" if failed else "all ok", keep)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
