#!/usr/bin/env python3
"""Any club's finances, your manager's attributes and the hidden attributes column (options any_club_finances,
manager_attributes and hidden_attributes, the patches See Any Team's Finances, Human Manager Attributes and Show Hidden
Attributes of the CM0102 Patcher community): each screen shows more with the option on, and the game plays the same.

Usage:
    python3 tests/smoke/patch_options_run.py <cm0102_recomp> <game folder> [--dir <fixtures folder>]

prematch.sav (tests/fixtures, classic mode, a 2025/26 database; the human manager Test Smoke at Alavés):
- finances: Find, Club, "Real", the first club (Acireale, not Alavés), General Info, the View menu. The menu is taller
  with the option on (Finances, Income, Expenditure under General Info and Stats; src/recomp_rt/win/club_finances.c);
  choosing its third entry shows the Finances view.
- manager: Find, Non-Player, "Smoke", Test Smoke's profile. With the option on it has a Profile tab first, with his
  attributes (src/recomp_rt/win/manager_attributes.c); off, the tabs start with Injuries & Bans.
- hidden: Find, Player, "Haaland", his profile. With the option on it has 11 more value labels (the 4th column,
  src/recomp_rt/win/groups.c; RECOMP_COLOUR_LOG=1 logs each), and every value of the run off in the same order first.
Two kinds of runs:
- screens (no game days): the menu, the view, the tabs and the profile, each with the option off and on;
- same screens (two game days, then a save): the runs on and off open the same screens (the View menu, closed with
  Escape; the profile's tabs, left with Back) and must save the same bytes. Opening a different screen changes the game
  in the original too: in prematch.sav, opening Alavés's own Finances view (the original shows it) and not opening it
  give different saves after two days, so a run that opens the new view is not compared with one that does not.
  The hidden column is not compared either: a profile drawn with more cells changes the game afterwards, the
  Bosman Edition's own attribute_groups too (Haaland's profile with the groups on and off, the option hidden_attributes
  off: different saves after two days, in the same parts; without the profile the same save). The same-save runs
  hidden-on and hidden-off (smoke_run.py), which open no profile, show the option itself changes nothing.
"""
import filecmp
import os
import re
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
FIXTURES = os.path.join(HERE, "..", "fixtures", "fixtures.py")
DAYS = ["30000 click 45 120", "40000 click 45 120", "50000 click 45 120", "60000 click 45 120"]
FIND_CLUB = ["1000 click 45 300", "2500 click 122 311", "5000 type Real", "7000 press return", "10000 click 180 208",
             "13000 click 720 97", "15000 click 172 135"]
FIND_PLAYER = ["1000 click 45 300", "2500 click 140 352", "6000 type Haaland", "8000 press return", "11000 click 180 208"]
FIND_MANAGER = ["1000 click 45 300", "2500 click 122 332", "5000 type Smoke", "7000 press return", "10000 click 180 208"]
# name: (option, steps, game days or None)
CASES = {
    "finances": ("any_club_finances", FIND_CLUB + ["17000 dump {d}/menu.bmp", "17500 click 160 200", "19500 dump {d}/view.bmp",
                                                   "20000 quit"], None),
    "manager": ("manager_attributes", FIND_MANAGER + ["13000 dump {d}/tabs.bmp", "13500 click 169 97", "16000 dump {d}/profile.bmp",
                                                      "17000 quit"], None),
    "hidden": ("hidden_attributes", FIND_PLAYER + ["15000 dump {d}/profile.bmp", "16000 quit"], None),
    "finances-days": ("any_club_finances", FIND_CLUB + ["17000 press escape", "18000 click 360 573"] + DAYS, 2),
    "manager-days": ("manager_attributes", FIND_MANAGER + ["13000 click 360 573"] + DAYS, 2),
}


def run(program, game, work, extra, case, on):
    option, steps, days = CASES[case]
    out = os.path.join(work, f"{case}-{'on' if on else 'off'}")
    path = os.path.join(work, f"{case}.steps")
    with open(path, "w") as f:
        f.write("\n".join(steps + DAYS) + "\n")
    r = subprocess.run([sys.executable, FIXTURES, "play", program, game, "prematch.sav", path, out, *extra,
                        "--set", f"{option}={'on' if on else 'off'}", *(["--days", str(days)] if days else [])],
                       env=dict(os.environ, RECOMP_COLOUR_LOG="1"), capture_output=True, text=True)
    return r.returncode, out


