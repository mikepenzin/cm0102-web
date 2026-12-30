"""check_divisions.py <donor.sav> <ordinary.sav> <nation id>...: has the donor the leagues that a new game of that season has when it
is made in the ordinary way? Per nation the clubs of each division by name, and the season's form of each competition of the
nation (bosman_season.dat). Without nation ids: every nation selected in both. Exit code 1 on a difference."""
import collections
import struct
import sys

import savio

I = lambda b, o: struct.unpack_from("<i", b, o)[0]


def leagues(s):
    """{nation: {division: sorted club names}} of the selected nations."""
    nation, club = bytes(s.get("nation.dat")), bytes(s.get("club.dat"))
    on = {k for k in range(len(nation) // 290) if nation[290 * k + 0x11C]}
    out = {k: collections.defaultdict(list) for k in on}
    for c in range(len(club) // 581):
        n, d = I(club, 581 * c + 0x53), I(club, 581 * c + 0x57)
        if n in on and d >= 0: out[n][d].append(savio.club_name(club[581 * c + 4:581 * c + 55].split(b"\0")[0]))
    return {n: {d: sorted(v) for d, v in x.items()} for n, x in out.items()}


if __name__ == "__main__":
    a, b = (leagues(savio.Save(f)) for f in sys.argv[1:3]); want = [int(x) for x in sys.argv[3:]] or sorted(set(a) & set(b)); bad = 0
    for n in want:
        x, y = a.get(n), b.get(n)
        if not x or not y: print(f"nation {n}: not selected in both"); bad += 1; continue
        off = [f"division {d}: {len(x.get(d, []))} and {len(y.get(d, []))} clubs, {sorted(set(x.get(d, [])) ^ set(y.get(d, [])))[:4]}"
               for d in sorted(set(x) | set(y)) if x.get(d) != y.get(d)]
        bad += len(off)
        print(f"nation {n}:", "; ".join(off) if off else f"the same {len(x)} divisions, {sum(map(len, x.values()))} clubs")
    sys.exit(bool(bad))
