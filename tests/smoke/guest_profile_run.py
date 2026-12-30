#!/usr/bin/env python3
"""A guest with no manager opens a player's profile (issue: "scout_manager..cpp 762" on the host, 20 December 2026).

Usage:
    python3 tests/smoke/guest_profile_run.py <cm0102_recomp> <game folder> [--shots <folder>] [--slow k]
        [--no-masking] [--junk-low-page] [--host-attributes stars|hidden] [--host-amounts] [--host-squad]

--no-masking makes the host's game with the rule option "No attribute masking" on (settings.txt): every manager sees
every attribute, and so does a guest with no manager. Check 3 then asks for no hidden attribute, and check 5 for the
same profile with and without the manager.
--host-attributes gives the host that attribute_display and --no-masking (docs/research/2026-12-22-patch-screens-1.md):
check 9 then asks that the attributes in the screens the host builds for the guests are numbers in their own colours,
because the choice is the host's own (attr_display.c).
--host-amounts gives the host more_offer_amounts, a choice that holds for every manager (check 10): in the game join2 opens
the list of amounts of a bid for Michael Owen.
--host-squad gives the host any_squad_status and facilities_number, choices of its own screens (check 11): in the game
join2 opens General Info of Southampton, and the Contract tab of a player of its squad.
--junk-low-page gives the host RECOMP_TEST_LOW_PAGE=1: the bytes the compare dialog reads for a slot with no manager
(guest 0x24..0x3c, see guest_profile.c) hold other values, as a stray write could leave them, and the checks must pass.
The host also gets RECOMP_GUARD=1 (rt.c), so a read past the browser build's memory stops it, as it would the page.

A LAN run of four games on this computer, with Online play off (no lobby), built on tests/smoke/dropin_run.py.
Three cases (the owner's acceptance of 20 December 2026, review C216): a manager who dropped and reconnects (join2,
on Manager Status before its password), a new guest with no manager (join3), and the manager back after its password
(join2 again). Each opens a player's profile and asks to compare, from the profile's Action and from the left bar.

    host   makes the network game "Bosman", its own manager with Arsenal, and waits on Manager Status. It clicks
           Finish after join2 (FINISH_MS), the game starts, and it quits after join2 is done.
    join1  joins, makes the manager "Join Two" with the second club of Select Team, and quits: a drop. Its club goes
           on holiday.
    join2  joins. The host opens Manager Status for it (setup_on_network_player_joined 0x838a80) before it takes a
           manager: its channel has no human manager ([0xb74c26 + channel * 0x300] is 0). It clicks Arsenal, the
           host's club, on its row of Manager Status, then a player of Arsenal's squad: the host builds the
           player's profile (staff_screens_build_profile_screen 0x870700) for join2's channel.
           - The build asks the scout manager for the two players to compare (SCOUT_MANAGER::get_compare_player
             0x7f7920, called at 0x870864 and 0x870875). With no manager on the channel the getter shows the error
             box with scout_manager.cpp line 762 (0x2fa, at 0x7f7964) on the HOST and returns 0, and the guest sees
             "Contacting Server..." until someone clicks Ok there. src/recomp_rt/win/guest_profile.c returns 0
             without the box.
           - The profile's cells come from 0x543440 with viewer 0 (no manager), which gives the true attributes. A
             guest with no manager now sees the view of a manager who knows nothing: "-" (guest_profile.c).
           - Action, Compare Players, Compare two chosen players: the profile's action 0x888260 asks the getter
             (0x888f20, 0x888f2f), finds no players and opens the compare dialog (0x888fee to 0x88c440). The dialog's
             build 0x88c460 reads the slot's manager [+0x39], [+0x24] (0x88c496..0x88c4a3) before any test of it:
             with no manager that is guest memory 0x24..0x3c, in the guest's thread block (RT_FS_BASE 0), and the
             wrap of 0x88c460 (guest_profile.c) gives the build zeros there, so it draws no picture
             (--junk-low-page). It then asks the getter again (0x88c520,
             0x88c52f) and shows the original's "Can not compare players". Okay closes it.
           It waits while join3 plays, then goes back to Manager Status, clicks its old manager's row, types the
           password, opens the same player (the manager's own view at once) and compares from the Action again. It
           clicks Finish; in the game it opens its left bar section and clicks Compare two chosen players, the side
           bar item 0x434 (built at 0x75ef29, handled at 0x7633af): the dialog again, then Okay.
    join3  (a new guest) joins after join2's first profile, while join2's manager is still on holiday (else the host
           gives it Enter Name), and does what join2 did with no manager: the profile and the Action's compare. The
           left bar of a guest with no manager is Add Manager, Chat and Exit Game: the item 0x434 is in the section
           of a manager in the game only.

Checks:
    1 the host shows no message box of the game (no "scout_manager..cpp" box, no other)
    2 the host builds join2's first profile for its channel with no manager there (the runtime's line from the call
      at 0x870864), and join2's screen after the click is the profile, not "Contacting Server..."
    3 the profiles of join2 and join3 with no manager hide every attribute (the runtime's line for each channel), and
      both see the same screen: no manager's knowledge in it, the host's included
    4 join3 reaches Manager Status and the club screen meanwhile: the host is not stuck in a box
    5 join2 takes its manager back (its row goes from On Holiday to Playing) and the same profile shows the manager's
      own view at once, which differs from the view with no manager; every game ends with code 0
    6 Compare two chosen players from the profile's Action gives the original's dialog, and Okay closes it: join2 and
      join3 with no manager (the host built it through the getter at 0x88c520 with no box), join2 with its manager
    7 in the game, join2's left bar item Compare two chosen players (0x434) gives the dialog, and Okay closes it
      (the picture is the dialog of 6; the screen under it may change by itself)
    10 with --host-amounts, join2's list of a bid has the 23 amounts of the option, not the original's 20
    11 with --host-squad, join2's Contract tab has no row Squad Status and its General Info no number
    8 a guest with no manager has no manager's section on its left bar (the joiner's screen log), so no item 0x434
"""
import os
import re
import subprocess
import sys
import tempfile
import time

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import network_run as nr  # noqa: E402
import dropin_run as dr  # noqa: E402
import smoke_run  # noqa: E402
from patch_options_run import green_rows  # noqa: E402

