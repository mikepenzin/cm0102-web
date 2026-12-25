#!/usr/bin/env python3
"""Brazil's state championships by state (0.6.0 slice 20e, Q332; docs/research/2026-10-20-brazil-states.md).

Usage:
    python3 tests/seasons/bra_states_run.py <program> <game folder> [--only a,b] [--jobs n] [--keep folder]
    python3 tests/seasons/bra_states_run.py <program> <game folder> --old <program of a build before F178> [--keep folder]
    python3 tests/seasons/bra_states_run.py <program> <game folder> --places 2001-2025 [--databases <folder>] [--jobs n]

Runs (Brazil selected, RECOMP_BRA_STATES_LOG=1):
    2001-on   the 3.9.68 data, 2001/02 with changing rules on, to 2002/03
    2014-on   October 2014, to 2015/16
    2021-on   October 2021 (no state code in the city names: the tables of Q600), to 2022/23
    2001      the base game (changing rules off): no line of this slice (Q152)
    2014-off  the 3.9.68 data, 2014/15 with changing rules off, to 2016/17 (C543)
    load      October 2014, a save in March 2015 inside the state season, loaded and played on 60 days

A run passes when it ends with no error box, each of the 15 state objects that is made picks only clubs of its
state, no club is in two of the 15 state championships of one year (a region object that keeps its region logs its
clubs with the state "RG"), the three region objects take their state, the championships of the next calendar
year pick again (the season changed), and every championship ends the run in the edition of the Paraense (F178: in a
2001 start the new ones stayed a year behind). The row count of each line is that of the rules table: with changing rules on the
row of the edition's real season (edition 2015: 2014/15), with it off the row of the start season in every edition (Q232, C543).
With more clubs than places no club of Série A, B or C is left out for a club with no division (F184).

--old (F178, running careers): the old build plays a 2001 career and saves it in the middle of the state tables (January
2002) and in the off season (September 2002); the new build plays each on to 2004. The running season keeps its clubs, the
eight championships go to the edition of the Paraense at the change of January 2003, their match days are after that
day, and the history holds one champion a year.

--places (F184): one new game a start year, ended at its start, and a table of the clubs that get a place by their national
division and those that give one up. With --databases (the folder of the season databases) the years that have one there use it (Summer 2002, 2004 and 2006 too), the others play the 3.9.68 data; each line names its data.
"""
import collections
import concurrent.futures
import csv
import os
import re
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "..", "smoke"))
import rules_report_check as rrc  # noqa: E402

DB = "/Users/max/Projects/cm0102/test-fixtures/databases"
# name: (start year, database folder or None, last season, changing rules, days before a save or 0)
RUNS = {
    "2001-on": (2001, None, 2002, "on", 0),
    "2014-on": (2014, "October 2014", 2015, "on", 0),
    "2021-on": (2021, "October 2021", 2022, "on", 0),
    "2001": (2001, None, 2002, "off", 0),
    "2014-off": (2014, None, 2016, "off", 0),
    "load": (2014, "October 2014", 2014, "on", 250),
}
REGIONS = {"Brazilian North State Championship": "PA", "Brazilian Northeast State Championship": "CE",
           "Brazilian Central State Championship": "MT"}
PICK = re.compile(r"recomp: brazil states: (.+?) (\d{4}): (\d+) clubs of ([A-Z]{2}) \(row (-?\d+), (\d+) in the data\):(.*)")
FORM = re.compile(r"recomp: brazil states: ([a-z]{2}) (\d{4}): the real form, ")     # its clubs have no PICK line (season_bra_champ.c)
PLACES = re.compile(r"recomp: brazil states: ([A-Z]{2}): (\d+) places for (\d+) clubs: (\d+) of Serie A to C out, (\d+) of none in")
BOX = re.compile(r"message box from 0x[0-9a-f]+: (.*)")


REGION_NAMES = {"Brazilian North State Championship": "Campeonato Paraense", "Brazilian Northeast State Championship": "Campeonato Cearense",
                "Brazilian Central State Championship": "Campeonato Mato-Grossense"}


