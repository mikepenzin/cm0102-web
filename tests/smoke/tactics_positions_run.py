#!/usr/bin/env python3
"""The option tactics_positions (docs/research/2026-12-22-patch-screens-2.md): the tactics screen shows each player's
positions in every entry of its View menu, and the game plays the same.

    python3 tests/smoke/tactics_positions_run.py <cm0102_recomp> <game folder> [--dir <fixtures folder>] [--out folder]

A check to run by hand, not a ctest: start.sav (tests/fixtures/fixtures.py), classic mode, about two minutes. Test Smoke
at Arsenal: Assistant, Pick best team, Tactics, then entries of the View menu. Six games side by side:
- screens, off and on: a picture of each view in VIEWS. The positions are the yellow (first eleven) texts between the
  names and the values: a row has them on and none off, in each view but Position(s) and Condition, which have them in
  the original and by match_columns.
- long names: with Van Bronckhorst picked, his row has his surname in each view ("Giovanni Van" without it ends at x 244;
  review C320).
- days, off, on and on again: the same views, Cancel, two game days, then a save. On again is the same as on in every
  part; off may differ in smoke_run.LAYOUT_PARTS only (the views have more labels on, so the memory blocks sit elsewhere),
  as same_save_views.py accepts for this screen's Condition view, and in the bytes of STATS that the game leaves
  unfilled in a match's record (unfilled), which keep what the memory held before (seen: the background's pixels).
"""
import argparse
import os
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from quick_result_option_run import differing_parts  # noqa: E402
from smoke_run import LAYOUT_PARTS, save_files  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
FIXTURES = os.path.join(HERE, "..", "fixtures", "fixtures.py")
# name: (y of its entry in the View menu, the x range between the names and the values with the option on)
VIEWS = {"goals": (156, (320, 392)), "form": (177, (314, 374)), "average": (198, (320, 392)), "passing": (240, (272, 342)),
         "marking": (511, (272, 342))}
OPEN = ["1000 click 45 165", "2500 click 152 156", "5500 click 592 135", "7000 click 580 159", "10000 click 168 527"]
# A long name in the first eleven: Van Bronckhorst (the squad's right column, row 7) picked at left back, DL.
LONG = OPEN[:4] + ["9500 click 162 201", "10300 click 450 369", "12000 click 168 527"]
STATS = "match_stats_matches.tmp"
LONG_ROW = 2                                    # his row of the list


def steps(days, long=False):
    out, t = list(LONG if long else OPEN), 15000 if long else 13000
    for name, (y, _) in VIEWS.items():
        out += [f"{t} click 297 90", f"{t + 1200} click 290 {y}", f"{t + 3200} dump {{d}}/{name}.bmp"]
        t += 3700
    if not days:
        return out + [f"{t} quit"]
    return out + [f"{t} click 360 573"] + [f"{t + 3000 + 8000 * i} click 45 120" for i in range(6)]


def run(a, work, value, days, again=""):
    long = again == "-long"
    name = f"{'days' if days else 'screens'}-{value}{again}"
    path, out = os.path.join(work, name + ".steps"), os.path.join(work, name)
    with open(path, "w") as f:
        f.write("\n".join(steps(days, long)) + "\n")
    r = subprocess.run([sys.executable, FIXTURES, "play", os.path.abspath(a.program), os.path.abspath(a.game), "start.sav",
                        path, out, *(["--dir", a.dir] if a.dir else []), "--set", f"tactics_positions={value}",
                        *(["--days", "2"] if days else [])], capture_output=True, text=True)
    return r.returncode, out


def rows_with_positions(path, x0, x1):
    """The rows of the first eleven (19.2 pixels each, from y 154, or 11 lower under a heading) with yellow text there."""
    from PIL import Image
    img = Image.open(path).convert("RGB")
    top = 165 if x0 < 300 else 154
    return sum(any((lambda p: p[0] > 180 and p[1] > 180 and p[2] < 90)(img.getpixel((x, y)))
                   for y in range(round(top + 19.2 * i), round(top + 19.2 * i) + 14) for x in range(x0, x1)) for i in range(11))


def name_end(path, y0):
    """The right end of the name of LONG_ROW: its last light pixel."""
    from PIL import Image
    img = Image.open(path).convert("RGB")
    top = round(y0 + 19.2 * LONG_ROW)
    return max(x for x in range(120, 318) for y in range(top, top + 14) if min(img.getpixel((x, y))) > 150)


