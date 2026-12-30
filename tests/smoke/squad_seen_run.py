#!/usr/bin/env python3
"""A club above 50 players (rule option squad_size_limit, docs/specs/2026-12-14-squad-size-limit.md): what the player notices
of a player in an extra slot must be what it is for the same player in one of the 50 (faults F203 to F207, F209).

Usage:
    python3 tests/smoke/squad_seen_run.py <cm0102_recomp> <game folder> [--saves <folder>] [--keep <folder>]

The test switch RECOMP_TEST_SQUAD_SEEN (src/recomp_rt/win/squad_seen_test.c) sets each case up in a game of a club with 70
players and logs the texts of the screens. In every case the same player stands once in the 50, as the measure.
    F203  Next Match: an injured player in an extra slot is in the list of the players who miss it. The list of a run in
          which he stays in the 50 must be the same.
    F204  the news of the European registration: 5 of the 50 and 3 of the extra slots are registered, so 17 more may be
    F205  Japan and Portugal: a signing and an offer for one foreign player more than the limit are refused
    F206  the manager leaves the club: the open offer for a player in an extra slot ends
    F207  inflation on, 2015: a transfer listed player raises the transfer budget by the same sum
    F209  35 days on holiday, in which players sign: no squad number has two holders on any day; and an outfield player whose
          number is held in an extra slot gets another from 12 up, not 1
--saves keeps the two saved games (the first day, and 14 days later) and takes them from there the next time. About six
minutes, four with the saves.
"""
import os
import re
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import squad_size_run as size  # noqa: E402
import fixtures  # noqa: E402
import smoke_run  # noqa: E402

SWITCH = "RECOMP_TEST_SQUAD_SEEN"
NEWS = ["1000 click 400 133", "3000 dump {d}/news.bmp", "3500 quit"]          # the first news: the registration
BACK = ["2500 click 45 165", "5000 click 705 572"]                            # manager's menu, back from holiday: Yes
NEXT_MATCH = BACK + ["9000 click 45 165", "10500 click 148 156",              # manager's menu, Squad
                     "13500 click 445 97", "16500 dump {d}/next-match.bmp",   # Next Match
                     "17000 down 768 483", "20000 up 768 483", "21000 quit"]  # and down its list


def play(program, game, work, save, name, what, steps, loaded=False):
    last = fixtures.LOAD_STEPS[-1]
    os.environ[SWITCH] = what
    if loaded:                                            # a save made on holiday: its first screen is not the news
        fixtures.LOAD_STEPS[-1] = "wait loaded"
    try:
        log, out, _ = size.load_and_play(program, game, work, save, name, steps)
    finally:
        fixtures.LOAD_STEPS[-1] = last
        os.environ.pop(SWITCH)
    return log, out


def saves(program, game, work, folder):
    paths = [os.path.join(folder, n) for n in ("day-0.sav", "day-14.sav")]
    if all(os.path.exists(p) for p in paths):
        return paths
    os.makedirs(folder, exist_ok=True)
    _, first = size.new_game(program, game, work, "75")
    shutil.copyfile(first, paths[0])
    holiday = smoke_run.STEPS[smoke_run.STEPS.index("wait first-news") + 1:]
    holiday = [s for s in holiday if "dump" not in s and "quit" not in s] + ["600000 quit"]
    _, _, after = size.load_and_play(program, game, work, first, "holiday", holiday, days=14)
    shutil.copyfile(after, paths[1])
    return paths


def line(log, start):
    return (re.findall(r"squad seen: (" + start + r".*)", log) or ["no line"])[0]


def missing(log):
    """The players out of the next match, as the screens of the run name them."""
    return {t.strip() for screen in re.findall(r"squad seen: screen text:(.*)", log) for t in screen.split(" | ")
            if re.search(r"\b(out|doubtful) \(", t)}


def holiday(program, game, work, save, days=35):
    folder = os.path.join(work, "signings")
    os.makedirs(folder)
    shutil.copyfile(save, os.path.join(folder, "squads.sav"))
    steps = smoke_run.STEPS[smoke_run.STEPS.index("wait first-news") + 1:]
    path = os.path.join(folder, "steps.txt")
    with open(path, "w") as f:
        f.write("\n".join([s for s in steps if "dump" not in s and "quit" not in s] + ["900000 quit"]) + "\n")
    os.environ.pop("RECOMP_TEST_SQUAD_SIZE", None)
    out = os.path.join(folder, "out")
    fixtures.play(program, game, folder, "squads.sav", path, out, "classic", [], days, {SWITCH: "watch"})
    with open(os.path.join(out, "stderr.txt"), errors="replace") as f:
        return f.read()


