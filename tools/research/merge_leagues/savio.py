"""A save container that lets members change size (prototype of the merge-leagues study, 2026-12-18).

Built on tools/save/savfile.py (zip.cpp of the original: header 0x416ec, entries of 0x10c, byte run code). savfile
keeps sizes unchanged; this writes each member's size into its header entry, so a member may grow or shrink. A
file inside a merged member (".parts", save_parts.c) is changed by rebuilding its merged member.
"""
import collections, os, struct, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "save"))
import savfile  # noqa: E402

SQUAD_CUPS = (326, 328, 330)                                 # the cups that register squads (0x85a9b0): Champions League, UEFA Cup, Intertoto Cup
_i4 = lambda b, o: struct.unpack_from("<i", b, o)[0]


class Save(savfile.Sav):
    def __contains__(self, name):
        return any(m.name == name for m in self.members)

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


# The season rules add clubs (the A-League's), grounds and cities after the rows of the database, in an order that changes with
# the season a game starts in. So the same club has another number in a career and in a donor, and the same ground another row.
# eng.lng holds a save's own tables: nine counts, then 79 bytes a club (the national teams last), the name first.
LANGUAGES = [f"{l}.lng" for l in ("dan", "por", "nor", "eng", "hol", "ita", "esp", "ger", "fra", "swe")]


