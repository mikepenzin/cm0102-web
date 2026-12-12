#!/usr/bin/env python3
"""Compares two saved games of the same clicks made with two memory layouts (docs/web-port/memory-reserve.md, section 5).
A byte that differs is accepted only when the 4-byte word over it (at any byte offset: records are packed) holds a guest
address of a moved region in the first save and that address plus the region's shift in the second. Prints the moved
words per region and every part with any other difference; exit 1 if there is one.

    python3 compare_layouts.py <a.sav> <b.sav> <from>:<to>:<new base> [...]
    e.g. the compact probe: 0x70000000:0xF0000000:0x24000000 0x60000000:0x62000000:0x11000000 0x50000000:0x60000000:0x13000000
    a plain shift of the heap by +64 MB: 0x70000000:0xF0000000:0x74000000
"""
import collections, os, struct, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "tests", "smoke"))
import smoke_run

regions = []
for spec in sys.argv[3:]:
    lo, hi, new = (int(x, 16) for x in spec.split(":"))
    regions.append((lo, hi, (new - lo) & 0xffffffff))
a, b = smoke_run.save_files(sys.argv[1]), smoke_run.save_files(sys.argv[2])
moved, bad = collections.Counter(), {}
for name in sorted(set(a) | set(b)):
    x, y = a.get(name, (b"",))[0], b.get(name, (b"",))[0]
    if x == y:
        continue
    if len(x) != len(y):
        bad[name] = f"size {len(x)} against {len(y)}"
        continue
    cov = bytearray(len(x))
    for k in range(len(x) - 3):
        if x[k:k + 4] == y[k:k + 4]:
            continue
        u, v = struct.unpack_from("<I", x, k)[0], struct.unpack_from("<I", y, k)[0]
        for lo, hi, sh in regions:
            if lo <= u < hi and (u + sh) & 0xffffffff == v:
                moved[hex(lo)] += 1
                cov[k:k + 4] = b"\1\1\1\1"
                break
    left = [i for i in range(len(x)) if x[i] != y[i] and not cov[i]]
    if left:
        bad[name] = f"{len(left)} bytes, first at {left[0]:#x}"
print("moved addresses by region:", dict(moved))
for name, what in bad.items():
    print(f"other difference: {name}: {what}")
print("same game, only moved addresses" if not bad else "FAIL: other differences")
sys.exit(1 if bad else 0)