def check_rows(name, text, table, start, rules):
    """Every count against the rules table: the row of the season, or the nearest known one before it (Q248)."""
    with open(table, encoding="utf-8") as f:
        lines = f.read().split("\n")[1:]
    known = collections.defaultdict(dict)
    for r in csv.DictReader(lines, delimiter="\t", quoting=csv.QUOTE_NONE):
        if r["nation"] == "Brazil" and (r["tier"] or "").startswith("state_1") and r["clubs"].isdigit() and int(r["clubs"]):
            known[r["name"]][int(r["season"][:4])] = int(r["clubs"])
    fails = []
    for m in PICK.finditer(text):
        if m[4] == "RG":                # it kept its region: no count of a state
            continue
        championship, year, row = REGION_NAMES.get(m[1], m[1]), int(m[2]), int(m[5])
        season = max(2001, year - 1) if rules == "on" else start
        want = max(((s, n) for s, n in known[championship].items() if s <= season), default=(0, 0))[1]
        if row != want:
            fails.append(f"{name}: {championship} {year} takes the count {row}, the row of {season} has {want}")
    return fails


def check_log(name, text, base, seasons=2):
    fails = []
    boxes = BOX.findall(text)
    fails += [f"{name}: message box {b}" for b in boxes]
    picks = [(m.group(1), int(m.group(2)), int(m.group(3)), m.group(4), [c.strip() for c in m.group(7).split(";") if c.strip()])
             for m in PICK.finditer(text)]
    if base:
        if "brazil states" in text:
            fails.append(f"{name}: the base game logs this slice")
        return fails
    if not picks:
        return fails + [f"{name}: no state championship picked its clubs"]
    by_year = collections.defaultdict(dict)
    for record, year, n, state, clubs in picks:
        by_year[year][record] = (state, clubs)
        if record in REGIONS and REGIONS[record] != state and state != "RG":   # RG: the region object kept its region
            fails.append(f"{name}: {record} {year} takes {state}")
        if len(clubs) != n or len(set(clubs)) != n:
            fails.append(f"{name}: {record} {year}: {n} clubs, the list holds {len(clubs)} ({len(set(clubs))} distinct)")
    for year, objects in sorted(by_year.items()):
        seen = {}
        for record, (state, clubs) in objects.items():
            for c in clubs:
                if c in seen and seen[c] != record:
                    fails.append(f"{name}: {year}: {c} in {seen[c]} and {record}")
                seen[c] = record
        print(f"  {name}: {year}: {len(objects)} state championships, {sum(len(v[1]) for v in objects.values())} clubs")
    fails += [f"{name}: {m[1]}: {m[4]} clubs of Série A to C have no place and {m[5]} without a division have one (F184)"
              for m in PLACES.finditer(text) if int(m[4]) and int(m[5])]
    last = {}
    for record, year, *_ in picks:
        last[record] = max(year, last.get(record, 0))
    state_of = {record: state for record, _, _, state, _ in picks}
    forms = [(m[1].upper(), int(m[2])) for m in FORM.finditer(text)]
    for record, state in state_of.items():
        last[record] = max([last[record]] + [year for uf, year in forms if uf == state])
    want = last.get("Brazilian North State Championship")
    fails += [f"{name}: {record} ends in the edition {year}, the Paraense in {want}" for record, year in last.items()
              if want and year != want]
    if len(by_year) < seasons and name != "load":
        fails.append(f"{name}: the state championships picked in one year only (the season did not change)")
    return fails


def run_one(program, game, name, keep):
    year, db, last, rules, save_days = RUNS[name]
    work = os.path.join(keep, name) if keep else tempfile.mkdtemp(prefix=f"cm0102-bra-states-{name}-")
    folder = os.path.join(DB, db) if db else None
    env = {"RECOMP_BRA_STATES_LOG": "1"}
    if save_days:
        env["RECOMP_SAVE_AFTER_DAYS"] = str(save_days)
    code, _ = rrc.run(program, game, last, year, folder, ["Brazil"], [], work, 7200,
                      options_more={"changing_rules": rules}, env_more=env)
    log = open(os.path.join(work, "stderr.txt"), encoding="latin-1").read()
    if code != 0:
        return [f"{name}: the run ended with code {code} ({work})"]
    fails = check_log(name, log, rules == "off" and year == 2001)
    fails += check_rows(name, log, os.path.join(os.path.dirname(program), "seasons", "rules.tsv"), year, rules)
    if save_days:
        fails += run_load(program, game, work)
    return fails