class Names:
    """The names of one save's tables: clubs[number of index.dat], None for a national team; grounds[row of stadium.dat]."""
    def __init__(self, s):
        lng, st = bytes(s.get("eng.lng")), bytes(s.get("stadium.dat"))
        text = lambda b, o: b[o:o + 51].split(b"\0")[0]
        self.clubs = [text(lng, 32 + 79 * i) for i in range(struct.unpack_from("<i", lng, 0)[0])]
        nations = struct.unpack_from("<i", s.get("index.dat"), 1947 + 4 * (len(s.get("club.dat")) // 581))[0]
        n = len(s.get("nat_club.dat")) // 581             # two teams a nation: 426 in the 2001 data, up to 462 in later ones
        self.clubs[nations:nations + n] = [None] * n if nations + n < len(self.clubs) else []     # rows after them: add_names
        self.grounds = [text(st, 78 * i + 4) for i in range(len(st) // 78)]


# A club that the season rules found under one name in a game of one start season, and under another in all others: Australia's in Brisbane, in 2005.
SAME_CLUB = {b"Queensland Roar": b"Brisbane Roar"}
club_name = lambda n: SAME_CLUB.get(n, n)


def founded_elsewhere(numbers, clubs, names, donors, nations):
    """The rows (of clubs, the career's club.dat, with their numbers) of the clubs of these nations that the season rules founded for the career's season, and that the
    names of the donor's season do not have, in a division: Drweca plays in 2005/06 only. A career with Database Normal or Maximum holds them, and the league would
    have a club too many."""
    known = {club_name(n) for n in donors}
    return [i for i, x in enumerate(numbers) if _i4(clubs, 581 * i + 0x53) in nations and _i4(clubs, 581 * i + 0x57) >= 0 and club_name(names[x]) not in known]


def renumber(there, here, run=20, same=lambda a, b: False):
    """[the place in `here` of each name of `there`], None for a name that is not in it. The database's rows keep their place, a
    few under a changed name; they end where the last long run of equal names ends. The rows after them are looked up: by name, or
    a club under its name of another season, alone between the same two, when same(place there, place here) agrees."""
    equal = own = 0
    for i, (a, b) in enumerate(zip(there, here)):
        equal = equal + 1 if a == b else 0
        if equal >= run: own = i + 1
    late = {}
    for i in range(own, len(here)):
        late[club_name(here[i])] = None if club_name(here[i]) in late else i          # a name that stands there twice says nothing
    out = list(range(own)) + [late.get(club_name(n)) for n in there[own:]]
    for i in range(max(own, 1), len(out) - 1):
        a, b = out[i - 1], out[i + 1]
        if out[i] is None and None not in (a, b) and b == a + 2 and a + 1 not in out and same(i, a + 1): out[i] = a + 1
    return out


def club_numbers(donor, career):
    """The number (index.dat) of each of the donor's clubs in the career's own tables; -1 for a club that they lack. A name of the
    tables whose club the career has not says nothing: which clubs the season rules make differs from one start season to the next."""
    def rows(s):
        x, c = bytes(s.get("index.dat")), bytes(s.get("club.dat"))
        return [(struct.unpack_from("<i", x, 1947 + 4 * k)[0], struct.unpack_from("<i", c, 581 * k + 0x53)[0]) for k in range(len(c) // 581)]
    theirs, mine = rows(donor), dict(rows(career)); nation = dict(theirs)
    to = renumber(Names(donor).clubs, Names(career).clubs, same=lambda a, b: a in nation and nation[a] == mine.get(b))
    out = [to[n] for n, _ in theirs]
    return [-1 if v is None else v for v in out]


def add_names(donor, career, clubs):
    """Rows of the career's name tables, in each language, for these clubs of the donor (their rows of club.dat): clubs that the
    season rules make for some start seasons only. They stand after the national teams' rows, which keep their numbers. A load
    does not compare the count of clubs (0x533ecb: a game has a list of its rows, [0xae23fc])."""
    x = bytes(donor.get("index.dat"))
    for name in LANGUAGES:
        a, d = (bytes(s.get(name)) if name in s else None for s in (career, donor))
        if a is None: continue
        n = struct.unpack_from("<i", a, 0)[0]; at = 32 + 79 * n
        rows = b"".join(d[o:o + 79] for o in (32 + 79 * struct.unpack_from("<i", x, 1947 + 4 * k)[0] for k in clubs))
        career.put(name, struct.pack("<i", n + len(clubs)) + a[4:at] + rows + a[at:])


def people(s):
    """Each person's row of staff.dat but the last 16, the human managers': (name, birth date, year of birth, nation, club, plays)."""
    b = bytes(s.get("staff.dat")); i4 = lambda o: struct.unpack_from("<i", b, o)[0]
    return [(b[o + 4:o + 16], b[o + 16:o + 20], struct.unpack_from("<h", b, o + 18)[0], i4(o + 26), i4(o + 0x39), i4(o + 0x61) >= 0)
            for o in range(0, len(b) - 16 * 110, 110)]


def same_people(donor, career, club=lambda v: v):
    """{row of the donor's person: row of the same person in the career}; club() turns a donor's club into the career's.

    A name is no proof: hundreds of people share one, and the data gives many no birth date, so a new game draws one. In this order:
    the name and the date; the name, the year and the nation; the name, the nation, the club and player or not; and last a name
    that one person has in each game, with the nation. Nobody is taken twice. Anyone left is another person."""
    d, c = people(donor), people(career); out, taken = {}, set()
    all_c, all_d = collections.Counter(p[0] for p in c), collections.Counter(p[0] for p in d)
    rules = (lambda p, k: (p[0], p[1]), lambda p, k: (p[0], p[2], p[3]), lambda p, k: (p[0], p[3], k, p[5]) if k >= 0 else None,
             lambda p, k: (p[0], p[3]) if all_c[p[0]] == all_d[p[0]] == 1 else None)
    for rule in rules:
        there = collections.defaultdict(list)
        for i, p in enumerate(c):
            if i not in taken: there[rule(p, p[4])].append(i)
        for i, p in enumerate(d):
            k = rule(p, club(p[4]))
            if i not in out and k is not None and there.get(k): out[i] = there[k].pop(0); taken.add(out[i])
    return out


# The countries that the game itself renames when their season comes (season_intl_renames, season_intl_rules.c), only with changing
# rules on or at a new game: a career without them from 2001 keeps Yugoslavia for good.
RENAMED = [("Yugoslavia", "Serbia and Montenegro"), ("Serbia and Montenegro", "Serbia"), ("Netherlands Antilles", "Cura\xe7ao"),
           ("Czech Republic", "Czechia"), ("Swaziland", "Eswatini"), ("FYR of Macedonia", "North Macedonia"), ("Turkey", "T\xfcrkiye")]


def countries(s):
    """The names of a save's countries, each under its last name: two saves of one data set have the same list."""
    b, last, out = bytes(s.get("nation.dat")), dict(RENAMED), []
    for o in range(0, len(b), 290):
        n = b[o + 4:o + 55].split(b"\0")[0].decode("latin1")
        while n in last: n = last[n]
        out.append(n)
    return out


def to_register(men):
    """Who of a club's players (person, ability, keeper or not, staff +0x6d) gets registered for Europe too: the best up to 25 with those who
    are already, three keepers among them. One with another mark is left alone (0x18: not allowed this season, 0x85aba1)."""
    free = 25 - sum(m[3] == 2 for m in men); goal = 3 - sum(m[2] and m[3] == 2 for m in men)
    best = sorted((m for m in men if not m[3]), key=lambda m: -m[1]); first = [m for m in best if m[2]][:max(0, goal)]
    return [m[0] for m in first + [m for m in best if m not in first]][:max(0, free)]


def short_squads(career, new):
    """[(club, registered players)]: clubs of the nations added to this career, in a European cup, with fewer than 14 players registered for
    it (staff +0x6d = 2): the game stops at such a match (0x6b8973, 0x6b8aca). The game registers clubs on several days from July on,
    the career's own ones too (C444), so nothing in a save says for sure whether a club's day has passed. It need not: a player who is
    registered already is kept and counted on that day (0x85abd9, 0x85ad86), and the first day of a season clears them all (0x85a9d2).
    A club whose every player is registered is no fault, however few they are: ordinary games have such clubs, and before a match the game
    fills them with made-up players (0x90dae0). It counts the club's players for that and not the registered ones (0x90d8f0)."""
    club, staff = bytes(new.get("club.dat")), bytes(new.get("staff.dat")); on = lambda s: bytes(s.get("nation.dat"))[0x11c::290]
    before, now = on(career), on(new)
    men = [(_i4(staff, o + 0x39), staff[o + 0x6d] == 2) for o in range(0, len(staff), 110) if _i4(staff, o + 0x61) >= 0]
    marked, squad = collections.Counter(c for c, m in men if m), collections.Counter(c for c, _ in men)
    return [(c, marked[c]) for c in range(len(club) // 581) if _i4(club, 581 * c + 0x1db) in SQUAD_CUPS and (n := _i4(club, 581 * c + 0x53)) >= 0
            and now[n] and not before[n] and marked[c] < min(14, squad[c])]


# The 50 places of a club's squad (0x90d2f0 counts them). Before them stand its chairman, directors (3), manager and assistant, after them its coaches (5),
# scouts (7) and physios (3): docs/research/2026-10-19-club-table-users.md.
SQUAD = range(0xd7, 0x19f, 4)


def new_news(x, y):
    """May this byte of news.dat differ after the load? A ring of 100 items of 223 bytes from +4; at the end the next place, how many are held, and how many there
    ever were. The load of a day may write news of the added countries, into the next places (over whatever stood there)."""
    end = len(x) - 12; (next, held, total), after = struct.unpack_from("<3i", x, end), struct.unpack_from("<3i", y, end); more = after[2] - total
    right = 0 < more <= 100 and after[:2] == ((next + more) % 100, min(100, held + more))
    return lambda p: right and (p >= end or 4 <= p < 4 + 22300 and ((p - 4) // 223 - next) % 100 < more)


def seat(club, c, men):
    """Gives each of these players a free place in the squad of the club at c (its row's first byte), unless he has one. No place for one: the merge ends there.
    no_room sees to it that there is room."""
    has, without = {_i4(club, c + o) for o in SQUAD}, 0
    for v in men:
        if v in has: continue
        free = next((o for o in SQUAD if _i4(club, c + o) < 0), None)
        if free is None: without += 1
        else: struct.pack_into("<i", club, c + free, v); has.add(v)
    if without: raise ValueError(f"no place in the squad of club {c // 581} for {without} players")


def plays(staff, v):
    """A player's row, and job 11 to 15: player, or player and manager, assistant or coach. In every save looked at these stand in their club's squad; a coach (8)
    or manager (5) who only played once has a player's row too, and stands in none."""
    return _i4(staff, 110 * v + 0x61) >= 0 and 11 <= staff[110 * v + 0x3d] <= 15


def unseated(s):
    """The players who have no place in the squad of their own club (+0x39; another club's squad is not enough), and the plain players (job 11) who stand as a
    chairman, director, manager or assistant. A lent player's row names the club he plays for, and he stands there."""
    club, staff = bytes(s.get("club.dat")), bytes(s.get("staff.dat")); n = len(staff) // 110; rows = range(0, len(club), 581)
    squads = [{_i4(club, c + o) for o in SQUAD} for c in rows]
    wrong = {v for c in rows for v in struct.unpack_from("<6i", club, c + 0xbf) if 0 <= v < n and plays(staff, v) and staff[110 * v + 0x3d] == 11}
    at = lambda v: _i4(staff, 110 * v + 0x39)
    return [v for v in range(n) if plays(staff, v) and (v in wrong or at(v) >= 0 and (at(v) >= len(squads) or v not in squads[at(v)]))]


def no_room(career, donor, theirs, club, same):
    """Which of the donor's players stay out. A squad has 50 places: the career's own players keep theirs, and so do those it has out on loan, who come back one
    day (C445). The best of the newcomers get the rest. One whom the donor has lent to another club needs a place in both squads."""
    staff, ds, dc, dp = bytes(career.get("staff.dat")), bytes(donor.get("staff.dat")), bytes(donor.get("club.dat")), bytes(donor.get("player.dat"))
    away, own, comers, out = lent(career), collections.Counter(), {}, set()
    at = lambda i: _i4(ds, 110 * i + 0x39); comes = lambda i: at(i) in theirs and plays(ds, i) and i not in same
    ability = lambda i: struct.unpack_from("<h", dp, 70 * _i4(ds, 110 * i + 0x61) + 5)[0]
    for v in range(len(staff) // 110 - 16):
        if plays(staff, v): own[_i4(staff, 110 * v + 0x39)] += 1
    for i in range(len(ds) // 110):
        if comes(i): comers.setdefault(at(i), []).append(i)
    for c in sorted(theirs):
        for o in SQUAD:
            v = _i4(dc, 581 * c + o)
            if 0 <= v < len(ds) // 110 and comes(v) and at(v) != c: comers.setdefault(c, []).append(v)
    for c, men in comers.items():
        room = max(0, 50 - own[club(c)] - len(away.get(club(c), [])))
        out |= set(sorted(men, key=lambda m: -ability(m))[room:])
    return out


def lent(s):
    """{club: its players who play for another club now}: such a man stands in both clubs' lists, and his +0x39 is the other club."""
    club, staff = bytes(s.get("club.dat")), bytes(s.get("staff.dat")); out = {}
    for c in range(len(club) // 581):
        men = [_i4(club, 581 * c + o) for o in SQUAD]
        men = [v for v in men if 0 <= v < len(staff) // 110 and _i4(staff, 110 * v + 0x61) >= 0 and _i4(staff, 110 * v + 0x39) not in (-1, c)]
        if men: out[c] = men
    return out


def lost_loans(career, new):
    """[(club, person)]: out on loan in the career, and no longer in his own club's list (C445)."""
    now = lent(new)
    return [(c, v) for c, men in lent(career).items() for v in men if v not in now.get(c, [])]


def winners(s):
    """The rows of past winners (26 bytes): a new game's save, and a career's, puts the last ones into the other file (0x539ae0)."""
    b = bytes(s.get("club_comp_history.dat")) + bytes(s.get("nation_comp_history.dat"))
    return [b[o:o + 26] for o in range(0, len(b), 26) if _i4(b, o + 4) >= 0]


def lost_winners(donor, new, nations, ids):
    """[(competition, year)] of these nations that the donor has, with a winner that the new save has (ids: its number there), and the
    new save has not (C443)."""
    comps = bytes(donor.get("club_comp.dat")); ours = {_i4(comps, o) for o in range(0, len(comps), 0x6b) if _i4(comps, o + 0x5d) in nations}
    key = lambda r: (_i4(r, 4), struct.unpack_from("<H", r, 8)[0]); there = {key(r) for r in winners(new)}
    at = lambda c: ids.get(c, -1) if isinstance(ids, dict) else ids[c] if 0 <= c < len(ids) else -1
    return sorted({key(r) for r in winners(donor) if _i4(r, 4) in ours and at(_i4(r, 10)) >= 0} - there)
