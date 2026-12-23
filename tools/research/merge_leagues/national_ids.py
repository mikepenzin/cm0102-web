"""national_ids.py <career.sav> <career.sav.map> <new.sav> <new.sav.map>: does every team kept as a plain number name the same team in
both saves? The maps come from the engine's save (savemap.py), the columns from save_sites.py. Exit code 1 on a fault.
national_ids.py --count <save>...: how many national teams stand at each place (each save with its .map beside it).
national_ids.py --left <save>...: the check of the table itself: columns that hold more national teams than chance, and that
neither the table nor a save with moved ids knows (each save with .map, and its raised copy <name>r.sav, beside it).

National teams' ids follow the last club, so they move when clubs are added. Their count is the save's own: 213 nations in the
2001 data, 214 to 231 in those of 2012 to 2026, two teams each."""
import collections
import struct
import sys

import numpy as np

import save_sites
import savemap
import savio


I = lambda b, o: struct.unpack_from("<i", b, o)[0]


# What --left finds in careers of 2001 to 2026 and is no team: {address: {column: what}}.
UNSET = "a row that its club has never filled: leftovers of another row, out of step with this one's columns"
COUNTED = {
    **dict.fromkeys((0x4ac921, 0x4ac9aa), {**dict.fromkeys((68, 144, 175, 550, 613), "a match's attendance, six bytes after its second team"),
                                           72: "a crowd, up to 72,459", 429: "goes to 40,291 in a game of 2,512 teams"}),
    **dict.fromkeys((0x452220, 0x4523c2), {**dict.fromkeys((55, 57, 125, 265, 344, 532, 633, 681), UNSET), 852: "a person: the player of a fee record (0x448550: +24)"}),
    0x4dc7f2: {12: "money, the wage offered"}, 0x54db0f: {22: "letters of a ground's name"},
    0x524079: {90: "the number 9 at +91"}, 0x7adb33: {0: "a person (a retired player), 6,940 in a game of 3,363 teams"},
    0x59b427: dict.fromkeys((123, 242, 276, 344), "money; in a national team's row, which has no finances, leftovers"),
    **dict.fromkeys((0x5ac1ec, 0x5ac22d), {8: "the match's own number, one higher each", 35: "bytes that all rows share", 45: "bytes that all rows share", 15: "the number 34 at +16"}),
    **dict.fromkeys((0x5804d6, 0x91af59), {8: "the match's own number, one higher each", 51: "bytes that all rows share"}),
    0x4dc54f: dict.fromkeys((11, 54), "money, whole thousands"), 0x54e5f2: {118: "money, whole thousands", 403: "a person (0xbf to 0x1da)"},
    0x54e73f: dict.fromkeys((7, 77), "one byte of a name's number, 30"), 0x83b53a: {5: "a reputation, whole hundreds"}, 0x87004b: {193: "money, whole thousands"},
    0x68ccac: {21: "the same number in every row", 15: "the number 34 at +16", 59: "bytes of a memory address"}, 0x68eabd: {34: "money, bytes 2 to 4 of a number at +33"}}


class Unknown(Exception):
    """The save has bytes that no table explains: nothing may be moved on a guess."""


def teams(s):
    """(the first national id = the count of clubs, how many national teams)"""
    return len(s.get("club.dat")) // 581, len(s.get("nat_club.dat")) // 581


def numbers(b, at, size, count, how):
    """The offsets of the team numbers of `count` rows from `at` on, row by row."""
    if callable(how): return [at + k * size + c for k in range(count) for c in how(b[at + k * size:at + (k + 1) * size])]
    return (np.arange(count)[:, None] * size + np.array(how) + at).ravel()


