"""check_round.py <new.sav> <new.sav loaded and saved once by the engine (run.py ... 0)> <donor.sav>: does the engine read every part
of the new save as it was written? A plain career comes back byte for byte. In a career with added leagues only these may
differ: memory addresses (some rows hold them: 0x70000000 and up, 0x30000000 and up in the browser), and the parts that the added nations' matches of days
gone by go into at the load (fixtures, club_dates.tmp, tactics.dat), the names of the leagues in general.dat, the running
places in index.dat, the news of the day that the load writes (savio.new_news), the order of the rows of the two histories (one list in the game), and club +0x64 (professional or not), which the engine
sets at every load. In 2001 the load itself moves the added nations' clubs to that season's divisions (Turkey, Spain, Belgium,
Germany: the constructors that make them), so there a club's division (+0x57 to +0x63) may differ if it is the donor's. Anything else was put in a wrong place: this found
the club fines table (Fine::load 0x5a5180), which stands after a list that is empty on the first day only. A table that is
too short is not seen at once: the game writes past its end, and stops weeks later or never. Exit code 1 on a fault."""
import struct
import sys

import numpy as np
import savio

new, back, donor = (savio.Save(p) for p in sys.argv[1:4])
PLAYED = ("fixtures_2", "club_dates.tmp", "tactics.dat")
HISTORY = ("nation_comp_history.dat", "club_comp_history.dat")
rows = lambda b: [b[i + 4:i + 26] for i in range(0, len(b) - 25, 26)]
history = lambda s: sorted(r for n in HISTORY for r in rows(bytes(s.get(n))))
there = {m.name for m in back.members}
# With its first South American nation a load makes the season's Libertadores places (0x4c61b0, 0x4c6430): the parts of
# conmebol_seeding.tmp and clubs +0x1db to +0x1df; it then clears the last division it used (+0x5b, +0x5f: 0x4c63d4).
year = lambda s: struct.unpack_from("<h", s.get("conmebol_seeding.tmp"), 111)[0] if "conmebol_seeding.tmp" in there else 0
south = year(new) != year(back)
clubs = bytes(new.get("club.dat")); T = len(clubs) // 581 + len(new.get("nat_club.dat")) // 581
first = savio.transfer_tables(new.get("transfer.dat"), T, len(new.get("staff.dat")) // 110)[0]


def raised(x, y, p):
    """transfer.dat, a club's row of 9 bytes, +5: a load raises the number to the club's reputation (+0x80)."""
    r, c = divmod(p - first, 9)
    if not 0 <= r < len(clubs) // 581 or c not in (5, 6):
        return False
    h = lambda b, o: struct.unpack_from("<h", b, o)[0]
    return h(y, first + 9 * r + 5) == h(clubs, 581 * r + 0x80) > h(x, first + 9 * r + 5)


def heap_base(s, seen={}):
    # transfer.dat +8 is an address: whose engine wrote the save (src/recomp_rt/rt_layout.h).
    if s not in seen: seen[s] = 0x30000000 if struct.unpack_from("<I", s.get("transfer.dat"), 8)[0] < 0x70000000 else 0x70000000
    return seen[s]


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
    heap = lambda b, o: heap_base(new) <= struct.unpack_from("<I", b, o)[0] < 0xF0000000
    if m.name == "transfer.dat":
        d = [p for p in d if not raised(x, y, int(p))]
    if south and m.name == "conmebol_seeding.tmp":
        continue
    if south and m.name == "club.dat":
        d = [p for p in d if not (0x1db <= p % 581 < 0x1e0 or 0x5b <= p % 581 < 0x60)]
    if m.name == "club.dat":     # Turkey's lower clubs: the group of the third tier (+0x60, 33 to 37), drawn again (0x8fe580)
        turkey = lambda p: p % 581 == 0x60 and struct.unpack_from("<i", clubs, p - 0x60 + 0x53)[0] == 192 and all(33 <= b[p] <= 37 for b in (x, y))
        d = [p for p in d if not turkey(int(p))]
    if m.name == "club.dat" and struct.unpack_from("<h", new.get("general.dat"), 3946)[0] == 2001:
        at = {x: i for i, x in enumerate(savio.club_numbers(donor, new)) if x >= 0}; index = bytes(new.get("index.dat")); theirs = bytes(donor.get("club.dat"))
        def moved(p):
            i = at.get(struct.unpack_from("<i", index, 1947 + 4 * (p // 581))[0], -1); return i >= 0 and theirs[i * 581 + p % 581] == y[p]
        d = [p for p in d if not (0x57 <= p % 581 < 0x64 and moved(int(p)))]
    if m.name in HISTORY:                          # one list in the game, cut in two by count: any order, either file
        if history(new) == history(back):
            continue
    mine = {"general.dat": lambda p: 4 <= p < 520, "club.dat": lambda p: p % 581 == 0x64,
            "index.dat": lambda p: p < 8 + 67 * 22 and 0x3b <= (p - 8) % 67 < 0x3f}.get(m.name, lambda p: False)
    d = [p for p in d if not mine(int(p))]
    if m.name == "news.dat": d = [p for p in d if not savio.new_news(x, y)(int(p))]
    other = [int(p) for p in d if not any(0 <= q <= len(x) - 4 and heap(x, q) and heap(y, q) for q in range(p - 3, p + 1))]
    if other:
        print(f"  {m.name}: {len(other)} bytes, first at {other[:5]}, of {len(x)}"); faults += 1
        if m.name == "club.dat":
            for n in sorted({struct.unpack_from("<i", clubs, p // 581 * 581 + 0x53)[0] for p in other}): print(f"  nation {n}: clubs changed at the load")
print(sys.argv[1].split("/")[-1], "parts read otherwise than written:", faults or "none")
sys.exit(bool(faults))
