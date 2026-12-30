#!/usr/bin/env python3
"""The squad status of every player and the training facilities as a number (options any_squad_status and facilities_number,
src/recomp_rt/win/any_squad_status.c and facilities_number.c; docs/research/2026-12-23-squad-status-and-facilities.md).

Usage:
    python3 tests/smoke/squad_facilities_run.py <cm0102_recomp> <game folder> [--dir <fixtures folder>] [--out <folder>]
        [--jobs <games at once, 4>] [--languages [n,...]]

A check to run by hand, not a ctest, from start.sav (tests/fixtures; Test Smoke at Arsenal, 14.7.01, England's leagues only).
squad_facilities_save.mjs (node) picks the players and clubs from the save. Each part is played with both options off and on:
- players, classic mode: the Contract tab of a computer club's player with each of the seven statuses, of one whose club was
  never assessed (every contract starts with 2, First Team), of one on loan (the lender's status), of one with no club, and
  of one of your own. On, the row Squad Status shows for the seven and the loan and says what the save has; the other three
  tabs are the same picture as off.
- clubs, classic mode: General Info of six clubs, one for each text of the training facilities. On, each has its level after
  the words, as in (15/20), and nothing else of the screen changes.
- full: a player whose tab has no row left (his contract is filled in a copy of the save): on, the tab scrolls, and its last row,
  Notes, is still there at the end. In the same copy a player with a 2 has the contract of one whom the game has just created: no row.
- days: the same screens again, then two game days: the two saves are the same bytes.
--languages plays the clubs and the seven statuses with the options on in the languages of game.cfg instead (1 English to 10 Swedish;
all without a list), classic mode and widescreen: every number has room after the words, and no sentence is cut by its box.
"""
import argparse
import filecmp
import json
import os
import re
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "..", "fixtures"))
FIXTURES = os.path.join(HERE, "..", "fixtures", "fixtures.py")
SAVE_TOOL = os.path.join(HERE, "squad_facilities_save.mjs")
FULL = "status5"
CREATED = "status2"
STATUSES = [f"status{i}" for i in range(1, 8)]
PLAYERS = STATUSES + ["loan", "default", "free", "own"]
SHOWN = STATUSES + ["loan"]
CLUBS = ["top", "good", "adequate", "some", "major", "awful"]
OPTIONS = ("any_squad_status", "facilities_number")
ROWS = (112, 214, 780, 382)             # the Contract tab from the row Squad Status down, classic mode
LAST_ROW = (112, 362, 170, 379)         # the label of the tab's 12th row
VALUE = (300, 304, 782, 322)            # General Info: the words of the training ground
# In the steps, "| x y" is the widescreen position of what does not scale: the menu of Find and the list it gives
# (smoke_run.scaled_steps).
STEP = 15000                            # one player or club


def player(name, what, t):
    return [f"{t + 1000} click 45 300", f"{t + 2500} click 140 352 | 180 444", f"{t + 5500} type {name}", f"{t + 7000} press return",
            f"{t + 10000} click 180 208 | 288 277", f"{t + 12500} click 445 97", f"{t + 14500} dump {{d}}/{what}.bmp"]


def club(name, what, t):
    return [f"{t + 1000} click 45 300", f"{t + 2500} click 122 311 | 175 403", f"{t + 5000} type {name}", f"{t + 6500} press return",
            f"{t + 9500} click 180 208 | 288 277", f"{t + 12000} click 720 97", f"{t + 14500} dump {{d}}/{what}.bmp"]


def steps(picked, names):
    """The steps to each of these screens, and the time after them."""
    out = []
    for i, what in enumerate(names):
        kind, make = ("players", player) if what in PLAYERS else ("clubs", club)
        out += make(picked[kind][what]["name"], what, i * STEP)
    return out, len(names) * STEP


def play(program, game, fixtures, out, names, picked, on, days=0, save="start.sav"):
    lines, end = steps(picked, names)
    lines += [f"{end + 1000} click 360 573"] + [f"{end + 4000 + 10000 * i} click 45 120" for i in range(4)] if days else \
        [f"{end + 500} click 770 370", f"{end + 2500} dump {{d}}/end.bmp", f"{end + 3000} quit"]    # the scroll bar's arrow, if any
    path = f"{out}.steps"
    with open(path, "w") as f:
        f.write("\n".join(x.split(" |")[0] for x in lines) + "\n")
    r = subprocess.run([sys.executable, FIXTURES, "play", program, game, save, path, out, "--dir", fixtures,
                        *(x for o in OPTIONS for x in ("--set", f"{o}={'on' if on else 'off'}")),
                        *(["--days", str(days)] if days else [])], capture_output=True, text=True)
    with open(os.path.join(out, "stderr.txt"), errors="replace") as f:
        return r.returncode, f.read()


