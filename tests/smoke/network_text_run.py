#!/usr/bin/env python3
"""Wrapped texts on a Classic joiner (2026-12-18, docs/research/2026-12-18-pc-profile-nationality.md): the host's
mode must not change what a joiner in Classic mode sees on the screens of a running game.

Usage:
    python3 tests/smoke/network_text_run.py <cm0102_recomp> <game folder> --out <folder> [--address a.b.c.d]
        [--host-modes classic,widescreen] [--slow k] [--compare-only]

Each run is one LAN network game (Online play off) of a new game, England only: the host makes the game and its
manager at Arsenal (tests/online/season_net_run.py, leg 0), one joiner in Classic mode joins and makes its manager at
the second club of Select Team, both click Finish, and the joiner shows the game's screens: its news, a news item
and a player's profile (JOIN_GAME below), with a dump of each. The run is made once with the host in Classic mode
and once in Widescreen mode; the joiner is in Classic mode in both, as the standard PC game 3.9.68 always is.

The check: the texts of each dump of the joiner with a widescreen host equal those of the same dump with a classic
host, pixel for pixel (CHECKS). The texts of Text::draw_wrapped 0x4aeaf0 (news text, the profile's header line "Born ... (Age ..).
<nation> (.. caps).") were laid out by a widescreen host in screen pixels and sent as classic rects 0.625 as wide
as the text, so the joiner wrapped them in a one-line widget and showed only the first part (net_scale.c, display.c).

Each run keeps its dumps and logs in <folder>/host-<mode>; --compare-only checks the dumps of an earlier run there. Exit 0 when every pair of dumps is equal.
"""
import os
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "online"))
import network_run as nr  # noqa: E402
import season_net_run as snr  # noqa: E402
import smoke_run  # noqa: E402

FINISH_S = 70           # the host's Finish, seconds after its Manager Status; the joiner's Finish 10 s before
# The joiner's steps after its Finish, counted from it. The game starts and the first day runs on the host; then
# the joiner's news screen, the first news item and the profile of a player named in the item.
JOIN_GAME = [
    "60000 dump {d}/j-1-news.bmp",      # the news: the item's heading
    "61000 click 45 165", "62000 press Escape", "63000 click 45 165",
    "66000 click 150 198",              # Control Reserve Team: its Please Confirm
    "70000 dump {d}/j-2-confirm.bmp",
    "71000 click 358 572",              # No
    "75000 click 45 165", "76000 press Escape", "77000 click 45 165",
    "80000 click 150 156",              # Barnsley Squad
    "85000 dump {d}/j-3-squad.bmp",
    "86000 click 215 233",              # the first player of the squad: his profile
    "91000 dump {d}/j-4-profile.bmp",
    "94000 quit",
]
DUMPS = ["j-1-news.bmp", "j-2-confirm.bmp", "j-3-squad.bmp", "j-4-profile.bmp"]
# The parts of the dumps that must be equal, in classic pixels: the texts of 0x4aeaf0 on them. The rest of a screen
# may differ: a host in another mode plays another day (rule Q152, text_size.c), for example another player injured.
CHECKS = [
    ("j-1-news.bmp", (110, 248, 780, 282), "the news item's heading"),
    ("j-2-confirm.bmp", (100, 300, 790, 360), "the text of Please Confirm"),
    ("j-4-profile.bmp", (100, 20, 650, 70), "the profile's title"),
    ("j-4-profile.bmp", (110, 125, 780, 157), "the profile's header line (born, age, nation, caps)"),
]