def run_load(program, game, work):
    sys.path.insert(0, os.path.join(HERE, "..", "fixtures"))
    import fixtures
    import smoke_run
    first = os.path.join(work, "user", smoke_run.SAVE_NAME)
    if not os.path.exists(first):
        return [f"load: the first run made no save ({work})"]
    again = os.path.join(work, "again")
    user = os.path.join(again, "user")
    os.makedirs(user, exist_ok=True)
    shutil.copyfile(first, os.path.join(user, "states.sav"))
    fixtures.write_settings(user, "classic", [])
    steps = fixtures.LOAD_STEPS[:-1] + ["900000 quit"]
    table = os.path.join(os.path.dirname(os.path.abspath(program)), "seasons", "rules.tsv")
    r, _ = fixtures.run(program, game, "classic", user, smoke_run.scaled_steps("classic", again, steps),
                        {"RECOMP_SAVE_AFTER_DAYS": "60", "RECOMP_RULES_TABLE": table, "RECOMP_BRA_STATES_LOG": "1",
                         "RECOMP_SCREEN_LOG": "1"}, 2400)
    with open(os.path.join(again, "stderr.txt"), "w") as f:
        f.write(r.stderr)
    fails = [f"load: message box {b}" for b in BOX.findall(r.stderr)]
    if r.returncode != 0 or not os.path.exists(os.path.join(user, smoke_run.SAVE_NAME)):
        fails.append(f"load: the loaded game did not play on and save (code {r.returncode}, {again})")
    return fails


STATES = "Maranhense Amazonense Piauiense Acriano Potiguar Paraibano Alagoano Sergipano".split()
MOVES = re.compile(r"recomp: brazil states: Campeonato (\S+) goes from edition (\d+) to (\d+)")
ROUNDS = re.compile(r"recomp: brazil states: Campeonato (\S+) (\d{4}): (\d+) clubs, \d+ league rounds \(template \d+\), days (-?\d+) to")
HISTORY = re.compile(r"recomp: history log turn: Campeonato (\S+):(.*)")


def play_save(program, game, save, work, days, env_more):
    """Loads a save and plays it on with quick results; the log and the new save."""
    sys.path.insert(0, os.path.join(HERE, "..", "fixtures"))
    import fixtures
    import smoke_run
    user = os.path.join(work, "user")
    os.makedirs(user)
    shutil.copyfile(save, os.path.join(user, "states.sav"))
    fixtures.write_settings(user, "classic", [])
    table = os.path.join(os.path.dirname(os.path.abspath(program)), "seasons", "rules.tsv")
    r, _ = fixtures.run(program, game, "classic", user,
                        smoke_run.scaled_steps("classic", work, fixtures.LOAD_STEPS[:-1] + ["6000000 quit"]),
                        {"RECOMP_SAVE_AFTER_DAYS": str(days), "RECOMP_RULES_TABLE": table, "RECOMP_SEASON_JUMP": "2009",
                         "RECOMP_SCREEN_LOG": "1", **env_more}, 7200)
    with open(os.path.join(work, "stderr.txt"), "w") as f:
        f.write(r.stderr)
    return r.returncode, r.stderr, os.path.join(user, smoke_run.SAVE_NAME)


def judge_old(name, first, again, third):
    fails = [f"{name}: message box {b}" for t in (first, again, third) for b in BOX.findall(t)]
    had = {m[1].replace("Campeonato ", ""): int(m[3]) for m in PICK.finditer(first)}
    moves = {m[0]: (int(m[1]), int(m[2])) for m in MOVES.findall(again)}
    fails += [f"{name}: {s} goes from {moves.get(s)}, not from 2002 to 2003" for s in STATES if moves.get(s) != (2002, 2003)]
    for state, year, clubs, day in ROUNDS.findall(again):
        if state in STATES and int(year) < 2003 and int(clubs) != had.get(state):
            fails.append(f"{name}: {state} {year}: {clubs} clubs in a running season of {had.get(state)}")
        if state in STATES and int(year) >= 2003 and int(day) < 20:     # Brazil's change is on day 11
            fails.append(f"{name}: {state} {year}: the first match day is day {day}")
    rows = {s: [r.split()[0] for r in t.split(";") if r.strip()] for s, t in HISTORY.findall(third)}
    fails += [f"{name}: {s}: champions of the years {rows.get(s)}, not of 2002 and 2003" for s in STATES
              if rows.get(s) != ["2002", "2003"]]
    print(f"  {name}: {len(moves)} championships put right, {sum(len(rows.get(s, [])) for s in STATES)} champions")
    return fails


