#!/usr/bin/env python3
"""check_masking.py <new save>...: fog.dat (attribute masking) has a map for the career's manager, and each map a row for
every person. FOG_OF_WAR::save 0x5afad0: a byte (on or off), then for each of the 16 managers' slots 4 bytes (a map or
none), and a map 0x5b0170: the manager's row in staff.dat, then 9 bytes a person, the level 0 to 3 and a date."""
import struct, sys
import savio

def maps(b, people):
    """[(offset of the map: the manager's row, then 9 bytes a person)]; an AssertionError when the file is not whole."""
    o, out = 1, []
    for _ in range(16):
        there = struct.unpack_from("<i", b, o)[0]; o += 4
        assert there in (0, 1), f"fog.dat: {there} at {o - 4}"
        if there:
            out.append(o); o += 4 + 9 * people
    assert o == len(b), f"fog.dat: its maps end at {o}, of {len(b)}"
    return out

def managers(staff):
    n = len(staff) // 110
    return [n - 1 - k for k in range(16) if staff[110 * (n - 1 - k) + 0x5f]]

if __name__ == "__main__":
    fault = False
    for f in sys.argv[1:]:
        s = savio.Save(f); staff, b = bytes(s.get("staff.dat")), bytes(s.get("fog.dat")); n = len(staff) // 110
        try:
            at = maps(b, n)
            own = [struct.unpack_from("<i", b, o)[0] for o in at]
            bad = [] if own == managers(staff) else [f"maps of {own}, managers {managers(staff)}"]
            bad += [f"level {b[o + 4 + 9 * i]} of person {i}" for o in at for i in range(n) if b[o + 4 + 9 * i] > 3][:3]
        except (AssertionError, struct.error) as e:
            bad = [str(e)]
        fault |= bool(bad); print(f.split("/")[-1], "masking; faults", "; ".join(bad) or "none")
    sys.exit(fault)
