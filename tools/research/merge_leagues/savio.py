"""A save container that lets members change size (prototype of the merge-leagues study, 2026-12-18).

Built on tools/save/savfile.py (zip.cpp of the original: header 0x416ec, entries of 0x10c, byte run code). savfile
keeps sizes unchanged; this writes each member's size into its header entry, so a member may grow or shrink. A
file inside a merged member (".parts", save_parts.c) is changed by rebuilding its merged member.
"""
import os, struct, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "save"))
import savfile  # noqa: E402


class Save(savfile.Sav):
    def get(self, name):
        return bytearray(self.read_member(name))

    def put(self, name, data):
        m = self.member(name)
        if m.merged_in:
            m.data = bytes(data); m.size = len(data)
            parts = [x for x in self.members if x.merged_in == m.merged_in]
            self.put(m.merged_in, savfile.merge([(x.name, self.read_member(x.name)) for x in parts]))
            return
        self.read_member(name)
        m.data, m.size, m.changed = bytes(data), len(data), True

    def save(self, path):
        if os.path.exists(path):
            os.remove(path)
        super().save(path)
        # savfile writes the sizes of new rows only: write every size again
        with open(path, "r+b") as f:
            for m in self.real_members():
                f.seek(12 + m.index * savfile.ENTRY_SIZE + 4)
                f.write(struct.pack("<I", m.size))


def transfer_tables(b, teams, staff):
    """transfer.dat (TRANSFER_MANAGER::save_to_disk 0x8bd4b0): the starts of its rows for each team (9 bytes, 40 of 37, 16)
    and for each person (8)."""
    i4 = lambda o: struct.unpack_from("<i", b, o)[0]
    i2 = lambda o: struct.unpack_from("<h", b, o)[0]
    o = 0
    for _ in range(2):                           # two lists of offers (0x8bd677, 0x8bd7c6), each after a number of its own
        n = i4(o + 4); o += 8
        for _ in range(n):                       # an offer (0x8e5b4d): 65 bytes, then two lists of 4 and of 7
            o += 65
            o += 2 + 4 * i2(o)
            o += 2 + 7 * i2(o)
    for _ in range(150):
        o += 2 + 4 * i2(o)
    o += 10
    o += 4 + 8 * i4(o)
    o += 68 + 24 * sum(i4(o + 4 * k) for k in range(16))
    t9 = o
    t37 = t9 + 9 * teams
    o = t37 + 40 * 37 * teams + 4
    o += 4 + 37 * i4(o)
    o += 4 + 12 * i4(o)
    people = o
    o += 8 * staff
    o += 2 + 13 * i2(o)
    for _ in range(3):
        o += 4 + 13 * i4(o)
    t16 = o
    o += 16 * teams + 2
    o += 4 + 14 * i4(o) + 2
    assert o == len(b), ("transfer.dat ends at", o, "of", len(b))
    return t9, t37, t16, people
