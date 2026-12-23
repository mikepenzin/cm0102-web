"""Prototype P1: switch a nation on (nation +0x11c = 2) in a save, optionally inserting its award object.

p1_switch_on.py <in.sav> <out.sav> <nation id> [--awards <donor.sav> <at> <len>]
The donor is a save of the same database made with that nation selected; <at>, <len> the bytes of its award object
in the donor's awards.dat (found by diff). Inserted at the same offset (the slot order of 0x4135b0)."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import savio
a = sys.argv[1:]
s = savio.Save(a[0]); nid = int(a[2])
n = s.get("nation.dat"); n[nid * 290 + 0x11c] = 2; s.put("nation.dat", n)
if "--awards" in a:
    k = a.index("--awards"); donor, at, ln = a[k + 1], int(a[k + 2]), int(a[k + 3])
    blk = savio.Save(donor).get("awards.dat")[at:at + ln]
    aw = s.get("awards.dat"); s.put("awards.dat", aw[:at] + blk + aw[at:])
if "--discipline" in a:
    # discipline.dat (Discipline::load 0x555860): staff count x 0x1d, then the rule bodies of create_rule_sets
    # 0x55d420 (base loader 0x7e78a0: dword n, n x 14, word m, m x 0x70), then the bans. Insert one empty body
    # (n = 0, m = 0) after body <k> (the source's own body count minus one: before the last, slot 0x29).
    k = int(a[a.index("--discipline") + 1])
    d = s.get("discipline.dat"); at = (s.member("staff.dat").size // 110) * 0x1d
    for _ in range(k):
        n = int.from_bytes(d[at:at + 4], "little"); at += 4 + 14 * n
        m = int.from_bytes(d[at:at + 2], "little"); at += 2 + 0x70 * m
    s.put("discipline.dat", d[:at] + bytes(6) + d[at:])
if "--history" in a:
    # club_comp_history.dat: game creation dropped the rows of the nation's competitions (0x539ae0, test 0x539b0a).
    # Rows keep their database id; the table is sorted by competition, then year down. Club ids are mapped
    # database -> save (dbmap). Rows after the database's start season (2002 in 3.9.68) are left out.
    import struct, dbmap
    from dbmap import I, rows
    data = a[a.index("--history") + 1]
    dbc = rows(open(os.path.join(data, "club.dat"), "rb").read(), 581)
    cc = open(os.path.join(data, "club_comp.dat"), "rb").read()
    dbh = rows(open(os.path.join(data, "club_comp_history.dat"), "rb").read(), 26)
    cm = dbmap.subsequence_map(dbc, rows(s.get("club.dat"), 581), dbmap.club_key)
    nat = lambda r: I(cc, I(r, 4) * 107 + 0x5d) if 0 <= I(r, 4) < len(cc) // 107 else None
    sh = rows(s.get("club_comp_history.dat"), 26); have = {I(r, 0) for r in sh}; miss = 0
    for r in dbh:
        if nat(r) != nid or I(r, 0) in have or struct.unpack_from("<h", r, 8)[0] > 2001:
            continue
        r = bytearray(r)
        for k in range(4):
            c = I(r, 10 + 4 * k)
            if c >= 0:
                if c not in cm: miss += 1
                struct.pack_into("<i", r, 10 + 4 * k, cm.get(c, -1))
        sh.append(bytes(r))
    sh.sort(key=lambda r: (I(r, 4), -struct.unpack_from("<h", r, 8)[0]))
    s.put("club_comp_history.dat", b"".join(sh)); print("history rows", len(sh), "clubs not in the save", miss)
s.save(a[1]); print("wrote", a[1])
