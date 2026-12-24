"""check_people.py <save.sav>...: do the numbers that a person's row holds in discipline.dat and injury.dat point to rows
that are there, and to rows of that person? A number brought from another game does not, and the match engine stops on it
(box at 0x7e8651, is_player_banned). And does each player with a club stand in that club's list? And has each club of a played nation that is in a European cup enough registered players
(+0x6d = 2) once the clubs of its entry round are registered (box at 0x6b8973, "Only 10 home players")? Prints each fault; the exit code is 1 when there is one."""
import collections
import struct
import sys

import savio

I = lambda b, o: struct.unpack_from("<i", b, o)[0]


def faults(path):
    s = savio.Save(path)
    ban, hurt, people = bytes(s.get("discipline.dat")), bytes(s.get("injury.dat")), len(s.get("staff.dat")) // 110
    size = {n: len(s.get(n)) if any(m.name == n for m in s.members) else 0 for n in ("ban_history.tmp", "injury_history.tmp")}
    bodies, at = [], 29 * people                     # each rule body: int n, n rows of 14 (+0 person), word m, m rows of 0x70
    while at + 6 <= len(ban):
        n = I(ban, at)
        if not 0 <= n <= people or at + 6 + 14 * n > len(ban):
            break
        rows = [I(ban, at + 4 + 14 * k) for k in range(n)]
        m = struct.unpack_from("<H", ban, at + 4 + 14 * n)[0]
        if at + 6 + 14 * n + 0x70 * m > len(ban) or any(not -1 <= r < people for r in rows):
            break
        bodies.append(rows)
        at += 6 + 14 * n + 0x70 * m
    seen, out = {}, []
    injuries = I(hurt, 31 * people)
    for i in range(people):
        for slot in range(4):
            body, row = struct.unpack_from("<bi", ban, 29 * i + 5 * slot)
            if row >= 0 and body in (0, 1) and (row >= len(bodies[body]) or bodies[body][row] != i):
                out.append(f"person {i}: ban {row} of rule body {body}, which has {len(bodies[body])}")
        for part, b, width in (("ban_history.tmp", ban, 29), ("injury_history.tmp", hurt, 31)):
            first = I(b, width * i + 20)
            if first >= 0:
                if first >= size[part]:
                    out.append(f"person {i}: {part} at {first} of {size[part]}")
                if seen.setdefault((part, first), i) != i:
                    out.append(f"person {i}: {part} at {first} is person {seen[(part, first)]}'s")
        if I(hurt, 31 * i + 14) >= injuries:
            out.append(f"person {i}: injury {I(hurt, 31 * i + 14)} of {injuries}")
    club, staff = bytes(s.get("club.dat")), bytes(s.get("staff.dat"))
    listed = {I(club, c + o) for c in range(0, len(club), 581) for o in range(0xBF, 0x1DB, 4)}
    for i in range(people):
        if I(staff, 110 * i + 0x39) >= 0 and I(staff, 110 * i + 0x61) >= 0 and i not in listed:
            out.append(f"person {i}: a player of club {I(staff, 110 * i + 0x39)}, not in its list")
    nation = bytes(s.get("nation.dat"))
    registered = collections.Counter(I(staff, 110 * i + 0x39) for i in range(people) if staff[110 * i + 0x6D] == 2)
    rounds = savio.rounds_with_squads(s)
    for c in range(len(club) // 581):
        home = I(club, 581 * c + 0x53)
        if (I(club, 581 * c + 0x1DB), club[581 * c + 0x1DF]) in rounds and home >= 0 and nation[290 * home + 0x11C] and registered[c] < 14:
            out.append(f"club {c}: in a European cup with {registered[c]} registered players")
    return out


bad = 0
for path in sys.argv[1:]:
    f = faults(path)
    bad += len(f)
    print(path.split("/")[-1], "ok" if not f else f"{len(f)} faults", f[:6])
sys.exit(bad > 0)
