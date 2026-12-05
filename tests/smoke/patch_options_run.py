#!/usr/bin/env python3
"""Any club's finances, your manager's attributes, the hidden attributes column, all jobs together and chairmen's
attributes (options any_club_finances, manager_attributes, hidden_attributes, all_jobs_together and
chairman_attributes, the patches See Any Team's Finances, Human Manager Attributes, Show Hidden Attributes, All
Available Jobs In One Place and Chairman Attributes of the CM0102 Patcher community): each screen shows more with the
option on, and the game plays the same.

Usage:
    python3 tests/smoke/patch_options_run.py <cm0102_recomp> <game folder> [--dir <fixtures folder>] [--cases a,b,...]

--cases runs those cases only (and their checks), for example --cases jobs,chairman (start.sav only); jobs-nation
(allleagues.sav, fixtures.py make --all) runs only when named.

start.sav (tests/fixtures, classic mode; Test Smoke at Arsenal, England's leagues only):
- jobs: Job Information (Test Smoke's menu), International: the national side of Ireland off; with the option on the
  clubs' open and insecure jobs too (src/recomp_rt/win/all_jobs.c). jobs-nation (allleagues.sav): England's page lists
  other nations' clubs on.
- chairman: Find, Non-Player, "Hill-Wood", Peter Hill-Wood's profile: his seven chairman lines on, none off
  (src/recomp_rt/win/chairman_attributes.c).
- chairman-club: Arsenal Squad, Finances & Info, General Info: a click on Peter Hill-Wood in the Non-Playing Staff list
  opens his profile with the option on (his seven lines); off his name is no link and the club screen stays.
- jobs-days, chairman-days: England's page (the same list on and off) and Arsène Wenger's profile (not a chairman):
  the same screens drawn the same, two game days, the same save. International and Hill-Wood's profile draw more with
  the option on, and the saves after them differ in the parts of memory layout only
  (docs/research/2026-12-04-jobs-and-chairman-options.md), so those are not compared.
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
# start.sav: Test Smoke's menu, Job Information (England), the View menu, International.
JOBS = ["1000 click 45 165", "2500 click 152 365", "5000 click 172 155", "6500 click 165 179"]
# start.sav: Find, Non-Player, "Hill-Wood": Peter Hill-Wood, Arsenal's chairman, his profile (the Profile tab first).
# start.sav: Find, Non-Player, "Wenger": Arsène Wenger, Arsenal's manager (not a chairman), his profile.
FIND_WENGER = ["1000 click 45 300", "2500 click 122 332", "5000 type Wenger", "7000 press return", "10000 click 180 208"]
FIND_CHAIRMAN = ["1000 click 45 300", "2500 click 122 332", "5000 type Hill-Wood", "7000 press return", "10000 click 180 208"]
CLUB_CHAIRMAN = ["1000 click 45 165", "2500 click 152 156", "5000 click 720 97", "7500 click 190 398"]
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
    "jobs": ("all_jobs_together", JOBS + ["9000 dump {d}/jobs.bmp", "9500 quit"], None, "start.sav"),
    # allleagues.sav (fixtures.py make --all): England's page. Only with --cases jobs-nation (the save is large).
    "jobs-nation": ("all_jobs_together", JOBS[:2] + ["9000 dump {d}/england.bmp", "9500 quit"], None, "allleagues.sav"),
    "chairman": ("chairman_attributes", FIND_CHAIRMAN + ["13000 dump {d}/profile.bmp", "13500 quit"], None, "start.sav"),
    "chairman-club": ("chairman_attributes", CLUB_CHAIRMAN + ["10500 dump {d}/profile.bmp", "11000 quit"], None, "start.sav"),
    # England's page (start.sav has England's leagues only: the same list on and off) and a manager's profile (no
    # chairman lines): the same screens drawn the same, so the same save after two days.
    "jobs-days": ("all_jobs_together", JOBS[:2] + ["7000 dump {d}/england.bmp", "8000 click 360 573"] + DAYS, 2, "start.sav"),
    "chairman-club-days": ("chairman_attributes", CLUB_CHAIRMAN[:3] + ["7500 dump {d}/staff.bmp", "8500 click 360 573"] + DAYS, 2, "start.sav"),
    "chairman-days": ("chairman_attributes", FIND_WENGER + ["13000 dump {d}/wenger.bmp", "14000 click 360 573"] + DAYS, 2, "start.sav"),
}


OPTIONAL = {"jobs-nation"}


def run(program, game, work, extra, case, on):
    option, steps, days = CASES[case][:3]
    save = CASES[case][3] if len(CASES[case]) > 3 else "prematch.sav"
    out = os.path.join(work, f"{case}-{'on' if on else 'off'}")
    path = os.path.join(work, f"{case}.steps")
    with open(path, "w") as f:
        f.write("\n".join(steps + DAYS) + "\n")
    r = subprocess.run([sys.executable, FIXTURES, "play", program, game, save, path, out, *extra,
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


def pill_rows(img):
    """Rows of the Job Information list (its purple Available / security pills, a row each 22 pixels)."""
    return sum(1 for y in range(187, 520, 22) if (lambda p: p[0] > 50 and p[1] < 20 and p[2] > 50)(img.getpixel((690, y))))


def number_rows(img):
    """Rows of the profile with an orange number in the chairman part's number column (x 300..345)."""
    return sum(1 for y in range(160, 300) if any((lambda p: p[0] > 150 and 30 < p[1] < 170 and p[2] < 60)(img.getpixel((x, y)))
                                                for x in range(300, 346)))


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    extra = argv[3:]
    only = None
    if "--cases" in extra:
        i = extra.index("--cases")
        only = set(extra[i + 1].split(","))
        del extra[i:i + 2]
    cases = [c for c in CASES if c in (only or ()) or (c not in OPTIONAL and (only is None or c.split("-")[0] in only))]
    checks = []
    with tempfile.TemporaryDirectory(prefix="cm0102-patch-options-") as work:
        res = {(c, on): run(program, game, work, extra, c, on) for c in cases for on in (False, True)}
        for c in cases:
            (a, off), (b, on) = res[(c, False)], res[(c, True)]
            checks.append((f"{c}: both runs end well", a == 0 and b == 0, f"codes {a}, {b}"))
            if CASES[c][2]:
                same = all(os.path.exists(os.path.join(x, "samesave.sav")) for x in (off, on)) and \
                    filecmp.cmp(os.path.join(off, "samesave.sav"), os.path.join(on, "samesave.sav"), shallow=False)
                checks.append((f"{c}: the same screens, two game days: the saves on and off are the same byte for byte", same, ""))
        if "finances" in cases:
            fin_off, fin_on = (os.path.join(work, f"finances-{s}") for s in ("off", "on"))
            m_off, m_on = green_rows(bmp(os.path.join(fin_off, "menu.bmp")), (110, 145, 230, 260)), green_rows(bmp(os.path.join(fin_on, "menu.bmp")), (110, 145, 230, 260))
            checks.append(("finances: the View menu has three more entries with the option on", m_on > m_off + 40, f"{m_off} and {m_on} rows"))
            v_off, v_on = bmp(os.path.join(fin_off, "view.bmp")), bmp(os.path.join(fin_on, "view.bmp"))
            checks.append(("finances: the third entry shows another view on than off", v_off.crop((110, 150, 790, 400)).tobytes() != v_on.crop((110, 150, 790, 400)).tobytes(), ""))
        if "manager" in cases:
            t_off, t_on = bmp(os.path.join(work, "manager-off", "tabs.bmp")), bmp(os.path.join(work, "manager-on", "tabs.bmp"))
            checks.append(("manager: the profile's tabs differ (a Profile tab first with the option on)", t_off.crop((100, 80, 790, 115)).tobytes() != t_on.crop((100, 80, 790, 115)).tobytes(), ""))
            p_off, p_on = bmp(os.path.join(work, "manager-off", "profile.bmp")), bmp(os.path.join(work, "manager-on", "profile.bmp"))
            checks.append(("manager: the Profile tab shows rows of attributes (on), not the off run's tab", p_off.crop((110, 150, 790, 280)).tobytes() != p_on.crop((110, 150, 790, 280)).tobytes(), ""))
        if "hidden" in cases:
            def values(case, on):
                path = os.path.join(work, f"{case}-{'on' if on else 'off'}", "stderr.txt")
                log = open(path, errors="replace").read() if os.path.exists(path) else ""
                return [t for t in re.findall(r'recomp: profile value "([^"]*)" colour', log) if t.strip()]
            h_off, h_on = values("hidden", False), values("hidden", True)
            checks.append(("hidden: the profile has 11 more values with the option on", len(h_off) >= 25 and len(h_on) == len(h_off) + 11,
                           f"{len(h_off)} and {len(h_on)} values"))
            checks.append(("hidden: the hidden values are 1 to 20", all(t.strip().isdigit() and 1 <= int(t) <= 20 for t in h_on[len(h_off):]) if len(h_on) > len(h_off) else False,
                           ", ".join(h_on[len(h_off):])))
        if "jobs" in cases:
            j_off, j_on = (pill_rows(bmp(os.path.join(work, f"jobs-{x}", "jobs.bmp"))) for x in ("off", "on"))
            checks.append(("jobs: International lists the clubs' jobs too with the option on (start.sav: England's four and Ireland)",
                           j_off == 1 and j_on == 5, f"{j_off} and {j_on} rows"))
        if "jobs-nation" in cases:
            n_off, n_on = (bmp(os.path.join(work, f"jobs-nation-{x}", "england.bmp")) for x in ("off", "on"))
            # The nation column (x 494..560): England's yellow in every row off; other nations' names on.
            rows_off, rows_on = pill_rows(n_off), pill_rows(n_on)
            checks.append(("jobs-nation: England's page lists more clubs with the option on (other nations' too, page buttons)",
                           rows_on == 16 and rows_off < rows_on and n_off.crop((494, 180, 600, 530)).tobytes() != n_on.crop((494, 180, 600, 530)).tobytes(),
                           f"{rows_off} and {rows_on} rows"))
        if "chairman" in cases:
            c_off, c_on = (number_rows(bmp(os.path.join(work, f"chairman-{x}", "profile.bmp"))) for x in ("off", "on"))
            checks.append(("chairman: Peter Hill-Wood's Profile tab has his seven numbers with the option on, none off",
                           c_off == 0 and c_on >= 7 * 6, f"{c_off} and {c_on} pixel rows"))
        if "chairman-club" in cases:
            # Off the click does nothing: the club screen stays (its own yellow text gives number rows too), so the
            # heading tells the screens apart: "Arsenal" off, "Peter Hill-Wood (Arsenal)" on.
            k_off, k_on = (bmp(os.path.join(work, f"chairman-club-{x}", "profile.bmp")) for x in ("off", "on"))
            c_on = number_rows(k_on)
            checks.append(("chairman-club: a click on Hill-Wood in Arsenal's staff list opens his profile (his numbers) with the option on, not off",
                           c_on >= 7 * 6 and k_off.crop((100, 15, 790, 70)).tobytes() != k_on.crop((100, 15, 790, 70)).tobytes(),
                           f"{c_on} pixel rows on"))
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
