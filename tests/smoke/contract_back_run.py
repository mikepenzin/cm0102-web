#!/usr/bin/env python3
"""Contract back (option contract_back, src/recomp_rt/win/contract_back.c; docs/specs/2026-12-18-contract-back.md): a
player you are buying keeps Offer Contract in his Action menu after your contract offer, until he answers.

Usage:
    python3 tests/smoke/contract_back_run.py <cm0102_recomp> <game folder> [--dir <fixtures folder>]

start.sav (tests/fixtures, classic mode; Test Smoke at Arsenal, 14.7.01), the bid of board_veto_run.py: Lee Shearer of
Margate, Approach To Buy, £5M, Offer, Yes; Barcelona's bid for Henry rejected; Margate accept; Offer Contract
(squad rotation, the asked wage), Offer, Yes. Then Find, Player, "Shearer", his profile, Action.
- off: the menu has Withdraw Transfer Bid where Offer Contract was (the original). The run stops there.
- on: Offer Contract is in the menu (the log: "contract back: offer contract", wage 4000). It opens the Offer Contract
  screen with the offer filled in (Back, Cancel, Offer); + on the wage three times, Offer, Yes; Action, Offer Contract
  again: the log gives the new wage, above the first, and one offer for him. Back; six days on, his answer (the
  dump answer: "Shearer set for Arsenal"); his menu again has no Offer Contract. Screen dumps: menu, open1, changed, open2, answer, menu2.
The runs take about two and a half and four minutes.
"""
import os
import re
import subprocess
import sys
import tempfile

FIXTURES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "fixtures", "fixtures.py")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from board_veto_run import STEPS as BID_STEPS  # noqa: E402

CONTRACT_OFFERED = [s for s in BID_STEPS if int(s.split()[0]) <= 109500]   # ends with the contract's Offer, Yes
ACTION = "click 720 14"
OFFER_CONTRACT = "click 705 59"     # the second item of his menu: Offer Contract, or Withdraw Transfer Bid when off
PROFILE = ["113000 click 45 300", "114500 click 140 352", "117000 type Shearer", "119000 press return",
           "122000 click 180 208", f"125000 {ACTION}", "127000 dump {d}/menu.bmp"]
OFF = CONTRACT_OFFERED + PROFILE + ["128000 quit"]
ON = CONTRACT_OFFERED + PROFILE + [
    f"128000 {OFFER_CONTRACT}", "131000 dump {d}/open1.bmp",
    "132000 click 690 305", "133000 click 690 305", "134000 click 690 305",                # + on the weekly wage
    "135500 dump {d}/changed.bmp", "136500 click 704 573", "139000 click 704 573",         # Offer, Yes
    f"142000 {ACTION}", f"144000 {OFFER_CONTRACT}", "147000 dump {d}/open2.bmp",
    "148000 click 270 573",                                                                # Back: the offer stays
] + [f"{152000 + 10000 * i} click 45 120" for i in range(6)] + [                           # Continue: his answer
    "212000 dump {d}/answer.bmp",
    "213000 click 45 300", "214500 click 140 352", "217000 type Shearer", "219000 press return",  # his menu again
    "222000 click 180 208", f"225000 {ACTION}", "227000 dump {d}/menu2.bmp", "228000 quit",
]
LINE = re.compile(r"recomp: contract back: (offer contract|answered) \(offer state (\d+), wage (\d+), offers (\d+)\)")


def run(program, game, work, extra, on):
    out = os.path.join(work, "on" if on else "off")
    path = os.path.join(work, "on.steps" if on else "off.steps")
    with open(path, "w") as f:
        f.write("\n".join(ON if on else OFF) + "\n")
    r = subprocess.run([sys.executable, FIXTURES, "play", program, game, "start.sav", path, out, *extra,
                        "--set", f"contract_back={'on' if on else 'off'}"], capture_output=True, text=True)
    log_path = os.path.join(out, "stderr.txt")
    log = open(log_path, errors="replace").read() if os.path.exists(log_path) else ""
    return r.returncode, [(m.group(1), int(m.group(3)), int(m.group(4))) for m in LINE.finditer(log)], out


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    keep = os.environ.get("CONTRACT_BACK_KEEP")
    with tempfile.TemporaryDirectory(prefix="cm0102-contract-back-") as work:
        work = keep or work
        code_off, off, _ = run(program, game, work, argv[3:], False)
        code_on, on, out = run(program, game, work, argv[3:], True)
    wages = [w for what, w, n in on if what == "offer contract"]
    counts = [n for what, w, n in on]
    checks = [
        ("both runs end well", code_off == 0 and code_on == 0, f"codes {code_off}, {code_on}"),
        ("off: the original, Offer Contract is not offered again (nothing read)", off == [], repr(off)),
        ("on: Offer Contract is back in his Action menu", len(wages) >= 1, repr(on)),
        # The menu opens three times while he has not answered: after the first offer, after the changed one, and as Back
        # returns to his profile. After his answer it is not offered (the bid has moved on, or the offer is answered).
        ("on: the offer is updated (a higher wage the second time, one offer)",
         len(wages) >= 2 and wages[1] > wages[0] and set(counts) == {1}, f"wages {wages}, offers {counts}"),
        ("on: after his answer Offer Contract is gone", len(wages) == 3, f"{len(wages)} times offered"),
    ]
    ok = True
    for what, good, detail in checks:
        print(f"{'ok  ' if good else 'FAIL'} {what}{': ' + detail if detail else ''}")
        ok &= good
    if keep:
        print(f"screens: {out}")
    print("contract back: all ok" if ok else "contract back: FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
