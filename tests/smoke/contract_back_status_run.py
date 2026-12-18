#!/usr/bin/env python3
"""Contract back, the squad status (option contract_back, src/recomp_rt/win/contract_back.c;
docs/specs/2026-12-18-contract-back-status.md): with the option on, Offer Contract for a player you are buying lets you
choose the squad status again while no contract offer waits for his answer. The original keeps the first status of the
talks (the talks record, contract_screens_offer_contract_to_staff 0x4dd0f0 at 0x4dd258..0x4dd2c8): that is the lock a
player meets when the player has no interest in the status he chose (a player's report, 18 December 2026).

Usage:
    python3 tests/smoke/contract_back_status_run.py <cm0102_recomp> <game folder> [--dir <fixtures folder>]

start.sav (tests/fixtures, classic mode; Test Smoke at Arsenal, 14.7.01): Find, Player, "Pauleta" (Bordeaux), Action,
Approach To Buy, £100M, Offer, Yes; Bordeaux accept (16.7.01). The news item "Offer contract to Pauleta", Offer
Contract: Set Role At Club; squad rotation, Set: the Offer Contract screen; Back. The news item again, Offer Contract,
Back; then his profile, Action, Offer Contract:
- off (the original): both times the Offer Contract screen at once, squad rotation kept (no Set Role At Club), nothing
  logged.
- on: both times Set Role At Club (the log: "squad status open again"); the second time first team, Set ("squad status
  set 2"), Offer, Yes; his Action menu then logs his offer pending ("contract back: offer contract", one offer).
Screen dumps: setrole, offer1, again, action, again2, offer2, offered, menu.
A free agent (David Smith, no club): Approach To Sign, decent young player, Set, Cancel; Approach To Sign again: off, the
Offer Contract screen at once; on, Set Role At Club, hot prospect set. Your own player's new contract (Vieira) never
shows Set Role At Club: on and off alike. The six runs play at the same time, about three minutes.
"""
import os
import concurrent.futures
import re
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
FIXTURES = os.path.join(HERE, "..", "fixtures", "fixtures.py")
sys.path.insert(0, HERE)
from smoke_run import differing_share  # noqa: E402

NEWS_ITEM, OFFER_CONTRACT = "click 330 133", "click 172 230"     # the first news item, its Offer Contract button
OK = "click 704 573"                                              # Offer, Yes and Set (the right-hand button)
ACTION, MENU_OFFER = "click 720 14", "click 705 59"               # a profile's Action menu, its Offer Contract
STEPS = [
    "1000 click 45 300", "2500 click 140 352", "6000 type Pauleta", "8000 press return",  # Find, Player, Pauleta
    "11000 click 180 208", "14000 click 720 14", "16000 click 705 59",                   # his profile, Approach To Buy
    "19000 click 665 219", "21000 click 430 407", f"23500 {OK}", f"26000 {OK}",          # £100M, Offer, Yes
    "36000 click 45 120", "46000 click 45 120", "56000 click 45 120",                    # Bordeaux accept
    f"65000 {NEWS_ITEM}", f"67000 {OFFER_CONTRACT}", "69500 dump {d}/setrole.bmp",
    "70000 click 380 237", f"72000 {OK}", "75000 dump {d}/offer1.bmp",                   # squad rotation, Set
    "76000 click 270 573",                                                               # Back: no offer
    f"79000 {NEWS_ITEM}", f"81000 {OFFER_CONTRACT}", "83500 dump {d}/again.bmp",         # Offer Contract again
    "84000 click 270 573",                                                               # Back (either screen)
    "87000 click 45 300", "88500 click 140 352", "91000 type Pauleta", "93000 press return",
    "96000 click 180 208", f"99000 {ACTION}", "101000 dump {d}/action.bmp",              # his Action menu
    f"101500 {MENU_OFFER}", "104000 dump {d}/again2.bmp",                                # its Offer Contract
    "104500 click 380 216", f"106500 {OK}", "109500 dump {d}/offer2.bmp",                # on: first team, Set
    f"110500 {OK}", f"113000 {OK}", "115500 dump {d}/offered.bmp",                       # Offer, Yes
    "116500 click 45 300", "118000 click 140 352", "120500 type Pauleta", "122500 press return",
    "125500 click 180 208", f"128500 {ACTION}", "130500 dump {d}/menu.bmp", "131500 quit",  # his Action menu
]
# A free agent: David Smith (no club, 16), Approach To Sign; decent young player, Set; Cancel (back to his profile, the
# talks stay); Approach To Sign again; hot prospect, Set.
FREE = [
    "1000 click 45 300", "2500 click 140 352", "6000 type Smith", "8000 press return", "11000 click 180 251",
    f"14000 {ACTION}", "16000 click 705 80", "18500 dump {d}/setrole.bmp",               # Approach To Sign
    "19000 click 380 300", f"21000 {OK}", "23500 dump {d}/offer1.bmp",                   # decent young player, Set
    "24000 click 270 573",                                                               # Cancel
    f"27000 {ACTION}", "29000 click 705 80", "31500 dump {d}/again.bmp",                 # Approach To Sign again
    "32000 click 380 279", f"34000 {OK}", "36500 dump {d}/offer2.bmp", "37000 quit",     # on: hot prospect, Set
]
# Your own player's new contract: Patrick Vieira, Offer New Contract, Back... the original never shows Set Role At Club
# there (0x4dd2c9..0x4dd30d): on and off alike, the Offer Contract screen both times and no log line.
RENEWAL = [
    "1000 click 45 300", "2500 click 140 352", "6000 type Vieira", "8000 press return", "11000 click 180 208",
    f"14000 {ACTION}", "16000 click 705 80", "18500 dump {d}/offer1.bmp",                # Offer New Contract
    "19000 click 270 573", f"22000 {ACTION}", "24000 click 705 80", "26500 dump {d}/again.bmp", "27000 quit",
]
TITLE = (100, 85, 800, 125)          # the screen's yellow title: "Set Role At Club" or "Offer Contract"
OPEN = "recomp: contract back: squad status open again"
SET = re.compile(r"recomp: contract back: squad status set (\d+)")
OFFER = re.compile(r"recomp: contract back: offer contract \(offer state \d+, wage (\d+), offers (\d+)\)")


