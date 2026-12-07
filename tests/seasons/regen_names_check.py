#!/usr/bin/env python3
"""Names of the new players of one nation (0.7.4 slice 32, issue 202).

Usage:
    python3 -I tests/seasons/regen_names_check.py <save> <start database folder> [--nation Poland] [--min-share 80]
        [--expect fail]

A new player takes his first name and surname from the rows of his nation in the name tables (name index of
src/recomp_rt/win/name_index.c). The check reads a save and the database that the game started from. A person of
the save whose nation is the given one and whose first name and surname pair is not in the staff of the start
database is a new player (a regen, or a person of a nation change). For each such person it looks at the nation of
the surname row and of the first name row in the save's own name tables. The share of new players whose surname
row is of the nation must be at least --min-share percent (default 80), and the same for first names. With
--expect fail the check passes only when the share is below the limit (the proof of the fault on a build before the
fix).

The save and the database folder are data: the script only reads them.
"""
import argparse
import os
import struct
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "tools", "save"))
sys.path.insert(0, os.path.join(ROOT, "tools", "seasons", "own_db"))
import savfile  # noqa: E402
import cmdb  # noqa: E402

NAME_FILES = ("first_names.dat", "second_names.dat", "common_names.dat", "staff.dat", "nation.dat", "index.dat")


def folder_of_save(path, out):
    sav = savfile.Sav(path)
    for name in NAME_FILES:
        with open(os.path.join(out, name), "wb") as f:
            f.write(sav.read_member(name))
    return cmdb.Folder(out)


def people(F):
    """[(first id, second id, first, second, nation id)] of the staff, and the name rows' nations by id."""
    fn = {struct.unpack_from("<i", r, 0x33)[0]: (cmdb.cstr(r, 0, 51), struct.unpack_from("<i", r, 0x37)[0])
          for r in F.rows(13)}
    sn = {struct.unpack_from("<i", r, 0x33)[0]: (cmdb.cstr(r, 0, 51), struct.unpack_from("<i", r, 0x37)[0])
          for r in F.rows(14)}
    out = []
    for r in F.rows(6):
        _, f, s, _ = struct.unpack_from("<iiii", r, 0)
        out.append((fn.get(f, ("", -3)), sn.get(s, ("", -3)), struct.unpack_from("<i", r, 0x1a)[0]))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("save")
    ap.add_argument("database")
    ap.add_argument("--nation", default="Poland")
    ap.add_argument("--min-share", type=float, default=80.0)
    ap.add_argument("--expect", choices=("pass", "fail"), default="pass")
    a = ap.parse_args()
    start = cmdb.Folder(a.database)
    nations = {struct.unpack_from("<i", r, 0)[0]: cmdb.cstr(r, 4, 51) for r in start.rows(4)}
    nid = [k for k, v in nations.items() if v == a.nation]
    if len(nid) != 1:
        print(f"regen_names_check: the database has no single nation {a.nation}")
        return 2
    nid = nid[0]
    before = {(f[0], s[0]) for f, s, n in people(start) if n == nid}
    with tempfile.TemporaryDirectory() as tmp:
        end = people(folder_of_save(a.save, tmp))
    new = [(f, s) for f, s, n in end if n == nid and (f[0], s[0]) not in before]
    if not new:
        print(f"regen_names_check: no new player of {a.nation} in the save")
        return 2
    own_first = sum(1 for f, s in new if f[1] == nid)
    own_second = sum(1 for f, s in new if s[1] == nid)
    pf, ps = 100.0 * own_first / len(new), 100.0 * own_second / len(new)
    print(f"regen_names_check: {len(new)} new players of {a.nation}: {pf:.1f} % first names and {ps:.1f} % surnames "
          f"from the {a.nation} table (limit {a.min_share:.0f} %)")
    for f, s in new[:5]:
        print(f"  {f[0]} {s[0]}  (first name of nation {f[1]}, surname of nation {s[1]})")
    ok = pf >= a.min_share and ps >= a.min_share
    if a.expect == "fail":
        ok = not ok
    print("PASS" if ok else "FAIL")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
