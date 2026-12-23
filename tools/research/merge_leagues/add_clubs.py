"""add_clubs.py <career.sav> <donor.sav> <out.sav> <plain.sav> <shifted.sav> <nation id>...: append the donor's clubs of these nations
that the career lacks, clubs only (no people). Rows of each per-club table come from the donor; references to people are cleared.
National teams' ids follow the last club, so all of them move by the number of clubs added. PROTOTYPE, stage 2."""
import os, struct, sys
import savio
I = lambda b, o: struct.unpack_from('<i', b, o)[0]
P = lambda b, o, v: struct.pack_into('<i', b, o, v)
A, D = savio.Save(sys.argv[1]), savio.Save(sys.argv[2])
get = lambda s, n: bytearray(s.get(n))
# The donor's season part (season.c): its size +4, changing rules +12, then the notes of each league's form. With changing rules
# on and no note at all, the engine had no rules table: the clubs stand in the divisions of the database, not of that season.
part = bytes(D.get('bosman_season.dat')) if any(m.name == 'bosman_season.dat' for m in D.members) else b''
if len(part) == 16 and I(part, 12): sys.exit('the donor was made without the seasons\' rules table')
CA, CD = len(A.get('club.dat')) // 581, len(D.get('club.dat')) // 581
NT = 426; TA, TD = CA + NT, CD + NT
ia, idd = get(A, 'index.dat'), get(D, 'index.dat')
ma, md = [I(ia, 1947 + 4 * i) for i in range(CA)], savio.club_numbers(D, A)
da = get(D, 'club.dat'); NATIONS = {int(x) for x in sys.argv[6:]}
# Some clubs are made by the season rules for a few start seasons only, so the career's tables have no name for them. One that
# plays in a division gets a row there; the others stay out. Without changing rules nobody plays in this season's divisions.
fixed = bool(os.environ.get('DIVISIONS'))
unknown = [i for i, x in enumerate(md) if x < 0 and I(da, i * 581 + 0x53) in NATIONS]
name = lambda i: bytes(da[i * 581 + 4:i * 581 + 55]).split(b'\0')[0].decode('latin1')
plays = [i for i in unknown if I(da, i * 581 + 0x57) >= 0 and not fixed]
print('names added to the career\'s tables:', ', '.join(map(name, plays)) or 'none')
print('left out, not in the career\'s tables:', ', '.join(name(i) for i in unknown if i not in plays) or 'none')
if plays:
    savio.add_names(D, A, plays); md = savio.club_numbers(D, A)
    if any(md[i] < 0 for i in plays): sys.exit('two clubs of one name: ' + ', '.join(name(i) for i in plays if md[i] < 0))
new = [i for i, x in enumerate(md) if x >= 0 and x not in set(ma) and I(da, i * 581 + 0x53) in NATIONS]
V = savio.Save(os.environ['DIVISIONS']) if os.environ.get('DIVISIONS') else D
mv = savio.club_numbers(V, A)          # before any row is added: the names need the career's own index
ground = savio.renumber(savio.Names(D).grounds, savio.Names(A).grounds)
K = len(new)
# donor club id -> career club id
there = {x: i for i, x in enumerate(ma) if x >= 0}
club_of = {i: there[x] for i, x in enumerate(md) if x in there}
club_of.update({i: CA + k for k, i in enumerate(new)})
club_of.update({CD + k: CA + K + k for k in range(NT)})
ref = lambda v: club_of.get(v, -1)
log = []

def insert(name, base_a, base_d, width, rows=1, total='T', fix=None):
    """Insert the new clubs' rows after the career's last club, in a table that starts at base in each save."""
    a, d = get(A, name), get(D, name); w = width * rows
    out = bytearray(a[:base_a + w * CA])
    for i in new:
        r = bytearray(d[base_d + w * i:base_d + w * (i + 1)])
        if fix: fix(r)
        out += r
    out += a[base_a + w * CA:]
    if base_a >= 4 and I(out, base_a - 4) == TA: P(out, base_a - 4, TA + K); log.append((name, 'count before the rows', TA))
    A.put(name, out); log.append((name, len(a), len(out)))

# 1. the clubs
def club(r):
    P(r, 0, ref(I(r, 0)))
    for o in list(range(0x9b, 0xb3, 4)) + list(range(0xbf, 0x1e4, 4)): P(r, o, -1)
    for o in range(0xb3, 0xbf, 4): P(r, o, ref(I(r, o)))
    if I(r, 0x69) >= 0:
        g = ground[I(r, 0x69)]
        if g is None: print('no such ground in the career:', bytes(r[4:55]).split(b'\0')[0].decode('latin1'))
        P(r, 0x69, -1 if g is None else g)
