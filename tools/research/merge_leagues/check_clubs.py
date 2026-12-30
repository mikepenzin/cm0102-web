"""check_clubs.py <career.sav> <new.sav> <nation id>...: is every club of the career still as it was? A club outside the
added nations may differ only by the human manager's new number; a club of an added nation also in its people
(0x9b-0xb2, 0xbf-0x1da) and its division. And does each player out on loan still stand in his own club's list? Prints the columns that changed; the exit code is 1 when there is a fault."""
import collections
import struct
import sys

import savio

I = lambda b, o: struct.unpack_from("<i", b, o)[0]
old, new, nations = savio.Save(sys.argv[1]), savio.Save(sys.argv[2]), {int(x) for x in sys.argv[3:]}
a, b = bytes(old.get("club.dat")), bytes(new.get("club.dat"))
clubs, me, now = len(a) // 581, len(old.get("staff.dat")) // 110 - 1, len(new.get("staff.dat")) // 110 - 1
PEOPLE = set(range(0x9B, 0xB3)) | set(range(0xBF, 0x1DB))
TEAMS = range(0xB3, 0xBF)                         # three other teams of the club: a national team's id is higher now
DIVISION = set(range(0x57, 0x65))
faults, moved = collections.defaultdict(list), collections.Counter()
for k in range(clubs):
    x, y = a[581 * k:581 * k + 581], b[581 * k:581 * k + 581]
    theirs = I(x, 0x53) in nations
    for o in range(581):
        if x[o] == y[o]:
            continue
        if theirs and o in PEOPLE | DIVISION:
            moved["people" if o in PEOPLE else "division"] += 1
            continue
        at = 0x9B + (o - 0x9B) // 4 * 4
        if o in PEOPLE and I(x, at) == me and I(y, at) == now:
            moved["human manager"] += 1
            continue
        at = 0xB3 + (o - 0xB3) // 4 * 4
        if o in TEAMS and I(y, at) - I(x, at) == len(b) // 581 - clubs and clubs <= I(x, at) < clubs + len(old.get("nat_club.dat")) // 581:
            moved["national team"] += 1
            continue
        faults[hex(o)].append(k)
for k in range(clubs, len(b) // 581):
    if I(b, 581 * k + 0x1DB) != -1:
        faults["a new club in a European cup"].append(k)
for c, v in savio.lost_loans(old, new):
    faults["a player out on loan, not in his own club's list"].append((c, v))
print(sys.argv[2].split("/")[-1], clubs, "clubs;", dict(moved), "; faults", {o: (len(v), v[:4]) for o, v in faults.items()} or "none")
sys.exit(bool(faults))