def budget(program, game, work):
    user = os.path.join(work, "inflation", "user")
    os.makedirs(user)
    fixtures.write_settings(user, "classic", [("changing_rules", "on"), ("squad_size_limit", "75"), ("inflation", "on")])
    steps = [s for s in smoke_run.STEPS if "dump" not in s]
    steps = steps[:steps.index("wait first-news") + 1] + ["1000 quit"]
    r, _ = fixtures.run(program, game, "classic", user, smoke_run.scaled_steps("classic", work, steps),
                        {"RECOMP_START_SEASON": "2015", "RECOMP_TEST_SQUAD_SIZE": str(size.WANT), SWITCH: "budget"}, 900)
    return r.stderr


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    keep = argv[argv.index("--keep") + 1] if "--keep" in argv else None
    checks = []
    with tempfile.TemporaryDirectory(prefix="cm0102-squad-seen-") as work:
        folder = os.path.abspath(argv[argv.index("--saves") + 1]) if "--saves" in argv else os.path.join(work, "saves")
        first, later = saves(program, game, work, folder)
        outs = []
        stay, out = play(program, game, work, later, "in-the-50", "missing,stay", NEXT_MATCH, loaded=True)
        outs.append(out)
        moved, out = play(program, game, work, later, "in-an-extra-slot", "missing", NEXT_MATCH, loaded=True)
        outs.append(out)
        a, b = missing(stay), missing(moved)
        checks.append(("Next Match lists an injured player of an extra slot as it does in the 50 (F203)",
                       bool(a) and a == b and "moved into an extra slot: 1" in moved,
                       f"{len(a)} players miss it with him in the 50, {len(b)} in an extra slot, {len(a - b)} not listed"))
        news, out = play(program, game, work, first, "news", "euro,limits,first-number", NEWS)
        outs.append(out)
        m = re.search(r"squad seen: (\d+) of the 50 and (\d+) of the extra slots are registered", news)
        may = re.search(r"may register (\d+) more players", news)
        checks.append(("the news of the European registration counts the registered players of the extra slots (F204)",
                       bool(m and may) and m.group(2) == "3" and int(may.group(1)) == 25 - int(m.group(1)) - int(m.group(2)),
                       f"{m.group(1)} and {m.group(2)} registered, {may.group(1)} more may be" if m and may else "no news"))
        for nation in ("Japan", "Portugal"):
            m = re.search(nation + r": a signing.*: codes 0 0; with one more in the 50 (\w+) (\w+); in an extra slot "
                          r"(\w+) (\w+) \(the limit is (\w+)\)", news)
            checks.append((f"{nation}'s limit of foreign players counts those of the extra slots (F205)",
                           bool(m) and len(set(m.groups())) == 1, line(news, nation)))
        m = re.search(r"first number (\d+) when he signs, .* extra slot (\d+); from Auto (\d+), then (\d+)", news)
        checks.append(("the number held in an extra slot: an outfield player gets another from 12 up, not 1 (F209)",
                       bool(m) and min(int(m.group(2)), int(m.group(4))) >= 12 and m.group(1) != m.group(2) and
                       m.group(3) != m.group(4),
                       line(news, "an outfield")))
        log, _ = play(program, game, work, later, "offers", "offers", ["3000 quit"], loaded=True)
        checks.append(("the manager leaves: the open offer for a player in an extra slot ends (F206)",
                       "in the 50 1, then 0; in an extra slot 1, then 0" in log, line(log, "the manager leaves")))
        log = budget(program, game, work)
        m = re.search(r"with the listed players (-?\d+); with one of \d+ in the 50 (-?\d+), in an extra slot (-?\d+)", log)
        checks.append(("inflation on: a listed player of an extra slot raises the budget as one of the 50 does (F207)",
                       bool(m) and m.group(1) != m.group(2) == m.group(3), line(log, "budget")))
        numbers = re.findall(r"(\d+) submitted, (\d+) without, (\d+) twice", holiday(program, game, work, first))
        checks.append(("35 days with signings: no squad number has two holders (F209)",
                       len(numbers) > 1 and not any(int(n[2]) for n in numbers),
                       f"{max((int(n[2]) for n in numbers), default='no line')} at most, {len(numbers)} changes"))
        if keep:
            os.makedirs(keep, exist_ok=True)
            for out in outs:
                for f in os.listdir(out):
                    if f.endswith(".bmp"):
                        shutil.copyfile(os.path.join(out, f), os.path.join(keep, os.path.basename(os.path.dirname(out)) + "-" + f))
    ok = True
    for what, good, detail in checks:
        print(f"{'ok  ' if good else 'FAIL'} {what}{': ' + detail if detail else ''}")
        ok &= good
    print("squad seen: all ok" if ok else "squad seen: FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
