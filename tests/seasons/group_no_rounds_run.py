#!/usr/bin/env python3
"""The table screen of a group with no rounds: the standings without the fixtures (docs/research/2026-12-21-memory-crashes.md).

Usage:
    python3 tests/seasons/group_no_rounds_run.py <cm0102_recomp> <game folder> [--keep <folder>]

The table screen shows the fixtures under a group of 8 clubs or fewer, from its first to its last round. With no rounds it
read an array that is not there (0x492385, 0x4923d3). A game of Brazil in 2001 opens every group table at its first human turn
two times: as it is, and with the group's own count of rounds set to 0 (RECOMP_SCREEN_SWEEP=no-rounds, screen_sweep.c), which
leaves the groups that the class does not know (Serie C's groups 13 to 16) with none. The browser's address limits are on
(RECOMP_GUARD=1). The pass rule: both runs draw the same tables and end with code 0 and no message box; a group with no rounds
has a fixture list in the first run and none in the second, and its two pictures are the same from the top down to the
fixtures and differ below; every other group's pictures are the same. --keep keeps the pictures (pictures/*.bmp).
About 2 minutes.
"""
import concurrent.futures
import os
import re
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "..", "smoke"))
import rules_report_check as rrc  # noqa: E402

HEAD = re.compile(r"recomp: screen sweep: .* stage \d+ of \d+, (\d+) clubs")
BUILT = re.compile(r"recomp: screen sweep: table (\d+-\d+) built, (with|no) fixtures")
NONE = re.compile(r"recomp: table screen: .* has no rounds")


def rows(path):
    """The lines of a BMP, the top one first."""
    data = open(path, "rb").read()
    at, width, height, bits = (int.from_bytes(data[i:i + n], "little", signed=True)
                               for i, n in ((10, 4), (18, 4), (22, 4), (28, 2)))
    size = (width * bits + 31) // 32 * 4
    lines = [data[at + i * size:at + (i + 1) * size] for i in range(abs(height))]
    return lines[::-1] if height > 0 else lines


def one(program, game, mode, keep):
    """{table: (clubs, "with" or "no" fixtures, True when the log says that it has no rounds)}, the faults"""
    work = os.path.join(keep, mode)
    shutil.rmtree(work, ignore_errors=True)
    pictures = os.path.join(work, "pictures")
    os.makedirs(pictures)
    code, _ = rrc.run(program, game, 2001, None, None, ["Brazil"], [], work, 1500, {"changing_rules": "on"},
                      {"RECOMP_SCREEN_SWEEP": mode, "RECOMP_SCREEN_SWEEP_DUMP": pictures, "RECOMP_GUARD": "1"})
    tables, clubs, none, last = {}, 0, False, "no table"
    lines = open(os.path.join(work, "stderr.txt"), encoding="latin-1").read().splitlines()
    for line in lines:
        head, built = HEAD.match(line), BUILT.match(line)
        if head:
            clubs, none, last = int(head.group(1)), False, line
        elif NONE.match(line):
            none = True
        elif built:
            tables[built.group(1)] = (clubs, built.group(2), none)
    faults = [x for x in lines if x.startswith(("recomp: message box from", "recomp: guard: an access"))]
    if code != 0:
        faults.append(f"code {code} at: {last}")
    return tables, faults


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    keep = os.path.abspath(argv[argv.index("--keep") + 1]) if "--keep" in argv else tempfile.mkdtemp(prefix="cm0102-none-")
    os.makedirs(keep, exist_ok=True)
    modes = ("stages", "no-rounds")
    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        (full, faults), (short, more) = pool.map(lambda m: one(program, game, m, keep), modes)
    faults = [f"{modes[0]}: {f}" for f in faults] + [f"{modes[1]}: {f}" for f in more]
    if set(full) != set(short):
        faults.append(f"{len(full)} tables as they are, {len(short)} with no rounds")
    cut = 0
    for table in sorted(set(full) & set(short)):
        clubs, has, _ = full[table]
        _, has_now, none = short[table]
        a, b = (rows(os.path.join(keep, m, "pictures", f"table-{table}.bmp")) for m in modes)
        differ = [y for y in range(len(a)) if a[y] != b[y]]
        if not none:
            if has != has_now or differ:
                faults.append(f"{table}: {has} and {has_now} fixtures, {len(differ)} lines differ, but it has rounds")
            continue
        cut += 1
        # A line of the table is more than 10 pixels high: the standings and their head stay.
        if has != "with" or has_now != "no" or not differ or differ[0] < (clubs + 1) * 10:
            faults.append(f"{table}: {has} and then {has_now} fixtures, {clubs} clubs, the pictures differ from line "
                          f"{differ[0] if differ else None}")
    if not cut:
        faults.append("no group without rounds was drawn")
    print(f"{len(full)} tables, {cut} of them with no rounds")
    for f in faults:
        print("FAIL  " + f)
    print("FAIL" if faults else "PASS")
    return 1 if faults else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