def bmp(path):
    from PIL import Image
    return Image.open(path).convert("RGB")


def same_but(a, b, box):
    """The two pictures are the same outside the box, and differ in it."""
    a, b = bmp(a), bmp(b)
    inside = a.crop(box).tobytes() != b.crop(box).tobytes()
    for im in (a, b):
        im.paste((0, 0, 0), box)
    return inside and a.tobytes() == b.tobytes()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("program")
    ap.add_argument("game")
    ap.add_argument("--dir", default=os.environ.get("FIXTURES_DIR", "/Users/max/Projects/cm0102/test-fixtures"))
    ap.add_argument("--out")
    ap.add_argument("--jobs", type=int, default=4)
    ap.add_argument("--languages", nargs="?", const=",".join(map(str, range(1, 11))))
    a = ap.parse_args()
    work = os.path.abspath(a.out or tempfile.mkdtemp(prefix="cm0102-squad-facilities-"))
    os.makedirs(work, exist_ok=True)
    program, game = os.path.abspath(a.program), os.path.abspath(a.game)
    r = subprocess.run(["node", SAVE_TOOL, os.path.join(a.dir, "start.sav")], capture_output=True, text=True, check=True)
    picked = json.loads(r.stdout)
    checks = [("the save has a player and a club of each kind", set(picked["players"]) >= set(PLAYERS) and
               set(picked["clubs"]) >= set(CLUBS), "")]
    if a.languages:
        checks += languages(program, game, a.dir, work, picked, [int(n) for n in a.languages.split(",")], a.jobs)
        return report(checks, work)

    parts = {"players-1": PLAYERS[:6], "players-2": PLAYERS[6:], "clubs": CLUBS, "days-1": STATUSES[::2] + CLUBS[:2],
             "days-2": STATUSES[1::2] + ["loan"] + CLUBS[2:4], "days-3": ["default", "free", "own"] + CLUBS[4:], "full": [CREATED, FULL]}
    full = os.path.join(work, "full.sav")
    subprocess.run(["node", SAVE_TOOL, os.path.join(a.dir, "start.sav"), "fill", full], capture_output=True, check=True)
    jobs = [(part, on) for part in parts for on in (False, True)]
    folder = lambda part, on: os.path.join(work, f"{part}-{'on' if on else 'off'}")  # noqa: E731
    with ThreadPoolExecutor(a.jobs) as ex:
        done = dict(zip(jobs, ex.map(lambda j: play(program, game, work if j[0] == "full" else a.dir, folder(*j),
                                                    parts[j[0]], picked, j[1], 2 if j[0].startswith("days") else 0,
                                                    "full.sav" if j[0] == "full" else "start.sav"), jobs)))
    checks.append(("the runs end well", not any(code for code, _ in done.values()),
                   ", ".join(f"{p} {on}: {c}" for (p, on), (c, _) in done.items() if c)))
    said = [m for part in ("players-1", "players-2")
            for m in re.findall(r"recomp: squad status (\d) of staff", done[(part, True)][1])]
    want = [str(picked["players"][what]["status"]) for part in ("players-1", "players-2") for what in parts[part] if what in SHOWN]
    checks.append(("on: the row Squad Status shows for each status and the loan, as the save has it, and for nobody else",
                   said == want, f"{' '.join(said)}, the save {' '.join(want)}"))
    levels = re.findall(r"recomp: training facilities (\d+): (.*) \(\1/20\)", done[("clubs", True)][1])
    checks.append(("on: each club has its number after the words", [int(n) for n, _ in levels] ==
                   [picked["clubs"][c]["level"] for c in CLUBS] and len({w for _, w in levels}) == 6, str(levels)))
    checks.append(("off: neither shows", not any(re.search(r"recomp: (squad status|training facilities)", log)
                                                 for (_, on), (_, log) in done.items() if not on), ""))
    picture = lambda part, on, what: os.path.join(folder(part, on), f"{what}.bmp")  # noqa: E731
    for what in PLAYERS:
        part = "players-1" if what in parts["players-1"] else "players-2"
        off, on = picture(part, False, what), picture(part, True, what)
        if what in SHOWN:
            checks.append((f"{what}: the tab has one row more, and nothing above or below the rows changes", same_but(off, on, ROWS), ""))
        else:
            checks.append((f"{what}: the tab is the same picture on and off", bmp(off).tobytes() == bmp(on).tobytes(), ""))
    first, end, notes = (bmp(p).crop(LAST_ROW).tobytes() for p in (picture("full", True, FULL), picture("full", True, "end"),
                                                                     picture("full", False, FULL)))
    checks.append(("full: a tab with no row left scrolls, and its last row, Notes, is at its end", first != notes and end == notes, ""))
    said = re.findall(r"recomp: squad status (\d) of staff", done[("full", True)][1])
    checks.append(("a player just created: his 2 is only the first one of every contract, so no row and the same picture",
                   set(said) == {FULL[-1]} and bmp(picture("full", False, CREATED)).tobytes() ==
                   bmp(picture("full", True, CREATED)).tobytes(), " ".join(said)))
    for what in CLUBS:
        checks.append((f"{what} facilities: the number stands in the row of the words, and nothing else changes",
                       same_but(picture("clubs", False, what), picture("clubs", True, what), VALUE), ""))
    for part in ("days-1", "days-2", "days-3"):
        x, y = (os.path.join(folder(part, on), "samesave.sav") for on in (False, True))
        checks.append((f"{part}: the same save on and off after two days",
                       os.path.exists(x) and os.path.exists(y) and filecmp.cmp(x, y, shallow=False), ""))
    return report(checks, work)