def game(program, game_dir, address, slow, host_mode, out):
    work = os.path.join(out, f"host-{host_mode}")
    os.makedirs(work, exist_ok=True)
    o = {"nations": "England", "via": "lan", "address": address, "slow": slow}
    host = snr.host_new(o) + [
        f"{FINISH_S * 1000} click 705 572",     # Manager Status: Finish
        "wait news 600000",
        "3000 dump {d}/host-news.bmp",
        "600000 quit",
    ]
    rel_finish = (FINISH_S - 10 - 15) * 1000    # the joiner starts at once; its steps count from the game list
    join = snr.join_new(o, 1, 1, rel_finish, 10 ** 9)
    join = [s for s in join if not s.endswith(" quit") and "join1-4-game" not in s]
    t_finish = max(int(s.split()[0]) for s in join if s.split()[1] == "click")
    join += [f"{t_finish + int(s.split()[0])} {s.split(' ', 1)[1]}" for s in JOIN_GAME]
    procs = []
    for name, steps, mode in (("host", host, host_mode), ("join1", join, "classic")):
        user = os.path.join(work, name)
        os.makedirs(user, exist_ok=True)
        with open(os.path.join(user, "settings.txt"), "w") as f:
            f.write(f"display = {mode}\nonline_play = off\n")
        script = smoke_run.scaled_steps(mode, work, snr.scaled(steps, slow))
        env = dict(os.environ, HOME=user, SDL_VIDEODRIVER="dummy", SDL_AUDIODRIVER="dummy", RECOMP_NO_BOX="1",
                   RECOMP_USER_DIR=user, RECOMP_SCREEN_LOG="1", RECOMP_FIXED_CLOCK="1",
                   RECOMP_NET_LOG=os.path.join(work, f"{name}-net.log"), RECOMP_SCRIPT="; ".join(script))
        err = open(os.path.join(work, f"{name}-stderr.txt"), "w", errors="replace")
        args = [program, "--game", game_dir] + (["-seed", "1"] if name == "host" else [])
        procs.append((name, subprocess.Popen(args, env=env, stdout=subprocess.DEVNULL, stderr=err), err))
        if name == "host":
            if not snr.wait_text(os.path.join(work, "host-stderr.txt"), f"screen {snr.STATUS}", procs[0][1],
                                 3600 * slow):
                print(f"FAIL host {host_mode}: no Manager Status")
                break
    codes = {}
    for name, p, err in reversed(procs):     # the joiner first; then the host has nothing more to show
        try:
            codes[name] = p.wait(timeout=(900 if name != "host" or len(procs) == 1 else 5) * slow)
        except subprocess.TimeoutExpired:
            p.kill()
            p.wait()
            codes[name] = "ended" if name == "host" and len(procs) > 1 else "timeout"
        err.close()
    return work, codes


def main(argv):
    if len(argv) < 5 or "--out" not in argv:
        print(__doc__)
        return 2
    program, game_dir = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    out = os.path.abspath(argv[argv.index("--out") + 1])
    address = argv[argv.index("--address") + 1] if "--address" in argv else nr.lan_address()
    slow = float(argv[argv.index("--slow") + 1]) if "--slow" in argv else 1
    modes = argv[argv.index("--host-modes") + 1].split(",") if "--host-modes" in argv else ["classic", "widescreen"]
    works, ok = {}, True
    for mode in modes:
        t = time.time()
        if "--compare-only" in argv:
            works[mode] = os.path.join(out, f"host-{mode}")
        else:
            work, codes = game(program, game_dir, address, slow, mode, out)
            works[mode] = work
            print(f"host {mode}: codes {codes}, {time.time() - t:.0f} s", flush=True)
        work = works[mode]
        for d in DUMPS:
            if not os.path.exists(os.path.join(work, d)):
                print(f"FAIL host {mode}: no {d}")
                ok = False
    if ok and len(works) == 2:
        a, b = (works[m] for m in modes)
        for d, box, what in CHECKS:
            share = smoke_run.differing_share(os.path.join(a, d), os.path.join(b, d), box)
            good = share == 0
            ok = ok and good
            print(f"{'ok' if good else 'FAIL'} {what} ({d}): {share * 100:.2f} % of its pixels differ "
                  f"(joiner of a {modes[0]} host against a {modes[1]} host)")
    print(f"network text run: {'PASS' if ok else 'FAIL'}")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
