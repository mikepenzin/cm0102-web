#!/usr/bin/env python3
"""check_places.py <career> <donor> <new save>: each added club is the donor's club in the career's own tables (the name behind its
number, index.dat), and plays on the donor's ground (club +0x69, stadium.dat). Both numbers differ between two games. A ground that the career has not
is none, as 640 clubs of the original's own divisions have it."""
import struct, sys
import savio

def check(career, donor, new):
    I = lambda b, o: struct.unpack_from("<i", b, o)[0]
    a, d = savio.Names(new), savio.Names(donor)
    ca, cd, cn = (bytes(s.get("club.dat")) for s in (career, donor, new))
    xd, xn = bytes(donor.get("index.dat")), bytes(new.get("index.dat"))
    theirs = {}
    for k in range(len(cd) // 581):
        theirs.setdefault((cd[k * 581 + 4:k * 581 + 55].split(b"\0")[0], I(cd, k * 581 + 0x53)), []).append(k)
    faults, first = [], len(ca) // 581
    for k in range(first, len(cn) // 581):
        name = cn[k * 581 + 4:k * 581 + 55].split(b"\0")[0]
        rows = theirs.get((name, I(cn, k * 581 + 0x53)), [])
        number, ground = I(xn, 1947 + 4 * k), I(cn, k * 581 + 0x69)
        mine = (savio.club_name(a.clubs[number]) if 0 <= number < len(a.clubs) else None, a.grounds[ground] if 0 <= ground < len(a.grounds) else None)
        want = [(savio.club_name(d.clubs[I(xd, 1947 + 4 * r)]), d.grounds[g] if (g := I(cd, r * 581 + 0x69)) >= 0 else None) for r in rows]
        if mine[1] is None: want = [(c, g if g in a.grounds else None) for c, g in want]
        if mine not in want: faults.append(f"{name.decode('latin1')}: {mine}, the donor {want}")
    return faults

if __name__ == "__main__":
    f = check(*(savio.Save(x) for x in sys.argv[1:4]))
    print("clubs and grounds; faults", len(f) or "none", f[:4] or "")
    sys.exit(bool(f))
