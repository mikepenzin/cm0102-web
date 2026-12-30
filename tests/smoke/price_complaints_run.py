#!/usr/bin/env python3
"""No price complaints (option no_price_complaints, src/recomp_rt/win/price_complaints.c): an unsettled player of a
human's club gets upset about an asking price far above his value in the original, and not with the option on.

Usage:
    python3 tests/smoke/price_complaints_run.py <cm0102_recomp> <game folder> [--dir <fixtures folder>] [--out folder]

A check to run by hand, not a ctest (node reads and writes the saves: price_complaints_save.mjs). Four games from
start.sav (tests/fixtures, classic mode; Test Smoke at Arsenal, 14.7.01), three at a time, about two minutes. The players
are made unsettled in the save (contract +0x44 at -100): the original asks a content player nothing. The holiday has "Reject all
offers below asking price" on: without it the game puts every price back to the value at the start (0x84ae1d).
- squad off, squad on: Arsenal's players at ten times their value, three of them upset about it already, 21 days on
  holiday. Off, players get upset (flag 8 of contract +0x40); on, nobody, the three stop, and the other complaints stay.
- screen off, screen on: Igors Stepanovs, valued at 1.3M, gets the asking price 10M on Set Transfer Status; on 7.8.01 his
  Transfer tab has the line "Thinks the clubs valuation of him is unrealistic" off, and not on.
docs/research/2026-12-23-asking-price.md.
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
FIXTURES = os.path.join(HERE, "..", "fixtures", "fixtures.py")
SAVE_TOOL = os.path.join(HERE, "price_complaints_save.mjs")
VALUATION = 8                    # the flag of contract +0x40 for the asking price (0x5d10d6)
LOOKED_AT_DAILY = 0x128e         # a player of this reputation is looked at every day (0x5ce47b)
STEPANOVS = 7872
UPSET = (1981, 5409, 7418)       # Henry, Keown, Vieira: fit, so the game looks at them (0x5cfa85 passes over the injured)

HOLIDAY = ["wait popup", "1000 click 150 427", "wait screen:0x6b2d80",
           "1000 click 300 328",                                 # Reject all offers below asking price
           "2000 click 705 572"]                                 # Yes
SQUAD = ["2500 click 45 165"] + HOLIDAY + ["1000000 quit"]
SCREEN = [
    "1000 click 45 300", "2500 click 140 352", "6000 type Stepanovs", "8000 press return", "11500 click 180 208",
    "14500 click 722 14", "16000 click 700 59",                  # Action, Set Transfer Status
    "18500 click 632 200", "20000 click 550 367",                # Asking Price: 10M
    "22000 dump {d}/price.bmp", "22500 click 704 573",           # Set
    "25000 click 45 165"] + HOLIDAY + [
    "wait day:4.8.01 600000", "500 click 45 165", "2000 click 705 572",                      # back from holiday
    "4500 click 45 300", "6000 click 140 352", "9500 type Stepanovs", "11500 press return", "15000 click 180 208",
    "17500 click 582 97", "20000 dump {d}/transfer.bmp", "20500 quit"]


def read(save):
    r = subprocess.run(["node", SAVE_TOOL, "read", save, "Arsenal"], capture_output=True, text=True, check=True)
    return {p["row"]: p for p in map(json.loads, r.stdout.splitlines())}


def future_lines(path):
    """The lines of Future on the Transfer tab: rows of yellow letters, 18 pixels apart from y 280."""
    from PIL import Image
    img = Image.open(path).convert("RGB")
    yellow = lambda p: p[0] > 200 and p[1] > 200 and p[2] < 90  # noqa: E731
    return sum(any(yellow(img.getpixel((x, y))) for x in range(268, 600) for y in range(round(275 + 18.3 * k), round(286 + 18.3 * k)))
               for k in range(5))


def play(job):
    program, game, work, fixtures, kind, on = job
    folder = os.path.join(work, f"{kind}-{'on' if on else 'off'}")
    os.makedirs(folder, exist_ok=True)
    start = os.path.join(fixtures, "start.sav")
    if kind == "squad":
        changes = {row: {"happiness": -100, "price": p["price"] * 10, **({"clubGrievances": VALUATION} if row in UPSET else {})}
                   for row, p in read(start).items() if p["reputation"] >= LOOKED_AT_DAILY}
    else:
        changes = {STEPANOVS: {"happiness": -100}}
    with open(os.path.join(folder, "changes.json"), "w") as f:
        json.dump(changes, f)
    subprocess.run(["node", SAVE_TOOL, "write", start, os.path.join(folder, "unsettled.sav"), f.name], check=True)
    with open(os.path.join(folder, "steps"), "w") as f:
        f.write("\n".join(SQUAD if kind == "squad" else SCREEN) + "\n")
    r = subprocess.run([sys.executable, FIXTURES, "play", program, game, "unsettled.sav", f.name, folder, "--dir", folder,
                        "--set", f"no_price_complaints={'on' if on else 'off'}", *(["--days", "21"] if kind == "squad" else [])],
                       capture_output=True, text=True)
    return r.returncode, folder


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("program")
    ap.add_argument("game")
    ap.add_argument("--dir", default=os.environ.get("FIXTURES_DIR", "/Users/max/Projects/cm0102/test-fixtures"))
    ap.add_argument("--out")
    a = ap.parse_args()
    work = os.path.abspath(a.out or tempfile.mkdtemp(prefix="cm0102-price-complaints-"))
    jobs = [(os.path.abspath(a.program), os.path.abspath(a.game), work, a.dir, kind, on)
            for kind in ("screen", "squad") for on in (False, True)]
    with ThreadPoolExecutor(3) as ex:
        screen_off, screen_on, squad_off, squad_on = ex.map(play, jobs)
    checks = [("the four runs end well", not any(r[0] for r in (screen_off, screen_on, squad_off, squad_on)), "")]
    off, on = (read(os.path.join(r[1], "samesave.sav")) for r in (squad_off, squad_on))
    upset = {k: [p["name"] for p in s.values() if p["clubGrievances"] & VALUATION] for k, s in (("off", off), ("on", on))}
    checks += [
        ("squad off: players get upset about ten times their value", len(set(upset["off"])) >= 6, f"{len(upset['off'])}"),
        ("squad on: nobody is upset about it, nor the three who were", not upset["on"], ", ".join(upset["on"])),
        ("squad on: the prices stay as set", sum(p["price"] >= 20000000 for p in on.values()) >= 10, ""),
        ("squad on: the other complaints stay", any(p["grievances"] for p in on.values()), ""),
    ]
    lines = [future_lines(os.path.join(r[1], "transfer.bmp")) for r in (screen_off, screen_on)]
    checks.append(("screen: his Transfer tab has the line about the valuation off, and not on", lines[0] == lines[1] + 1,
                   f"{lines[0]} and {lines[1]} lines"))
    for what, good, detail in checks:
        print(f"{'ok  ' if good else 'FAIL'} {what}{': ' + detail if detail else ''}")
    print(f"pictures, saves and logs in {work}")
    return 0 if all(c[1] for c in checks) else 1


if __name__ == "__main__":
    sys.exit(main())
