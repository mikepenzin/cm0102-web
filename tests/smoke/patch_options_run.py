#!/usr/bin/env python3
"""Any club's finances, your manager's attributes, all jobs together, chairmen's attributes and School: wonderkids only
(options any_club_finances, manager_attributes, all_jobs_together, chairman_attributes and school_wonderkids, the patches See Any Team's Finances,
Human Manager Attributes, All Available Jobs In One Place and Chairman Attributes of the CM0102 Patcher community; since
0.8.1 any_club_finances, and hidden_attributes, are the Bosman Edition's own, whose tests are its own): each screen shows more with the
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
- school: Find, Player, "School" (src/recomp_rt/win/school_search.c): off the original's list of every player under 18,
  on the wonderkids only (19 or younger, potential 180 or more), so the list differs (start.sav: off 61 pages from
  Arrowsmith, on one list from Mantorras, Mido, Glen Johnson). The search's list changes the
  game in the original too (docs/research/2026-12-01-school-search.md), so there is no same-save case; the smoke runs
  school-on and school-off (smoke_run.py) keep the game the same where School is never typed.
- jobs-days, chairman-days: England's page (the same list on and off) and Arsène Wenger's profile (not a chairman):
  the same screens drawn the same, two game days, the same save. International and Hill-Wood's profile draw more with
  the option on, and the saves after them differ in the parts of memory layout only
  (docs/research/2026-12-04-jobs-and-chairman-options.md), so those are not compared.
- history, history-league: on holiday to 15.9.01, back, Find, Player, "Kanu", his History tab
  (src/recomp_rt/win/history_apps.c): history_appearances split against total and against league. Only the Apps cell of
  the 2001/02 row differs (1 (1) against 2). The values are not on and off, so the runs "-off" and "-on" are split and
  the other value.
- history-days, history-total-days: Kanu's History tab with no holiday (database seasons: no substitute appearances),
  split against league and total: the same screen, two game days, the same save.
- compare: Kanu's profile, Action, Compare Players, Set as 1st; the same for Owen as 2nd; Compare two chosen players
  (src/recomp_rt/win/compare_ask.c). Off, each asks first (the click on Yes is in both runs; on, it falls on the
  profile's grey Next); on, the profile stays as it was. The comparison at the end is the same picture.
- amounts: Owen's bid, the list of the Transfer Fee; Kanu's Set Transfer Status, the list of the Asking Price, its
  last amount (src/recomp_rt/win/bid_list.c): 20 and 10 amounts off, 23 and 23 on, and 175 million is the price.
- attributes, attributes-hidden: numbers against stars and against hidden (src/recomp_rt/win/columns.c, attr_display.h):
  Kanu's profile, Arsenal's squad list, training and the player search in their Attributes views. The log of the
  labels (RECOMP_COLOUR_LOG) has numbers off; on, no number at all.
- future: Oleg Luzhny's Transfer tab (src/recomp_rt/win/future_line.c): "Thinks Patrick Vieira is an essential squad
  member" on a dark band off, as the line under it on; nothing else of the screen changes.
- attributes-compare-days, attributes-compare-hidden-days: the comparison of Kanu and Owen, and two game days.
- attributes-original-days, attributes-original-hidden-days: the same with Team views off, the original's comparison: its
  differences show as stars (0 stays) or "-", none as a number.
- compare-days, amounts-days, attributes-days, attributes-hidden-days, future-days: the same screens on and off, two game
  days, the same save (compare: the menu is opened and closed, nobody is chosen; amounts: the two screens without a list
  opened). The attributes ones open all their screens: a label's letters move the game's heap (attr_display.c).
prematch.sav (tests/fixtures, classic mode, a 2025/26 database; the human manager Test Smoke at Alavés):
- finances: Find, Club, "Real", the first club (Acireale, not Alavés), General Info, the View menu. The menu is taller
  with the option on (Finances, Income, Expenditure under General Info and Stats; src/recomp_rt/win/club_finances.c);
  choosing its third entry shows the Finances view.
- manager: Find, Non-Player, "Smoke", Test Smoke's profile. With the option on it has a Profile tab first, with his
  attributes (src/recomp_rt/win/manager_attributes.c); off, the tabs start with Injuries & Bans.
Two kinds of runs:
- screens (no game days): the menu, the view, the tabs and the profile, each with the option off and on;
- same screens (two game days, then a save): the runs on and off open the same screens (the View menu, closed with
  Escape; the profile's tabs, left with Back) and must save the same bytes. Opening a different screen changes the game
  in the original too: in prematch.sav, opening Alavés's own Finances view (the original shows it) and not opening it
  give different saves after two days, so a run that opens the new view is not compared with one that does not.
"""
import filecmp
import os
import re
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
FIXTURES = os.path.join(HERE, "..", "fixtures", "fixtures.py")
def days_from(t):
    """Continue Game four times, for steps that take longer than DAYS leaves them."""
    return [f"{t + 10000 * i} click 45 120" for i in range(4)]


