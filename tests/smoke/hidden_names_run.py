#!/usr/bin/env python3
"""The option hidden_attributes in the browser (this fork's 4th column, groups.c) leaves the names of the other three
columns whole in every language (docs/research/2026-12-22-patch-screens-2.md).

    python3 tests/smoke/hidden_names_run.py <cm0102_recomp> <game folder> [--languages 1,3] [--out folder] [--jobs 3]

A check to run by hand, not a ctest: groups_language_run.py's games of start.sav (FIXTURES_DIR names the folder), with the
4th column on (RECOMP_HIDDEN_COLUMN=1): a goalkeeper's profile and an outfield player's in each language, classic mode. The
text engine leaves out a word that does not fit its cell, so a long name that is one word is not drawn at all: each value on
the picture must have a name beside it. It does not see a name of two words that lost the second: look at the pictures.
"""
import argparse
import os
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import groups_language_run as profiles  # noqa: E402  (puts tests/fixtures on the path)
import fixtures  # noqa: E402

# Classic pixels: the x of each column's names and values, and the rows of the grouped profile under the headings.
COLUMNS = [((116, 236), (240, 270)), ((280, 392), (400, 426)), ((430, 536), (560, 630)), ((642, 734), (740, 772))]
# The original itself does not draw "Uithoudingsvermogen" (Stamina), with no 4th column either.
NEVER_DRAWN = {(7, 3, 6)}
ROWS = [178 + 17 * i for i in range(12)]


def nameless(path):
    """(column, row) of each value with no name beside it, and the count of the values."""
    from PIL import Image
    img = Image.open(path).convert("RGB")

    def text(box, y, colour):
        return sum(colour(img.getpixel((x, yy))) for yy in range(y, y + 13) for x in range(*box)) >= 8

    def white(p):
        return min(p) > 200

    def value(p):                               # green, amber or red, and bright
        return max(p) > 150 and p[2] < 100
    found, bad = 0, []
    for c, (name, number) in enumerate(COLUMNS):
        for r, y in enumerate(ROWS):
            if text(number, y, value):
                found += 1
                if not text(name, y, white):
                    bad.append((c + 1, r + 1))
    return bad, found


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("program")
    ap.add_argument("game")
    ap.add_argument("--languages", default=",".join(map(str, profiles.LANGUAGES)))
    ap.add_argument("--out")
    ap.add_argument("--jobs", type=int, default=3)
    a = ap.parse_args()
    out = os.path.abspath(a.out or tempfile.mkdtemp(prefix="cm0102-hidden-names-"))
    os.environ["RECOMP_HIDDEN_COLUMN"] = "1"
    write = fixtures.write_settings
    fixtures.write_settings = lambda user, mode, options: write(user, mode, list(options) + [("hidden_attributes", "on")])
    languages = [int(x) for x in a.languages.split(",")]
    with ThreadPoolExecutor(a.jobs) as ex:
        res = list(ex.map(lambda n: profiles.run(os.path.abspath(a.program), os.path.abspath(a.game), "base", n, out, None),
                          languages))
    ok = True
    for n, (folder, _, problems) in zip(languages, res):
        for who, least in (("gk", 36), ("outfield", 39)):
            path = os.path.join(folder, who + ".bmp")
            bad, found = nameless(path) if os.path.exists(path) else ([], 0)
            bad = [b for b in bad if (n, *b) not in NEVER_DRAWN]
            good = not problems and not bad and found >= least
            ok &= good
            print(f"{'ok  ' if good else 'FAIL'} {profiles.LANGUAGES[n]}, {who}: each value has a name ({found} values)"
                  + (f": none in (column, row) {bad}" if bad else "") + ("".join(f"; {p}" for p in problems)))
    print(f"pictures in {out}")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
