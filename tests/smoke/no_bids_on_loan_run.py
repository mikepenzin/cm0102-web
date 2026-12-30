#!/usr/bin/env python3
"""No bids for players on loan (option no_bids_on_loan, src/recomp_rt/win/loan_bids.c;
docs/research/2026-12-30-no-bids-on-loan.md): no club may bid for a player who is out on loan.

Usage:
    python3 tests/smoke/no_bids_on_loan_run.py <cm0102_recomp> <game folder> [--dir <fixtures folder>] [--out folder]
        [--online] [--years]

A check to run by hand, not a ctest (node reads and writes the saves: no_bids_on_loan_save.mjs). Games from start.sav (tests/fixtures,
classic mode; Test Smoke at Arsenal, 14.7.01), three at a time, about seven minutes. Danny Webber of Man Utd is on
loan at Watford then.
- buy off, buy on: his profile, Action, Approach To Buy, Offer, Yes. Off, the bid is made; on, "Bid for Webber cancelled ...
  currently on loan to Watford" and no bid.
- over on: his loan ends on 16.7.01 (written into the save); from 18.7.01 the same steps make the bid.
- free on: his contract ends on 1.12.01. Approach To Buy is refused all the same; Approach To Sign is offered and
  the contract is offered.
- clause on: he is transfer listed with a release fee of £500,000. Approach To Buy is refused all the same.
- deal on: Phil Jevons of Grimsby is on loan at Hull, and transfer listed. A bid made with the option off is accepted, a
  contract agreed and the deal confirmed with it on: he joins Arsenal from his loan.
- raise on: a lower bid for him. Grimsby ask for more, and Respond opens the bid, which can be raised with it on.
- recall on: Steven Sidwell of Arsenal, on loan at Beveren and transfer listed, made a star with a low release fee in the
  save, is recalled; clubs bid for him after it. stays on: he is not recalled, and none does.
- open on: a bid made with the option off is saved, and the save loaded with it on: the bid goes on (the club answers it).
- world off, world on: every player on loan is on the transfer list, every other one's contract ends on 1.12.01 and one in
  three has a release fee; 28 days on holiday. Off, computer clubs bid for some of them; on, for none, and still offer
  contracts to those whose contract ends. The save made with it on then loads with it off.
--online: two network games on this computer, one after the other (tests/smoke/network_run.py), about four minutes each. The
guest does the steps of buy: refused with the option on at the host and off at the guest, made the other way round.
--years: Lilian Laslandes of Sunderland, on loan at Bastia to 2005, whose contract is of 5.9.01: two years later it is not
protected any more, and Approach To Sign offers to buy him out of it. Refused with the option on; switched off in the Options
box, the contract opens. About eleven minutes.
"""
import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
FIXTURES = os.path.join(HERE, "..", "fixtures", "fixtures.py")
SAVE_TOOL = os.path.join(HERE, "no_bids_on_loan_save.mjs")
WEBBER, JEVONS, SIDWELL, LASLANDES = 3178, 5350, 6601, 7334      # their rows in start.sav
CONTINUE = "click 45 120"
DAYS = 28
OFFER = re.compile(r"new offer for player (\d+), on loan (\d), by (.+?), human (\d): fee (-?\d+), loan (\d), by contract (\d)")
REFUSED = f"recomp: no bid for player {WEBBER}, he is on loan"