def run(program, game, work, extra, name, steps, on, agains):
    out = os.path.join(work, f"{name}-{'on' if on else 'off'}")
    path = os.path.join(work, f"{name}-{'on' if on else 'off'}.steps")
    with open(path, "w") as f:
        f.write("\n".join(steps) + "\n")
    r = subprocess.run([sys.executable, FIXTURES, "play", program, game, "start.sav", path, out, *extra,
                        "--set", f"contract_back={'on' if on else 'off'}"], capture_output=True, text=True)
    log_path = os.path.join(out, "stderr.txt")
    log = open(log_path, errors="replace").read() if os.path.exists(log_path) else ""
    shot = lambda n: os.path.join(out, n + ".bmp")  # noqa: E731
    try:
        role = [os.path.exists(shot("setrole")) and differing_share(shot(a), shot("setrole"), TITLE) == 0 for a in agains]
        offer = [differing_share(shot(a), shot("offer1"), TITLE) == 0 for a in agains]
    except OSError:
        role = offer = [False] * len(agains)
    return dict(code=r.returncode, opened=log.count(OPEN), set=[int(m.group(1)) for m in SET.finditer(log)],
                offers=[(int(m.group(1)), int(m.group(2))) for m in OFFER.finditer(log)],
                again_role=role, again_offer=offer, out=out)


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    keep = os.environ.get("CONTRACT_BACK_KEEP")
    cases = [("bought", STEPS, ("again", "again2")), ("free", FREE, ("again",)), ("renewal", RENEWAL, ("again",))]
    with tempfile.TemporaryDirectory(prefix="cm0102-contract-status-") as work:
        work = keep or work
        os.makedirs(work, exist_ok=True)
        with concurrent.futures.ThreadPoolExecutor(6) as pool:
            jobs = {(n, on): pool.submit(run, program, game, work, argv[3:], n, steps, on, agains)
                    for n, steps, agains in cases for on in (False, True)}
            res = {k: j.result() for k, j in jobs.items()}
    off, on = res[("bought", False)], res[("bought", True)]
    foff, fon = res[("free", False)], res[("free", True)]
    roff, ron = res[("renewal", False)], res[("renewal", True)]
    checks = [
        ("all six runs end well", all(r["code"] == 0 for r in res.values()), repr([r["code"] for r in res.values()])),
        ("bought, off: Offer Contract again, from the news and from the Action menu, goes straight to the Offer "
         "Contract screen, the status kept (the original)",
         off["again_offer"] == [True, True] and off["again_role"] == [False, False], f"{off['again_offer']}"),
        ("bought, off: nothing read or written (no log line)", off["opened"] == 0 and off["set"] == [], ""),
        ("bought, on: Offer Contract again, from the news and from the Action menu, opens Set Role At Club",
         on["again_role"] == [True, True] and on["opened"] == 2, f"{on['opened']} times opened"),
        ("bought, on: first team is set (squad rotation first)", on["set"] == [3, 2], repr(on["set"])),
        ("bought, on: the offer is made and waits for his answer (one offer)", len(on["offers"]) >= 1 and
         all(n == 1 for _, n in on["offers"]), repr(on["offers"])),
        ("free agent, off: Approach To Sign again goes straight to the Offer Contract screen (the original)",
         foff["again_offer"] == [True] and foff["again_role"] == [False] and foff["opened"] == 0 and foff["set"] == [],
         ""),
        ("free agent, on: Approach To Sign again opens Set Role At Club; hot prospect is set (decent young first)",
         fon["again_role"] == [True] and fon["opened"] == 1 and fon["set"] == [6, 5], repr(fon["set"])),
        ("own player's new contract, on and off: no Set Role At Club either time, nothing logged (unchanged)",
         roff["again_offer"] == [True] and ron["again_offer"] == [True] and
         roff["opened"] == ron["opened"] == 0 and roff["set"] == ron["set"] == [], ""),
    ]
    ok = True
    for what, good, detail in checks:
        print(f"{'ok  ' if good else 'FAIL'} {what}{': ' + detail if detail else ''}")
        ok &= good
    if keep:
        print(f"screens: {work}")
    print("contract back status: all ok" if ok else "contract back status: FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
