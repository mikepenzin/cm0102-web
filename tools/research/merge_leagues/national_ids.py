"""national_ids.py <career.sav> <new.sav>: does every national team kept as a plain number name the same team in both saves?

National teams' ids follow the last club, so they move when clubs are added. Most places hold a pointer in the game and an id in
the save; add_clubs.py finds those by a save with moved ids. Other places are plain numbers in the game too, and no such save
shows them. places() lists them. They were found by logging every write of a save with its caller (four careers, 2002 to 2008)
and taking each column whose values are all a team or -1 and that a save with moved ids leaves alone. Exit code 1 on a fault."""
import struct
import sys

import savio

NT = 426
I = lambda b, o: struct.unpack_from("<i", b, o)[0]
RECORDS = [17, 25, 33, 60, 64, 95, 99, 136, 140, 167, 171, 201, 225, 249, 273, 354, 389, 424, 455, 487, 542, 546, 605, 609]
# News items (223 bytes: type, flag, 50 slots from +5): {type: slots}, from the items of 333 saves. In some other kinds one
# slot means a team or something else; those are not here, so an old item of theirs can name another national team.
NEWS = {0x1: (7, 8), 0x10: (0, 5, 6), 0x1d: (0, 7, 8), 0x20: (4,), 0x21: (4,), 0x24: (6, 7), 0x25: (1, 10), 0x2c: range(7, 15),
        0x3e8: (0, 8, 9), 0x3e9: (8, 9, 15, 16, 17), 0x7d0: (6, 9, 10, 11), 0x7d1: (7,), 0x7d2: (30, 31, 34), 0xbd9: (1,),
        0xbdd: (4, 31, 42), 0xbdf: (4, 21), 0x138c: (7, 28), 0x1770: (5,), 0x1787: (5,)}


def comp_stats(b):
    """Comp_Stats::save 0x4ac4e0: byte 84 of each competition's part, after League's or Cup's own 84."""
    o = 88
    n = I(b, o); o += 4                                   # +0x14: teams, 118 bytes (0x4ac67c)
    out = [o + 118 * k for k in range(n)]
    o += 118 * n + 4
    n = I(b, o); o += 4                                   # +0x21: players, 45 bytes, their team at +8 (0x4ac80f)
    out += [o + 45 * k + 8 for k in range(n)]
    o += 45 * n + 100
    for k in (0, 617):                                    # the records of the season and of all time (0x4ac91c, 0x4ac9a5)
        out += [o + k + c - 2 for c in RECORDS]
    o += 2 * 617 + 4 + 4 + 2 + 92 + 4
    n = I(b, o + 4); o += 8                               # the runs carried over, 28 bytes (0x4ace0d)
    return out + [o + 28 * k for k in range(n)]


def kept_results(b, nat):
    """A qualifying's list of group results (0x5804d1, 0x91af54): a count, then fixtures of 79 bytes, teams at +12 and +16."""
    team = lambda o: nat(I(b, o + 12)) and nat(I(b, o + 16))
    for p in range(1500, len(b) - 83):
        n = I(b, p)
        if 0 < n <= 600 and p + 4 + 79 * n <= len(b) and team(p + 4) and all(team(p + 4 + 79 * k) for k in range(n)):
            return [p + 4 + 79 * k + c for k in range(n) for c in (12, 16)]
    return []


def places(s, first):
    """{part: offsets} of the numbers that may be a team; first = the first national id. Only national ones count."""
    nat = lambda v: first <= v < first + NT
    out = {}
    for m in s.members:
        n = m.name
        if n.endswith((".parts", ".lng")):
            continue
        b = bytes(s.get(n)); at = []
        tail = n[:-4].rsplit("_", 1)[-1]
        if n.endswith(".tmp") and tail.isdigit() and int(tail) < 1000 and len(b) > 1500:
            at = comp_stats(b)
            if tail in ("442", "443"):
                at += kept_results(b, nat)
            if tail in ("447", "449"):                    # the seeds (0x92f150, 0x57c5d0): rows of 5 before the dates
                rows = 32 if tail == "447" else 16
                at += [p + 5 * k for p in [seeds(b, rows, nat)] if p for k in range(rows)]
        elif n == "match_stats.dat":                      # 0x72af94
            at = [4 + 12 * k + c for k in range(10000) for c in (0, 4)]
        elif n == "news.dat":                             # 0x787dd8
            at = [4 + 223 * k + 5 + 4 * j for k in range(I(b, 0)) for j in NEWS.get(I(b, 4 + 223 * k), ())]
        elif n == "man_conf.dat":                         # the job lists (0x68e920): vacancies, departures, bans, ultimatums
            at = man_lists(b)
        elif n == "media.dat":                            # 0x72b779
            o = 4 + 25 * I(b, 0)
            at = [o + 4 + 23 * k + 12 for k in range(I(b, o))]
        elif n == "national_teams.dat":                   # 0x776d5b
            o = 110 * 213
            for _ in range(2):
                o += 4 + 4 * I(b, o)
            at = [o + 2 + 18 * k for k in range(struct.unpack_from("<h", b, o)[0])]
        at = [p for p in at if nat(I(b, p))]
        if at:
            out[n] = at
    return out


def man_lists(b):
    """man_conf.dat after the clubs' rows of 73 bytes: five lists, each a count and its rows. The club: vacancies (38 bytes)
    +14, departures (6) +2, ultimatums (4) +0; the others name persons."""
    o = 4 + 73 * I(b, 0); out = []
    for width, club in ((38, 14), (6, 2), (14, None), (4, 0), (25, None)):
        n = I(b, o); o += 4
        out += [o + width * k + club for k in range(n) if club is not None]
        o += width * n
    assert o == len(b), "man_conf.dat ends elsewhere"
    return out


def seeds(b, rows, nat):
    for p in range(len(b) - 5 * rows, 1500, -1):
        if all(nat(I(b, p + 5 * k)) for k in range(rows)):
            return p
    return 0


if __name__ == "__main__":
    a, n = savio.Save(sys.argv[1]), savio.Save(sys.argv[2])
    ca, cn = (len(s.get("club.dat")) // 581 for s in (a, n))
    total = faults = 0
    for part, at in places(a, ca).items():
        x, y = a.get(part), n.get(part)
        bad = [p for p in at if len(x) != len(y) or I(y, p) - cn != I(x, p) - ca] if part != "national_teams.dat" else []
        if part == "national_teams.dat":
            q = places(n, cn).get(part, [])
            bad = at if [I(x, p) - ca for p in at] != [I(y, p) - cn for p in q] else []
        total += len(at); faults += len(bad)
        if bad:
            print(f"  {part}: {len(bad)} of {len(at)} name another team")
    print(sys.argv[2].split("/")[-1], "national teams kept as numbers:", total, "; faults", faults or "none")
    sys.exit(bool(faults))
