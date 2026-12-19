#!/usr/bin/env python3
"""Wrapped texts on a Classic joiner (2026-12-18, docs/research/2026-12-18-pc-profile-nationality.md): the host's
mode must not change what a joiner in Classic mode sees on the screens of a running game.

Usage:
    python3 tests/smoke/network_text_run.py <cm0102_recomp> <game folder> --out <folder> [--address a.b.c.d]
        [--runs classic,widescreen,hidden,bosman,bosman-old,bosman-older,bosman-wide,bosman-wide-old] [--slow k]
        [--compare-only]

Each run is one LAN network game (Online play off) of a new game, England only: the host makes the game and its
manager at Arsenal (tests/online/season_net_run.py, leg 0), one joiner in Classic mode joins and makes its manager at
the second club of Select Team, both click Finish, and the joiner shows the game's screens: its news, a news item
and a player's profile (JOIN_GAME below), with a dump of each. The run is made once with the host in Classic mode
and once in Widescreen mode; the joiner is in Classic mode in both, as the standard PC game 3.9.68 always is. A third
run, hidden, has the host in Widescreen mode with the Hidden attributes column on (hidden_attributes = on, and
RECOMP_HIDDEN_COLUMN=1 for the browser's column in a native build). The host opens a profile of its own squad too.
In these three runs the host takes the joiner as a plain one (the standard PC game through CM01/02.app Link,
RECOMP_TEST_PLAIN_CHANNELS=1). The bosman runs have a Bosman joiner and the host's Hidden attributes column. In bosman
the joiner is in Classic mode and says so in its join block (net_core.c hello, display=classic, 2026-12-19): its texts
must equal those of the classic run, as a plain joiner's do, and its profile keeps the 4th column. bosman-old is the
same game with RECOMP_NET_HOST_LAYOUT=1 (the old screens), and bosman-older has a joiner that sends no display line
(RECOMP_TEST_OLD_HELLO=1, a joiner before 2026-12-19): it keeps the old screens, equal to bosman-old. In bosman-wide
the Bosman joiner is in Widescreen mode: its screens are today's, equal to bosman-wide-old (RECOMP_NET_HOST_LAYOUT=1).

The check: the texts of each dump of the joiner with a widescreen host equal those of the same dump with a classic
host, pixel for pixel (CHECKS). The joiner's click on the nation in the profile's header line opens the same screen
with both hosts (the link buttons sit on the names). The owner's decision of 18 December 2026: a plain joiner's profile
keeps three columns when the host has the Hidden attributes column on, the host's own profile has four, and a Bosman
joiner's screens are as before (HIDDEN_CHECKS). The texts of Text::draw_wrapped 0x4aeaf0 (news text, the profile's header line "Born ... (Age ..).
<nation> (.. caps).") were laid out by a widescreen host in screen pixels and sent as classic rects 0.625 as wide
as the text, so the joiner wrapped them in a one-line widget and showed only the first part (net_scale.c, display.c).

Each run keeps its dumps and logs in <folder>/host-<run>; --compare-only checks the dumps of an earlier run there.
Exit 0 when every check passes.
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
    "92000 click 545 141",              # the nation in the header line, a link: the nation's screen
    "97000 dump {d}/j-5-nation.bmp",
    "100000 quit",
]
DUMPS = ["j-1-news.bmp", "j-2-confirm.bmp", "j-3-squad.bmp", "j-4-profile.bmp", "j-5-nation.bmp", "host-profile.bmp"]
# The host's steps after its news screen (positions of 800x600, scaled): the profile of the first player of its squad,
# after the joiner has quit.
HOST_GAME = [
    "100000 click 45 165", "101000 press Escape", "102000 click 45 165",
    "105000 click 150 156",             # Arsenal Squad
    "110000 dump {d}/host-squad.bmp",
    "111000 click 215 233",             # the first player of the squad: his profile
    "116000 dump {d}/host-profile.bmp",
    "119000 quit",
]
# run: (host mode, Hidden attributes column on the host, the joiner is plain, the old layout (RECOMP_NET_HOST_LAYOUT=1),
# the joiner's mode, the joiner sends the join block of a joiner before 2026-12-19 (RECOMP_TEST_OLD_HELLO=1)).
# A plain joiner is the standard PC game through CM01/02.app Link (host/net_web.c hn_plain); here the host takes the
# LAN joiner as one with RECOMP_TEST_PLAIN_CHANNELS=1. A Bosman joiner (the runs bosman*) tells its mode.
RUNS = {"classic": ("classic", False, True, False, "classic", False),
        "widescreen": ("widescreen", False, True, False, "classic", False),
        "hidden": ("widescreen", True, True, False, "classic", False),
        "bosman": ("widescreen", True, False, False, "classic", False),
        "bosman-old": ("widescreen", True, False, True, "classic", False),
        "bosman-older": ("widescreen", True, False, False, "classic", True),
        "bosman-wide": ("widescreen", True, False, False, "widescreen", False),
        "bosman-wide-old": ("widescreen", True, False, True, "widescreen", False)}
# The parts of the dumps that must be equal, in classic pixels: the texts of 0x4aeaf0 on them. The rest of a screen
# may differ: a host in another mode plays another day (rule Q152, text_size.c), for example another player injured.
CHECKS = [
    ("j-1-news.bmp", (110, 248, 780, 282), "the news item's heading"),
    ("j-2-confirm.bmp", (100, 300, 790, 360), "the text of Please Confirm"),
    ("j-4-profile.bmp", (100, 20, 650, 70), "the profile's title"),
    ("j-4-profile.bmp", (110, 125, 780, 157), "the profile's header line (born, age, nation, caps)"),
    ("j-5-nation.bmp", (100, 20, 790, 70), "the title of the screen that the nation's link opens"),
]
# The attribute table of the profile (classic pixels; the host's dump is widescreen, scaled).
TABLE = (110, 160, 780, 380)
ALL = (0, 0, 800, 600)
HIDDEN_CHECKS = [   # (run, run, dump, box, equal?, what)
    ("widescreen", "hidden", "j-4-profile.bmp", TABLE, True, "the plain joiner's profile has the three columns of the original"),
    ("widescreen", "hidden", "host-profile.bmp", TABLE, False, "the host's profile has the 4th column (Hidden attributes)"),
    ("widescreen", "bosman", "j-4-profile.bmp", TABLE, False, "a Bosman joiner in Classic mode keeps the 4th column"),
    ("bosman-old", "bosman", "j-1-news.bmp", ALL, False, "a Bosman joiner in Classic mode no longer gets the old news"),
    ("bosman-old", "bosman-older", "j-4-profile.bmp", ALL, True, "a joiner that sends no mode: the profile is today's"),
    ("bosman-old", "bosman-older", "j-1-news.bmp", ALL, True, "a joiner that sends no mode: the news is today's"),
    ("bosman-old", "bosman-older", "j-2-confirm.bmp", ALL, True, "a joiner that sends no mode: Please Confirm is today's"),
    ("bosman-wide-old", "bosman-wide", "j-4-profile.bmp", ALL, True, "a Bosman joiner in Widescreen mode: the profile is today's"),
    ("bosman-wide-old", "bosman-wide", "j-1-news.bmp", ALL, True, "a Bosman joiner in Widescreen mode: the news is today's"),
    ("bosman-wide-old", "bosman-wide", "j-2-confirm.bmp", ALL, True, "a Bosman joiner in Widescreen mode: Please Confirm is today's"),
    ("bosman-wide-old", "bosman-wide", "j-5-nation.bmp", ALL, True, "a Bosman joiner in Widescreen mode: the nation's link is today's"),
]


def mode_of(run, dump):
    """The mode of the game that made the dump: the joiner's for j-*, the host's for host-*."""
    host_mode, _, _, _, joiner_mode, _ = RUNS[run]
    return joiner_mode if dump.startswith("j-") else host_mode


def scaled(box):
    w, h = smoke_run.SIZES["widescreen"]
    x0, y0, x1, y1 = box
    return (x0 * w // 800, y0 * h // 600, x1 * w // 800, y1 * h // 600)


def game(program, game_dir, address, slow, run, out):
    host_mode, hidden, plain, old_layout, joiner_mode, old_hello = RUNS[run]
    work = os.path.join(out, f"host-{run}")
    os.makedirs(work, exist_ok=True)
    o = {"nations": "England", "via": "lan", "address": address, "slow": slow}
    host = snr.host_new(o) + [
        f"{FINISH_S * 1000} click 705 572",     # Manager Status: Finish
        "wait news 600000",
        "3000 dump {d}/host-news.bmp",
    ] + HOST_GAME
    rel_finish = (FINISH_S - 10 - 15) * 1000    # the joiner starts at once; its steps count from the game list
    join = snr.join_new(o, 1, 1, rel_finish, 10 ** 9)
    join = [s for s in join if not s.endswith(" quit") and "join1-4-game" not in s]
    t_finish = max(int(s.split()[0]) for s in join if s.split()[1] == "click")
    join += [f"{t_finish + int(s.split()[0])} {s.split(' ', 1)[1]}" for s in JOIN_GAME]
    procs = []
    for name, steps, mode in (("host", host, host_mode), ("join1", join, joiner_mode)):
        user = os.path.join(work, name)
        os.makedirs(user, exist_ok=True)
        with open(os.path.join(user, "settings.txt"), "w") as f:
            f.write(f"display = {mode}\nonline_play = off\n")
            if name == "host" and hidden:
                f.write("hidden_attributes = on\n")
        script = smoke_run.scaled_steps(mode, work, snr.scaled(steps, slow))
        env = dict(os.environ, HOME=user, SDL_VIDEODRIVER="dummy", SDL_AUDIODRIVER="dummy", RECOMP_NO_BOX="1",
                   RECOMP_USER_DIR=user, RECOMP_SCREEN_LOG="1", RECOMP_FIXED_CLOCK="1",
                   RECOMP_NET_LOG=os.path.join(work, f"{name}-net.log"), RECOMP_SCRIPT="; ".join(script))
        if name == "host" and hidden:
            env["RECOMP_HIDDEN_COLUMN"] = "1"
        if name == "host" and plain:
            env["RECOMP_TEST_PLAIN_CHANNELS"] = "1"
        if name == "host" and old_layout:
            env["RECOMP_NET_HOST_LAYOUT"] = "1"
        if name == "join1" and old_hello:
            env["RECOMP_TEST_OLD_HELLO"] = "1"
        err = open(os.path.join(work, f"{name}-stderr.txt"), "w", errors="replace")
        args = [program, "--game", game_dir] + (["-seed", "1"] if name == "host" else [])
        procs.append((name, subprocess.Popen(args, env=env, stdout=subprocess.DEVNULL, stderr=err), err))
        if name == "host":
            if not snr.wait_text(os.path.join(work, "host-stderr.txt"), f"screen {snr.STATUS}", procs[0][1],
                                 3600 * slow):
                print(f"FAIL host {run}: no Manager Status")
                break
    codes = {}
    for name, p, err in reversed(procs):     # the joiner first; the host quits after its own profile
        try:
            codes[name] = p.wait(timeout=900 * slow)
        except subprocess.TimeoutExpired:
            p.kill()
            p.wait()
            codes[name] = "timeout"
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
    runs = argv[argv.index("--runs") + 1].split(",") if "--runs" in argv else list(RUNS)
    works, ok = {}, True
    for run in runs:
        t = time.time()
        if "--compare-only" in argv:
            works[run] = os.path.join(out, f"host-{run}")
        else:
            work, codes = game(program, game_dir, address, slow, run, out)
            works[run] = work
            print(f"host {run}: codes {codes}, {time.time() - t:.0f} s", flush=True)
        for d in DUMPS:
            if not os.path.exists(os.path.join(works[run], d)):
                print(f"FAIL host {run}: no {d}")
                ok = False
    have = ok              # every dump is there
    # The joiner in Classic mode of a widescreen host, plain (widescreen) or Bosman (bosman, 2026-12-19), against the
    # same joiner of a classic host.
    for other, who in (("widescreen", "a plain joiner"), ("bosman", "a Bosman joiner in Classic mode")):
        if not have or not {"classic", other} <= set(works):
            continue
        a, b = works["classic"], works[other]
        for d, box, what in CHECKS:
            share = smoke_run.differing_share(os.path.join(a, d), os.path.join(b, d), box)
            good = share == 0
            ok = ok and good
            print(f"{'ok' if good else 'FAIL'} {what} ({d}), {who}: {share * 100:.2f} % of its pixels differ "
                  f"(joiner of a classic host against a widescreen host)")
    for r1, r2, d, box, equal, what in HIDDEN_CHECKS:
        if not have or not {r1, r2} <= set(works):
            continue
        box = scaled(box) if mode_of(r1, d) == "widescreen" else box
        share = smoke_run.differing_share(os.path.join(works[r1], d), os.path.join(works[r2], d), box)
        good = (share == 0) == equal
        ok = ok and good
        print(f"{'ok' if good else 'FAIL'} {what}: {share * 100:.2f} % of its pixels differ between the runs {r1} "
              f"and {r2}")
    print(f"network text run: {'PASS' if ok else 'FAIL'}")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