def rows(s, m):
    """(part, what, address, offsets) of the plain numbers of a team, from a save and its map."""
    known = save_sites.none(); names = {savemap.plain(n) for n in m.parts}
    ids = {n[:-4].rsplit("_", 1)[-1] for n in names if n.endswith(".tmp")}
    for part, writes in m.parts.items():
        if part.endswith(".parts"): continue                    # save_parts.c packs others in it, which are listed themselves
        b = bytes(s.get(part))
        for w in writes:
            n = save_sites.NUMBERS.get(w.site)
            if n is None or n[0] != w.size:
                if known.get(w.site) not in ("none", "pointer"): raise Unknown(f"{part}: written at {w.site:#x}, {w.size} bytes a row")
            else: yield part, n[2], w.site, numbers(b, w.at, w.size, w.count, n[1])
    for part in m.whole:
        if part.endswith(".parts"): continue
        hit, how = save_sites.part(part)
        if not hit:
            # a competition under a name it no longer has: the game reads `<name>_<number>.tmp` of the present name only
            if part.endswith(".tmp") and "_" in part and part[:-4].rsplit("_", 1)[-1] in ids: continue
            raise Unknown(f"{part}: a part that the save did not write")
        if how is None: continue
        at, size, cols = how; b = bytes(s.get(part))
        if (len(b) - at) % size: raise Unknown(f"{part}: {len(b)} bytes, not in rows of {size}")
        yield part, part, 0, numbers(b, at, size, (len(b) - at) // size, cols)


def values(b, offsets):
    o = np.asarray(offsets, np.int64)
    return np.frombuffer(b, np.uint8)[o[:, None] + np.arange(4)].copy().view("<i4").ravel() if len(o) else np.zeros(0, np.int32)


def places(s, m):
    """{part: offsets} of the numbers that are a national team (with a minus in save_sites.NEGATIVE)."""
    first, count = teams(s); out = {}
    for part, _, site, at in rows(s, m):
        v = values(bytes(s.get(part)), at)
        if site in save_sites.NEGATIVE: v = abs(v)
        hit = np.asarray(at)[(v >= first) & (v < first + count)]
        if len(hit): out.setdefault(part, []).extend(hit.tolist())
    return out


def pointers(plain, raised, by=1000):
    """{part: offsets} of the national teams that the game holds as pointers: a second save of the same career, with the ids of the
    national teams' rows `by` higher, differs there and nowhere else."""
    first, count = teams(plain); out = {}
    if [m.name for m in plain.members] != [m.name for m in raised.members]: raise Unknown("the save with raised ids has other parts")
    for m in plain.members:
        if m.name.endswith((".parts", ".lng")) or m.name == "index.dat": continue      # index.dat numbers teams its own way
        x, y = bytes(plain.get(m.name)), bytes(raised.get(m.name))
        if x == y: continue
        if len(x) != len(y): raise Unknown(f"{m.name}: the save with raised ids has another size")
        used = -1
        for p in np.nonzero(np.frombuffer(x, np.uint8) != np.frombuffer(y, np.uint8))[0].tolist():
            if p <= used: continue
            q = next((q for q in (p, p - 1) if q >= 0 and I(y, q) - I(x, q) == by and first <= I(x, q) < first + count), None)
            if q is None: raise Unknown(f"{m.name}: the save with raised ids differs at {p}, and not by a team")
            out.setdefault(m.name, []).append(q); used = q + 3
    return out


def compare(old, om, new, nm):
    """(how many national teams the old save keeps as numbers, [the places where the new one has another team]). Rows that stand where
    they stood are compared one by one: a row never used holds any bytes, which look like a team in one save and not in the other."""
    first, count = teams(old); now, _ = teams(new); total, bad = 0, []
    u, v = (collections.defaultdict(list) for _ in "12")
    for s, m, out in ((old, om, u), (new, nm, v)):
        for part, what, site, at in rows(s, m): out[part, what, site].append(values(bytes(s.get(part)), at))
    whole = collections.defaultdict(list)                       # a part that the career's save copied from a file may be written by the new one
    for place, y in v.items(): whole[place[0]] += y
    for place, x in u.items():
        x, y = (np.concatenate(z) if z else np.zeros(0, np.int32) for z in (x, v.get(place) or whole[place[0]]))
        mine = (x >= first) & (x < first + count); total += int(mine.sum())
        if len(x) == len(y): ok = (y[mine] == x[mine] + now - first).all()
        else: ok = np.isin(x[mine] + now - first, y).all()                         # rows were added or dropped: every team is still there
        if not ok: bad.append(f"{place[0]}, {place[1]}")
    return total, bad


def left(files):
    """Columns with national teams that neither way moves, against the ranges beside them."""
    count = collections.Counter()
    for f in files:
        s, r, m = savio.Save(f), savio.Save(f[:-4] + "r.sav"), savemap.SaveMap(f + ".map", savio.Save(f))
        first, n = teams(s)
        for part, writes in m.parts.items():
            if part.endswith(".parts"): continue
            a = np.frombuffer(bytes(s.get(part)), np.uint8); b = np.frombuffer(bytes(r.get(part)), np.uint8)
            for w in writes:
                if w.size < 4: continue
                x, y = (q[w.at:w.at + w.size * w.count].reshape(-1, w.size) for q in (a, b)); own = save_sites.NUMBERS.get(w.site)
                for c in range(w.size - 3):
                    if own and (callable(own[1]) or c in own[1]): continue
                    u, v = (q[:, c:c + 4].copy().view("<i4").ravel() for q in (x, y)); hit = (u >= first) & (u < first + n) & (u == v)
                    if hit.any() or ((u >= first + n) & (u < first + 2 * n)).any():
                        count[w.site, w.size, c, "in"] += int(hit.sum())
                        count[w.site, w.size, c, "above"] += int(((u >= first + n) & (u < first + 2 * n)).sum())
                        count[w.site, w.size, c, "below"] += int(((u >= first - n) & (u < first)).sum())
    for site, size, c in sorted({k[:3] for k in count}):
        n, up, down = (count[site, size, c, x] for x in ("in", "above", "below"))
        if n > 5 and n > 4 * up + 5 and n > 2 * down and c not in COUNTED.get(site, {}): yield site, size, c, n, down, up


if __name__ == "__main__":
    if sys.argv[1] == "--left":
        out = list(left(sys.argv[2:]))
        for site, size, c, n, down, up in out: print(f"{site:#x}, rows of {size}, +{c}: {n} national teams, {down} below, {up} above")
        print("columns that nothing moves:", len(out) or "none"); sys.exit(bool(out))
    if sys.argv[1] == "--count":
        total, saves = collections.Counter(), collections.defaultdict(set)
        for f in sys.argv[2:]:
            s = savio.Save(f); first, count = teams(s)
            for part, what, at, p in rows(s, savemap.SaveMap(f + ".map", s)):
                v = values(bytes(s.get(part)), p); n = int(((v >= first) & (v < first + count)).sum())
                if n: total[at, what] += n; saves[at, what].add(f)
        for (at, what), n in sorted(total.items(), key=lambda x: x[0][1]):
            print(f"| {what} | {at:#x} | {n:,} in {len(saves[at, what])} |")
        sys.exit()
    (a, am), (n, nm) = ((savio.Save(s), m) for s, m in (sys.argv[1:3], sys.argv[3:5]))
    total, bad = compare(a, savemap.SaveMap(am, a), n, savemap.SaveMap(nm, n))
    print(sys.argv[3].split("/")[-1], "national teams kept as numbers:", total, "; faults", "; ".join(bad) or "none")
    sys.exit(bool(bad))
