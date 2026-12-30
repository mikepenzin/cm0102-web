#!/usr/bin/env python3
"""No bids for players on loan (option no_bids_on_loan, src/recomp_rt/win/loan_bids.c;
docs/research/2026-12-30-no-bids-on-loan.md): no club may bid for a player who is out on loan.

Usage:
    python3 tests/smoke/no_bids_on_loan_run.py <cm0102_recomp> <game folder> [--dir <fixtures folder>] [--out folder]

A check to run by hand, not a ctest (node reads and writes the saves: no_bids_on_loan_save.mjs). Seven games from start.sav
(tests/fixtures, classic mode; Test Smoke at Arsenal, 14.7.01), three at a time, a few minutes. Danny Webber of Man Utd is on
loan at Watford then.
- buy off, buy on: his profile, Action, Approach To Buy, Offer, Yes. Off, the bid is made; on, "Bid for Webber cancelled ...
  currently on loan to Watford" and no bid.
- over on: his loan ends on 16.7.01 (written into the save); from 18.7.01 the same steps make the bid.
- free on: his contract ends on 1.12.01. Approach To Buy is refused all the same; Approach To Sign is offered and
  the contract is offered.
- open on: a bid made with the option off is saved, and the save loaded with it on: the bid goes on (the club answers it).
- world off, world on: every player on loan is on the transfer list and every other one's contract ends on 1.12.01, 28 days on
  holiday. Off, computer clubs bid for some of them; on, for none, and still offer contracts to those whose contract ends. The save made with it on then loads with it off.
"""
import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
FIXTURES = os.path.join(HERE, "..", "fixtures", "fixtures.py")
SAVE_TOOL = os.path.join(HERE, "no_bids_on_loan_save.mjs")
WEBBER = 3178
DAYS = 28
OFFER = re.compile(r"new offer for player (\d+), on loan (\d), by (.+?), human (\d): fee (-?\d+), loan (\d), by contract (\d)")
REFUSED = f"recomp: no bid for player {WEBBER}, he is on loan"


def profile(at):
    return [f"{at} click 45 300", f"{at + 1500} click 140 352", f"{at + 5000} type Webber", f"{at + 7000} press return",
            f"{at + 10000} click 180 208", f"{at + 13000} click 720 14", f"{at + 14500} dump {{d}}/menu.bmp"]


def buy(at):
    """From the open Action menu: Approach To Buy, Offer, Yes."""
    return [f"{at} click 705 59", f"{at + 3000} dump {{d}}/buy.bmp", f"{at + 3500} click 704 573", f"{at + 6500} click 704 573",
            f"{at + 9500} dump {{d}}/after.bmp"]


HOLIDAY = ["2500 click 45 165", "wait popup", "1000 click 150 427", "wait screen:0x6b2d80", "2000 click 705 572"]
BUY = profile(1000) + buy(16500) + ["27000 quit"]
OVER = HOLIDAY + ["wait day:18.7.01 600000", "500 click 45 165", "2000 click 705 572"]       # and back from the holiday
FREE = profile(1000) + ["16500 click 705 59", "19500 dump {d}/buy.bmp", "20000 click 350 573"] + [
    "23000 click 720 14", "24500 dump {d}/menu2.bmp", "25000 click 705 80", "28500 dump {d}/sign.bmp",
    "29000 click 380 237", "31000 click 704 573", "34500 click 704 573", "37500 click 704 573",       # rotation, Set, Offer, Yes
    "41000 dump {d}/signed.bmp", "41500 quit"]


def tool(*args):
    return subprocess.run(["node", SAVE_TOOL, *args], capture_output=True, text=True, check=True).stdout


def loans(save):
    return [json.loads(line) for line in tool("loans", save).splitlines()]


def play(a, work, name, save, steps, on, days=0):
    """One game: its exit code, its log and its folder."""
    out = os.path.join(work, name)
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, "steps"), "w") as f:
        f.write("\n".join(steps) + "\n")
    r = subprocess.run([sys.executable, FIXTURES, "play", a.program, a.game, os.path.basename(save), f.name, out, "--dir",
                        os.path.dirname(save), "--set", f"no_bids_on_loan={'on' if on else 'off'}",
                        *(["--days", str(days)] if days else [])],
                       env=dict(os.environ, RECOMP_TRANSFER_LOG="1"), capture_output=True, text=True)
    path = os.path.join(out, "stderr.txt")
    log = open(path, errors="replace").read() if os.path.exists(path) else ""
    return {"code": r.returncode, "log": log, "out": out,
            "offers": [dict(zip(("player", "on_loan", "by", "human", "fee", "loan", "contract"), m.groups())) for m in OFFER.finditer(log)]}