DAYS = ["30000 click 45 120", "40000 click 45 120", "50000 click 45 120", "60000 click 45 120"]
FIND_CLUB = ["1000 click 45 300", "2500 click 122 311", "5000 type Real", "7000 press return", "10000 click 180 208",
             "13000 click 720 97", "15000 click 172 135"]
# start.sav: Find, Player, "School" (capital S): the search code School, its list.
# The rows of the list "Players Matching" (800x600).
SCHOOL_LIST = (110, 195, 790, 540)
FIND_SCHOOL = ["1000 click 45 300", "2500 click 140 352", "6000 type School", "8000 press return"]
FIND_PLAYER = ["1000 click 45 300", "2500 click 140 352", "6000 type Haaland", "8000 press return", "11000 click 180 208"]
# start.sav: Test Smoke's menu, Job Information (England), the View menu, International.
JOBS = ["1000 click 45 165", "2500 click 152 365", "5000 click 172 155", "6500 click 165 179"]
# start.sav: Find, Non-Player, "Hill-Wood": Peter Hill-Wood, Arsenal's chairman, his profile (the Profile tab first).
# start.sav: Find, Non-Player, "Wenger": Arsène Wenger, Arsenal's manager (not a chairman), his profile.
FIND_WENGER = ["1000 click 45 300", "2500 click 122 332", "5000 type Wenger", "7000 press return", "10000 click 180 208"]
FIND_CHAIRMAN = ["1000 click 45 300", "2500 click 122 332", "5000 type Hill-Wood", "7000 press return", "10000 click 180 208"]
CLUB_CHAIRMAN = ["1000 click 45 165", "2500 click 152 156", "5000 click 720 97", "7500 click 190 398"]
FIND_MANAGER = ["1000 click 45 300", "2500 click 122 332", "5000 type Smoke", "7000 press return", "10000 click 180 208"]
# start.sav: on holiday to 15.9.01 (Kanu's 2001/02 row reads 1 (1) by then), back (a click on
# holiday asks "Return from holiday ?", Yes), Find, Player, "Kanu": Nwankwo Kanu, Arsenal, his History tab.
HOLIDAY = ["2500 click 45 165", "wait popup", "1000 click 150 427", "wait screen:0x6b2d80", "1000 click 705 572",
           "wait day:15.9.01 600000", "500 click 45 165", "2000 click 705 572"]
FIND_KANU = ["4500 click 45 300", "6000 click 140 352", "9500 type Kanu", "11500 press return", "15000 click 180 208",
             "17500 click 720 97"]
# start.sav, no holiday: Kanu's History tab (database seasons: no substitute appearances), then Back.
KANU_HISTORY = ["1000 click 45 300", "2500 click 140 352", "6000 type Kanu", "8000 press return", "11500 click 180 208",
                "14000 click 720 97"]
