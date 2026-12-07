#!/usr/bin/env python3
"""Country protection in the UEFA qualifying and play-off rounds (0.7.4 slice 33, issue 68, decision L12).

Usage:
    python3 tests/seasons/uefa_protect_run.py <cm0102_recomp> <game folder> [--only <name>,...] [--jobs n]
        [--keep <folder>] [--control]

Each run starts a game with England and plays to a save RECOMP_SAVE_AFTER_DAYS days after the start (the end of
August: every qualifying and play-off round of the season is drawn), with RECOMP_UEFA_TIES=1, so that
src/recomp_rt/win/season_uefa_protect_game.c logs every tie of each qualifying and play-off round of the Champions
League, the UEFA Cup or Europa League and the Conference League after its draw (the Intertoto Cup keeps its
draws). A side that is the winner of a tie still to play counts as each club of that tie. The runs (start season,
database, changing rules):
    2001on   2001/02, the base data, changing rules on (a season game of the original's formats: the UEFA Cup
             qualifying round, three Champions League qualifying rounds)
    2005     September 2005 (the UEFA Cup qualifying rounds of 2004/05 to 2008/09)
    2010     September 2010 ODB (the access list: Champions League paths, the Europa League play-off round)
    2018     October 2018 (the preliminary rounds)
    2022     October 2022 (the Conference League)
    2025     December 2025
    base     2001/02, the base data, changing rules off: the base game keeps the original's draws (L3); the run
             only logs them, and its clashes are reported, not failed
The checks: each season run ends with code 0 and no message box, logs at least one qualifying round, and no tie
holds two clubs of one nation. --control plays the season runs with RECOMP_UEFA_PROTECT=off (the original's draws)
and fails when they show no clash: the proof that the check finds them.
"""
import concurrent.futures
import os
import re
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import rules_report_check as rrc  # noqa: E402
import uefa_formats_run as ufr  # noqa: E402

DB = rrc.DATABASES
DAYS = "70"
TIE = re.compile(r"recomp: uefa: protect tie: (.+?) (\d+)/\d+ code (\d+) tie (\d+): (.*) \[(.*?)\] v (.*) \[(.*?)\] "
                 r"(ok|CLASH)$", re.M)
RUNS = {
    "2001on": (2001, None, True),
    "2005": (2005, "September 2005", False),
    "2010": (2010, "September 2010", False),
    "2018": (2018, "October 2018", False),
    "2022": (2022, "October 2022", False),
    "2025": (2025, "December 2025", False),
    "base": (2001, None, False),
}


def database(prefix):
    if not prefix:
        return None
    for d in sorted(os.listdir(DB)):
        if d.startswith(prefix):
            return os.path.join(DB, d)
    raise SystemExit(f"no database {prefix!r} in {DB}")


def play(name, program, game, work, control):
    year, db, changing = RUNS[name]
    env = {"RECOMP_UEFA_TIES": "1", "RECOMP_SAVE_AFTER_DAYS": DAYS}
    if control:
        env["RECOMP_UEFA_PROTECT"] = "off"
    options = {"changing_rules": "on"} if changing else None
    code, _ = rrc.run(program, game, year, year if year != 2001 else None, database(db), ["England"], [], work,
                      3600, options, env)
    found, log = ufr.boxes(work)
    ties = TIE.findall(log)
    clashes = [t for t in ties if t[8] == "CLASH"]
    rounds = {(t[0], t[1], t[2]) for t in ties}
    repairs = re.findall(r"recomp: uefa: country protection: .*", log)
    print(f"{name}: {len(rounds)} rounds, {len(ties)} ties, {len(clashes)} with two clubs of one nation, "
          f"{len(repairs)} rounds repaired (code {code}, {work})")
    for r in repairs[:12]:
        print(f"  {r}")
    for c in clashes[:12]:
        print(f"  clash: {c[0]} {c[1]} code {c[2]} tie {c[3]}: {c[4]} [{c[5]}] v {c[6]} [{c[7]}]")
    fails = []
    if name == "base" or control:
        return fails, len(clashes)
    if code != 0:
        fails.append(f"{name}: the run ended with code {code}")
    fails += [f"{name}: message box {b}" for b in found]
    if not rounds:
        fails.append(f"{name}: no qualifying round logged")
    fails += [f"{name}: {c[0]} {c[1]} code {c[2]} tie {c[3]}: {c[4]} v {c[6]}, both of nation "
              f"{set(c[5].split('/')) & set(c[7].split('/'))}" for c in clashes]
    return fails, len(clashes)


def main():
    args = sys.argv[1:]
    if len(args) < 2:
        raise SystemExit(__doc__)
    program, game = args[0], args[1]
    only = list(RUNS)
    jobs, keep, control = 1, None, "--control" in args
    if "--only" in args:
        only = args[args.index("--only") + 1].split(",")
    if "--jobs" in args:
        jobs = int(args[args.index("--jobs") + 1])
    if "--keep" in args:
        keep = args[args.index("--keep") + 1]
    if control:
        only = [n for n in only if n != "base"]
    root = keep or tempfile.mkdtemp(prefix="cm0102-uefa-protect-")
    with concurrent.futures.ThreadPoolExecutor(max_workers=jobs) as pool:
        futures = {n: pool.submit(play, n, program, game, os.path.join(root, n + ("-control" if control else "")),
                                  control) for n in only}
        results = {n: f.result() for n, f in futures.items()}
    fails = [x for n in only for x in results[n][0]]
    total = sum(results[n][1] for n in only if n != "base")
    if control:
        print(f"control: {total} ties with two clubs of one nation in the original's draws of the season runs")
        print("uefa_protect_run control:", "PASS" if total else "FAIL (no clash found: the check proves nothing)")
        return 0 if total else 1
    for f in fails:
        print("FAIL", f)
    print("uefa_protect_run:", "FAIL" if fails else "PASS")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