def run_old(old, program, game, keep):
    fails = []
    env = {"RECOMP_BRA_STATES_LOG": "1", "RECOMP_HISTORY_LOG": ";".join("Campeonato " + s for s in STATES)}
    for name, days, more in (("old-table", 200, 720), ("old-off", 440, 480)):
        import smoke_run
        work = os.path.join(keep, name) if keep else tempfile.mkdtemp(prefix=f"cm0102-bra-states-{name}-")
        rrc.run(old, game, 2003, None, None, ["England", "Brazil"], [], work, 7200, options_more={"changing_rules": "on"},
                env_more={**env, "RECOMP_SAVE_AFTER_DAYS": str(days)})
        logs = [open(os.path.join(work, "stderr.txt"), encoding="latin-1").read()]
        save = os.path.join(work, "user", smoke_run.SAVE_NAME)
        for part, d in (("again", more), ("third", 2)):
            if not os.path.exists(save):
                break
            code, log, save = play_save(program, game, save, os.path.join(work, part), d, env)
            logs.append(log)
        fails += judge_old(name, *logs) if len(logs) == 3 else [f"{name}: a part made no save ({work})"]
    return fails


MOVED = re.compile(r"recomp: brazil states: ([A-Z]{2}): (.+?) (gets|gives up) a place by its division \((\w+)\)")


def places_of(program, game, year, databases, keep):
    """The rows of one start year (state, clubs that get a place, clubs that give one up) and the faults."""
    start = {**rrc.OWN_DATABASES, **rrc.SEASON_DATABASES}.get(year)
    db = next((n for n in sorted(os.listdir(databases)) if start and n.startswith(start)
               and os.path.isdir(os.path.join(databases, n))), None) if databases else None
    work = os.path.join(keep or tempfile.mkdtemp(prefix="cm0102-bra-places-"), str(year))
    rrc.run(program, game, year, year, os.path.join(databases, db) if db else None, ["Brazil"], [], work, 3600,
            options_more={"changing_rules": "on"}, env_more={"RECOMP_BRA_STATES_LOG": "1"}, start_only=True)
    text = open(os.path.join(work, "stderr.txt"), encoding="cp1252", errors="replace").read()
    rows = collections.defaultdict(lambda: ([], []))
    for state, club, how, division in MOVED.findall(text):
        side = rows[state][how != "gets"]
        name = club if division == "none" else f"{club} (Série {division})"
        if name not in side:
            side.append(name)
    fails = check_log(str(year), text, False, seasons=1)
    return db or "3.9.68", rows, fails


def run_places(program, game, years, databases, jobs, keep):
    first, last = (int(y) for y in (years.split("-") * 2)[:2])
    failed = []
    with concurrent.futures.ThreadPoolExecutor(jobs) as pool:
        runs = [(y, pool.submit(places_of, program, game, y, databases, keep)) for y in range(first, last + 1)]
        for year, run in runs:
            db, rows, fails = run.result()
            failed += fails
            print(f"{year} ({db}): " + ("no change" if not rows else ""), flush=True)
            for state, (get, lose) in sorted(rows.items()):
                print(f"  {state}: in: {', '.join(get)}; out: {', '.join(lose)}", flush=True)
    return failed


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    only = rrc.arg(argv, "--only")
    names = only.split(",") if only else list(RUNS)
    jobs = int(rrc.arg(argv, "--jobs", 1))
    keep = os.path.abspath(rrc.arg(argv, "--keep")) if "--keep" in argv else None
    failed = []
    if "--old" in argv:
        failed, names = run_old(os.path.abspath(rrc.arg(argv, "--old")), program, game, keep), []
    if "--places" in argv:
        names = []
        failed = run_places(program, game, rrc.arg(argv, "--places"), rrc.arg(argv, "--databases"), jobs, keep)
    with concurrent.futures.ThreadPoolExecutor(jobs) as pool:
        for f in [pool.submit(run_one, program, game, n, keep) for n in names]:
            failed += f.result()
    for text in failed:
        print("FAIL  " + text)
    print("PASS" if not failed else f"FAILED: {len(failed)}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