RECORD, TEAM, ROW = 3450, 1573, 73               # of STATS: a match, a side in it, a player's row in that
FILLED = (287, 429, 1634)                       # places in a record that the game fills (review C322)


def unfilled(r):
    """The bytes of a match's record that the original's 0x729ff0, which fills it, leaves as they were (review C322)."""
    s = set(range(0x44, 0x4c))
    end = next((i for i in range(50) if r[0x57 + 4 * i] == 0xff), None)     # the end mark of the events, 0x72a4d0
    if end is not None:
        s |= set(range(0x57 + 4 * end + 1, 0x11f))
    for team in (0, 1):
        for row in range(20):
            p = 0x11f + team * TEAM + 0x71 + row * ROW
            s.add(p + 72)
            if r[p:p + 4] == b"\xff" * 4:                                    # no player: 0x72a867 goes on to the next
                s |= set(range(p + 4, p + 20)) | set(range(p + 31, p + 72))
    return s


def only_unfilled(a, b):
    """Whether two STATS files differ only in bytes that the game leaves unfilled in both."""
    if len(a) != len(b):
        return False
    for at in range(0, len(a), RECORD):
        x, y = a[at:at + RECORD], b[at:at + RECORD]
        if x != y:
            free = unfilled(x)
            if unfilled(y) != free or any(x[i] != y[i] and i not in free for i in range(len(x))):
                return False
    return True


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("program")
    ap.add_argument("game")
    ap.add_argument("--dir")
    ap.add_argument("--out")
    a = ap.parse_args()
    work = os.path.abspath(a.out or tempfile.mkdtemp(prefix="cm0102-tactics-positions-"))
    os.makedirs(work, exist_ok=True)
    jobs = [(v, d) for d in (False, True) for v in ("off", "on")] + [("on", True, "-again"), ("on", False, "-long")]
    with ThreadPoolExecutor(6) as ex:
        res = dict(zip(jobs, ex.map(lambda j: run(a, work, *j), jobs)))
    checks = [("the six games end well", all(r[0] == 0 for r in res.values()), str([r[0] for r in res.values()]))]
    for name, (_, (x0, x1)) in VIEWS.items():
        off, on = (rows_with_positions(os.path.join(res[(v, False)][1], name + ".bmp"), x0, x1) for v in ("off", "on"))
        checks.append((f"{name}: the first eleven's positions on, none off", off == 0 and on == 11, f"{off} and {on} rows"))
    for name, (_, (x0, _)) in VIEWS.items():
        end = name_end(os.path.join(res[jobs[5]][1], name + ".bmp"), 165 if x0 < 300 else 154)
        checks.append((f"{name}: a long name has its surname", end > 250, f"ends at x {end}"))
    off, on, again = (os.path.join(res[j][1], "samesave.sav") for j in jobs[2:5])
    if all(map(os.path.exists, (off, on, again))):
        differ = differing_parts(on, again)
        checks.append(("the same views, two game days: on again gives the same save as on", not differ, ", ".join(differ)))
        differ = differing_parts(off, on)
        checks.append(("the same views, two game days: off and on differ in the memory layout parts at most",
                       set(differ) - {STATS} <= set(LAYOUT_PARTS) and (
                           STATS not in differ or only_unfilled(*(save_files(p)[STATS][0] for p in (off, on)))),
                       ", ".join(differ)))
        # And only_unfilled itself: three numbers that the game does fill, changed one at a time, are each found.
        stats, missed = save_files(on)[STATS][0], []
        for i in FILLED:
            changed = bytearray(stats)
            changed[RECORD * 5000 + i] ^= 1
            if only_unfilled(stats, bytes(changed)):
                missed.append(str(i))
        checks.append((f"a changed number of a match in {STATS} is found", not missed, "missed at " + ", ".join(missed)))
    else:
        checks.append(("the three games saved", False, ""))
    for name, ok, note in checks:
        print(f"{'ok  ' if ok else 'FAIL'} {name}{': ' + note if note and not ok else ''}")
    print(f"pictures and logs in {work}")
    return 0 if all(c[1] for c in checks) else 1


if __name__ == "__main__":
    sys.exit(main())
