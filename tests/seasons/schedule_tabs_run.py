#!/usr/bin/env python3
"""The Schedule tab of every competition in the middle of a season (F162, docs/faults/faults.tsv).

Usage:
    python3 tests/seasons/schedule_tabs_run.py <cm0102_recomp> <game folder> [--years 2001,2008,2010,2022,2023,2025] [--rules on,off]
        [--nations all] [--jobs 2] [--keep <folder>] [--pictures] [--judge]

From 12 November to 24 December 2026 the Schedule tab of every league said "The competition has not been scheduled yet.": a
guard for the Friendly competition took a league for a cup without rounds. No check looked at what the tab shows.

Each run starts a game and plays to October and to February (RECOMP_SCREEN_SWEEP=schedules, screen_sweep.c). There it opens
the Schedule tab of every competition and presses the first and the last date on the screen. The pass rules:
    - the program ends with code 0 after the two passes, with no message box
    - every competition whose draw is made has dates on the tab and not the text, but Friendly, which makes no schedule: it has
      the text and no dates
    - every stage with matches to come has a match day within 3 days of a date on the tab (C468: a cup whose stages the season code
      plays had the dates of the format of 2001/02). A stage with one match says nothing (a moved match), nor two semi-finals that
      were both moved by one or two whole weeks.
      In a season game every match day of a national team qualifying competition must be a date of its tab (F177).
      KNOWN has the open faults
    - the last match to come is at most PAST days after the last date of the tab (C468: a league that splits had the dates
      of its first phase only)
    - every competition but Friendly has a list of match dates on every day from the start on, for the scout duty, which reads it without a test (0x7aec41, 0x7f7118)
    - ALWAYS, leagues with and without a split and cups, has dates in both passes (with --nations all)
    - DRAWN, a competition whose real first rounds come soon after the start, has its draw and its dates in both passes (F182: the
      South American World Cup qualifying of a start of 2023 was drawn in January 2024, without the rounds of September to November)
    - some dates open the results and some the fixtures (0x497dd0); a date with no match of the competition opens nothing
    - on every turn of the game each competition is asked for its match dates (Comp::build_match_date_list 0x48d500, as the tab
      and the scout duty ask), and the globals, the clubs, the competitions, their tables and their stages stay as they were
      (F169: the question made the Veikkausliiga play its matches after the split a second time; C534: it moved the day on
      which the South American World Cup qualifying is made, in a start of 2010)
--judge reads the logs of an earlier run in --keep and plays nothing. --pictures keeps a picture of each tab there.
A run with all nations takes about 40 minutes. RECOMP_GUARD=1 in the environment sets the browser's address limits.
"""
import concurrent.futures
import os
import re
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "..", "smoke"))
import rules_report_check as rrc  # noqa: E402

TAB = re.compile(r"recomp: screen sweep: schedule (\S+) (\S+) \((.*)\): (not scheduled|dates), drawn (\d+), list (yes|no) (-?\d+), "
                 r"(\d+) on the screen, pressed (\d+) (\d+), stages (\d+), far (\d+), past (\d+)$")
NO_SCHEDULE = {"friendly"}
PAST = 21          # days: a last match put back for a clash or the weather
KNOWN = {}         # {file: fault}: far dates of an open fault: printed, not failed
KNOWN |= {(f"new_{s}_state_championship", "01.02.2002"): "F178" for s in (       # in this one season
    "maranhense", "amazonense", "piauiense", "acriano", "potiguar", "paraibano", "alagoano", "sergipano")}
ALWAYS = ("eng_prm", "ita_ser_a", "ger_first", "bra_nat_first", "bel_first", "sco_prm", "eng_cc_cup", "ita_cup", "european_cup")
DRAWN = {2023: ("wc_south_american_league",)}
NO_LIST = re.compile(r"recomp: screen sweep: no list of match dates for a scout on (\S+): (\S+)$")
CHANGES = re.compile(r"recomp: screen sweep: asking for the match dates on (\S+) changes (.*?) (\+\S+) of (.*): (-?\d+) to (-?\d+)$")
ASKED = re.compile(r"recomp: screen sweep: (\d+) competitions asked for their match dates on (\S+), \d+ parts compared$")
DONE = re.compile(r"recomp: screen sweep: (\d+) schedule tabs drawn on (\S+)$")


