"""check_round.py <new.sav> <new.sav loaded and saved once by the engine (run.py ... 0)>: does the engine read every part
of the new save as it was written? A plain career comes back byte for byte. In a career with added leagues only these may
differ: memory addresses (some rows hold them, 0x70000000 and up), and the parts that the added nations' matches of days
gone by go into at the load (fixtures, club_dates.tmp, tactics.dat), the names of the leagues in general.dat, the running
places in index.dat, the order of the rows of the two histories, and club +0x64 (professional or not), which the engine
sets at every load. Anything else was put in a wrong place: this found
the club fines table (Fine::load 0x5a5180), which stands after a list that is empty on the first day only. A table that is
too short is not seen at once: the game writes past its end, and stops weeks later or never. Exit code 1 on a fault."""
import struct
import sys

import numpy as np
import savio

new, back = savio.Save(sys.argv[1]), savio.Save(sys.argv[2])
PLAYED = ("fixtures_2", "club_dates.tmp", "tactics.dat")
there = {m.name for m in back.members}
faults = 0
for m in new.members:
    if m.name.endswith(".parts") or m.name.startswith(PLAYED):
        continue
    if m.name not in there:
        print("  not written again:", m.name); faults += 1
        continue
    x, y = bytes(new.get(m.name)), bytes(back.get(m.name))
    if len(x) != len(y):
        print(f"  {m.name}: {len(x)} -> {len(y)} bytes"); faults += 1
        continue
    d = np.nonzero(np.frombuffer(x, np.uint8) != np.frombuffer(y, np.uint8))[0]
    heap = lambda b, o: 0x70000000 <= struct.unpack_from("<I", b, o)[0] < 0xF0000000
    if m.name in ("club_comp_history.dat", "nation_comp_history.dat"):
        rows = lambda b: sorted(b[i + 4:i + 26] for i in range(0, len(b) - 25, 26))
        if rows(x) == rows(y):
            continue
    mine = {"general.dat": lambda p: 4 <= p < 520, "club.dat": lambda p: p % 581 == 0x64,
            "index.dat": lambda p: p < 8 + 67 * 22 and 0x3b <= (p - 8) % 67 < 0x3f}.get(m.name, lambda p: False)
    d = [p for p in d if not mine(int(p))]
    other = [int(p) for p in d if not any(0 <= q <= len(x) - 4 and heap(x, q) and heap(y, q) for q in range(p - 3, p + 1))]
    if other:
        print(f"  {m.name}: {len(other)} bytes, first at {other[:5]}, of {len(x)}"); faults += 1
print(sys.argv[1].split("/")[-1], "parts read otherwise than written:", faults or "none")
sys.exit(bool(faults))
