#!/usr/bin/env python3
"""The Schedule tab of every qualifying competition of national sides against the matches, over years (F177).

Usage:
    python3 tests/seasons/qualifier_tabs_run.py <cm0102_recomp> <game folder> [--years 2001-2025] [--rules on,off] [--more 2]
        [--database <folder>] [--jobs 2] [--keep <folder>] [--reload] [--old <cm0102_recomp>] [--judge] [--all]

Each run starts a career in a year and plays that season and --more seasons after it (9 for two World Cups ahead), with
RECOMP_SCREEN_SWEEP=qualifiers (screen_sweep.c): the days on which the matches of each competition had a result are noted, and on
three days a month, and on each turn after a draw or a new stage, the list of the Schedule tab is compared with them and with the
matches that are made. The table has a line for each edition of each competition: the checks, the match days, and
    lost    match days that were played and are not in the tab
    never   days of the tab that are over and had no match
    ahead   match days that are made and are not in the tab
    empty   days of the tab before the last match that is made, without a match
A competition with no draw and no match has no days there ("has not been scheduled yet"), so none is counted; one that has days and
never plays them is a fault, also when it has no match at all.
The list is asked for with the steps of the tab, and it must be the same as without them.
"ok" is none of the four at every check, and no round that the tab gave days for and that never came. "before the draw" counts the days that the tab gave for a stage with no match yet, and
those of them on which that round then had one: the game chooses the day when it draws.
--reload also saves each career after 200 days and plays the save on in a new program. --old saves with another program (a career
from before the fix). --judge reads the logs of an earlier run in --keep. --all prints every edition, not only the sums and faults.
A season takes about 3 minutes of one processor."""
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

LINE = re.compile(r"recomp: screen sweep: qualifiers (\S+) (\S+) \((.*)\) edition (-?\d+) drawn (\d+) stage (-?\d+) rows (-?\d+) days (\d+): "
                  r"lost (\d+) never (\d+) ahead (\d+) empty (\d+)(.*)$")
PLAN = re.compile(r"recomp: screen sweep: planned (\S+) edition (-?\d+) stage (-?\d+)(?: round (-?\d+))?: (\d+) match days made, (\d+) planned, (\d+) right, (\d+) wrong, up to (\d+) days(?: \|.*)?$")
WHAT = ("lost", "never", "ahead", "empty")
SWEEP = {"RECOMP_SCREEN_SWEEP": "qualifiers"}
SAVED = 200         # days before the save of --reload


def start(program, game, year, rules, database, last, work, env):
    shutil.rmtree(work, ignore_errors=True)
    return rrc.run(program, game, last, year if year != 2001 else None, database, ["England"], [], work, 4 * 3600,
                   {"changing_rules": rules}, env, stop_on_box=True)[0]


def reload(program, old, game, year, rules, database, last, work):
    import fixtures
    import smoke_run
    code = start(old or program, game, year, rules, database, last, work, {**SWEEP, "RECOMP_SAVE_AFTER_DAYS": str(SAVED)})
    save = os.path.join(work, "user", smoke_run.SAVE_NAME)
    if not os.path.exists(save):
        return f"no save ({code})"
    user = os.path.join(work, "again")
    os.makedirs(user)
    shutil.copyfile(save, os.path.join(user, "states.sav"))
    fixtures.write_settings(user, "classic", [])
    steps = smoke_run.scaled_steps("classic", work, fixtures.LOAD_STEPS[:-1] + ["14000000 quit"])
    env = {**SWEEP, "RECOMP_SAVE_AFTER_DAYS": "500", "RECOMP_SEASON_JUMP": str(last + 5), "RECOMP_RULES_TABLE": rrc.rules_table(program, game)}
    r, _ = fixtures.run(program, game, "classic", user, steps, env, 4 * 3600)
    with open(os.path.join(work, "stderr.txt"), "w", encoding="latin-1", errors="replace") as f:
        f.write(r.stderr)
    return r.returncode


def one(kind, program, old, game, year, rules, database, more, keep):
    work = os.path.join(keep, f"{year}-{rules}-{kind}")
    last = year + more
    code = reload(program, old, game, year, rules, database, last, work) if kind == "reload" else start(
        program, game, year, rules, database, last, work, SWEEP)
    with open(os.path.join(work, "code.txt"), "w") as f:
        f.write(str(code))
    for d in ("user", "again", "home"):
        shutil.rmtree(os.path.join(work, d), ignore_errors=True)