def changed(a, work, name, changes):
    """start.sav with changes, in a folder of its own."""
    folder = os.path.join(work, "saves", name)
    os.makedirs(folder, exist_ok=True)
    with open(os.path.join(folder, "changes.json"), "w") as f:
        json.dump(changes, f)
    save = os.path.join(folder, "start.sav")
    tool("write", os.path.join(a.dir, "start.sav"), save, f.name)
    return save


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("program", type=os.path.abspath)
    ap.add_argument("game", type=os.path.abspath)
    ap.add_argument("--dir", type=os.path.abspath, default=os.environ.get("FIXTURES_DIR", "/Users/max/Projects/cm0102/test-fixtures"))
    ap.add_argument("--out")
    a = ap.parse_args()
    work = os.path.abspath(a.out or tempfile.mkdtemp(prefix="cm0102-no-bids-on-loan-"))
    start = os.path.join(a.dir, "start.sav")
    day = lambda y, m, d: {"year": y, "month": m, "day": d}  # noqa: E731
    listed = changed(a, work, "listed", {p["row"]: {"contract": {"listed": True, **({"end": day(2001, 12, 1)} if k % 2 else {})}}
                                         for k, p in enumerate(loans(start))})
    over = changed(a, work, "over", {WEBBER: {"loan": {"end": day(2001, 7, 16)}}})
    free = changed(a, work, "free", {WEBBER: {"contract": {"end": day(2001, 12, 1)}}})
    away = HOLIDAY + ["1000000 quit"]
    jobs = {"world-off": (listed, away, False, DAYS), "world-on": (listed, away, True, DAYS),
            "buy-off": (start, BUY, False), "buy-on": (start, BUY, True),
            "over-on": (over, OVER + profile(5000) + buy(20500) + ["31000 quit"], True), "free-on": (free, FREE, True),
            "bid-made": (start, BUY[:-1] + ["28000 click 45 120", "1000000 quit"], False, 1)}
    with ThreadPoolExecutor(3) as pool:
        r = dict(zip(jobs, pool.map(lambda n: play(a, work, n, *jobs[n]), jobs)))
        second = {"open-on": (os.path.join(r["bid-made"]["out"], "samesave.sav"), HOLIDAY + ["1000000 quit"], True, 14),
                  "back-off": (os.path.join(r["world-on"]["out"], "samesave.sav"), HOLIDAY + ["1000000 quit"], False, 3)}
        r.update(zip(second, pool.map(lambda n: play(a, work, n, *second[n]), second)))
    mine = {n: [o for o in x["offers"] if o["human"] == "1" and int(o["player"]) == WEBBER] for n, x in r.items()}
    bids = {n: [o for o in x["offers"] if o["human"] == "0" and o["on_loan"] == "1" and o["loan"] == "0" and o["contract"] == "0"]
            for n, x in r.items()}
    free_moves = [o for o in r["world-on"]["offers"] if o["human"] == "0" and o["on_loan"] == "1" and o["contract"] == "1"]
    print(json.dumps({"mine": mine, "bids": {n: len(b) for n, b in bids.items()}}, indent=1))
    ok = True
    for what, good, detail in [
        ("every game ends well", not any(x["code"] for x in r.values()), str({n: x["code"] for n, x in r.items()})),
        ("buy off: the bid for the player on loan is made (the original)", len(mine["buy-off"]) == 1 and REFUSED not in r["buy-off"]["log"], ""),
        ("buy on: the game says he is on loan, and there is no bid", not mine["buy-on"] and REFUSED in r["buy-on"]["log"], ""),
        ("over on: the loan over, the bid is made", len(mine["over-on"]) == 1 and mine["over-on"][0]["on_loan"] == "0", ""),
        ("free on: his contract ending, a bid is still refused", REFUSED in r["free-on"]["log"], ""),
        ("free on: and a contract for its end can be offered", [o["contract"] for o in mine["free-on"]] == ["1"], ""),
        ("open on: the club answers the bid from before", f"respond: a human's offer for player {WEBBER}, on loan" in r["open-on"]["log"], ""),
        ("world off: computer clubs bid for players on loan (the original)", len(bids["world-off"]) > 0, f"{len(bids['world-off'])} bids"),
        ("world on: none does", not bids["world-on"], f"{len(bids['world-on'])} bids"),
        ("world on: contracts for the end of a contract are offered all the same", len(free_moves) > 0, f"{len(free_moves)} offers"),
        ("a save made with the option on goes on with it off", r["back-off"]["code"] == 0, ""),
    ]:
        print(f"{'ok  ' if good else 'FAIL'} {what}{': ' + detail if detail else ''}")
        ok &= bool(good)
    print(f"pictures, saves and logs in {work}")
    print("no bids on loan: all ok" if ok else "no bids on loan: FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