# The History tab: the Apps cell of the career list's first row (2001/02), and the whole screen.
APPS_CELL = (388, 203, 446, 222)
# start.sav: a player's profile through Find; row is the place of the name in the list (Michael Owen: the fifth).
def find_player(name, row, t=0):
    return [f"{t + 1000} click 45 300", f"{t + 2500} click 140 352", f"{t + 6000} type {name}", f"{t + 8000} press return",
            f"{t + 11500} click 180 {row}"]


KANU, OWEN = find_player("Kanu", 208), find_player("Owen", 294)
# Compare Players in his Action menu opens its own list to the left: Set as 1st, Set as 2nd, Compare two chosen players.
COMPARE = KANU + ["14000 dump {d}/profile.bmp", "14500 click 722 14", "15500 move 695 267", "16500 click 525 269",
                  "18500 dump {d}/first.bmp", "19000 click 705 573"] + find_player("Owen", 294, 20000) + \
    ["34000 click 722 14", "35000 move 700 183", "36000 click 525 206", "38000 click 705 573", "40000 click 722 14",
     "41000 move 700 183", "42000 click 525 227", "44500 dump {d}/compare.bmp", "45000 quit"]
AMOUNTS = OWEN + ["14000 click 722 14", "15500 click 700 59", "18000 click 519 220", "19500 dump {d}/bid.bmp",
                  "20000 press escape", "21000 click 360 573"] + find_player("Kanu", 208, 22000) + \
    ["36000 click 722 14", "37500 click 700 59", "40000 click 632 200", "41500 dump {d}/price.bmp", "42000 click 690 471",
     "43500 dump {d}/chosen.bmp", "44000 quit"]
# The profile; Arsenal's squad and its training, and the player search, each in its View menu's Attributes.
ATTRIBUTES = KANU + ["14000 dump {d}/profile.bmp", "14500 click 45 165", "16000 click 152 156", "19000 click 172 135",
                     "20500 click 163 263", "22500 dump {d}/squad.bmp", "23000 click 307 527", "25500 click 297 135",
                     "27000 click 290 179", "29000 dump {d}/training.bmp", "29500 click 360 573", "31500 click 45 165",
                     "33000 click 166 302", "36000 click 297 135", "37500 click 292 242", "39500 dump {d}/search.bmp"]
