#!/usr/bin/env python3
"""check_fixtures.py <new save> <the same, loaded and saved again> <donor>[,<donor of this season>] <nation id>...: each league of an added nation
plays the season that is on now, as the donor's own calendar has it.

The engine makes the matches of an added nation when it loads the new save, so the save to check is the one written after
that; those that the new save already holds are the career's own (a cup tie of two years ago) and are left out. The donor
is a new game of the same season, so its calendar says what is right for each league and club:
- every league of the donor is there, and no other; at most one club in ten is another one. A club that the donor has in a
  division whose clubs play in that league is none: of a lowest tier that has more clubs than places the engine takes the first ones, and the clubs that a career holds
  already stand first (a career with Database: Normal, July 2005: five of the 40 of France's fifth tier; an ordinary game has the donor's);
- a club has the matches of the donor's full season. A league that starts late loses a few matches that find no day, as in the
  original. More than one in ten is a fault, in a tier of regional groups (more than 30 clubs) more than one in five
  (France's fourth and fifth: 31 of 34 in early September, 28 in October); one match more is a fault;
- no club has a busier seven days than the donor's busiest of that league and one match more, none plays twice on a day;
- the season is the current one, with nothing before today.
Leagues are competitions where each club has at least 10 matches in the donor or in the new save; cups are drawn later.

Seen wrong, each with no error box: a nation whose season is a calendar year plays an old season in three weeks (0xdd6eca,
0x83816f); a donor of another form of the season (Turkey's third tier).

A match is 79 bytes: the clubs +12 and +16, the competition's record +20 (an address, 107 bytes a record, another base in each
save), the day +42, the season +44; its year is in the name of its file."""
import collections, datetime, struct, sys
import savio

WEEK = datetime.timedelta(7)

def matches(s):
    for m in s.members:
        if m.name.startswith("fixtures_2") and not m.name.endswith(".parts"):
            b = bytes(s.get(m.name))
            new_year = datetime.date(int(m.name[9:13]), 1, 1)
            for o in range(4, len(b) - 78, 79):
                home, away, comp = struct.unpack_from("<iii", b, o + 12)
                day, season = struct.unpack_from("<hh", b, o + 42)
                yield home, away, comp, new_year + datetime.timedelta(day), season

def leagues(s, nation, before=None, career=None):
    """{competition: {the club's number in the database: [(day, season, opponent)]}} of the matches between clubs of the nation. career: the
    save whose numbers a donor's clubs get."""
    clubs, index = bytes(s.get("club.dat")), bytes(s.get("index.dat"))
    n = len(clubs) // 581
    of = [struct.unpack_from("<i", clubs, k * 581 + 0x53)[0] for k in range(n)]
    number = struct.unpack_from(f"<{n}i", index, 1947)
    if career: number = [x if x >= 0 else -1 - k for k, x in enumerate(savio.club_numbers(s, career))]
    all_ = collections.Counter(matches(s))
    if before: all_ -= collections.Counter(matches(before))
    out = collections.defaultdict(lambda: collections.defaultdict(list))
    for home, away, comp, day, season in all_.elements():
        if 0 <= home < n and 0 <= away < n and of[home] == of[away] == nation:
            out[comp][number[home]].append((day, season, number[away]))
            out[comp][number[away]].append((day, season, number[home]))
    return out

def divisions(s, career):
    """{the club's number in the database: its division (+0x57)}; career: the save whose numbers these clubs get."""
    clubs = bytes(s.get("club.dat"))
    return {x if x >= 0 else -1 - k: struct.unpack_from("<i", clubs, k * 581 + 0x57)[0] for k, x in enumerate(savio.club_numbers(s, career))}

def moved(donor, new):
    """The distance between the two saves' addresses of a competition: the one that puts most clubs in the same league,
    and no others there: a league's clubs all play in the nation's cup too. One with more matches in both counts for more: a cup can have
    the very clubs of the league."""
    votes = collections.Counter()
    for a in donor:
        for b in new:
            votes[b - a] += len(set(donor[a]) & set(new[b])) ** 2 / len(set(donor[a]) | set(new[b])) * min(max(map(len, l.values())) for l in (donor[a], new[b]))
    return votes.most_common(1)[0][0] if votes else 0

