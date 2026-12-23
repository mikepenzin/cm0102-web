"""own_club.py <before.sav> <after.sav>: the manager's own club in two saved games, part by part: the club row, squad and
contracts, money, club history and records, tactics, board, its fixtures and past results. Give it the career and the
career with leagues added, both loaded and saved once by the engine (run.py ... 0). Prints what differs."""
import struct
import sys

import savio

I = lambda b, o: struct.unpack_from("<i", b, o)[0]


def rows(b, n):
    return [bytes(b[i:i + n]) for i in range(0, len(b) - n + 1, n)]


def own(path):
    s = savio.Save(path)
    part = lambda n: bytes(s.get(n))
    staff, clubs = rows(part("staff.dat"), 110), rows(part("club.dat"), 581)
    total = len(clubs) + len(part("nat_club.dat")) // 581
    me = staff[-1]                       # the last 16 rows are the human managers', from the end (0x7654a7)
    c = I(me, 0x39)
    squad = [r for r in staff if I(r, 0x39) == c]
    ids = {I(r, 0) for r in squad}
    player, state = rows(part("player.dat"), 70), part("general.dat")
    records = part("staff records.dat")
    out = {"club": clubs[c], "manager": me, "squad": squad, "players": [player[I(r, 0x61)] for r in squad if I(r, 0x61) >= 0]}
    out["staff state"] = [state[4007 + 79 * i:4086 + 79 * i] for i in sorted(ids)]
    contracts = part("contract.dat")
    out["contracts"] = [contracts[8 + 80 * k:88 + 80 * k] for i in sorted(ids) for k in [I(state, 4007 + 79 * i)] if k >= 0]
    out["finance"] = part("finance.dat")[359 * c:359 * (c + 1)]
    out["board"] = part("man_conf.dat")[4 + 73 * c:77 + 73 * c]
    out["club history"] = part("club history.dat")[4 + 16 * c:20 + 16 * c]
    cr = part("club records.dat")
    out["club records"] = cr[len(cr) - 8 - 106 * (total - c):len(cr) - 8 - 106 * (total - c - 1)]
    out["staff records"] = records[len(records) - 4 - 8 * (total - c):len(records) - 4 - 8 * (total - c - 1)]
    # A save cuts the table of past winners after the wrong row (0x539ae0 leaves the count of nation rows [0xae2384] as it
    # was), so the last club rows are in the nation file: read both.
    winners = rows(part("club_comp_history.dat"), 26) + rows(part("nation_comp_history.dat"), 26)
    out["past winners"] = sorted(r[4:] for r in winners if c in struct.unpack_from("<4i", r, 10))
    out["date"] = state[3944:3948]
    for m in s.members:
        if m.name.startswith("fixtures_2"):
            b = part(m.name)
            f = [b[4 + 79 * k:83 + 79 * k] for k in range(I(b, 0))]
            # +0x14..+0x27: addresses in memory, which the game writes with the row
            out[m.name] = sorted(r[:0x14] + r[0x28:] for r in f if c in struct.unpack_from("<3i", r, 8))
    return clubs[c][4:55].split(b"\0")[0].decode("latin1"), out


(name, a), (name2, b) = own(sys.argv[1]), own(sys.argv[2])
print(name, "|", name2)
for k in sorted(set(a) | set(b)):
    x, y = a.get(k), b.get(k)
    size = f"{len(x)} rows" if isinstance(x, list) else f"{len(x)} bytes" if x is not None else "none"
    if x == y:
        print(f"  same    {k} ({size})")
    elif x is None or y is None:
        print(f"  ONLY IN {'after' if x is None else 'before'}  {k}")
    elif isinstance(x, list):
        d = [(i, [hex(o) for o in range(len(p)) if p[o] != q[o]][:12]) for i, (p, q) in enumerate(zip(x, y)) if p != q]
        print(f"  DIFFERS {k}: {len(x)} -> {len(y)} rows, {len(d)} changed", d[:4])
    else:
        print(f"  DIFFERS {k}: bytes", [(hex(o), x[o], y[o]) for o in range(min(len(x), len(y))) if x[o] != y[o]][:16])