insert('club.dat', 0, 0, 581, fix=club)
# The donor is a new game that starts in the year of the career's date: that is the season in which a load makes an added
# nation (0x832682), so its divisions, contracts and ages are right (sizes change after 2001). The nation's clubs that the
# career holds already take their division from it too: division, last season's division and place, the division before a join,
# professional or not (+0x64).
year = lambda s, o: struct.unpack_from('<h', s.get('general.dat'), o)[0]
assert year(A, 3946) == year(D, 3967), 'the donor starts in another year than the career is in'
# Without changing rules a career keeps the sizes of its first season (France 18 in 2001, 20 in 2002), so there the divisions
# come from a second donor, of the career's first year: DIVISIONS=<save>.
dv = V.get('club.dat')
if V is not D: assert year(V, 3967) == year(A, 3967), 'the divisions are of another year than the career started in'
if year(A, 3946) > 2001:
    b = get(A, 'club.dat'); now = {x: i for i, x in enumerate(ma + [md[i] for i in new])}
    for i, x in enumerate(mv):
        if x in now and I(dv, i * 581 + 0x53) in NATIONS: b[now[x] * 581 + 0x57:now[x] * 581 + 0x65] = dv[i * 581 + 0x57:i * 581 + 0x65]
    # France's First Division: the original adds two clubs in 2002 (0x5bc2b0), when a career that started in 2001 has no
    # changing rules. The best clubs by reputation (+0x80) of the Second Division, the National and the CFA go up.
    if V is not D and year(A, 3967) == 2001 and 70 in NATIONS:
        rest = [k for k in range(0, len(b), 581) if I(b, k + 0x53) == 70]
        for up, below in ((11, 12), (12, 13), (13, 357)):
            best = sorted((k for k in rest if I(b, k + 0x57) == below), key=lambda k: -struct.unpack_from('<h', b, k + 0x80)[0])[:2]
            for k in best: P(b, k + 0x57, up)
            rest = [k for k in rest if k not in best]
    A.put('club.dat', b)
P(ia, 1943, TA + K)
A.put('index.dat', ia[:1947 + 4 * CA] + b''.join(struct.pack('<i', md[i]) for i in new) + ia[1947 + 4 * CA:])
ia = get(A, 'index.dat')
for k in range(22):
    o = 8 + 67 * k
    if ia[o:o + 9] == b'club.dat\0': P(ia, o + 0x37, CA + K)
A.put('index.dat', ia)

# 2. tables with a row for each club
L = lambda s, n: len(s.get(n))
g = lambda n, w, tail=0: (L(A, n) - tail - w * TA, L(D, n) - tail - w * TD)
insert('general.dat', *[L(s, 'general.dat') - 10 * t for s, t in ((A, TA), (D, TD))], 6)
# the last table lists all teams, the best reputation first (club +0x80): row numbers, so the nationals' move here too
def ranks():
    b = get(A, 'general.dat'); at = len(b) - 4 * TA; order = [I(b, at + 4 * i) for i in range(TA)]
    assert sorted(order) == list(range(TA))
    order = [x + K if x >= CA else x for x in order]
    cl, na = get(A, 'club.dat'), A.get('nat_club.dat')
    rep = lambda x: struct.unpack_from('<h', cl, x * 581 + 0x80)[0] if x < CA + K else struct.unpack_from('<h', na, (x - CA - K) * 581 + 0x80)[0]
    order = sorted(order + list(range(CA, CA + K)), key=lambda x: -rep(x))      # stable: equal ones keep the career's order
    A.put('general.dat', b[:at] + b''.join(struct.pack('<i', x) for x in order))
ranks()
# Lists kept in a file of their own (FILE_LLIST, 0x58e280): the donor's places mean nothing in the career's files, so an added
# club starts with none. A donor whose season is under way has some (check_lists.py).
def no_list(r): r[:] = b'\xff' * len(r)
insert('staff records.dat', *g('staff records.dat', 8, 4), 8, fix=no_list)
insert('club history.dat', 4, 4, 16, fix=no_list)
def no_records(r): r[:16] = b'\xff' * 16              # its two rows of 907 bytes in the lists before, its list of past seasons
insert('club records.dat', *g('club records.dat', 106, 8), 106, fix=no_records)
fines = lambda s: 8 + 14 * I(s.get('fine.dat'), 0)        # the list of fines comes first (0x5a5180), empty on the first day only
insert('fine.dat', fines(A), fines(D), 1)
insert('finance.dat', 0, 0, 359)
f = get(A, 'finance.dat')
for i in range(CA, TA + K): P(f, 359 * i + 8, i)                                 # +8: the row's own number
A.put('finance.dat', f)
insert('man_conf.dat', 4, 4, 73)
insert('club_dates.tmp', 0, 0, 2)
def lists(s):
    b = s.get('national_teams.dat'); o = 110 * 213
    for _ in range(2): o += 4 + 4 * I(b, o)
    return o + 2 + 18 * struct.unpack_from('<h', b, o)[0]
