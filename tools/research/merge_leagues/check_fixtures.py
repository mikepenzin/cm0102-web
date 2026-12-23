#!/usr/bin/env python3
"""check_fixtures.py <new save | -> <the same, loaded and saved again> <nation id>...: the leagues of an added nation play the
season that is on now, all from today on, and no club plays twice on a day or more than five times in seven days (a career with nothing added has English clubs with five).

The engine makes the matches of an added nation when it loads the new save, so the save to check is the one written after
that; those that the new save already holds are the career's own (a cup tie of two years ago) and are left out. A nation
whose season is a calendar year takes its year from the career's first day (0xdd6eca, for example 0x83816f): added later it
gets an old season, with all its matches put into the three weeks after today. The game plays on with no box, and the league
is wrong. A match is 79 bytes: the clubs +12 and +16, the day +42, the season +44; its year is in the name of its file."""
import collections, datetime, struct, sys
import savio

def matches(s):
    for m in s.members:
        if m.name.startswith("fixtures_2") and not m.name.endswith(".parts"):
            b = bytes(s.get(m.name))
            new_year = datetime.date(int(m.name[9:13]), 1, 1)
            for o in range(4, len(b) - 78, 79):
                home, away = struct.unpack_from("<ii", b, o + 12)
                day, season = struct.unpack_from("<hh", b, o + 42)
                yield home, away, new_year + datetime.timedelta(day), season

def check(new, path, nations):
    before = collections.Counter(matches(savio.Save(new))) if new != "-" else collections.Counter()
    s = savio.Save(path)
    clubs = bytes(s.get("club.dat"))
    day, year = struct.unpack_from("<hh", s.get("general.dat"), 3944)
    today = datetime.date(year, 1, 1) + datetime.timedelta(day)
    of = {k: struct.unpack_from("<i", clubs, k * 581 + 0x53)[0] for k in range(len(clubs) // 581)}
    faults = []
    for nation in nations:
        days, seasons, busy = [], collections.Counter(), collections.defaultdict(list)
        for home, away, date, season in (collections.Counter(matches(s)) - before).elements():
            if of.get(home) != nation or of.get(away) != nation:
                continue
            days.append(date)
            seasons[season] += 1
            busy[home].append(date)
            busy[away].append(date)
        week = twice = 0
        for l in busy.values():
            twice += len(l) - len(set(l))
            week = max(week, max(sum(1 for d in l if a <= d < a + datetime.timedelta(7)) for a in l))
        why = [t for t, bad in (("no matches", not days), ("an old season", days and min(seasons) < today.year - 1),
               ("matches before today", new != "-" and days and min(days) < today), ("twice on a day", twice), ("crowded", week > 5)) if bad]
        print(f"nation {nation}: {len(days)} matches, {min(days, default=None)} to {max(days, default=None)}, seasons {dict(seasons)}, "
              f"most of a club in 7 days {week}, twice on a day {twice}{'  FAULT ' + ', '.join(why) if why else ''}")
        if why:
            faults.append(nation)
    print(path.split("/")[-2], "today", today, "; faults", faults or "none")
    return faults

if __name__ == "__main__":
    sys.exit(bool(check(sys.argv[1], sys.argv[2], [int(a) for a in sys.argv[3:]])))