CLUB_LINK = "click 420 193"         # Manager Status: the club of the first row (the host's Arsenal)
PLAYER_ROW = "click 225 209"       # the club's squad: the first player, Holloway (GK)
ACTION = "click 720 14"             # the profile's Action drop-down
LEFT_MANAGER = "click 45 165"       # in the game, the left bar's section of the manager (his name)
LEFT_COMPARE = "click 188 323"      # its item Compare two chosen players (0x434, built at 0x75ef29)
OKAY = "click 445 572"              # the compare dialog's Okay
TITLE, RIGHT_OF_BAR = (100, 10, 790, 70), (100, 0, 800, 600)
BACK = "click 358 572"              # the Back bar


FINISH_MS = 235000                  # the host's Finish, from its Manager Status


def compare_steps(n, t, tag, row):
    """Action, Compare Players, Compare two chosen players on the open profile, then the dialog's Okay. row: the y of
    Compare Players in the Action menu (99 with no manager; 183 with one, whose menu has five more items before it).
    The submenu opens level with it, and its third item is Compare two chosen players. The dumps
    join<n>-<tag>-menu, -compare and -okay. About 16 s."""
    return [
        f"{t} {ACTION}",
        f"{t + 3000} move 700 {row}",       # Action: Compare Players (a submenu, opened by the pointer)
        f"{t + 6000} dump {{d}}/join{n}-{tag}-menu.bmp",
        f"{t + 6500} move 600 {row}",       # along the submenu's first row
        f"{t + 7000} click 527 {row + 43}", # Compare two chosen players
        f"{t + 12000} dump {{d}}/join{n}-{tag}-compare.bmp",
        f"{t + 12500} {OKAY}",
        f"{t + 16000} dump {{d}}/join{n}-{tag}-okay.bmp",
    ]


def bid_steps(n, t):
    """In the game: Find, Player, Michael Owen, Action, Approach To Buy, the list of the Transfer Fee. About 40 s."""
    return [f"{t} click 45 300", f"{t + 3000} click 140 352", f"{t + 9000} type Owen", f"{t + 11500} press return",
            f"{t + 18000} click 180 294", f"{t + 24000} {ACTION}", f"{t + 27000} click 700 59",
            f"{t + 33000} click 519 220", f"{t + 37000} dump {{d}}/join{n}-14-bid.bmp"]


