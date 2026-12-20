#!/usr/bin/env python3
"""A guest with no manager opens a player's profile (issue: "scout_manager..cpp 762" on the host, 20 December 2026).

Usage:
    python3 tests/smoke/guest_profile_run.py <cm0102_recomp> <game folder> [--shots <folder>] [--slow k]

A LAN run of three games on this computer, with Online play off (no lobby), built on tests/smoke/dropin_run.py:

    host   makes the network game "Bosman", its own manager with Arsenal, and waits on Manager Status.
    join1  joins, makes the manager "Join Two" with the second club of Select Team, and quits: a drop. Its club goes
           on holiday.
    join2  joins. The host opens Manager Status for it (setup_on_network_player_joined 0x838a80) before it takes a
           manager: its channel has no human manager ([0xb74c26 + channel * 0x300] is 0). It clicks Arsenal, the
           host's club, on its row of Manager Status, then a player of Arsenal's squad: the host builds the
           player's profile (staff_screens_build_profile_screen 0x870700) for join2's channel. The build asks the
           scout manager for the two players to compare (SCOUT_MANAGER::get_compare_player 0x7f7920, called at
           0x870864 and 0x870875), and the getter, with no manager on the channel, shows the error box with
           scout_manager.cpp line 762 (0x2fa, at 0x7f7964) on the HOST and returns 0. The guest sees "Contacting"
           until someone clicks Ok on the host. src/recomp_rt/win/guest_profile.c returns 0 without the box there.
           join2 then clicks its old manager's row back on Manager Status, types the password, and opens the same
           player again, now with a manager: the profile with the manager's data.
    join3  (the second guest) joins after join2's first profile and clicks through Manager Status meanwhile: it must
           get its screens, so the host is not stuck in a box. It opens the same player, with no manager too, and
           clicks Action, Compare Players, Compare two chosen players. The profile's action 0x888260 asks the getter
           (0x888f20, 0x888f2f), finds no players and opens the compare dialog (0x888fee to 0x88c440). The dialog's
           build 0x88c460 reads the slot's manager [+0x39], [+0x24] (0x88c496..0x88c4a3) before any test of it: with
           no manager that is guest memory 0x24..0x3c, which no game writes (Windows maps nothing below 0x10000), so
           both are 0 and the build draws no picture. It then asks the getter again (0x88c520, 0x88c52f) and shows the
           original's "Can not compare players". The other way to the dialog, the left bar's item 0x434 (0x76340b),
           is not on the left bar of a guest without a manager (Add Manager and two greyed items).

Checks:
    1 the host shows no message box of the game (no "scout_manager..cpp" box, no other)
    2 the host builds join2's first profile for its channel with no manager there (the runtime's line from the call
      at 0x870864), and join2's screen after the click is the profile, not "Contacting Server..." (its dump
      differs from the club's dump in most of the screen)
    3 join2 takes its manager back (its row goes from On Holiday to Playing) and the same profile opens again, now
      with the manager's view of the player (attributes the manager does not know show "-"), which differs from
      the view without a manager (the true attributes: no manager's knowledge hides any)
    4 join3 reaches Manager Status and the club screen meanwhile: the host is not stuck in a box
    6 join3's Compare two chosen players, with no manager, gives the original's dialog: the host built it through the
      getter (the runtime's line from 0x88c520) with no box (check 1), and join3's screen changed to it
    5 every game ends with code 0
"""
import os
import subprocess
import sys
import tempfile
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import network_run as nr  # noqa: E402
import dropin_run as dr  # noqa: E402
import smoke_run  # noqa: E402

CLUB_LINK = "click 420 193"         # Manager Status: the club of the first row (the host's Arsenal)
PLAYER_ROW = "click 225 209"       # the club's squad: the first player, Holloway (GK)
ACTION = "click 720 14"             # the profile's Action drop-down
COMPARE_MENU = "move 700 99"        # Action: Compare Players (a submenu)
COMPARE_TWO = "click 527 142"       # Compare Players: Compare two chosen players
BACK = "click 358 572"              # the Back bar


def join_steps(n, address, take_back=False):
    """A joiner that arrives on Manager Status with no manager and opens a player of the host's club."""
    steps = nr.START + [
        "3500 click 612 243",               # Join Network Game
        "wait screen:0x81f8d0",
        f"3500 type {address}",
        "6000 click 705 572",               # Next ends the text entry
        "7500 click 705 572",               # Next connects
    ]
    t = 11000
    steps += [
        f"{t} dump {{d}}/join{n}-1-status.bmp",
        f"{t + 500} {CLUB_LINK}",
        f"{t + 5000} dump {{d}}/join{n}-2-club.bmp",
        f"{t + 5500} {PLAYER_ROW}",
        f"{t + 10500} dump {{d}}/join{n}-3-profile.bmp",
    ]
    t += 11000
    if take_back:
        steps += [
            f"{t + 15000} dump {{d}}/join{n}-4-later.bmp",
            f"{t + 15500} {BACK}",
            f"{t + 19500} {BACK}",
            f"{t + 23500} dump {{d}}/join{n}-5-status.bmp",
            f"{t + 24000} click 150 211",   # Manager Status: the second row, the manager on holiday
            f"{t + 28000} click 445 340",   # the password field
            f"{t + 28500} type pw",
            f"{t + 30000} click 705 572",   # Ok (ends the text entry)
            f"{t + 31500} click 705 572",   # Ok
            f"{t + 35500} dump {{d}}/join{n}-6-back.bmp",
            f"{t + 36000} {CLUB_LINK}",
            f"{t + 40500} {PLAYER_ROW}",
            f"{t + 45500} dump {{d}}/join{n}-7-profile.bmp",
            f"{t + 46000} quit",
        ]
    else:
        steps += [
            f"{t} {ACTION}",
            f"{t + 3000} dump {{d}}/join{n}-4-action.bmp",
            f"{t + 3500} {COMPARE_MENU}",
            f"{t + 6500} dump {{d}}/join{n}-5-compare-menu.bmp",
            f"{t + 7000} move 600 99",      # along the submenu's first row
            f"{t + 7500} {COMPARE_TWO}",
            f"{t + 12500} dump {{d}}/join{n}-6-compare.bmp",
            f"{t + 15000} quit",
        ]
    return steps


