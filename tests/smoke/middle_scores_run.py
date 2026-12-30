#!/usr/bin/env python3
"""The option middle_scores (docs/research/2026-12-22-patch-screens-2.md): the two scores of the match screen side by
side in the middle, and the game plays the same.

    python3 tests/smoke/middle_scores_run.py <cm0102_recomp> <game folder> [--mode widescreen|classic] [--out folder]

A check to run by hand, not a ctest: the way to the match of 24.7.01 from start.sav and the match played with Kick Off are
those of quick_result_option_run.py --match, with the option off and on, four games side by side, a few minutes.
Two of them give pictures of the match screen before kick off and at full time and save the game the day after: the same
save on and off, but for smoke_run.LAYOUT_PARTS (now and then a run saves another transfer.dat, with the option off too). The other two open the match again from the club's screen (Last Match). On the pictures the light box of
the away score is at the right end off, and in the middle on.
"""
import argparse
import os
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import quick_result_option_run as match_run  # noqa: E402
from smoke_run import LAYOUT_PARTS  # noqa: E402

# Classic x of the middle of each score box; the corner of the box is light where no digit is.
OFF, ON = (419, 765), (421, 469)


def steps(out, value, past=False):
    s = match_run.steps("", True)
    i = s.index("wait label:Re-start 600000")
    s[i - 1:i - 1] = [f"300 shot {os.path.join(out, f'before-{value}.bmp')}"]
    i = s.index("wait label:Continue 600000")
    s[i + 1:i + 1] = [f"500 shot {os.path.join(out, f'end-{value}.bmp')}"]
    if past:                                    # the same match from the club's screen: Squad, Last Match (0x71b630)
        s[s.index("wait continue", i) + 1:] = ["1500 click 45 165", "3000 click 152 156", "6000 click 445 527",
                                               f"9000 shot {os.path.join(out, f'past-{value}.bmp')}", "9500 quit"]
    return s


def light_boxes(path):
    """Which of the four places have a light box: a light pixel at each side of the digit."""
    from PIL import Image
    img = Image.open(path).convert("RGB")
    kx, ky = img.width / 800, img.height / 600

    def light(x):
        return all(min(img.getpixel((round((x + d) * kx), round(20 * ky)))) > 170 for d in (-14, 14))
    return [light(x) for x in OFF], [light(x) for x in ON]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("program")
    ap.add_argument("game")
    ap.add_argument("--mode", default="widescreen", choices=["widescreen", "classic"])
    ap.add_argument("--out")
    a = ap.parse_args()
    out = os.path.abspath(a.out or tempfile.mkdtemp(prefix="cm0102-middle-scores-"))
    os.makedirs(out, exist_ok=True)
    def play(value, past):
        return match_run.run(os.path.abspath(a.program), os.path.abspath(a.game), a.mode, value, out, not past,
                             f"past-{value}" if past else value, "middle_scores", steps(out, value, past))
    with ThreadPoolExecutor(4) as ex:           # the game saved the day after the match ends the first two
        off, on = list(ex.map(lambda j: play(*j), [("off", False), ("on", False), ("off", True), ("on", True)]))[:2]
    checks = [(f"{v}: the match played to full time and the game saved",
               "script reached label:Continue" in r.stderr and r.saved is not None, "") for v, r in (("off", off), ("on", on))]
    for when in ("before", "end", "past"):
        for v, want in (("off", ([True, True], [True, False])), ("on", ([True, False], [True, True]))):
            path = os.path.join(out, f"{when}-{v}.bmp")
            got = light_boxes(path) if os.path.exists(path) else None
            # The home score's two places overlap, so only the away score's tell.
            ok = got is not None and (got[0][1], got[1][1]) == (want[0][1], want[1][1])
            checks.append((f"{v}, {when}: the away score is {'at the right end' if v == 'off' else 'in the middle'}", ok, str(got)))
    differ = match_run.differing_parts(off.saved, on.saved) if off.saved and on.saved else ["no save"]
    checks.append(("the save after the match is the same on and off (memory layout parts aside)", set(differ) <= set(LAYOUT_PARTS), ", ".join(differ)))
    for name, ok, note in checks:
        print(f"{'ok  ' if ok else 'FAIL'} {name}{': ' + note if note and not ok else ''}")
    print(f"pictures, saves and logs in {out}")
    return 0 if all(c[1] for c in checks) else 1


if __name__ == "__main__":
    sys.exit(main())
