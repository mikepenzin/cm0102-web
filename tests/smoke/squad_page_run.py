#!/usr/bin/env python3
"""A club above 50 players (rule option squad_size_limit, docs/specs/2026-12-14-squad-size-limit.md): the European squad
and the Squad Numbers screens cover the players of both pages, 1-50 and 51-75 (faults F204 and F208).

Usage:
    python3 tests/smoke/squad_page_run.py <cm0102_recomp> <game folder> [--saves <folder>] [--keep <folder>]

A club of 70 players, five of the 50 and three of the extra slots registered for Europe, gets the news of the registration
or of the squad numbers (the test switch RECOMP_TEST_SQUAD_SEEN, src/recomp_rt/win/squad_seen_test.c, which logs the list
on the screen, the club's registrations and its numbers). The clicks are a player's:
    submit   in the last stage, where two registered players may be taken out and the squad may be two more: one player
             taken out and two chosen on each page, and one more of each that the limits refuse; a look at a player's
             profile; Submit, a game day, the save, a load
    cancel   the same choices, Back
    clear    the same choices, Clear
    auto     Auto on the second page, then clicks on more players than the 25 allow
    thirty   Auto with the rule european_squad_30
    numbers  Auto, the second page, a number that a player of the first page holds, Clear, Auto, Submit
    full     the 50 players of the first page hold 1 to 50, 77 is held on the other page: 77 dragged onto 1, 1 onto 77 and
             77 onto 1 again, Submit, a game day, the save, a load
    onto     the same page: after the first drag, 1 is dropped on the number of a player of the page
    none     the first player has no number and 1 to 50 are held, 50 on the other page: a click on his box, then 77 dropped
             on him
--saves keeps the saved game of the club and takes it from there the next time. About six minutes.
"""
import os
import re
import shutil
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import squad_size_run as size  # noqa: E402
import fixtures  # noqa: E402

SWITCH = "RECOMP_TEST_SQUAD_SEEN"
PAGE, AUTO, CLEAR = "click 445 155", "click 592 155", "click 718 155"
BACK, SUBMIT, YES = "click 358 573", "click 704 573", "click 705 572"
ROWS = [round(229 + 22.6 * i) for i in range(12)]          # the player boxes of the European squad, two columns


def timed(clicks, start=1000, gap=900):
    """The steps of a list of clicks; a number in it is a longer wait."""
    out, t = [], start
    for c in clicks:
        if isinstance(c, int):
            t += c
        else:
            out.append(f"{t} {c}")
            t += 100 if c.startswith("dump") else gap
    return out + [f"{t + 1500} quit"]


OPEN = ["click 400 133", 700, "click 172 230", 2500]       # the first news item, Respond
TURN = [600, PAGE, 1500]
FIRST = [f"click 128 {y}" for y in (ROWS[9], ROWS[0], ROWS[1])]                             # out, in, in
SECOND = [f"click 451 {y}" for y in (ROWS[6], ROWS[9])] + [f"click 128 {y}" for y in ROWS[:3]]  # out, no, in, in, no
PROFILE = [f"click 200 {ROWS[0]}", 1500, BACK, 1500]
CHOICES = OPEN + FIRST + TURN + SECOND + PROFILE + ["dump {d}/second.bmp"] + TURN
DAY = [2500] + [c for _ in range(12) for c in ("click 45 120", 900)] + [15000]      # Continue Game, over the news
RUNS = {
    "submit": ("last-stage", CHOICES + TURN + [SUBMIT, 1500, YES] + DAY, {}, 1),
    "cancel": ("last-stage", CHOICES + [BACK, 2000], {}, None),
    "clear": ("last-stage", CHOICES + [CLEAR, 2000], {}, None),
    "auto": ("euro", OPEN + TURN + [AUTO, 2000] + [f"click 451 {y}" for y in ROWS] + [1000], {}, None),
    "thirty": ("euro", OPEN + TURN + [AUTO, 2000] + [f"click 451 {y}" for y in ROWS] + [1000], {}, None),
    "numbers": ("numbers", OPEN + [AUTO, 1500] + TURN + ["move 606 242", "down 606 242", "move 600 250", "move 128 274",
                                                         "up 128 274", 1500, "dump {d}/dropped.bmp", CLEAR, 1500, AUTO, 1500]
                + TURN + [SUBMIT, 1500, YES, 2000], {}, None),
}
ONE, HIGH, BOX, NEXT_BOX = (124, 220), (151, 526), (128, 274), (128, 297)     # numbers 1 and 77, the first players' boxes


def drag(a, b):
    return [f"move {a[0]} {a[1]}", f"down {a[0]} {a[1]}", f"move {a[0] + 6} {a[1] + 4}", f"move {b[0]} {b[1]}",
            f"up {b[0]} {b[1]}", 1500]


