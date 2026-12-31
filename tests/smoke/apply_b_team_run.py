#!/usr/bin/env python3
"""Apply for Job at a club that has no manager while its B team has one (fault F211, group apply_b_team of
src/recomp_rt/win/original_faults.c): the button, the application, its news, the offer and the new job.

Usage:
    python3 tests/smoke/apply_b_team_run.py <cm0102_recomp> <game folder> <out folder> [--save <spain.sav>]
        [--cases a,b,...]

It makes its own test game (England and Spain, Test Smoke at Arsenal, 14.7.01; about 40 seconds), or takes one that an
earlier run left as <out>/spain.sav (--save). apply_b_team_save.mjs (node) then moves Real Oviedo's manager to Real
Oviedo B, as in the report: the club has no manager, its B team has one. The cases, at the same time:

- apply: Find, Club, "Oviedo", Real Oviedo: Apply for Job, Yes; a week's holiday; back, and each news item answered
  until Real Oviedo's offer of 23.7.01 is accepted. The save of the end must have the application's news (0x1773) in
  news.dat, Test Smoke as Real Oviedo's manager and the B team's manager as he was.
- keep: the same state with RECOMP_ORIGINAL_FAULTS=keep:apply_b_team: no button (the original).
- b-team: the page of Real Oviedo B, in the same state: no button.
- b-team-empty: the page of Real Oviedo B in the test game as made (the club has a manager, its B team none): no button,
  as in the original (0x544820 refuses every B team, 0x544879).
- managed: the page of Real Oviedo in the test game as made: no button.

A case "no button" clicks where the button is and gives the question "Apply for the ... job ?" (0x6b1a80) 6 seconds to
come. A picture of each club page is left in <out>/<case>.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "fixtures"))
import fixtures  # noqa: E402
import smoke_run  # noqa: E402

CLUB, B_TEAM = "Real Oviedo C.F.", "Real Oviedo C.F. B"
APPLY_SCREEN = "0x6b1a80"               # "Apply for the ... job ?"
CLUB_SCREEN = "0x454900"
WAIT_TIMED_OUT = 3                      # the exit code of a wait step that ran out (waits.c)


def make_steps():
    """The smoke steps with Spain on Select League(s) too; Select Start Season; Arsenal one row lower."""
    steps = [s for s in smoke_run.STEPS if "dump" not in s]
    steps = steps[:steps.index("wait first-news") + 1]
    i = steps.index("wait leagues")
    steps[i + 1:i + 2] = ["1500 click 768 450",                    # the list's scroll bar: the last page
                          "2500 click 390 429",                    # Spain: SELECTED
                          "4000 click 705 572"]                    # Next
    k = steps.index("wait typing")
    steps[k:k + 1] = ["wait screen:0x81e8d0", "2000 click 705 572", "wait typing"]   # Select Start Season: Next
    j = steps.index("wait screen:0x822260")
    steps[j + 1] = "1000 click 155 188"                            # Select Team: Arsenal
    return steps + ["600000 quit"]


def club_page(row):
    """Find, Club, "Oviedo": the list is Oviedo, Oviedo B, Univ. Oviedo. Then a click where Apply for Job is."""
    return ["1000 click 45 300", "2500 click 122 311", "5000 type Oviedo", "7000 press return",
            "9500 dump {d}/1-find.bmp", f"10000 click 180 {208 + 21 * row}", f"wait screen:{CLUB_SCREEN} 30000",
            "1500 dump {d}/2-club.bmp", "2000 click 722 14"]


def apply_steps():
    steps = club_page(0) + [
        f"wait screen:{APPLY_SCREEN} 6000",
        "1000 dump {d}/3-question.bmp",
        "1500 click 705 572",               # Yes
        f"wait screen:{CLUB_SCREEN} 30000",
        "1500 click 45 165", "wait popup", "1000 click 150 427",   # Go on Holiday
        "wait screen:0x6b2d80", "1000 click 705 572",              # Yes
        "wait day:21.7.01 300000",
        "500 click 45 165", "2500 click 705 572",                  # Return from holiday ? Yes
    ]
    # Continue Game shows the next unread item or plays on. An item with a question stops it: Respond, then "a backup for
    # the first team" and Set for a player who seeks assurances, Yes for the rest, the offer of the job too.
    t = 5000
    for _ in range(45):
        steps += [f"{t} click 45 120", f"{t + 1300} click 172 230", f"{t + 2300} click 350 344", f"{t + 2600} click 705 572"]
        t += 3600
    return steps + [f"{t} quit"]


def tool(*args):
    r = subprocess.run(["node", os.path.join(HERE, "apply_b_team_save.mjs"), *args], capture_output=True, text=True)
    if r.returncode:
        sys.exit(f"FAIL: apply_b_team_save.mjs {args[0]}: {r.stderr[-800:]}")
    return json.loads(r.stdout) if r.stdout else None


def play(program, game, save, out, steps, env):
    """One run: its exit code; its pictures, log and save go to out."""
    shutil.rmtree(out, ignore_errors=True)
    os.makedirs(out)
    with tempfile.TemporaryDirectory(prefix="cm0102-apply-") as work:
        user = os.path.join(work, "user")
        os.makedirs(user)
        fixtures.write_settings(user, "classic", [("changing_rules", "off")])
        if save:
            shutil.copyfile(save, os.path.join(user, "start.sav"))
            steps = fixtures.LOAD_STEPS + steps
        r, took = fixtures.run(program, game, "classic", user, smoke_run.scaled_steps("classic", out, steps),
                               dict(env, RECOMP_SCREEN_LOG="1"), 900)
        with open(os.path.join(out, "stderr.txt"), "w") as f:
            f.write(r.stderr)
        made = os.path.join(user, smoke_run.SAVE_NAME)
        if os.path.exists(made):
            shutil.copyfile(made, os.path.join(out, smoke_run.SAVE_NAME))
    return r.returncode, took


def question_came(out):
    with open(os.path.join(out, "stderr.txt")) as f:
        return f"screen {APPLY_SCREEN}" in f.read()


def check_no_button(out, code):
    if not os.path.exists(os.path.join(out, "2-club.bmp")):
        return f"the club's page did not come (code {code})"
    if question_came(out):
        return "the button shows"
    return None if code == WAIT_TIMED_OUT else f"exit code {code}, not {WAIT_TIMED_OUT}"


def check_apply(out, code, before):
    if not question_came(out):
        return f"no Apply for Job on the club's page (code {code})"
    save = os.path.join(out, smoke_run.SAVE_NAME)
    if code or not os.path.exists(save):
        return f"no saved game at the end (code {code})"
    after = tool("read", save, CLUB, B_TEAM)
    human = after["humans"][0]
    wrong = []
    if after["applications"] != [CLUB]:
        wrong.append("no news that the club has the application")
    if after[CLUB] != human["id"] or human["club"] != CLUB:
        wrong.append(f"the club's manager is {after[CLUB]}, the player ({human['id']}) is at {human['club']}")
    if after[B_TEAM] is None or after[B_TEAM] != before[B_TEAM]:
        wrong.append(f"the B team's manager was {before[B_TEAM]} and is {after[B_TEAM]}")
    return "; ".join(wrong) or None


def main():
    args, opts = [], {}
    argv = iter(sys.argv[1:])
    for a in argv:
        if a in ("--save", "--cases"):
            opts[a] = next(argv)
        else:
            args.append(a)
    if len(args) != 3:
        sys.exit(__doc__)
    program, game, out = (os.path.abspath(a) for a in args)
    os.makedirs(out, exist_ok=True)
    made = os.path.join(out, "spain.sav")
    if "--save" in opts:
        if os.path.abspath(opts["--save"]) != made:
            shutil.copyfile(opts["--save"], made)
    else:
        code, took = play(program, game, None, os.path.join(out, "make"), make_steps(), {"RECOMP_SAVE_AFTER_DAYS": "0"})
        save = os.path.join(out, "make", smoke_run.SAVE_NAME)
        if code or not os.path.exists(save):
            sys.exit(f"FAIL: the test game was not made (code {code}); {out}/make/stderr.txt")
        shutil.copyfile(save, made)
        print(f"the test game: {took:.0f} s")
    state = os.path.join(out, "b-manager.sav")
    tool("write", made, state, CLUB, B_TEAM)
    before = tool("read", state, CLUB, B_TEAM)
    if before[CLUB] is not None or before[B_TEAM] is None:
        sys.exit(f"FAIL: the state is not the report's: {before}")

    no_button = [f"wait screen:{APPLY_SCREEN} 6000", "500 quit"]
    cases = {
        "apply": (state, apply_steps(), {"RECOMP_SAVE_AFTER_DAYS": "10"}),
        "keep": (state, club_page(0) + no_button, {"RECOMP_ORIGINAL_FAULTS": "keep:apply_b_team"}),
        "b-team": (state, club_page(1) + no_button, {}),
        "b-team-empty": (made, club_page(1) + no_button, {}),
        "managed": (made, club_page(0) + no_button, {}),
    }
    names = opts["--cases"].split(",") if "--cases" in opts else list(cases)

    def one(name):
        save, steps, env = cases[name]
        folder = os.path.join(out, name)
        code, took = play(program, game, save, folder, steps, env)
        why = check_apply(folder, code, before) if name == "apply" else check_no_button(folder, code)
        print(f"{'FAIL' if why else 'ok'}: {name} ({took:.0f} s){': ' + why if why else ''}", flush=True)
        return why

    with ThreadPoolExecutor(3) as pool:
        failed = sum(1 for why in pool.map(one, names) if why)
    print("FAIL" if failed else "PASS")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
