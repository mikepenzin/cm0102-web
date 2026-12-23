"""add_clubs.py <career.sav> <donor.sav> <out.sav> <plain.sav> <shifted.sav> <nation id>...: append the donor's clubs of these nations
that the career lacks, clubs only (no people). Rows of each per-club table come from the donor; references to people are cleared.
National teams' ids follow the last club, so all of them move by the number of clubs added. PROTOTYPE, stage 2."""
import struct, sys
import savio
I = lambda b, o: struct.unpack_from('<i', b, o)[0]
P = lambda b, o, v: struct.pack_into('<i', b, o, v)
A, D = savio.Save(sys.argv[1]), savio.Save(sys.argv[2])
get = lambda s, n: bytearray(s.get(n))
CA, CD = len(A.get('club.dat')) // 581, len(D.get('club.dat')) // 581
NT = 426; TA, TD = CA + NT, CD + NT
ia, idd = get(A, 'index.dat'), get(D, 'index.dat')
ma, md = [I(ia, 1947 + 4 * i) for i in range(CA)], [I(idd, 1947 + 4 * i) for i in range(CD)]
da = get(D, 'club.dat'); NATIONS = {int(x) for x in sys.argv[6:]}
new = [i for i, x in enumerate(md) if x not in set(ma) and I(da, i * 581 + 0x53) in NATIONS]
K = len(new)
# donor club id -> career club id
there = {x: i for i, x in enumerate(ma)}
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
insert('club.dat', 0, 0, 581, fix=club)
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
insert('staff records.dat', *g('staff records.dat', 8, 4), 8)
insert('club history.dat', 4, 4, 16)
def no_records(r): P(r, 0, -1); P(r, 4, -1)          # the places of its two rows of 907 bytes in the lists before
insert('club records.dat', *g('club records.dat', 106, 8), 106, fix=no_records)
insert('fine.dat', 8, 8, 1); f = get(A, 'fine.dat'); A.put('fine.dat', f)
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
        else: print('differs', m.name, q, I(a, q), I(x, q))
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
print('added', K, 'clubs to', CA, '; national ids moved', moved)
for x in log: print('  ', x)
A.save(sys.argv[3])