insert('national_teams.dat', lists(A), lists(D), 6, fix=lambda r: r.__setitem__(slice(None), bytes(6)))   # +5: how many rows of 9 bytes follow the table
SA, SD = L(A, 'staff.dat') // 110, L(D, 'staff.dat') // 110
wa, wd = savio.transfer_tables(A.get('transfer.dat'), TA, SA), savio.transfer_tables(D.get('transfer.dat'), TD, SD)
insert('transfer.dat', wa[2], wd[2], 16)      # from the end, so the earlier starts stay
EMPTY = bytes.fromhex('0b' + '00' * 14 + 'ff' * 12 + '0100cd0700000000ff1e')     # a free place of a club's 40; the donor's rows name people
def none(r): r[:] = EMPTY * 40
insert('transfer.dat', wa[1], wd[1], 37, 40, fix=none)
insert('transfer.dat', wa[0], wd[0], 9)
def tac(b):
    o = 0
    for _ in range(2): o += 4 + 6371 * I(b, o)
    return o
ta, td = tac(A.get('tactics.dat')), tac(D.get('tactics.dat'))
insert('tactics.dat', ta + 4, td + 4, 145)
b = get(A, 'tactics.dat'); P(b, ta, I(b, ta) + K); A.put('tactics.dat', b)

# 3. the national teams' ids. Parts that the engine writes from memory: the places where a save of the same career with
# other ids differs (sys.argv[4], [5]: a plain save, and one with the national rows' ids + 1000).
import numpy as np
X, Y = savio.Save(sys.argv[4]), savio.Save(sys.argv[5])
def places(x, y):
    d, used, out = np.nonzero(np.frombuffer(x, np.uint8) != np.frombuffer(y, np.uint8))[0].tolist(), -1, []
    for p in d:
        if p <= used: continue
        for q in (p, p - 1):
            if q >= 0 and I(y, q) - I(x, q) == 1000 and CA <= I(x, q) < TA: out.append(q); used = q + 3; break
    return out
moved = 0
for m in X.members:
    if m.name == 'index.dat' or m.name.endswith('.lng'): continue
    x, y = bytes(X.get(m.name)), bytes(Y.get(m.name))
    if len(x) != len(y) or x == y: continue
    a = get(A, m.name)
    for q in places(x, y):
        if I(a, q) == I(x, q): P(a, q, I(a, q) + K); moved += 1
        else: sys.exit(f'{m.name}: the number at {q} is {I(a, q)}, not {I(x, q)}')
    A.put(m.name, a)
# The history files, which the engine does not write again: {file: (start, row, team columns)}. The columns were found in
# eight careers of two seasons: every value there is a team or -1.
RECORDS = [17, 25, 33, 60, 64, 95, 99, 136, 140, 167, 171, 201, 225, 249, 273, 354, 389, 424, 455, 487, 542, 546, 605, 609]
HISTORY = {'comp records history.tmp': (0, 1246, RECORDS + [623 + c for c in RECORDS]), 'past_team_awards.tmp': (0, 521, range(16, 442, 25)),
           'match_stats_matches.tmp': (0, 3450, (0, 4)), 'staff history.tmp': (0, 57, (8,))}
for m in list(A.members):
    at, w, cols = (4, 79, (12, 16)) if m.name.startswith('fixtures_2') else HISTORY.get(m.name, (0, 0, ()))
    if not w: continue
    a = get(A, m.name); n = 0
    for r in range(at, len(a) - w + 1, w):
        for c in cols:
            if CA <= I(a, r + c) < TA: P(a, r + c, I(a, r + c) + K); n += 1
    A.put(m.name, a); moved += n; log.append((m.name, 'national ids moved', n))
# Plain numbers in the game, which a save with other ids does not show
import national_ids
career = savio.Save(sys.argv[1])
for part, at in national_ids.places(career, CA).items():
    x, a = career.get(part), get(A, part)
    on = 73 * K if part == 'man_conf.dat' else 0        # its lists come after the clubs' rows, which are more now
    for q in at:
        if I(a, q + on) != I(x, q): sys.exit(f'{part}: the number at {q + on} is {I(a, q + on)}, not {I(x, q)}')
        P(a, q + on, I(a, q + on) + K); moved += 1
    A.put(part, a)
print('added', K, 'clubs to', CA, '; national ids moved', moved)
for x in log: print('  ', x)
A.save(sys.argv[3])