LUZHNY = find_player("Luzhny", 208) + ["14000 click 582 97", "16500 dump {d}/future.bmp"]
# The Future line of Luzhny that names Vieira, and the screen's rest.
FUTURE_LINE = (250, 252, 782, 270)
# name: (option, steps, game days or None[, save[, (value off, value on)]])
CASES = {
    "finances": ("any_club_finances", FIND_CLUB + ["17000 dump {d}/menu.bmp", "17500 click 160 200", "19500 dump {d}/view.bmp",
                                                   "20000 quit"], None),
    "manager": ("manager_attributes", FIND_MANAGER + ["13000 dump {d}/tabs.bmp", "13500 click 169 97", "16000 dump {d}/profile.bmp",
                                                      "17000 quit"], None),
    "finances-days": ("any_club_finances", FIND_CLUB + ["17000 press escape", "18000 click 360 573"] + DAYS, 2),
    "manager-days": ("manager_attributes", FIND_MANAGER + ["13000 click 360 573"] + DAYS, 2),
    "jobs": ("all_jobs_together", JOBS + ["9000 dump {d}/jobs.bmp", "9500 quit"], None, "start.sav"),
    # allleagues.sav (fixtures.py make --all): England's page. Only with --cases jobs-nation (the save is large).
    "jobs-nation": ("all_jobs_together", JOBS[:2] + ["9000 dump {d}/england.bmp", "9500 quit"], None, "allleagues.sav"),
    "chairman": ("chairman_attributes", FIND_CHAIRMAN + ["13000 dump {d}/profile.bmp", "13500 quit"], None, "start.sav"),
    "chairman-club": ("chairman_attributes", CLUB_CHAIRMAN + ["10500 dump {d}/profile.bmp", "11000 quit"], None, "start.sav"),
    "school": ("school_wonderkids", FIND_SCHOOL + ["12000 dump {d}/school.bmp", "12500 quit"], None, "start.sav"),
    # England's page (start.sav has England's leagues only: the same list on and off) and a manager's profile (no
    # chairman lines): the same screens drawn the same, so the same save after two days.
    "jobs-days": ("all_jobs_together", JOBS[:2] + ["7000 dump {d}/england.bmp", "8000 click 360 573"] + DAYS, 2, "start.sav"),
    "chairman-club-days": ("chairman_attributes", CLUB_CHAIRMAN[:3] + ["7500 dump {d}/staff.bmp", "8500 click 360 573"] + DAYS, 2, "start.sav"),
    "chairman-days": ("chairman_attributes", FIND_WENGER + ["13000 dump {d}/wenger.bmp", "14000 click 360 573"] + DAYS, 2, "start.sav"),
    # history_appearances: Kanu's History tab after the holiday, split against total and against league.
    "history": ("history_appearances", HOLIDAY + FIND_KANU + ["20000 dump {d}/history.bmp", "20500 quit"], None, "start.sav",
                ("split", "total")),
    "history-league": ("history_appearances", HOLIDAY + FIND_KANU + ["20000 dump {d}/history.bmp", "20500 quit"], None,
                       "start.sav", ("split", "league")),
    # The same screen at each value, then two days: the same save.
    "history-days": ("history_appearances", KANU_HISTORY + ["16500 dump {d}/history.bmp", "17500 click 360 573"] + DAYS, 2,
                     "start.sav", ("split", "league")),
    "history-total-days": ("history_appearances", KANU_HISTORY + ["16500 dump {d}/history.bmp", "17500 click 360 573"] + DAYS,
                           2, "start.sav", ("split", "total")),
    "compare": ("compare_without_asking", COMPARE, None, "start.sav"),
    "compare-days": ("compare_without_asking", KANU + ["14500 click 722 14", "15500 move 695 267", "17500 press escape",
                                                       "18500 click 360 573"] + DAYS, 2, "start.sav"),
    "amounts": ("more_offer_amounts", AMOUNTS, None, "start.sav"),
    "amounts-days": ("more_offer_amounts", OWEN + ["14000 click 722 14", "15500 click 700 59", "18500 click 360 573",
                                                   "21000 click 360 573"] + DAYS, 2, "start.sav"),
    "attributes": ("attribute_display", ATTRIBUTES + ["40000 quit"], None, "start.sav", ("numbers", "stars")),
    "attributes-hidden": ("attribute_display", ATTRIBUTES + ["40000 quit"], None, "start.sav", ("numbers", "hidden")),
    "attributes-days": ("attribute_display", ATTRIBUTES + ["40500 click 360 573"] + days_from(43000), 2, "start.sav",
                        ("numbers", "stars")),
    "attributes-hidden-days": ("attribute_display", ATTRIBUTES + ["40500 click 360 573"] + days_from(43000), 2, "start.sav",
                               ("numbers", "hidden")),
    "attributes-compare-days": ("attribute_display", COMPARE[:-1] + ["45500 click 360 573"] + days_from(48000), 2,
                                "start.sav", ("numbers", "stars")),
    "attributes-compare-hidden-days": ("attribute_display", COMPARE[:-1] + ["45500 click 360 573"] + days_from(48000), 2,
                                       "start.sav", ("numbers", "hidden")),
    # The original's comparison (Team views off): its differences between the two players.
    "attributes-original-days": ("attribute_display", COMPARE[:-1] + ["45500 click 360 573"] + days_from(48000), 2,
                                 "start.sav", ("numbers", "stars"), ("squad_views=off",)),
    "attributes-original-hidden-days": ("attribute_display", COMPARE[:-1] + ["45500 click 360 573"] + days_from(48000), 2,
                                        "start.sav", ("numbers", "hidden"), ("squad_views=off",)),
    "future": ("clear_future_line", LUZHNY + ["17000 quit"], None, "start.sav"),
    "future-days": ("clear_future_line", LUZHNY + ["17500 click 360 573"] + DAYS, 2, "start.sav"),
}


