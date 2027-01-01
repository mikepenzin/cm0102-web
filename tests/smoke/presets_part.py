"""The squad selection presets of a save (its part bosman_teams.dat, src/recomp_rt/win/presets_store.h), for the tests."""
import os
import struct
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools", "save"))
import savfile  # noqa: E402

PART = "bosman_teams.dat"
ROW = 252
TACTIC = 0x18E3
NUMBERS = struct.Struct("<20i i 2i 10i 11i 11H H")
FIELDS = ("player", 20), ("captain", 1), ("playmaker", 2), ("piece", 10), ("shootout", 11), ("position", 11)


def unpack(data):
    version, length, count, _ = struct.unpack_from("<4I", data)
    assert version == 1 and length == len(data), (version, length, len(data))
    teams, at = [], 16
    for _ in range(count):
        human, reserves, national, flags, club = struct.unpack_from("<4BI", data, at)
        team = {"human": human, "reserves": reserves, "national": national, "flags": flags, "club": club,
                "name": data[at + 8:at + 40].split(b"\0")[0].decode("latin-1"), "tactic": b"", "made": list(data[at + 240:at + 251])}
        numbers, n = NUMBERS.unpack_from(data, at + 40), 0
        for field, k in FIELDS:
            team[field] = list(numbers[n:n + k])
            n += k
        at += ROW
        if flags & 1:
            team["tactic"] = data[at:at + TACTIC]
            at += TACTIC
        teams.append(team)
    assert at == length, (at, length)
    return teams


def pack(teams, version=1):
    body = b""
    for t in teams:
        body += struct.pack("<4BI32s", t["human"], t["reserves"], t["national"], t["flags"], t["club"],
                            t["name"].encode("latin-1"))
        body += NUMBERS.pack(*[v for field, _ in FIELDS for v in t[field]], 0)
        body += bytes(t.get("made", [0xFE] * 11)) + b"\0"
        body += t["tactic"] if t["flags"] & 1 else b""
    return struct.pack("<4I", version, 16 + len(body), len(teams), 0) + body


def read(path, *later):
    """The teams of the save, or None when it has no part. With a second argument, that for a part of a later version."""
    sav = savfile.Sav(path)
    data = bytes(sav.read_member(PART)) if any(m.name == PART for m in sav.members) else None
    return None if data is None else later[0] if later and data[0] != 1 else unpack(data)


def write(source, path, data):
    """A copy of the save with these bytes as its part (None: as it is)."""
    sav = savfile.Sav(source)
    if data is not None:
        sav.add_member(PART, data)
    if os.path.exists(path):
        os.remove(path)
    sav.save(path)


def squad(path, club):
    """{staff id: name} of a club's squad in the save, from the club's 50 places (club +0xd7)."""
    sav = savfile.Sav(path)
    def table(name, size):
        data = sav.read_member(name)
        return {struct.unpack_from("<i", data, i)[0]: data[i:i + size] for i in range(0, len(data) - size + 1, size)}
    clubs, staff = table("club.dat", 0x245), table("staff.dat", 0x6E)
    names = [sav.read_member(n) for n in ("common_names.dat", "second_names.dat")]
    size = 60
    out = {}
    for i in struct.unpack_from("<50i", clubs[club], 0xD7):
        if i not in staff:
            continue
        common, second = struct.unpack_from("<i", staff[i], 0xC)[0], struct.unpack_from("<i", staff[i], 8)[0]
        text = ""
        for table_, k in ((names[0], common), (names[1], second)):
            if not text and 0 <= k < len(table_) // size:
                text = table_[k * size:k * size + 51].split(b"\0")[0].decode("latin-1")
        out[i] = text
    return out
