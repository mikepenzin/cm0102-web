#!/usr/bin/env python3
"""Keep notes (option keep_notes, src/recomp_rt/win/keep_notes.c; docs/research/2026-12-30-manager-notes.md): a manager's
note on a player stays when he joins the club.

Usage:
    python3 tests/smoke/keep_notes_run.py <cm0102_recomp> <game folder> [--dir <fixtures folder>]

start.sav (tests/fixtures, classic mode; Test Smoke at Arsenal, 14.7.01). Lee Shearer of Margate: Create Manager Note, the
text "Centre-back", the reason Transfer Prospect, Confirm; then the bid of board_veto_run.py, his contract
and the signing on 17.7.01, his Contract tab (dump contract) and the save of the 7th day. The notes are read from the save
(node, keep_notes_save.mjs).
- off: his note is gone (the original, 0x8c97a4).
- on: it is there with its text and the reason None, and the Contract tab shows it (look at the dump).
The two runs go side by side, about five minutes. KEEP_NOTES_KEEP=<folder> keeps the dumps.
"""
import json
import os
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
FIXTURES = os.path.join(HERE, "..", "fixtures", "fixtures.py")
sys.path.insert(0, HERE)
from board_veto_run import STEPS as BID_STEPS  # noqa: E402

TEXT = "Centre-back"
LATER = 16000                       # the note's steps come before the bid's
FIND = ["{0} click 45 300", "{1} click 140 352", "{2} type Shearer", "{3} press return", "{4} click 180 208"]


def find(at):
    return [s.format(at, at + 1500, at + 5000, at + 7000, at + 10000) for s in FIND]


NOTE = find(1000) + [
    "14000 click 720 14", "16000 click 714 161",                                           # Action, Create Manager Note
    f"18500 type {TEXT}", "20500 press return", "21500 click 228 471",                     # Transfer Prospect
    "22500 dump {d}/note.bmp", "23000 click 704 573",                                      # Confirm: his profile again
]
BID = [f"{int(t) + LATER - 1500} {rest}" for t, rest in (s.split(" ", 1) for s in BID_STEPS)
       if 14000 <= int(t) and int(t) + LATER - 1500 < 52000]                               # from his profile to the bid's Yes
DEAL = [
    "58000 click 331 133", "60000 click 172 230",                                          # Offer contract to Shearer, Respond
    "62000 click 380 237", "64000 click 704 573", "67500 click 704 573",                   # rotation, Set, Offer
    "70500 click 704 573",
    "74000 click 45 120", "81000 click 45 120", "88000 click 45 120",                      # Continue: Barcelona's bid for Henry
    "96000 click 172 230", "98500 click 502 573", "101500 click 704 573",                  # refused
    "105000 click 45 120", "112000 click 45 120", "119000 click 45 120",                   # Continue: Arsenal set to buy Shearer
    "127000 dump {d}/deal.bmp", "128000 click 172 230",                                    # Confirm
    "131000 dump {d}/joins.bmp", "132000 click 733 573",                                   # Sign Lee Shearer? Yes
    "137000 click 45 120",                                                                 # Continue: he joins
]
END = 149000
DAYS = 7                            # the save: after his Contract tab was looked at
STEPS = NOTE + BID + DEAL + find(END) + [
    f"{END + 13000} click 445 97", f"{END + 15000} dump {{d}}/contract.bmp",               # the Contract tab
    *[f"{END + 17000 + 7000 * i} click 45 120" for i in range(12)],                        # Continue, to the save
    f"{END + 110000} quit",
]


def run(program, game, work, extra, on):
    out = os.path.join(work, "on" if on else "off")
    path = out + ".steps"
    with open(path, "w") as f:
        f.write("\n".join(STEPS) + "\n")
    env = dict(os.environ, RECOMP_TRANSFER_LOG="1")
    r = subprocess.run([sys.executable, FIXTURES, "play", program, game, "start.sav", path, out, "--days", str(DAYS), *extra,
                        "--set", "board_allows_any_fee=on", "--set", f"keep_notes={'on' if on else 'off'}"],
                       env=env, capture_output=True, text=True)
    log_path = os.path.join(out, "stderr.txt")
    log = open(log_path, errors="replace").read() if os.path.exists(log_path) else ""
    return r.returncode, log


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    with tempfile.TemporaryDirectory(prefix="cm0102-keep-notes-") as work:
        work = os.environ.get("KEEP_NOTES_KEEP") or work
        os.makedirs(work, exist_ok=True)
        with ThreadPoolExecutor(2) as pool:
            runs = list(pool.map(lambda on: run(program, game, work, argv[3:], on), (False, True)))
        notes = [json.loads(subprocess.run(["node", os.path.join(HERE, "keep_notes_save.mjs"), os.path.join(work, name, "samesave.sav")],
                                           capture_output=True, text=True).stdout or "null") for name in ("off", "on")]
    ok = True
    for what, good, detail in [
        ("both runs end well", all(code == 0 for code, _ in runs), f"codes {[code for code, _ in runs]}"),
        ("he joined Arsenal in both", all("from Margate to Arsenal" in log for _, log in runs), ""),
        ("both have the picture of his Contract tab", all(os.path.exists(os.path.join(work, n, "contract.bmp")) for n in ("off", "on")), ""),
        ("off: his note is gone (the original)", notes[0] == [], repr(notes[0])),
        ("on: his note is there, with no reason now", notes[1] is not None and [(n["text"], n["reason"]) for n in notes[1]] == [(TEXT, 0)],
         repr(notes[1])),
        ("on: the runtime says so once", runs[1][1].count("kept, the player joined") == 1 and "kept, the player" not in runs[0][1], ""),
    ]:
        print(f"{'ok  ' if good else 'FAIL'} {what}{': ' + detail if detail else ''}")
        ok &= good
    print("keep notes: all ok" if ok else "keep notes: FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
