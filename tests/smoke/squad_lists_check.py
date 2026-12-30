#!/usr/bin/env python3
"""The run options-tabs of smoke_run.py --options: its save may differ from the save of options in the list addresses of
national_teams.dat (smoke_run.squad_lists_ok), and in nothing else: not in a count, not in a byte beside the table.
Made-up saves, no game needed.

    python3 tests/smoke/squad_lists_check.py
"""
import contextlib
import io
import os
import struct
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import smoke_run  # noqa: E402

NATIONS, CLUBS = 3, 5
COUNTS = [0, 2, 0, 1, 3]            # the lists' lengths; a row with none keeps an address too
HEAD = bytes(NATIONS * 0x6E) + struct.pack("<I2i", 2, 7, -1) + struct.pack("<Ii", 1, 9) + struct.pack("<h", 1) + bytes(0x12)
TABLE, END = len(HEAD), len(HEAD) + 6 * CLUBS
failed = 0


def national_teams():
    rows = b"".join(struct.pack("<IBB", 0x71E4F080 + 64 * i if i else 0, n + 2, n) for i, n in enumerate(COUNTS))
    return bytearray(HEAD + rows + bytes(range(9 * sum(COUNTS))) + bytes(5 * NATIONS))


def save(path, teams, other=b"\1\2\3"):
    files = [("nation.dat", bytes(NATIONS * 290)), ("club.dat", bytes(CLUBS * 581)), ("general.dat", other),
             ("national_teams.dat", bytes(teams))]
    at, table, data = 12 + 268 * len(files), b"", b""
    for name, content in files:
        table += struct.pack("<2I", at + len(data), len(content)) + name.encode().ljust(256, b"\0") + bytes(4)
        data += content
    with open(path, "wb") as f:
        f.write(struct.pack("<3i", 1, 0, len(files)) + table + data)        # version 1: not packed


def passes(change=None, name="options-tabs", **kw):
    """Whether the check of the run takes a save with this change of national_teams.dat."""
    teams = national_teams()
    if change:
        teams = change(teams) or teams
    with tempfile.TemporaryDirectory() as d:
        saves = {"options": os.path.join(d, "a.sav"), name: os.path.join(d, "b.sav")}
        save(saves["options"], national_teams())
        save(saves[name], teams, **kw)
        with contextlib.redirect_stdout(io.StringIO()):
            return smoke_run.compare_saves([("options", {}), (name, {})], saves, {}, smoke_run.OPTIONS_ALLOWED,
                                           rows=smoke_run.OPTIONS_ROWS) == 0


def put(at, value):
    def change(teams):
        assert teams[at] != value
        teams[at] = value
    return change


def two_counts(teams):              # the same sum, so the file keeps its length and its layout
    teams[TABLE + 6 + 5], teams[TABLE + 18 + 5] = teams[TABLE + 18 + 5], teams[TABLE + 6 + 5]


def check(what, cond):
    global failed
    print(f"{'ok  ' if cond else 'FAIL'} {what}")
    failed += not cond


check("equal saves pass", passes())
for row in (1, 2, CLUBS - 1):
    check(f"another address in row {row} passes", passes(put(TABLE + 6 * row, 0xC1)))
check("the same address change in another run fails", not passes(put(TABLE + 6, 0xC1), name="options-rules"))
check("another first count (+4) fails", not passes(put(TABLE + 6 + 4, 9)))
check("another second count (+5) fails", not passes(put(TABLE + 6 + 5, 1)))
check("two second counts that change places fail", not passes(two_counts))
check("the byte before the table fails", not passes(put(TABLE - 1, 1)))
check("the byte after the table fails", not passes(put(END, 1)))
check("the last byte of the file fails", not passes(put(-1, 1)))
check("an address where the row had none fails", not passes(put(TABLE + 3, 0x71)))
check("no address where the row had one fails", not passes(lambda t: t[:TABLE + 6] + bytes(4) + t[TABLE + 10:]))
check("an address change and one more changed file fails", not passes(put(TABLE + 6, 0xC1), other=b"\1\2\4"))
check("a file of another length fails", not passes(lambda t: t + b"\0"))

print("squad lists check: all ok" if not failed else "squad lists check: FAILED")
sys.exit(1 if failed else 0)