OPTIONAL = {"jobs-nation"}


def run(program, game, work, extra, case, on):
    option, steps, days = CASES[case][:3]
    save = CASES[case][3] if len(CASES[case]) > 3 else "prematch.sav"
    values = CASES[case][4] if len(CASES[case]) > 4 else ("off", "on")
    more = [x for setting in (CASES[case][5] if len(CASES[case]) > 5 else ()) for x in ("--set", setting)]
    out = os.path.join(work, f"{case}-{'on' if on else 'off'}")
    path = os.path.join(work, f"{case}.steps")
    with open(path, "w") as f:
        f.write("\n".join(steps) + "\n")
    r = subprocess.run([sys.executable, FIXTURES, "play", program, game, save, path, out, *extra,
                        "--set", f"{option}={values[1] if on else values[0]}", *more, *(["--days", str(days)] if days else [])],
                       env=dict(os.environ, RECOMP_COLOUR_LOG="1"), capture_output=True, text=True)
    return r.returncode, out


def bmp(path):
    from PIL import Image
    return Image.open(path).convert("RGB")


def blank(img, box):
    """The picture with the box painted black."""
    out = img.copy()
    out.paste((0, 0, 0), box)
    return out


def right_of_side_bar(img):
    return img.crop((100, 0, 800, 600)).tobytes()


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
    # A name with "=" before it is that case alone ("=attributes-days"), so that cases can run beside each other.
    cases = [c for c in CASES if "=" + c in (only or ()) or c in (only or ()) or (c not in OPTIONAL and (only is None or c.split("-")[0] in only))]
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
        if "school" in cases:
            s_off, s_on = (bmp(os.path.join(work, f"school-{x}", "school.bmp")) for x in ("off", "on"))
            checks.append(("school: Find, Player, \"School\" lists other players with the option on (wonderkids only) than off",
                           s_off.crop(SCHOOL_LIST).tobytes() != s_on.crop(SCHOOL_LIST).tobytes(), ""))
        for c, want in (("history", "2 for 1 (1)"), ("history-league", "his league appearances, 2")):
            if c not in cases:
                continue
            h_off, h_on = (bmp(os.path.join(work, f"{c}-{x}", "history.bmp")) for x in ("off", "on"))
            # The screen right of the side bar: the holiday ends by the clock, so the side bar's date can differ.
            others = lambda im: blank(im, APPS_CELL).crop((100, 0, 800, 600)).tobytes()
            checks.append((f"{c}: Kanu's 2001/02 appearances differ from split ({want}), and nothing else of the screen does",
                           h_off.crop(APPS_CELL).tobytes() != h_on.crop(APPS_CELL).tobytes() and others(h_off) == others(h_on), ""))
        if "compare" in cases:
            pic = {(x, n): right_of_side_bar(bmp(os.path.join(work, f"compare-{x}", f"{n}.bmp")))
                   for x in ("off", "on") for n in ("profile", "first", "compare")}
            checks.append(("compare: off, Set as 1st asks first (another screen); on, the profile stays",
                           pic["off", "first"] != pic["off", "profile"] and pic["on", "first"] == pic["on", "profile"], ""))
            checks.append(("compare: Compare two chosen players shows the same two players on and off",
                           pic["off", "compare"] == pic["on", "compare"] != pic["on", "profile"], ""))
        if "amounts" in cases:
            # A row is 21 pixels high. The long list of the asking price opens to the right of the arrow, the short one under it.
            boxes = {("off", "bid"): (390, 0, 505, 600), ("on", "bid"): (390, 0, 505, 600),
                     ("off", "price"): (515, 0, 635, 600), ("on", "price"): (645, 0, 760, 600)}
            rows = {k: round(green_rows(bmp(os.path.join(work, f"amounts-{k[0]}", f"{k[1]}.bmp")), box) / 21)
                    for k, box in boxes.items()}
            checks.append(("amounts: the bid's list has 20 amounts off, 23 on; the asking price's 10 off, 23 on",
                           list(rows.values()) == [20, 23, 10, 23], str(rows)))
            price = [bmp(os.path.join(work, f"amounts-{x}", "chosen.bmp")).crop((500, 190, 625, 210)).tobytes()
                     for x in ("off", "on")]
            checks.append(("amounts: a click on 175 million sets the asking price", price[0] != price[1], ""))
        for c, ok_value in (("attributes", r"\*{1,5}"), ("attributes-hidden", "-")):
            if c not in cases:
                continue
            values = {}
            for x in ("off", "on"):
                with open(os.path.join(work, f"{c}-{x}", "stderr.txt"), errors="replace") as f:
                    values[x] = [(m[1], m[2].strip()) for m in re.finditer(r'recomp: (\w+) value "([^"]*)" colour', f.read())]
            for kind, least in (("profile", 29), ("list", 300)):
                off = [v for k, v in values["off"] if k == kind]
                on = [v for k, v in values["on"] if k == kind]
                numbers = [i for i, v in enumerate(off) if v.isdigit()]
                checks.append((f"{c}: every number of the {kind} labels is {'stars' if c == 'attributes' else 'a dash'} on",
                               len(off) == len(on) and len(numbers) >= least and all(re.fullmatch(ok_value, on[i]) for i in numbers)
                               and all(off[i] == on[i] for i in range(len(off)) if not off[i].isdigit()),
                               f"{len(numbers)} numbers of {len(off)}, {len(on)} on"))
            for n in ("profile", "squad", "training", "search"):
                a, b = (bmp(os.path.join(work, f"{c}-{x}", f"{n}.bmp")) for x in ("off", "on"))
                checks.append((f"{c}: the {n} screen shows it", a.tobytes() != b.tobytes(), ""))
        for c in ("attributes-compare-days", "attributes-compare-hidden-days"):
            if c in cases:
                a, b = (right_of_side_bar(bmp(os.path.join(work, f"{c}-{x}", "compare.bmp"))) for x in ("off", "on"))
                checks.append((f"{c}: the comparison shows it", a != b, ""))
        for c in ("attributes-original-days", "attributes-original-hidden-days"):
            if c not in cases:
                continue
            a, b = (right_of_side_bar(bmp(os.path.join(work, f"{c}-{x}", "compare.bmp"))) for x in ("off", "on"))
            with open(os.path.join(work, f"{c}-on", "stderr.txt"), errors="replace") as f:
                shown = [m[1].strip() for m in re.finditer(r'recomp: difference value "([^"]*)" colour', f.read())]
            stars = c == "attributes-original-days"
            left = [v for v in shown if v.isdigit() and not (stars and v == "0")]
            checks.append((f"{c}: the original's comparison shows no difference as a number", a != b and len(shown) >= 31 and not left,
                           f"{len(shown)} labels, numbers left: {left}"))
        if "future" in cases:
            a, b = (bmp(os.path.join(work, f"future-{x}", "future.bmp")) for x in ("off", "on"))
            light = [sum(im.crop((600, 252, 782, 270)).tobytes()) for im in (a, b)]
            checks.append(("future: the line that names Vieira has no dark band on, and nothing else of the screen changes",
                           light[1] > light[0] * 1.2 and blank(a, FUTURE_LINE).tobytes() == blank(b, FUTURE_LINE).tobytes(),
                           str(light)))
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