def text(path):
    return open(path, errors="replace").read() if os.path.exists(path) else ""


def main(argv):
    args = argv[1:]
    if len(args) < 2:
        print(__doc__)
        return 2
    program, game = os.path.abspath(args[0]), os.path.abspath(args[1])
    shots, slow = None, 1.0
    rest = args[2:]
    while rest:
        k, v = rest.pop(0), (rest.pop(0) if rest else None)
        if k == "--shots" and v:
            shots = os.path.abspath(v)
        elif k == "--slow" and v:
            slow = float(v)
        else:
            print(__doc__)
            return 2
    failed = []

    def check(ok, what):
        print(("ok   " if ok else "FAIL ") + what)
        if not ok:
            failed.append(what)

    address = nr.lan_address()
    procs = []
    with tempfile.TemporaryDirectory(prefix="cm0102-guestprofile-") as work:
        shots = shots or work
        os.makedirs(shots, exist_ok=True)

        def start(name, steps):
            p, e = nr.start(program, game, work, name, dr.scaled(steps, slow), shots, 1, {}, online=False)
            procs.append((name, p, e))
            return p

        host = start("host", dr.host_steps(220000, finish=False))
        host_log = os.path.join(shots, "host-stderr.txt")
        try:
            ready = nr.wait_for(host_log, f"screen {dr.STATUS_BUILD}", host, 300 * slow)
            check(ready, "the host reaches Manager Status with its own manager")
            if ready:
                p1 = start("join1", dr.join_steps(1, address))
                p1.wait(timeout=240 * slow)
                time.sleep(4 * slow)
                h_before = len(text(host_log))
                p2 = start("join2", join_steps(2, address, take_back=True))
                # join3 joins once join2's first profile was asked for (its dump is 10.5 s after the click)
                nr.wait_for(os.path.join(shots, "join2-stderr.txt"), "join2-3-profile", p2, 120 * slow)
                p3 = start("join3", join_steps(3, address))
                for name, p, _ in procs[1:]:
                    try:
                        p.wait(timeout=300 * slow)
                    except subprocess.TimeoutExpired:
                        pass
            try:
                host.wait(timeout=300 * slow)
            except subprocess.TimeoutExpired:
                pass
        finally:
            for _, p, err in procs:
                if p.poll() is None:
                    p.kill()
                    p.wait()
                err.close()

        h = text(host_log)
        boxes = [l for l in h.splitlines() if "message box from" in l]
        check(not boxes, f"1 the host shows no box of the game: {boxes[:3]}")
        after = h[h_before:] if ready else ""

        def shown(before, now):
            """The share of the screen that changed from dump before to dump now (a new screen: most of it;
            "Contacting Server..." in the left bar: under 2 %)."""
            a, b = (os.path.join(shots, f"{x}.bmp") for x in (before, now))
            return smoke_run.differing_share(a, b) if os.path.exists(a) and os.path.exists(b) else 0.0

        first = shown("join2-2-club", "join2-3-profile")
        check("guest profile: no manager on channel" in after and "from 0x870869" in after,
              "2 the host builds join2's profile on a channel with no manager (the getter's call at 0x870864)")
        check(first > 0.3, f"2 join2 sees the profile, not \"Contacting Server...\" ({first:.0%} of the screen changed)")
        again = shown("join2-6-back", "join2-7-profile")
        back = shown("join2-5-status", "join2-6-back")
        check(back > 0.003 and again > 0.3,
              f"3 join2 takes its manager back and the profile opens again ({back:.1%}, {again:.0%} changed)")
        own = shown("join2-3-profile", "join2-7-profile")
        check(own > 0.003, f"3 with the manager, the profile shows the manager's view of the player, not the one "
                           f"without a manager ({own:.1%} differs)")
        j3 = shown("join3-1-status", "join3-2-club")
        check(j3 > 0.3, f"4 join3 reaches the club screen from Manager Status meanwhile ({j3:.0%} changed)")
        cmp = shown("join3-5-compare-menu", "join3-6-compare")
        check("(from 0x88c525)" in after and cmp > 0.15,
              f"6 join3's Compare two chosen players gives the original's dialog, no box ({cmp:.0%} changed)")
        for name, p, _ in procs:
            check(p.returncode == 0, f"5 {name} ended with code {p.returncode}")
    print("guest profile run: " + ("PASS" if not failed else f"FAIL ({len(failed)})"))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
