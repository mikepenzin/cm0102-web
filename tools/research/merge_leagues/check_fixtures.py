#!/usr/bin/env python3
"""check_fixtures.py <save loaded and saved again> <nation id>...: the matches between clubs of an added nation lie in the
season that is played now, and no club plays twice on a day.

The engine makes the matches of an added nation when it loads the new save, so the save to check is the one written after
that. A nation whose season is a calendar year takes its year from the career's first day (0xdd6eca, for example 0x83816f),
so in a later year all its matches lie in the past: the game plays on with no box, and the league is wrong. A match is 79
bytes: the clubs +12 and +16, the competition +20, the day +42, the year +44."""
import collections, struct, sys
import savio

def check(path, nations):
    s = savio.Save(path)
    clubs = bytes(s.get("club.dat"))
    today = struct.unpack_from("<hh", s.get("general.dat"), 3944)
    today = (today[1], today[0])
    of = {k: struct.unpack_from("<i", clubs, k * 581 + 0x53)[0] for k in range(len(clubs) // 581)}
    faults = []
    for nation in nations:
        days, busy = [], collections.Counter()
        for m in s.members:
            if not m.name.startswith("fixtures_2") or m.name.endswith(".parts"):
                continue
            b = bytes(s.get(m.name))
            for o in range(4, len(b) - 78, 79):
                home, away = struct.unpack_from("<ii", b, o + 12)
                if of.get(home) != nation or of.get(away) != nation:
                    continue
                day, year = struct.unpack_from("<hh", b, o + 42)
                days.append((year, day))
                busy[home, year, day] += 1
                busy[away, year, day] += 1
        twice = sum(1 for n in busy.values() if n > 1)
        ahead = sum(1 for d in days if d >= today)
        first, last = (min(days), max(days)) if days else (None, None)
        bad = not days or not ahead or first[0] < today[0] - 1 or twice
        print(f"nation {nation}: {len(days)} matches, {first} to {last}, ahead {ahead}, clubs twice on a day {twice}{'  FAULT' if bad else ''}")
        if bad:
            faults.append(nation)
    print(path.split("/")[-2] if "/" in path else path, "today", today, "; faults", faults or "none")
    return faults

if __name__ == "__main__":
    sys.exit(bool(check(sys.argv[1], [int(a) for a in sys.argv[2:]])))
