#!/usr/bin/env python3
"""The comparer of --ref-moved (smoke_run.py moved_words): a save of a build with another layout of guest memory is
the same game only when every byte that differs lies in a word that is a moved address.

    python3 tests/smoke/moved_words_check.py
"""
import os
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import smoke_run  # noqa: E402

REGIONS = smoke_run.moved_regions("desktop-compact")
failed = 0


def check(what, cond, detail=""):
    global failed
    print(f"{'ok  ' if cond else 'FAIL'} {what}{': ' + str(detail) if detail else ''}")
    failed += not cond


def words(*values):
    return b"".join(struct.pack("<I", v) for v in values)


# A heap address, a static address and a zone address, each moved by its region's shift, between equal words.
ref = words(1, 0x70001230, 2, 0x60000040, 0x50000010, 3)
this = words(1, 0x30001230, 2, 0x11000040, 0x13000010, 3)
counts, other, low, high = smoke_run.moved_words(ref, this, REGIONS)
check("three moved addresses, one of each region, and nothing else",
      counts == {"heap": 1, "static block": 1, "zone": 1} and other == 0, (counts, other))
check("the lowest and highest moved address of the reference", (low, high) == (0x50000010, 0x70001230), (low, high))

# A packed record: the address starts at an odd offset.
ref, this = b"\x07" + words(0x7654321c) + b"\x09\x09\x09", b"\x07" + words(0x3654321c) + b"\x09\x09\x09"
counts, other, _, _ = smoke_run.moved_words(ref, this, REGIONS)
check("an address at an odd offset counts", counts == {"heap": 1} and other == 0, (counts, other))

# The same address moved by another amount, a changed number, and a changed byte beside a moved address all fail.
for name, a, b in [("an address moved by another amount", words(0x70001230), words(0x31001230)),
                   ("a number that changed", words(1000), words(1001)),
                   ("a low address that changed in its top byte", words(0x10001230), words(0x30001230)),
                   ("a moved address with one more changed byte", words(0x70001230, 5), words(0x30001230, 6)),
                   ("a moved address whose low byte changed too", words(0x70001230), words(0x30001231))]:
    counts, other, _, _ = smoke_run.moved_words(a, b, REGIONS)
    check(f"{name} is another difference", other > 0, (counts, other))

# A number less a heap address moves the other way: its own kind, counted, and too many of them fail a save.
counts, other, _, _ = smoke_run.moved_words(words(7, 0x8C9C0001, 7), words(7, 0xCC9C0001, 7), REGIONS)
check("a word that moved by the heap's shift the other way is its own kind", counts == {smoke_run.NEGATED: 1} and other == 0, (counts, other))
counts, other, _, _ = smoke_run.moved_words(words(0x8C9C0001), words(0xCC9C0002), REGIONS)
check("with another changed byte it is a difference", other > 0, (counts, other))
check("at most a few of them are accepted in a save", smoke_run.NEGATED_MAX <= 4)
# Only when its negative is an address of the reference's heap: a small number that grew by 1 GB is a difference.
counts, other, _, _ = smoke_run.moved_words(words(0x20), words(0x40000020), REGIONS)
check("0x20 that became 0x40000020 is a difference, not that kind", other > 0 and smoke_run.NEGATED not in counts, (counts, other))

counts, other, _, _ = smoke_run.moved_words(b"abcd", b"abcde", REGIONS)
check("files of two sizes differ", other == -1)

# The other way round, and regions given as numbers.
counts, other, _, _ = smoke_run.moved_words(words(0x30001230), words(0x70001230), smoke_run.moved_regions("compact-desktop"))
check("compact-desktop is the reverse", counts == {"heap": 1} and other == 0, (counts, other))
counts, other, _, _ = smoke_run.moved_words(words(0x70001230), words(0x18001230), smoke_run.moved_regions("70000000:ef000000:-58000000"))
check("regions as lo:hi:shift", counts == {"region 1": 1} and other == 0, (counts, other))

print("moved words check: all ok" if not failed else "moved words check: FAILED")
sys.exit(1 if failed else 0)
