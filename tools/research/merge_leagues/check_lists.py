"""check_lists.py <save.sav>...: does every list that the engine keeps in a file of its own lie inside that file?

FILE_LLIST (0x58e280): a file of nodes, each a record and the place of the next node (-1 at the end). A table in the save holds the
places of the first and the last node, one pair for each club, person or row. A row copied from another save brings places in
that save's file, and the engine then stops ("Could not read next offset", 0x58e340) or shows another club's past. Each list
must start on a node, hold its last node, and share no node with another. Exit code 1 on a fault."""
import struct
import sys

import savio

I = lambda b, o: struct.unpack_from("<i", b, o)[0]


def heads(s):
    """{file: (node size, [(table, row, first, last)])}"""
    g = lambda n: bytes(s.get(n)) if n in {m.name for m in s.members} else b""
    T = len(g("club.dat")) // 581 + len(g("nat_club.dat")) // 581
    S = len(g("staff.dat")) // 110
    out = {}

    def add(file, node, table, at, width, rows, plus):
        b = g(table)
        out[file] = node + 4, [(table, k, I(b, at + width * k + plus), I(b, at + width * k + plus + 4)) for k in range(rows)]

    add("club league history.tmp", 0x15, "club history.dat", 4, 16, T, 0)                    # 0x442bef, 0x44302f
    add("club cup history.tmp", 0xb, "club history.dat", 4, 16, T, 8)                        # 0x442ca6, 0x4431a2
    n = len(g("club records.dat")) - 8 - 106 * T
    add("club records history.tmp", 0x38d, "club records.dat", n, 106, T, 8)                 # 0x444661, 0x447fd2
    n = len(g("staff records.dat")) - 4 - 8 * T
    add("club history.tmp", 0x31, "staff records.dat", n, 8, T, 0)                           # 0x868542, 0x868f97
    add("staff history.tmp", 0x35, "staff records.dat", n - 8 * S, 8, S, 0)              # 0x8684fb, 0x86dccc
    add("injury_history.tmp", 0x2c, "injury.dat", 0, 31, S, 20)                              # 0x62a7b1, 0x62d432
    add("ban_history.tmp", 0x14, "discipline.dat", 0, 29, S, 20)                             # 0x555606, 0x55cc09
    b = g("player stats.dat"); o = 8 + 32 * I(b, 4)
    add("player stats history.tmp", 0x2b, "player stats.dat", o + 4, 39, I(b, o), 24)        # 0x7bfeaa, 0x7c614d
    return {f: (w, h, g(f)) for f, (w, h) in out.items()}


def slots(s):
    """[(table, rows in it, [(owner, its row)])]: a row number kept with a person, whose row no other person has."""
    b = bytes(s.get("player stats.dat")); n = I(b, 4); o = 12 + 32 * n
    yield "player stats.dat, the season's figures", n, [(k, I(b, o + 39 * k + 4 * j)) for k in range(I(b, o - 4)) for j in range(6)]    # 0x7c3920
    b = bytes(s.get("injury.dat")); S = len(s.get("staff.dat")) // 110
    yield "injury.dat, the injuries", I(b, 31 * S), [(k, I(b, 31 * k + 14)) for k in range(S)]                                          # 0x62d432


def check(s):
    bad = []
    for table, n, rows in slots(s):
        seen = {}
        for k, v in rows:
            if v == -1:
                continue
            if not 0 <= v < n:
                bad.append(f"{table}: person {k} has row {v} of {n}")
            elif v in seen:
                bad.append(f"{table}: persons {seen[v]} and {k} have the same row")
            seen[v] = k
    for file, (w, rows, b) in heads(s).items():
        seen = {}
        for table, k, first, last in rows:
            if first == -1 and last == -1:
                continue
            p, chain = first, {-1}               # -1: the list was cut (0x58f110); a cut list can go on inside its chain
            while p != -1:
                if p < 0 or p % w or p + w > len(b):
                    bad.append(f"{file}: {table} row {k} points to {p}, the file has {len(b)}"); break
                if p in seen:
                    bad.append(f"{file}: {table} rows {seen[p]} and {k} share a node"); break
                seen[p] = k; chain.add(p); p = I(b, p + w - 4)
            else:
                if last not in chain:
                    bad.append(f"{file}: {table} row {k} never comes to its last node {last}")
    return bad


if __name__ == "__main__":
    fault = False
    for f in sys.argv[1:]:
        s = savio.Save(f); bad = check(s); fault |= bool(bad)
        print(f.split("/")[-1], "lists kept in files:", {k: sum(r[2] != -1 for r in v[1]) for k, v in heads(s).items()}, "; faults", len(bad) or "none")
        for x in bad[:6]:
            print("  ", x)
    sys.exit(fault)