def languages(program, game, fixtures_dir, work, picked, wanted, at_once):
    """The texts of each language in both modes. The game keeps its language in game.cfg of the user folder."""
    import shutil

    import fixtures
    import lng_fit_run
    import smoke_run
    names = CLUBS + STATUSES
    halves = [names[:7], names[7:]]

    def run(job):
        mode, n, half = job
        out = os.path.join(work, f"{mode}-{n}-{half}")
        user = os.path.join(out, "user")
        shutil.rmtree(out, ignore_errors=True)
        os.makedirs(user)
        shutil.copy(os.path.join(fixtures_dir, "start.sav"), user)
        fixtures.write_settings(user, "classic", [])        # the first start's clicks are those of classic mode
        if not lng_fit_run.language_cfg(program, game, user, n):
            return 1, "no game.cfg"
        lines, end = steps(picked, halves[half])
        # The settings screen comes at the first start only: a second start goes to the start screen.
        load = [s for s in fixtures.LOAD_STEPS if s not in lng_fit_run.SETTINGS + [smoke_run.SETTINGS_WAIT]]
        fixtures.write_settings(user, mode, [(o, "on") for o in OPTIONS])
        r, _ = fixtures.run(program, game, mode, user, smoke_run.scaled_steps(mode, out, load + lines + [f"{end + 500} quit"]),
                            {"RECOMP_TEXT_CUT_LOG": "1"}, 600)
        with open(os.path.join(out, "stderr.txt"), "w") as f:
            f.write(r.stderr)
        err = r.stderr
        return r.returncode, err

    jobs = [(mode, n, half) for mode in ("classic", "widescreen") for n in wanted for half in (0, 1)]
    with ThreadPoolExecutor(at_once) as ex:
        done = dict(zip(jobs, ex.map(run, jobs)))
    checks = []
    for mode, n in dict.fromkeys(j[:2] for j in jobs):
        logs = [done[(mode, n, h)] for h in (0, 1)]
        err = "".join(e for _, e in logs)
        words = re.findall(r"recomp: training facilities \d+: (.*)", err)
        shown = len(re.findall(r"recomp: squad status \d of staff", err))
        # The original cuts words of its own further right (a heading "Pass", a label of the Profile tab): the options write
        # in the columns that begin at 112 to 303.
        cut = [c for c, x in re.findall(r"(text cut .* x (\d+)\.\..*)", err) if int(x) <= (490 if mode == "widescreen" else 306)]
        checks.append((f"{mode}, language {n}: six numbers and seven statuses, all with room",
                       not any(c for c, _ in logs) and len(words) == 6 and shown == 7 and not cut,
                       f"longest \"{max(words, key=len, default='')}\"{'; ' + '; '.join(cut) if cut else ''}"
                       f"{'' if len(words) == 6 and shown == 7 else f'; {len(words)} and {shown}'}"))
    return checks


def report(checks, work):
    for what, good, detail in checks:
        print(f"{'ok  ' if good else 'FAIL'} {what}{': ' + detail if detail else ''}")
    print(f"pictures, saves and logs in {work}")
    print("squad status and facilities: all ok" if all(c[1] for c in checks) else "squad status and facilities: FAILED")
    return 0 if all(c[1] for c in checks) else 1


if __name__ == "__main__":
    sys.exit(main())