def judge(work, everything):
    with open(os.path.join(work, "code.txt")) as f:
        code = f.read().strip()
    with open(os.path.join(work, "stderr.txt"), encoding="latin-1") as f:
        lines = f.read().splitlines()
    bad = [] if code == "0" else [f"code {code}"]
    bad += [line for line in lines if "message box" in line or "qualifiers: no result" in line or "qualifiers: other days" in line]
    editions, plans = collections.OrderedDict(), collections.defaultdict(lambda: [0, 0, 0])
    for line in lines:
        m = LINE.match(line)
        if m:
            editions.setdefault((m[2], m[3], int(m[4])), []).append(m)
        p = PLAN.match(line)
        if p:
            plans[p[1], int(p[2])][0] += int(p[6])
            plans[p[1], int(p[2])][1] += int(p[7])
            # The play-offs of a European Championship are a semi-final and a final or ties of two legs: the places that the hosts
            # did not use decide it when the groups end (Euro 2032), so days of the other form may never come.
            if p[5] == "0" and not (p[1] == "euro_champ_qual" and p[4] not in (None, "0")):
                plans[p[1], int(p[2])][2] += int(p[6])
    faults = days = checks = 0
    for (file, name, edition), found in editions.items():
        wrong = [m for m in found if any(int(m[i]) for i in range(9, 13))]
        checks += len(found)
        days += max(int(m[8]) for m in found)
        planned, right, none = plans[file, edition]
        text = (f"  {'FAULT' if wrong or none else 'ok   '} {file} {edition} ({name}): {found[0][1]} to {found[-1][1]}, {len(found)} checks, "
                f"{max(int(m[8]) for m in found)} match days" + (f"; before the draw {right} of {planned} days right" if planned else ""))
        if none:
            text += f", {none} days of rounds that never came"
        faults += bool(wrong or none)
        if wrong:
            text += "".join(f", {what} {max(int(m[9 + i]) for m in found)}" for i, what in enumerate(WHAT) if any(int(m[9 + i]) for m in found))
            text += f"\n        first on {wrong[0][1]}, stage:days from then{wrong[0][13][:300]}"
        if wrong or none or everything:
            print(text)
    if not editions:
        bad.append("no qualifying competition was checked")
    return bad, faults, len(editions), checks, days, sum(p[0] for p in plans.values()), sum(p[1] for p in plans.values())


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2

    def arg(name, default):
        return argv[argv.index(name) + 1] if name in argv else default
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    keep = os.path.abspath(arg("--keep", "") or tempfile.mkdtemp(prefix="cm0102-qualifiers-"))
    os.makedirs(keep, exist_ok=True)
    years = []
    for part in arg("--years", "2001-2025").split(","):
        first, _, last = part.partition("-")
        years += range(int(first), int(last or first) + 1)
    kind = "reload" if "--reload" in argv or "--old" in argv else "start"
    runs = [(y, r) for y in years for r in arg("--rules", "on,off").split(",")]
    if "--judge" not in argv:
        old = arg("--old", "")
        with concurrent.futures.ThreadPoolExecutor(int(arg("--jobs", "2"))) as pool:
            list(pool.map(lambda x: one(kind, program, old and os.path.abspath(old), game, *x, arg("--database", "") or None,
                                        int(arg("--more", "2")), keep), runs))
    failed = 0
    for year, rules in runs:
        work = os.path.join(keep, f"{year}-{rules}-{kind}")
        if not os.path.exists(os.path.join(work, "code.txt")):
            print(f"FAIL  {year}, changing rules {rules}: not run")
            failed += 1
            continue
        bad, faults, editions, checks, days, planned, right = judge(work, "--all" in argv)
        failed += bool(bad or faults)
        print(f"{'FAIL' if bad or faults else 'ok  '}  {year}, changing rules {rules}: {editions} editions, {faults} with a fault, {checks} checks, "
              f"{days} match days; before the draw {right} of {planned} days right", flush=True)
        for b in bad:
            print("     ", b)
    print("qualifier tabs:", f"{failed} of {len(runs)} runs failed" if failed else "all ok", keep)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