def bmp(path):
    from PIL import Image
    return Image.open(path).convert("RGB")


def green_rows(img, box):
    """Rows of the box with a pixel of the menus' green (the View menu's entries)."""
    x0, y0, x1, y1 = box
    return sum(1 for y in range(y0, y1) if any((lambda p: p[1] > 120 and p[0] < 90 and p[2] < 90)(img.getpixel((x, y)))
                                                for x in range(x0, x1, 2)))


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    extra = argv[3:]
    checks = []
    with tempfile.TemporaryDirectory(prefix="cm0102-patch-options-") as work:
        res = {(c, on): run(program, game, work, extra, c, on) for c in CASES for on in (False, True)}
        for c in CASES:
            (a, off), (b, on) = res[(c, False)], res[(c, True)]
            checks.append((f"{c}: both runs end well", a == 0 and b == 0, f"codes {a}, {b}"))
            if CASES[c][2]:
                same = all(os.path.exists(os.path.join(x, "samesave.sav")) for x in (off, on)) and \
                    filecmp.cmp(os.path.join(off, "samesave.sav"), os.path.join(on, "samesave.sav"), shallow=False)
                checks.append((f"{c}: the same screens, two game days: the saves on and off are the same byte for byte", same, ""))
        fin_off, fin_on = (os.path.join(work, f"finances-{s}") for s in ("off", "on"))
        m_off, m_on = green_rows(bmp(os.path.join(fin_off, "menu.bmp")), (110, 145, 230, 260)), green_rows(bmp(os.path.join(fin_on, "menu.bmp")), (110, 145, 230, 260))
        checks.append(("finances: the View menu has three more entries with the option on", m_on > m_off + 40, f"{m_off} and {m_on} rows"))
        v_off, v_on = bmp(os.path.join(fin_off, "view.bmp")), bmp(os.path.join(fin_on, "view.bmp"))
        checks.append(("finances: the third entry shows another view on than off", v_off.crop((110, 150, 790, 400)).tobytes() != v_on.crop((110, 150, 790, 400)).tobytes(), ""))
        t_off, t_on = bmp(os.path.join(work, "manager-off", "tabs.bmp")), bmp(os.path.join(work, "manager-on", "tabs.bmp"))
        checks.append(("manager: the profile's tabs differ (a Profile tab first with the option on)", t_off.crop((100, 80, 790, 115)).tobytes() != t_on.crop((100, 80, 790, 115)).tobytes(), ""))
        p_off, p_on = bmp(os.path.join(work, "manager-off", "profile.bmp")), bmp(os.path.join(work, "manager-on", "profile.bmp"))
        checks.append(("manager: the Profile tab shows rows of attributes (on), not the off run's tab", p_off.crop((110, 150, 790, 280)).tobytes() != p_on.crop((110, 150, 790, 280)).tobytes(), ""))
        def values(case, on):
            path = os.path.join(work, f"{case}-{'on' if on else 'off'}", "stderr.txt")
            log = open(path, errors="replace").read() if os.path.exists(path) else ""
            return [t for t in re.findall(r'recomp: profile value "([^"]*)" colour', log) if t.strip()]
        h_off, h_on = values("hidden", False), values("hidden", True)
        checks.append(("hidden: the profile has 11 more values with the option on", len(h_off) >= 25 and len(h_on) == len(h_off) + 11,
                       f"{len(h_off)} and {len(h_on)} values"))
        checks.append(("hidden: the hidden values are 1 to 20", all(t.strip().isdigit() and 1 <= int(t) <= 20 for t in h_on[len(h_off):]) if len(h_on) > len(h_off) else False,
                       ", ".join(h_on[len(h_off):])))
        keep = os.environ.get("PATCH_OPTIONS_KEEP")
        if keep:
            import shutil
            shutil.copytree(work, keep, dirs_exist_ok=True)
    ok = True
    for what, good, detail in checks:
        print(f"{'ok  ' if good else 'FAIL'} {what}{': ' + detail if detail else ''}")
        ok &= good
    print("patch options: all ok" if ok else "patch options: FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