def one(program, game, year, rules, nations, keep, pictures):
    work = os.path.join(keep, f"{year}-{rules}")
    shutil.rmtree(work, ignore_errors=True)
    env = {"RECOMP_SCREEN_SWEEP": "schedules"}
    if pictures:
        env["RECOMP_SCREEN_SWEEP_DUMP"] = work + "-pictures"
        os.makedirs(work + "-pictures", exist_ok=True)
    code, _ = rrc.run(program, game, year, year if year != 2001 else None, None, nations, [], work, 5400,
                      {"changing_rules": rules}, env, stop_on_box=True)
    with open(os.path.join(work, "code.txt"), "w") as f:
        f.write(str(code))


def judge(work, everything, year):
    """The findings of one run and a line that sums it up."""
    with open(os.path.join(work, "code.txt")) as f:
        code = f.read().strip()
    with open(os.path.join(work, "stderr.txt"), encoding="latin-1") as f:
        lines = f.read().splitlines()
    bad = [] if code == "0" else [f"code {code}"]
    bad += [line for line in lines if "message box" in line]
    bad += [f"{m[1]} {m[2]}: no list of match dates for a scout" for m in map(NO_LIST.match, lines) if m and m[2] not in NO_SCHEDULE]
    changed = {}
    for m in filter(None, map(CHANGES.match, lines)):
        changed.setdefault((m[4], m[2], m[3]), []).append(m)
    bad += [f"{m[0][1]} {name}: asking for the match dates changes {what} {at}, {m[0][5]} to {m[0][6]} ({len(m)} lines)"
            for (name, what, at), m in changed.items()]
    if not any(int(m[1]) > 0 for m in map(ASKED.match, lines) if m):
        bad.append("no competition was asked for its match dates")
    passes = [m.groups() for m in map(DONE.match, lines) if m]
    if len(passes) != 2:
        bad.append(f"{len(passes)} passes, not 2")
    tabs = [m.groups() for m in map(TAB.match, lines) if m]
    for count, day in passes:
        here = [t for t in tabs if t[0] == day]
        if len(here) != int(count):
            bad.append(f"{day}: {len(here)} lines for {count} tabs")
        dated = set()
        for _, file, name, text, drawn, there, n, shown, _, _, _, far, past in here:
            if file in NO_SCHEDULE:
                if text == "dates" or shown != "0":
                    bad.append(f"{day} {file} ({name}): {shown} dates of a competition that makes no schedule")
            elif drawn != "0" and (text != "dates" or shown == "0" or there == "no"):
                bad.append(f"{day} {file} ({name}): no dates ({text}, list {there} {n}, {shown} on the screen)")
            elif far != "0" and (file in KNOWN or (file, day) in KNOWN):
                print(f"known {day} {file} ({name}): {far} stages far from every date of the tab, {KNOWN.get(file) or KNOWN[file, day]}")
            elif far != "0":
                bad.append(f"{day} {file} ({name}): {far} stages with matches to come have no match day near a date of the tab")
            elif int(past) > PAST:
                bad.append(f"{day} {file} ({name}): the last match to come is {past} days after the last date of the tab")
            elif text == "dates":
                dated.add(file)
        bad += [f"{day} {file}: not among the tabs with dates" for file in ALWAYS if everything and file not in dated]
        bad += [f"{day} {file}: not drawn, no dates" for file in DRAWN.get(year, ()) if file not in dated]
        opened = {v for t in here for v in t[8:10]}
        bad += [f"{day}: no date opens the {what}" for v, what in (("2", "results"), ("3", "fixtures")) if v not in opened]
    return bad, f"{len(tabs)} tabs, {sum(t[3] == 'dates' for t in tabs)} with dates, on {' and '.join(d for _, d in passes)}"


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2

    def arg(name, default):
        return argv[argv.index(name) + 1] if name in argv else default
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    keep = os.path.abspath(arg("--keep", "") or tempfile.mkdtemp(prefix="cm0102-schedules-"))
    os.makedirs(keep, exist_ok=True)
    runs = [(int(y), r) for y in arg("--years", "2001,2008,2010,2022,2023,2025").split(",") for r in arg("--rules", "on,off").split(",")]
    nations = arg("--nations", "all").split(",")
    if "--judge" not in argv:
        with concurrent.futures.ThreadPoolExecutor(int(arg("--jobs", "2"))) as pool:
            list(pool.map(lambda x: one(program, game, *x, nations, keep, "--pictures" in argv), runs))
    failed = 0
    for year, rules in runs:
        bad, line = judge(os.path.join(keep, f"{year}-{rules}"), nations == ["all"], year)
        failed += bool(bad)
        print(f"{'FAIL' if bad else 'ok  '} {year}, changing rules {rules}: {line}")
        for b in bad:
            print("     ", b)
    print("schedule tabs:", f"{failed} of {len(runs)} runs failed" if failed else "all ok", keep)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