def profile(at, name="Webber"):
    return [f"{at} click 45 300", f"{at + 1500} click 140 352", f"{at + 5000} type {name}", f"{at + 7000} press return",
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

# A bid for Jevons, saved a day later; the news then: Barcelona's bid for Henry (Respond, Reject, Yes), and Grimsby's answer.
MORE = "1000000 quit"
JEVONS_BID = profile(1000, "Jevons") + ["16500 click 705 59"]
MAKE = ["26000 click 704 573", "29000 click 704 573", f"33000 {CONTINUE}", MORE]
LOWER = [f"{19500 + 400 * i} click 495 240" for i in range(5)]             # - on the fee: £525K for £650K
ANSWER = [f"1000 {CONTINUE}", f"9000 {CONTINUE}", "17000 click 172 230", "20000 click 502 573", "23000 click 704 573",
          f"27000 {CONTINUE}", f"35000 {CONTINUE}", f"43000 {CONTINUE}"]
RAISE = ANSWER + ["50000 click 172 230", "53000 dump {d}/raise.bmp", "53500 click 704 573", "57000 click 704 573",  # Respond, Offer, Yes
                  f"61000 {CONTINUE}", f"67000 {CONTINUE}", "73000 dump {d}/answer.bmp", "74000 quit"]
DEAL = ANSWER + [f"50000 {CONTINUE}", "57000 click 172 230", "61000 click 380 237", "63000 click 704 573",         # Offer Contract, his role
                 "66500 click 704 573", "69500 click 704 573",                                                     # Offer, Yes
                 *[f"{73000 + 6000 * i} {CONTINUE}" for i in range(5)], "103500 click 172 230", "107000 click 704 573",  # Confirm, Yes
                 *[f"{111000 + 7000 * i} {CONTINUE}" for i in range(4)], "139000 dump {d}/news.bmp", "139500 quit"]
RECALL = profile(1000, "Sidwell") + ["16500 click 703 101", "19500 click 704 573", "22500 dump {d}/recall.bmp",     # Recall From Loan, Yes
                                     "23000 click 445 573", "26000 " + CONTINUE, "34000 " + CONTINUE, "42000 click 45 165"] + HOLIDAY[1:] + [MORE]
YEARS = HOLIDAY + ["wait day:12.9.03 1800000", "500 click 45 165", "2000 click 705 572"] + profile(5000, "Laslandes") + [
    "20500 click 705 80", "24000 dump {d}/on.bmp", "24500 click 445 573",                                          # Approach To Sign, Back
    "28000 click 45 344", "30000 click 175 417", "33000 click 375 155", "34500 click 721 440", "35500 click 721 440",
    "37000 click 443 297", "38500 dump {d}/box.bmp", "39000 click 444 524"] + profile(42000, "Laslandes") + [           # No loan bids: Off
    "57500 click 705 80", "61000 dump {d}/off.bmp", "62000 quit"]


def tool(*args):
    return subprocess.run(["node", SAVE_TOOL, *args], capture_output=True, text=True, check=True).stdout


def loans(save):
    return [json.loads(line) for line in tool("loans", save).splitlines()]


def play(a, work, name, save, steps, on, days=0, more=()):
    """One game: its exit code, its log and its folder."""
    out = os.path.join(work, name)
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, "steps"), "w") as f:
        f.write("\n".join(steps) + "\n")
    r = subprocess.run([sys.executable, FIXTURES, "play", a.program, a.game, os.path.basename(save), f.name, out, "--dir",
                        os.path.dirname(save), "--set", f"no_bids_on_loan={'on' if on else 'off'}",
                        *[x for option in more for x in ("--set", option)],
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


def online(a, work, host_on):
    """A network game of two: the guest goes to buy Webber. The exit codes, the host's log and the folder."""
    import dropin_run as dr
    import network_run as nr
    out = os.path.join(work, "online-host-on" if host_on else "online-guest-on")
    os.makedirs(out, exist_ok=True)
    guest = nr.START + [
        "3500 click 612 243", "wait screen:0x81f8d0", f"3500 type {nr.lan_address()}", "6000 click 705 572", "7500 click 705 572",
        "12000 click 560 246", "12500 type Join", "14000 click 560 310", "14500 type Two", "16000 click 560 246",   # his names
        "20000 click 705 572", "24500 click 705 572", "29000 click 155 187", "33500 click 722 14", "38000 click 705 572",
        "45000 click 705 572",                                                                                     # Finish
        "126000 click 45 300", "129000 click 140 352", "135000 type Webber", "137500 press return", "144000 click 180 208",
        "150000 click 720 14", "153500 click 700 59", "160000 dump {d}/buy.bmp", "160500 click 704 573", "166000 click 704 573",
        "172000 dump {d}/after.bmp", "173000 quit"]
    procs = []
    with tempfile.TemporaryDirectory(prefix="cm0102-no-bids-online-") as users:
        def start(name, steps, on):
            procs.append(nr.start(a.program, a.game, users, name, dr.scaled(steps, 1), out, 1, {"RECOMP_TRANSFER_LOG": "1"}, online=False,
                                  settings=[f"no_bids_on_loan = {'on' if on else 'off'}"]))
            return procs[-1][0]
        log = os.path.join(out, "host-stderr.txt")
        try:
            host = start("host", dr.host_steps(110000)[:-1] + ["110000 quit"], host_on)
            if nr.wait_for(log, f"screen {dr.STATUS_BUILD}", host, 300):
                start("join", guest, not host_on).wait(timeout=400)
                host.wait(timeout=300)
        except subprocess.TimeoutExpired:
            time.sleep(1)
        finally:
            for p, err in procs:
                if p.poll() is None:
                    p.kill()
                    p.wait()
                err.close()
        return [p.returncode for p, _ in procs], open(log, errors="replace").read(), out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("program", type=os.path.abspath)
    ap.add_argument("game", type=os.path.abspath)
    ap.add_argument("--dir", type=os.path.abspath, default=os.environ.get("FIXTURES_DIR", "/Users/max/Projects/cm0102/test-fixtures"))
    ap.add_argument("--out")
    ap.add_argument("--online", action="store_true")
    ap.add_argument("--years", action="store_true")
    a = ap.parse_args()
    work = os.path.abspath(a.out or tempfile.mkdtemp(prefix="cm0102-no-bids-on-loan-"))
    start = os.path.join(a.dir, "start.sav")
    day = lambda y, m, d: {"year": y, "month": m, "day": d}  # noqa: E731
    listed = changed(a, work, "listed", {p["row"]: {"contract": {"listed": True, **({"end": day(2001, 12, 1)} if k % 2 else {}),
                                                                 **({"minFee": True, "fee": 100000} if k % 3 == 0 else {})}}
                                         for k, p in enumerate(loans(start))})
    over = changed(a, work, "over", {WEBBER: {"loan": {"end": day(2001, 7, 16)}}})
    free = changed(a, work, "free", {WEBBER: {"contract": {"end": day(2001, 12, 1)}}})
    clause = changed(a, work, "clause", {WEBBER: {"contract": {"listed": True, "minFee": True, "fee": 500000}}})
    jevons = changed(a, work, "jevons", {JEVONS: {"contract": {"listed": True}}})
    sidwell = changed(a, work, "sidwell", {SIDWELL: {"contract": {"listed": True, "minFee": True, "fee": 1500000},
                                                     "player": {"ca": 175, "pa": 185},
                                                     "more": {"homeRep": 8500, "currentRep": 8500, "worldRep": 8000, "value": 6000000}}})
    fee = ("board_allows_any_fee=on",)                                      # no word of the board about the bid
    away = HOLIDAY + ["1000000 quit"]
    jobs = {"world-off": (listed, away, False, DAYS), "world-on": (listed, away, True, DAYS),
            "deal-bid": (jevons, JEVONS_BID + MAKE, False, 1, fee), "raise-bid": (jevons, JEVONS_BID + LOWER + MAKE, False, 1, fee),
            "recall-on": (sidwell, RECALL, True, DAYS + 7), "stays-on": (sidwell, away, True, DAYS + 7), "clause-on": (clause, BUY, True),
            "buy-off": (start, BUY, False), "buy-on": (start, BUY, True),
            "over-on": (over, OVER + profile(5000) + buy(20500) + ["31000 quit"], True), "free-on": (free, FREE, True),
            "bid-made": (start, BUY[:-1] + ["28000 click 45 120", "1000000 quit"], False, 1)}
    with ThreadPoolExecutor(3) as pool:
        r = dict(zip(jobs, pool.map(lambda n: play(a, work, n, *jobs[n]), jobs)))
        saved = lambda n: os.path.join(r[n]["out"], "samesave.sav")  # noqa: E731
        second = {"deal-on": (saved("deal-bid"), DEAL, True, 0, fee), "raise-on": (saved("raise-bid"), RAISE, True, 0, fee),
                  "open-on": (saved("bid-made"), HOLIDAY + ["1000000 quit"], True, 14),
                  "back-off": (saved("world-on"), HOLIDAY + ["1000000 quit"], False, 3)}
        r.update(zip(second, pool.map(lambda n: play(a, work, n, *second[n]), second)))
    mine = {n: [o for o in x["offers"] if o["human"] == "1" and int(o["player"]) == WEBBER] for n, x in r.items()}
    bids = {n: [o for o in x["offers"] if o["human"] == "0" and o["on_loan"] == "1" and o["loan"] == "0" and o["contract"] == "0"]
            for n, x in r.items()}
    free_moves = [o for o in r["world-on"]["offers"] if o["human"] == "0" and o["on_loan"] == "1" and o["contract"] == "1"]
    print(json.dumps({"mine": mine, "bids": {n: len(b) for n, b in bids.items()}}, indent=1))
    jevons_bids = lambda n: [int(o["fee"]) for o in r[n]["offers"] if o["human"] == "1" and int(o["player"]) == JEVONS]  # noqa: E731
    checks = []
    if a.years:
        lone = play(a, work, "years-on", changed(a, work, "years", {LASLANDES: {
            "contract": {"start": day(2001, 9, 5), "end": day(2007, 6, 30)}, "loan": {"end": day(2005, 6, 30)}}}), YEARS, True)
        said = lone["log"].count(f"no bid for player {LASLANDES}, he is on loan")
        checks.append(("years on: a contract that is not protected is no way round; with the option off it is (see off.bmp)",
                       lone["code"] == 0 and said == 1, f"refused {said} time"))
    if a.online:
        for host_on in (True, False):
            codes, log, out = online(a, work, host_on)
            refused, made = "he is on loan" in log, any(m.group(2) == "1" and m.group(4) == "1" for m in OFFER.finditer(log))
            checks.append((f"online, the option {'on at the host, off at the guest: the guest is refused' if host_on else 'off at the host, on at the guest: the bid of the guest is made'}",
                           codes == [0, 0] and refused == host_on and made != host_on, f"codes {codes}, pictures in {out}"))
    ok = True
    for what, good, detail in checks + [
        ("every game ends well", not any(x["code"] for x in r.values()), str({n: x["code"] for n, x in r.items()})),
        ("buy off: the bid for the player on loan is made (the original)", len(mine["buy-off"]) == 1 and REFUSED not in r["buy-off"]["log"], ""),
        ("buy on: the game says he is on loan, and there is no bid", not mine["buy-on"] and REFUSED in r["buy-on"]["log"], ""),
        ("over on: the loan over, the bid is made", len(mine["over-on"]) == 1 and mine["over-on"][0]["on_loan"] == "0", ""),
        ("free on: his contract ending, a bid is still refused", REFUSED in r["free-on"]["log"], ""),
        ("free on: and a contract for its end can be offered", [o["contract"] for o in mine["free-on"]] == ["1"], ""),
        ("clause on: a release fee is no way round", not mine["clause-on"] and REFUSED in r["clause-on"]["log"], ""),
        ("deal on: a deal from before goes through", f"player {JEVONS} from Grimsby Town to Arsenal" in r["deal-on"]["log"], ""),
        ("raise on: a bid from before can be raised", len(jevons_bids("raise-bid") + jevons_bids("raise-on")) == 2
         and jevons_bids("raise-on") > jevons_bids("raise-bid"), str(jevons_bids("raise-bid") + jevons_bids("raise-on"))),
        ("recall on: the loan ended early, clubs bid for him", f"player {SIDWELL} from Arsenal to" in r["recall-on"]["log"], ""),
        ("stays on: not recalled, none does", f"player {SIDWELL} from Arsenal to" not in r["stays-on"]["log"], ""),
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
