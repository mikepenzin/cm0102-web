#!/usr/bin/env python3
"""The board allows any fee (option board_allows_any_fee, src/recomp_rt/win/board_veto.c): a bid the board of the
human's club cancels as unrealistic in the original goes through with the option on.

Usage:
    python3 tests/smoke/board_veto_run.py <cm0102_recomp> <game folder> [--dir <fixtures folder>]

start.sav (tests/fixtures, classic mode; Test Smoke at Arsenal, 14.7.01): Find, Player, "Shearer": Lee Shearer of
Margate (valued at 18,000). Action, Approach To Buy, the fee £5M from the drop-down (the board allows up to £3.2M),
Offer, Yes. On 16.7.01 F.C. Barcelona bid for Henry first: Respond, Reject, Yes. Margate accept; the contract (squad
rotation: Set Role At Club leaves only the top roles for this fee, "Not allowed by the board because of large transfer
fee"; the asked wage), Offer, Yes; then the deal can be completed: Confirm, Yes. The board checks the deal on
completion (MANAGER_MANAGER::check_board_transfer_veto 0x696b10, flag 0x800: a fee above what the board allows): off,
"Shearer deal vetoed" (17.7.01) and the log line "board veto, offer unrealistic: stands"; on, "Arsenal get Shearer"
and "lifted". docs/research/2026-12-05-board-veto.md. The steps were made again for 0.8.1 (its fee drop-down and
the Henry bid moved the old clicks: no veto was reached, and both checks failed).
The runs take about four minutes each.
"""
import os
import subprocess
import sys
import tempfile

FIXTURES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "fixtures", "fixtures.py")

CONTINUE = "click 45 120"
STEPS = [
    "1000 click 45 300", "2500 click 140 352", "6000 type Shearer", "8000 press return",   # Find, Player, Shearer
    "11000 click 180 208",                                                                 # his profile
    "14000 click 720 14", "16000 click 705 59",                                            # Action, Approach To Buy
    "19000 click 665 219", "21000 click 430 178",                                          # the fee: £5M
    "23500 click 704 573", "26000 click 704 573",                                          # Offer, Yes
    f"36000 {CONTINUE}", f"46000 {CONTINUE}", f"56000 {CONTINUE}",                         # to Barcelona's bid
    "66000 click 172 230", "70000 click 502 573", "74000 click 704 573",                   # Respond, Reject, Yes
    f"78000 {CONTINUE}", f"88000 {CONTINUE}",                                              # Margate accept
    "96000 click 330 170", "98000 click 172 230",                                          # Offer contract to Shearer
    "101000 click 380 237", "103000 click 704 573",                                        # squad rotation, Set
    "106500 click 704 573", "109500 click 704 573",                                        # Offer, Yes
] + [f"{125000 + 10000 * i} {CONTINUE}" for i in range(6)] + [                             # to the completion
    "186000 click 172 230", "189500 click 704 573",                                        # Confirm, Yes
] + [f"{199500 + 10000 * i} {CONTINUE}" for i in range(5)] + [                             # the completion
    "249500 dump {d}/news.bmp", "250000 quit",
]


def run(program, game, work, extra, on):
    out = os.path.join(work, "on" if on else "off")
    path = os.path.join(work, "bid.steps")
    with open(path, "w") as f:
        f.write("\n".join(STEPS) + "\n")
    r = subprocess.run([sys.executable, FIXTURES, "play", program, game, "start.sav", path, out, *extra,
                        "--set", f"board_allows_any_fee={'on' if on else 'off'}"], capture_output=True, text=True)
    log_path = os.path.join(out, "stderr.txt")
    log = open(log_path, errors="replace").read() if os.path.exists(log_path) else ""
    return r.returncode, [l.split(": ")[-1] for l in log.splitlines() if "recomp: board veto, offer unrealistic" in l]


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    with tempfile.TemporaryDirectory(prefix="cm0102-board-veto-") as work:
        code_off, off = run(program, game, work, argv[3:], False)
        code_on, on = run(program, game, work, argv[3:], True)
    checks = [
        ("both runs end well", code_off == 0 and code_on == 0, f"codes {code_off}, {code_on}"),
        ("off: the board cancels the £5M bid as unrealistic once (the veto stands)", off == ["stands"], ", ".join(off)),
        ("on: the same check lets the deal go through (the veto is lifted)", on == ["lifted"], ", ".join(on)),
    ]
    ok = True
    for what, good, detail in checks:
        print(f"{'ok  ' if good else 'FAIL'} {what}{': ' + detail if detail else ''}")
        ok &= good
    print("board veto: all ok" if ok else "board veto: FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