FULL = OPEN + TURN + TURN                                  # the test sets the numbers at the first look, then a new build
RUNS.update({
    "full": ("numbers,full", FULL + drag(HIGH, ONE) + drag(ONE, HIGH) + drag(HIGH, ONE) + ["dump {d}/dragged.bmp", SUBMIT,
                                                                                          1500, YES] + DAY, {}, 1),
    "onto": ("numbers,full", FULL + drag(HIGH, ONE) + drag(ONE, NEXT_BOX), {}, None),
    "none": ("numbers,none-free", FULL + [f"click {BOX[0]} {BOX[1]}", 1500] + drag(HIGH, BOX), {}, None),
})
CLUB = re.compile(r"squad seen: club: chosen (\d+), registered (\d+) \((\d+) in extra slots, sum (\w+)\), taken out (\d+); "
                  r"numbers: (\d+) open, (\d+) submitted, (\d+) without, (\d+) twice; 1 has staff (-?\d+), 77 staff (-?\d+)")
LIST = re.compile(r"squad seen: list: (\d+) players, (\d+) not on the first list, (\d+) of the club not on this one; "
                  r"chosen (\d+), registered (\d+), taken out (\d+) in it")
SHOWN = re.compile(r"\b(No|\d+) Players? Selected")


def play(program, game, work, save, name, what, steps, options, days=None, ready=None):
    folder = os.path.join(work, name)
    os.makedirs(folder)
    shutil.copyfile(save, os.path.join(folder, "squads.sav"))
    path = os.path.join(folder, "steps.txt")
    with open(path, "w") as f:
        f.write("\n".join(steps) + "\n")
    out = os.path.join(folder, "out")
    fixtures.play(program, game, folder, "squads.sav", path, out, "classic", list(options.items()), days, {SWITCH: what},
                  ready)
    with open(os.path.join(out, "stderr.txt"), errors="replace") as f:
        log = f.read()
    return log, os.path.join(out, "samesave.sav")


def clubs(log):
    return [dict(zip(("chosen", "in", "extra", "who", "out", "open", "submitted", "without", "twice", "one", "high"),
                     (x if i == 3 else int(x) for i, x in enumerate(m)))) for m in CLUB.findall(log)]


def lists(log):
    return [tuple(map(int, m)) for m in LIST.findall(log)]


