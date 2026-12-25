#!/usr/bin/env python3
"""Play after a key on the start screen (F180; docs/research/2026-12-25-play-waiting-key.md).

The window procedure 0x68d630 keeps the last key in 0xb67a04 until something takes it. The start screen takes none, so
the File entry of the dialog that Play opens did (0x5617c0): a waiting Enter or Tab ends the typing there and passes the
cursor on to the entry of the directory. Play then typed the save's name into that: "Directory Not Found".

Usage:
    python3 tests/smoke/play_keys_run.py <cm0102_recomp> <game folder> <a saved game> [a part of a case's name]

Each case is a run that presses its keys on the start screen, then asks for Alpha.sav (the script's step "play", the
page's Play button) with Beta.sav beside it. Checks:
    - the save loads (the news screen comes), whichever key was pressed, also with the key still in the queue
    - what the player types after Play is not lost: Save Game's File entry takes "XY" and the game writes AlphaXY.sav
"""
import os
import shutil
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "fixtures"))
import fixtures  # noqa: E402

START = fixtures.LOAD_STEPS[:fixtures.LOAD_STEPS.index("wait setup") + 1]
ENTER, TAB, ESCAPE, SPACE = "press Return", "press Tab", "press Escape", "press Space"
SAVE_AS = ["1000 click 45 342",         # Game Options
           "3000 click 140 334",        # Save Game
           "5000 type XY",              # behind the name in the File entry
           "7000 click 705 572",        # Ok: the first click may only end the typing
           "9000 click 705 573",
           "13000 quit"]
# Only that it loads: the last of these keys can come after Play has ended. It then waits for the game's next dialog, as in
# the original (the doc, "The same in the game's own dialogs").
AS_IT_OPENS = "Enter as the dialog opens"
CASES = {                               # the steps on the start screen; Play at 2000 ms
    "no key": [],
    "Enter": [f"1000 {ENTER}"],
    "Tab": [f"1000 {TAB}"],
    "Escape": [f"1000 {ESCAPE}"],
    "Space": [f"1000 {SPACE}"],
    "Y": ["1000 char 121"],
    "N": ["1000 char 110"],
    "a click": ["1000 click 20 590"],
    "several keys": ["1000 char 97", f"1200 {ENTER}", f"1400 {ESCAPE}", "1600 char 121", f"1800 {ENTER}"],
    "keys still in the queue": [f"2000 {ENTER}"] * 4,
    AS_IT_OPENS: [f"{ms} {ENTER}" for ms in range(2005, 2200, 15)],
}


def main(argv):
    if len(argv) not in (4, 5):
        print(__doc__)
        return 2
    program, game, save = (os.path.abspath(a) for a in argv[1:4])
    cases = {n: k for n, k in CASES.items() if len(argv) == 4 or argv[4] in n}
    failed = []

    def check(ok, text):
        print(("ok   " if ok else "FAIL ") + text, flush=True)
        if not ok:
            failed.append(text)

    with tempfile.TemporaryDirectory(prefix="cm0102-playkeys-") as work:
        def one(item):
            name, keys = item
            user = os.path.join(work, name.replace(" ", "-"), "user")
            os.makedirs(user)
            for n in ("Alpha.sav", "Beta.sav"):
                shutil.copyfile(save, os.path.join(user, n))
            fixtures.write_settings(user, "classic", [])
            steps = START + keys + ["2000 play Alpha.sav", "wait first-news 60000"] + SAVE_AS
            r, _ = fixtures.run(program, game, "classic", user, steps, {}, 300)
            return name, r, sorted(n for n in os.listdir(user) if n.lower().endswith(".sav"))

        with ThreadPoolExecutor(2) as pool:
            for name, r, saves in pool.map(one, cases.items()):
                said = [line.split("play: ", 1)[1] for line in r.stderr.splitlines() if "recomp: play:" in line]
                loaded = "recomp: play: Alpha.sav: Ok" in r.stderr and "script reached first-news" in r.stderr
                check(loaded, f"{name}, then Play: the save loads" + ("" if loaded else f" (code {r.returncode}: {said})"))
                if loaded and name != AS_IT_OPENS:
                    check("AlphaXY.sav" in saves, f"{name}, then Play: what is typed later goes in ({saves})")
                if os.environ.get("PLAY_LOGS"):
                    with open(os.path.join(os.environ["PLAY_LOGS"], f"playkeys-{name.replace(' ', '-')}.txt"), "w") as f:
                        f.write(r.stderr)
    print("PASS" if not failed else "FAIL")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