def squad_steps(n, t):
    """In the game: Find, Club, Southampton, General Info; then a player of its squad, his Contract tab. In a game of
    one computer both options show there (its league runs, so the club is assessed, any_squad_status.c). About 50 s."""
    return [f"{t} click 45 300", f"{t + 3000} click 122 311", f"{t + 9000} type Southampton", f"{t + 11500} press return",
            f"{t + 18000} click 180 208", f"{t + 24000} click 720 97", f"{t + 29000} dump {{d}}/join{n}-14-club.bmp",
            f"{t + 30000} click 168 97", f"{t + 35000} click 225 264", f"{t + 41000} click 445 97",
            f"{t + 46000} dump {{d}}/join{n}-15-contract.bmp"]


def join_steps(n, address, take_back=False, bid=False, squad=False):
    """A joiner that arrives on Manager Status with no manager, opens a player of the host's club and asks to compare.
    With take_back it then resumes the manager on holiday (the second row, password pw) and does the same again."""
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
    steps += compare_steps(n, t, "4", 99)
    t += 17000
    if take_back:
        t += 40000                          # the second guest (join3) joins and compares meanwhile: a manager must
                                            # still be on holiday for it to get Manager Status, not Enter Name
        steps += [
            f"{t} {BACK}",
            f"{t + 4000} {BACK}",
            f"{t + 8000} dump {{d}}/join{n}-5-status.bmp",
            f"{t + 8500} click 150 211",    # Manager Status: the second row, the manager on holiday
            f"{t + 12500} click 445 340",   # the password field
            f"{t + 13000} type pw",
            f"{t + 14500} click 705 572",   # Ok (ends the text entry)
            f"{t + 16000} click 705 572",   # Ok
            f"{t + 20000} dump {{d}}/join{n}-6-back.bmp",
            f"{t + 20500} {CLUB_LINK}",
            f"{t + 25000} {PLAYER_ROW}",
            f"{t + 30000} dump {{d}}/join{n}-7-profile.bmp",
        ]
        t += 31000
        steps += compare_steps(n, t, "8", 183)
        t += 17000
        steps += [
            f"{t} {BACK}",
            f"{t + 4000} {BACK}",
            f"{t + 8000} dump {{d}}/join{n}-9-status.bmp",
            f"{t + 8500} click 705 572",    # Manager Status: Finish (the host finishes after it: the game starts)
            f"{t + 60000} dump {{d}}/join{n}-10-game.bmp",
            f"{t + 60500} {LEFT_MANAGER}",
            f"{t + 63500} dump {{d}}/join{n}-11-manager.bmp",
            f"{t + 64000} {LEFT_COMPARE}",
            f"{t + 69000} dump {{d}}/join{n}-12-compare.bmp",
            f"{t + 69500} {OKAY}",
            f"{t + 73000} dump {{d}}/join{n}-13-okay.bmp",
        ]
        t += 75000
        if bid:
            steps += bid_steps(n, t)
            t += 39000
        if squad:
            steps += squad_steps(n, t)
            t += 60000
    steps += [f"{t + 1000} quit"]
    return steps


def text(path):
    return open(path, errors="replace").read() if os.path.exists(path) else ""


