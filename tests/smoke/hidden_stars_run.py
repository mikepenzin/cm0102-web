#!/usr/bin/env python3
"""The options hidden_attributes (this fork's 4th column, groups.c) and attribute_display = stars together: the stars of the
four columns are of one size, 7 pixels in widescreen and 5 in classic, with a gap between two
(docs/research/2026-12-22-patch-screens-2.md).

    python3 tests/smoke/hidden_stars_run.py <cm0102_recomp> <game folder> [--out folder]

A check to run by hand, not a ctest: Nwankwo Kanu's profile in start.sav (FIXTURES_DIR names the folder), a minute.
"""
import argparse
import os
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
FIXTURES = os.path.join(HERE, "..", "fixtures", "fixtures.py")
# mode: the clicks on Find, Player and Kanu; the x of the four columns' values; the first row's y, a row's height, the size.
MODES = {"classic": (((45, 300), (140, 352), (180, 208)), ((242, 272), (393, 422), (551, 632), (744, 778)), 178, 17.0, 5),
         "widescreen": (((72, 400), (180, 444), (288, 277)), ((389, 434), (629, 674), (872, 1012), (1190, 1246)), 236, 22.55, 7)}


def run(a, out, mode):
    (find, player, kanu), _, _, _, _ = MODES[mode]
    folder, path = os.path.join(out, mode), os.path.join(out, mode + ".steps")
    with open(path, "w") as f:
        f.write(f"1000 click {find[0]} {find[1]}\n2500 click {player[0]} {player[1]}\n6000 type Kanu\n8000 press return\n"
                f"11500 click {kanu[0]} {kanu[1]}\n14500 dump {{d}}/profile.bmp\n15000 quit\n")
    r = subprocess.run([sys.executable, FIXTURES, "play", os.path.abspath(a.program), os.path.abspath(a.game), "start.sav", path,
                        folder, "--mode", mode, "--set", "hidden_attributes=on", "--set", "attribute_display=stars"],
                       env=dict(os.environ, RECOMP_HIDDEN_COLUMN="1"), capture_output=True, text=True)
    return r.returncode, os.path.join(folder, "profile.bmp")


def star_sizes(path, mode):
    """For each column the heights of its rows of stars (the first seven: the 3rd column's others are words)."""
    from PIL import Image
    img = Image.open(path).convert("RGB")
    _, columns, top, height, _ = MODES[mode]

    def star(p):                                # green, amber or red, and bright
        return max(p) > 150 and p[2] < 100
    sizes = []
    for x0, x1 in columns:
        rows = []
        for i in range(7):
            y0 = round(top + height * i)
            ys = [y for y in range(y0, y0 + int(height) + 1) if any(star(img.getpixel((x, y))) for x in range(x0, x1))]
            rows.append(ys[-1] - ys[0] + 1 if ys else 0)
        sizes.append(sorted(set(rows)))
    return sizes


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("program")
    ap.add_argument("game")
    ap.add_argument("--out")
    a = ap.parse_args()
    out = os.path.abspath(a.out or tempfile.mkdtemp(prefix="cm0102-hidden-stars-"))
    os.makedirs(out, exist_ok=True)
    with ThreadPoolExecutor(2) as ex:
        res = dict(zip(MODES, ex.map(lambda m: run(a, out, m), MODES)))
    ok = True
    for mode, (code, path) in res.items():
        sizes = star_sizes(path, mode) if code == 0 and os.path.exists(path) else []
        good = sizes == [[MODES[mode][4]]] * 4
        ok &= good
        print(f"{'ok  ' if good else 'FAIL'} {mode}: the stars of the four columns are {MODES[mode][4]} pixels high: {sizes}")
    print(f"pictures in {out}")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