def shown(log):
    return [0 if n == "No" else int(n) for n in SHOWN.findall(log)]


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    keep = argv[argv.index("--keep") + 1] if "--keep" in argv else None
    checks = []

    def check(what, good, detail=""):
        checks.append((what, bool(good), detail))

    with tempfile.TemporaryDirectory(prefix="cm0102-squad-page-") as work:
        folder = os.path.abspath(argv[argv.index("--saves") + 1]) if "--saves" in argv else os.path.join(work, "saves")
        save = os.path.join(folder, "day-0.sav")
        if not os.path.exists(save):
            os.makedirs(folder, exist_ok=True)
            shutil.copyfile(size.new_game(program, game, work, "75")[1], save)
        thirty = os.path.join(folder, "day-0-thirty.sav")          # a rule option stays with its game
        if not os.path.exists(thirty):
            os.makedirs(os.path.join(work, "thirty-game"))
            shutil.copyfile(size.new_game(program, game, os.path.join(work, "thirty-game"), "75",
                                          [("european_squad_30", "on")])[1], thirty)
        os.environ.pop("RECOMP_TEST_SQUAD_SIZE", None)
        with ThreadPoolExecutor(3) as pool:
            got = dict(zip(RUNS, pool.map(lambda n: play(program, game, work, thirty if n == "thirty" else save, n, RUNS[n][0], timed(RUNS[n][1]),
                                                         RUNS[n][2], RUNS[n][3]), RUNS)))
        log = got["submit"][0]
        may = re.search(r"may register (\d+) more players", got["auto"][0])
        check("the news of the registration counts the registered players of the extra slots (F204)",
              may and int(may.group(1)) == 25 - 8, f"{may.group(1) if may else 'no'} more may be registered with 8 in")
        pages, states, counts = lists(log), clubs(log), shown(log)
        new = max((p[1] for p in lists(got["auto"][0])), default=0)      # no other screen between the two pages
        check("European squad: the button shows the players of the other page", new >= 10, f"{new} new players in the list")
        made = [s for s in states if s["chosen"] or s["out"]]
        last = made[-1] if made else {"chosen": 0, "out": 0, "in": 0}
        check("European squad: a click on each page chooses or takes out, the limits hold over both, turning keeps it",
              (last["chosen"], last["out"], last["in"]) == (4, 2, 6),
              f"{last['chosen']} chosen, {last['out']} taken out, {last['in']} others registered")
        second = [p for p in pages if p[1]]
        check("European squad: the second page is the same after a player's profile and after a turn",
              second and len({p[:3] for p in second}) == 1, f"{sorted({p[1] for p in second})} new players")
        check("European squad: the count on the screen is that of both pages",
              made and counts and counts[-1] == last["in"] + last["chosen"], f"{counts[-1] if counts else 'no'} shown")
        end = states[-1]
        check("European squad: Submit registers the choices of both pages",
              not end["chosen"] and not end["out"] and end["in"] == last["in"] + last["chosen"],
              f"{end['in']} registered, {end['chosen']} still chosen, {end['out']} still to be taken out")
        again = clubs(play(program, game, work, got["submit"][1], "loaded", "watch", timed([4000]), {},
                           ready="wait loaded")[0]) \
            if os.path.exists(got["submit"][1]) else []
        check("European squad: a save and a load keep them", again and again[0]["who"] == end["who"] and
              again[0]["in"] == end["in"], f"{again[0]['in'] if again else 'no save'}, before it {end['in']}")
        for run in ("cancel", "clear"):
            states = clubs(got[run][0])
            touched = any(s["chosen"] for s in states) and any(s["out"] for s in states)
            check(f"European squad: {'Back' if run == 'cancel' else 'Clear'} leaves every player as before, on both pages",
                  touched and (states[0]["chosen"], states[0]["out"], states[0]["who"]) ==
                  (states[-1]["chosen"], states[-1]["out"], states[-1]["who"]),
                  f"{states[-1]['chosen']} chosen, {states[-1]['out']} taken out, {states[-1]['in']} registered")
        counts = shown(got["clear"][0])
        check("European squad: after Clear the count is that of the registered", counts and counts[-1] == 8, f"{counts[-1:]}")
        for run, limit in (("auto", 25), ("thirty", 30)):
            total = [s["chosen"] + s["in"] for s in clubs(got[run][0])]
            counts = shown(got[run][0])
            check(f"European squad: Auto on the second page fills it to {limit}, and no click goes above it",
                  total and max(total) == limit == max(counts), f"{max(total)} registered or chosen, {max(counts)} shown")
        pages, states = lists(got["numbers"][0]), clubs(got["numbers"][0])
        new = max((p[1] for p in pages), default=0)
        check("Squad Numbers: the button shows the players of the other page", new >= 10 and any(p[2] == new for p in pages),
              f"{new} new players in the list")
        check("Squad Numbers: a number of the other page's player that is given away has one holder",
              len(states) > 2 and not any(s["twice"] for s in states), f"{max(s['twice'] for s in states)} numbers twice")
        check("Squad Numbers: Clear takes the numbers of both pages", any(not s["open"] for s in states[1:-1]),
              f"{min((s['open'] for s in states[1:-1]), default='no')} left")
        check("Squad Numbers: Submit submits the numbers of both pages", states[-1]["submitted"] > 50 and not states[-1]["open"],
              f"{states[-1]['submitted']} submitted, {states[-1]['open']} not")
        states = clubs(got["full"][0])
        start = next((i for i, s in enumerate(states) if s["high"] >= 0 and s["open"] > 60), None)
        moves = [(s["one"], s["high"]) for s in states[start:]] if start is not None else []
        a, b = moves[0] if moves else (0, 0)
        check("Squad Numbers, a full page: 77 of the other page and 1 change places, both ways, each time",
              moves[1:4] == [(b, a), (a, b), (b, a)] and not any(s["twice"] for s in states[start:]),
              f"{len(moves) - 1} changes, {max((s['twice'] for s in states[start or 0:]), default='no')} numbers twice")
        turns = len(lists(got["full"][0]))
        check("Squad Numbers, a full page: the list is as it was after each drag", turns == 3, f"{turns} lists for 3 pages")
        end = states[-1]
        again = clubs(play(program, game, work, got["full"][1], "full-loaded", "watch", timed([4000]), {},
                           ready="wait loaded")[0]) if os.path.exists(got["full"][1]) else []
        check("Squad Numbers, a full page: Submit, a save and a load keep it",
              again and not end["open"] and (end["one"], end["high"]) == (b, a) == (again[0]["one"], again[0]["high"]) and
              not again[0]["twice"] and not again[0]["open"], f"{end['submitted']} submitted")
        states = clubs(got["onto"][0])
        end = states[-1]
        check("Squad Numbers, a full page: a number of the other page dropped on a player's number changes place with it",
              end["one"] not in (a, b) and end["high"] == a and not end["without"] and not end["twice"],
              f"{end['without']} without a number, {end['twice']} numbers twice")
        states = [s for s in clubs(got["none"][0]) if s["high"] >= 0 and s["open"] > 60]
        check("Squad Numbers, 1 to 50 all held: a click gives no number, and 77 dropped on the player leaves its holder",
              len(states) == 2 and [s["without"] for s in states] == [1, 1] and states[0]["high"] != states[1]["high"] and
              not any(s["twice"] for s in states), f"{len(states) - 1} changes")
        if keep:
            os.makedirs(keep, exist_ok=True)
            for name, (log, path) in got.items():
                for f in os.listdir(os.path.dirname(path)):
                    if f.endswith((".bmp", ".txt")):
                        shutil.copyfile(os.path.join(os.path.dirname(path), f), os.path.join(keep, f"{name}-{f}"))
    ok = True
    for what, good, detail in checks:
        print(f"{'ok  ' if good else 'FAIL'} {what}{': ' + detail if detail else ''}")
        ok &= good
    print("squad pages: all ok" if ok else "squad pages: FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