def main(argv):
    args = argv[1:]
    if len(args) < 2:
        print(__doc__)
        return 2
    program, game = os.path.abspath(args[0]), os.path.abspath(args[1])
    shots, slow, no_masking, junk, shown_as, amounts, squad = None, 1.0, False, False, None, False, False
    rest = args[2:]
    while rest:
        k = rest.pop(0)
        if k == "--no-masking":
            no_masking = True
            continue
        if k == "--junk-low-page":
            junk = True
            continue
        if k == "--host-amounts":
            amounts = True
            continue
        if k == "--host-squad":
            squad = True
            continue
        v = rest.pop(0) if rest else None
        if k == "--shots" and v:
            shots = os.path.abspath(v)
        elif k == "--slow" and v:
            slow = float(v)
        elif k == "--host-attributes" and v in ("stars", "hidden"):
            shown_as, no_masking = v, True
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
            settings = ["no_attribute_masking = on"] if no_masking and name == "host" else []
            # RECOMP_GUARD=1: the host faults where the browser build's memory ends, as the browser would
            env = {"RECOMP_TEST_LOW_PAGE": "1", "RECOMP_GUARD": "1"} if junk and name == "host" else {}
            if amounts and name == "host":
                settings.append("more_offer_amounts = on")
            if squad and name == "host":
                settings += ["any_squad_status = on", "facilities_number = on"]
            if shown_as and name == "host":
                settings.append(f"attribute_display = {shown_as}")
                env["RECOMP_COLOUR_LOG"] = "1"      # a line for each attribute; the host itself opens no profile
            p, e = nr.start(program, game, work, name, dr.scaled(steps, slow), shots, 1, env, online=False,
                            settings=settings)
            procs.append((name, p, e))
            return p

        # The host clicks Finish on Manager Status after join2's Finish, and stays in the game until join2 is done.
        host = start("host", dr.host_steps(FINISH_MS)[:-1] + [f"{150000 + 40000 * amounts + 60000 * squad} quit"])
        host_log = os.path.join(shots, "host-stderr.txt")
        try:
            ready = nr.wait_for(host_log, f"screen {dr.STATUS_BUILD}", host, 300 * slow)
            check(ready, "the host reaches Manager Status with its own manager")
            if ready:
                p1 = start("join1", dr.join_steps(1, address))
                p1.wait(timeout=240 * slow)
                time.sleep(4 * slow)
                h_before = len(text(host_log))
                p2 = start("join2", join_steps(2, address, take_back=True, bid=amounts, squad=squad))
                # join3 joins once join2 has its first profile, while join2's manager is still on holiday
                nr.wait_for(os.path.join(shots, "join2-stderr.txt"), "join2-3-profile", p2, 150 * slow)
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

        def shown(before, now, box=None):
            """The share of the screen, or of the box (x1, y1, x2, y2), that changed from dump before to dump now (a new
            screen: most of it; "Contacting Server..." in the left bar: under 2 %)."""
            a, b = (os.path.join(shots, f"{x}.bmp") for x in (before, now))
            return smoke_run.differing_share(a, b, box) if os.path.exists(a) and os.path.exists(b) else 0.0

        first = shown("join2-2-club", "join2-3-profile")
        check("guest profile: no manager on channel" in after and "from 0x870869" in after,
              "2 the host builds join2's profile on a channel with no manager (the getter's call at 0x870864)")
        check(first > 0.3, f"2 join2 sees the profile, not \"Contacting Server...\" ({first:.0%} of the screen changed)")
        hidden = sorted({l.split("channel ")[1].split()[0] for l in after.splitlines()
                         if "guest profile: channel" in l and "knows nothing of player" in l})
        if no_masking:
            check(not hidden, f"3 with No attribute masking on, a guest with no manager sees every attribute, as every "
                              f"manager does: no hidden profile (channels {hidden})")
        else:
            check(len(hidden) >= 2, f"3 the profile of join2 and of join3, each with no manager, hides every attribute "
                                f"(\"-\"), as for a manager who knows nothing: channels {hidden}")
        same = shown("join2-3-profile", "join3-3-profile")
        check(os.path.exists(os.path.join(shots, "join3-3-profile.bmp")) and same == 0.0,
              f"3 join2 and join3 see the same profile with no manager: no one's knowledge in it ({same:.1%} differs)")
        again = shown("join2-6-back", "join2-7-profile")
        back = shown("join2-5-status", "join2-6-back")
        check(back > 0.003 and again > 0.3,
              f"5 join2 takes its manager back and the profile opens again ({back:.1%}, {again:.0%} changed)")
        own = shown("join2-3-profile", "join2-7-profile")
        if no_masking:   # the left bar differs (Chat comes with the manager): the screen right of it
            a, b = (os.path.join(shots, f"join2-{x}-profile.bmp") for x in (3, 7))
            same_view = smoke_run.differing_share(a, b, box=(95, 0, 800, 600)) if os.path.exists(b) else 1.0
            check(same_view == 0.0, f"5 with No attribute masking on, the profile with the manager is the one without, "
                                    f"right of the left bar ({same_view:.1%} differs)")
        else:
            check(own > 0.003, f"5 with the manager the profile shows the manager's view of the player at once, not the "
                           f"one without a manager ({own:.1%} differs)")
        j3 = shown("join3-1-status", "join3-2-club")
        check(j3 > 0.3, f"4 join3 reaches the club screen from Manager Status meanwhile ({j3:.0%} changed)")
        for who, tag in (("join2", "4"), ("join3", "4"), ("join2", "8")):
            cmp = shown(f"{who}-{tag}-menu", f"{who}-{tag}-compare")
            ok = shown(f"{who}-{tag}-compare", f"{who}-{tag}-okay")
            check(cmp > 0.15 and ok > 0.15, f"6 {who}'s Compare two chosen players ({'with' if tag == '8' else 'no'} "
                                            f"manager) gives the original's dialog and Okay closes it "
                                            f"({cmp:.0%}, {ok:.0%} changed)")
        check("(from 0x88c525)" in after, "6 the host built the dialog for a channel with no manager without a box")
        # The screen under the dialog is the squad or, on a day with matches, Latest Scores, which turns its pages. So the
        # start of the game is read from the title alone, and the dialog is compared with the one of 6, right of the left bar.
        game = shown("join2-9-status", "join2-10-game", TITLE)
        before, dialog, closed = (shown("join2-8-compare", f"join2-{x}", RIGHT_OF_BAR)
                                  for x in ("11-manager", "12-compare", "13-okay"))
        check(game > 0.05 and before > 0.05 and dialog < 0.005 and closed > 0.05,
              f"7 in the game, join2's left bar item Compare two chosen players (0x434) gives the original's dialog and "
              f"Okay closes it (the title {game:.0%} changed; against the dialog of 6: {before:.0%}, {dialog:.1%}, {closed:.0%})")
        if amounts:
            rows = round(green_rows(Image.open(os.path.join(shots, "join2-14-bid.bmp")).convert("RGB"), (390, 0, 505, 600)) / 21)
            check(rows == 23, f"10 the host has more offer amounts on, and join2's list of a bid is as long: {rows} of 23 amounts")
        if squad:
            opened = shown("join2-13-okay", "join2-14-club", TITLE), shown("join2-14-club", "join2-15-contract", TITLE)
            said = [l for l in after.splitlines() if "recomp: squad status" in l or "recomp: training facilities" in l]
            # The open tab has a yellow frame: a stand-in player's Contract tab does not open, and would prove nothing.
            tab = Image.open(os.path.join(shots, "join2-15-contract.bmp")).convert("RGB").crop((380, 78, 510, 82)).getdata()
            framed = sum(r > 200 and g > 200 and b < 90 for r, g, b in tab) > 100
            check(min(opened) > 0.05 and framed and not said,
                  f"11 the host shows every squad status and the facilities as a number, and join2's General Info and Contract "
                  f"tab are the original's ({opened[0]:.0%} and {opened[1]:.0%} of the title changed; {said[:2]})")
        bars = [l.split("left bar ", 1)[1] for l in text(os.path.join(shots, "join3-stderr.txt")).splitlines()
                if "left bar " in l]
        in_game = [l for l in text(os.path.join(shots, "join2-stderr.txt")).splitlines()
                   if "left bar " in l and "|Join Two|Competitions|" in l]
        check(bars and not any("|Competitions|" in b for b in bars) and bool(in_game),
              "8 the left bar of a guest with no manager has no manager's section (Add Manager, Chat, Exit Game), so "
              "no item 0x434; join2's has it in the game")
        if shown_as:
            values = re.findall(r'profile value "([^"]*)" colour (\S+)', after)
            numbers = [v for v in values if v[0].strip().isdigit()]
            check(len(numbers) > 50 and len({c for _, c in numbers}) > 2 and not any("*" in t for t, _ in values),
                  f"9 the host shows its own attributes as {shown_as}, and the guests see numbers in their colours "
                  f"({len(numbers)} numbers, {len({c for _, c in numbers})} colours)")
        for name, p, _ in procs:
            check(p.returncode == 0, f"5 {name} ended with code {p.returncode}")
    print("guest profile run: " + ("PASS" if not failed else f"FAIL ({len(failed)})"))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
