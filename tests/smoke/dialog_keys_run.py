#!/usr/bin/env python3
"""A key pressed before a file dialog opens is not the dialog's (F183; docs/research/2026-12-25-dialog-waiting-key.md).

The window procedure 0x68d630 keeps the last key in 0xb67a04 until something takes it, however long ago it was pressed. The
File entry of the file dialog (0x5617c0) took it as it opened: a waiting Enter or Tab passed the cursor on to the entry of
the directory, so a name typed in Save Game went there, and no save was written; a waiting Backspace deleted a letter of
the name.

Usage:
    python3 tests/smoke/dialog_keys_run.py <cm0102_recomp> <game folder> <a saved game> [a part of a case's name]

Save Game: the career Alpha is loaded, a key is pressed on the news screen, then Save Game, "XY" and Ok. Checks that the
game writes AlphaXY.sav and makes no folder. Load Game: a key on the start screen, then the name is typed and the save
loads. A key pressed in the dialog itself still counts: Backspace there, then "XY", writes AlphXY.sav.
"""
import os
import shutil
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "fixtures"))
import fixtures  # noqa: E402

LOAD = fixtures.LOAD_STEPS
START = LOAD[:LOAD.index("wait setup") + 1]
DIALOG = "wait screen:0x58f7c0"
SAVE = ["1500 click 45 342", "3500 click 140 334", DIALOG]             # Game Options, Save Game
OK = ["2500 click 705 572", "4500 click 705 573", "8500 quit"]        # the first click may only end the typing


def save(before, typed=("500 type XY",)):
    return LOAD + before + SAVE + list(typed) + OK


def load(before):
    return START + before + ["1000 click 277 242", DIALOG, "500 type Alpha", "2500 click 705 572", "4500 click 705 573",
                             "wait first-news 60000", "500 quit"]


CASES = {                               # the steps, and the file that Save Game writes (None: the save loads)
    "Save Game": (save([]), "AlphaXY.sav"),
    "Save Game after Enter": (save(["500 press Return"]), "AlphaXY.sav"),
    "Save Game after Tab": (save(["500 press Tab"]), "AlphaXY.sav"),
    "Save Game after Backspace": (save(["500 press Backspace"]), "AlphaXY.sav"),
    "Save Game, typed as it opens": (save(["500 press Return"], ["0 type XY"]), "AlphaXY.sav"),
    "Save Game, Backspace in it": (save(["500 press Return"], ["0 press Backspace", "500 type XY"]), "AlphXY.sav"),
    "Load Game": (load([]), None),
    "Load Game after Enter": (load(["500 press Return"]), None),
}


def main(argv):
    if len(argv) not in (4, 5):
        print(__doc__)
        return 2
    program, game, source = (os.path.abspath(a) for a in argv[1:4])
    cases = {n: c for n, c in CASES.items() if len(argv) == 4 or argv[4] in n}
    failed = []

    with tempfile.TemporaryDirectory(prefix="cm0102-dialogkeys-") as work:
        def one(item):
            name, (steps, _) = item
            user = os.path.join(work, name.replace(" ", "-").replace(",", ""), "user")
            os.makedirs(user)
            shutil.copyfile(source, os.path.join(user, "Alpha.sav"))
            fixtures.write_settings(user, "classic", [])
            r, _ = fixtures.run(program, game, "classic", user, steps, {}, 300)
            left = os.listdir(user)
            return (r.returncode, sorted(n for n in left if n.lower().endswith(".sav")),
                    sorted(n for n in left if os.path.isdir(os.path.join(user, n))), "script reached first-news" in r.stderr)

        with ThreadPoolExecutor(2) as pool:
            for (name, (_, written)), (code, saves, folders, news) in zip(cases.items(), pool.map(one, cases.items())):
                want = sorted(["Alpha.sav"] + ([written] if written else []))
                ok = code == 0 and news and saves == want and "XY" not in "".join(folders)
                print(("ok   " if ok else "FAIL ") + f"{name}: " + (f"writes {written}" if written else "the typed save loads")
                      + ("" if ok else f" (code {code}, saves {saves}, folders {folders})"), flush=True)
                if not ok:
                    failed.append(name)
    print("PASS" if not failed else "FAIL")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
