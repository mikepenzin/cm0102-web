"""Which code of the game wrote which bytes of a save: reads the <save>.map of an engine run (RECOMP_SAVE_MAP,
src/recomp_rt/win/leagues_run.c). A part is known by the address after the call that wrote it, so no list in it is guessed."""
import collections

Write = collections.namedtuple("Write", "at site size count")        # offset in the part, the address after the call, bytes, rows


def plain(name):
    """One spelling of a file's name: the game's own files have it in Latin-1, a packed copy in UTF-8 (read as Latin-1 here)."""
    try: return name.encode("latin1").decode("utf8")
    except (UnicodeEncodeError, UnicodeDecodeError): return name


class SaveMap:
    """parts: {name: [Write]}, each byte of a part in one of them. A part packed from a file of the temp folder that this save did
    not write (the past seasons, the history files) has none: `whole` lists the parts of the save without a map."""
    def __init__(self, path, save):
        handles, self.parts, now = {}, {}, None
        logs = {}
        with open(path, encoding="latin1") as f:
            for line in f:
                a = line.rstrip("\n").split(" ", 2)
                if a[0] == "P": now = [a[2], 0, []]; handles[a[1]] = now; logs.setdefault(plain(a[2]), []).append(now)
                elif a[0] == "H": now = handles[a[1]]
                elif a[0] == "S": now[1] = int(a[1]) + (0, now[1], end(now[2]))[int(a[2])]
                else: now[2].append(Write(now[1], int(a[0], 16), int(a[1]), int(a[2]))); now[1] += int(a[1]) * int(a[2])
        self.whole = []
        for m in save.members:
            writes = next((w for _, _, w in reversed(logs.get(plain(m.name), [])) if w), None)     # the last file of that name with a write
            if writes is None: self.whole.append(m.name); continue
            self.parts[m.name] = writes = flat(writes)
            if end(writes) != len(save.get(m.name)): raise ValueError(f"{m.name}: {len(save.get(m.name))} bytes, the map has {end(writes)}")


def end(writes): return max((w.at + w.size * w.count for w in writes), default=0)


def flat(writes):
    """A write over an earlier one replaces it (a count written again); anything else in the wrong order is an error."""
    out = {}
    for w in writes:
        if w.size * w.count == 0: continue
        if w.at in out and (out[w.at].size * out[w.at].count) != w.size * w.count: raise ValueError(f"writes overlap at {w.at}")
        out[w.at] = w
    out = [out[k] for k in sorted(out)]
    for a, b in zip(out, out[1:]):
        if a.at + a.size * a.count != b.at: raise ValueError(f"a gap or an overlap at {b.at}")
    return out
