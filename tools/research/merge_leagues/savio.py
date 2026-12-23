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