def week(l):
    days = [d for d, *_ in l]
    return max(sum(1 for d in days if a <= d < a + WEEK) for a in days)

def groups(l):
    """The groups of a tier: the clubs that meet each other."""
    left, out = set(l), []
    while left:
        group, new = set(), {left.pop()}
        while new:
            group |= new; new = {o for c in new for *_, o in l[c]} & left; left -= new
        out.append(group)
    return out

def compare(donor, new, today, season=None, division=None):
    """(faults, lines) of one nation: results of leagues(). season: with changing rules off, the donor of this season; the first
    donor is then the one of the career's first year, whose clubs count. division: divisions() of the donor."""
    by, faults, lines = moved(donor, new), [], []
    also = moved(season, new) if season else 0
    is_league = lambda c: bool(c) and max(map(len, c.values())) >= 10
    keys = [k for k in sorted({k + by for k in donor} | set(new)) if is_league(donor.get(k - by)) or is_league(new.get(k))]
    if not keys: return ["no matches"], []
    for nr, k in enumerate(keys, 1):
        a, b = donor.get(k - by, {}), new.get(k, {})
        if not a or not b:
            faults.append(f"league {nr}: " + ("not in the donor" if not a else "no matches")); continue
        days = [x for l in b.values() for x in l]
        clubs = set(a)
        if division:
            tiers = {division.get(c) for c in a}              # two and more with second teams: France's fifth has those of the third
            clubs |= {c for c in b if division.get(c, -1) in tiers}
        if season and len(a) != len(b) and len(season.get(k - also, {})) == len(b): a = season[k - also]
        # How often the clubs of a group meet, from the donor; a group drawn again can have another size.
        full, regions = max(map(len, a.values())), len(b) > 30
        rounds = max(max(len(a[c]) for c in g) / max(len(g) - 1, 1) for g in groups(a))
        fewer = max(round(rounds * (len(g) - 1)) - min(len(b[c]) for c in g) for g in groups(b))
        more = max(max(len(b[c]) for c in g) - round(rounds * (len(g) - 1)) for g in groups(b))
        most, own = max(map(week, b.values())), max(map(week, a.values()))
        why = [t for t, bad in (
            (f"{len(b)} clubs, the donor {len(a)}", len(a) != len(b)),
            ("other clubs than the donor's", len(set(b) - clubs) * 10 > len(b)),
            (f"{more} matches more than the donor's", more > 0),
            (f"{fewer} matches fewer than the donor's", fewer * (5 if regions else 10) > full),
            (f"{most} matches in seven days, the donor {own}", most > own + 1),
            ("twice on a day", any(len({d for d, *_ in l}) < len(l) for l in b.values())),
            ("an old season", min(s for _, s, _ in days) < today.year - 1),
            ("matches before today", min(d for d, *_ in days) < today)) if bad]
        lines.append(f"league {nr}: {len(b)} clubs, {min(map(len, b.values()))} to {max(map(len, b.values()))} matches (donor "
                     f"{min(map(len, a.values()))} to {max(map(len, a.values()))}), {min(days)[0]} to {max(days)[0]}, "
                     f"in seven days {most} (donor {own})")
        faults += [f"league {nr}: {w}" for w in why]
    return faults, lines

def check(new, path, donor, nations, season=None):
    s, before, d, now = savio.Save(path), savio.Save(new), savio.Save(donor), season and savio.Save(season)
    day, year = struct.unpack_from("<hh", s.get("general.dat"), 3944)
    today = datetime.date(year, 1, 1) + datetime.timedelta(day)
    bad = False
    for nation in nations:
        faults, lines = compare(leagues(d, nation, career=before), leagues(s, nation, before), today, now and leagues(now, nation, career=before),
                                None if now else divisions(d, before))
        for l in lines: print(f"nation {nation}", l)
        print(f"nation {nation} today {today}; faults", "; ".join(faults) or "none")
        bad |= bool(faults)
    return bad

if __name__ == "__main__":
    donors = sys.argv[3].split(",")
    sys.exit(check(sys.argv[1], sys.argv[2], donors[0], [int(a) for a in sys.argv[4:]], *donors[1:]))
