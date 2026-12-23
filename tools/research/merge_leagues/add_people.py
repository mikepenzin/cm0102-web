"""people.py <donor.sav> <in.sav> <out.sav> : after clubs.py, append the donor's people of every Dutch club that the
career lacks, with their rows, and give the Dutch clubs the donor's squads. PROTOTYPE, stage 2, first-day careers."""
import struct, sys, collections
sys.path.insert(0, '/home/user/cm0102-web/tools/research/merge_leagues')
import savio
I = lambda b, o: struct.unpack_from('<i', b, o)[0]
P = lambda b, o, v: struct.pack_into('<i', b, o, v)
D, A = savio.Save(sys.argv[1]), savio.Save(sys.argv[2])
get = lambda s, n: bytearray(s.get(n)); HOL = 84; NT = 426
ac, dc = get(A, 'club.dat'), get(D, 'club.dat'); CA, CD = len(ac) // 581, len(dc) // 581; TA, TD = CA + NT, CD + NT
ia, idd = get(A, 'index.dat'), get(D, 'index.dat')
there = {I(ia, 1947 + 4 * i): i for i in range(CA)}
club_of = {i: there[I(idd, 1947 + 4 * i)] for i in range(CD) if I(idd, 1947 + 4 * i) in there}
club_of.update({CD + k: CA + k for k in range(NT)})
club = lambda v: club_of.get(v, -1)
as_, ds = get(A, 'staff.dat'), get(D, 'staff.dat'); SA, SD = len(as_) // 110, len(ds) // 110
key = lambda b, i: bytes(b[i * 110 + 4:i * 110 + 16])
byKey = collections.defaultdict(list)
for i in range(SA): byKey[key(as_, i)].append(i)
SH = SA - 16                      # the last 16 rows are the human managers' (0x7654a7, 0x5ff5e0): the new people go in before them
staff_of, new, dutch = {}, [], {i for i in range(CD) if I(dc, i * 581 + 0x53) == HOL}
for i in range(SD):
    if byKey[key(ds, i)]: staff_of[i] = byKey[key(ds, i)].pop(0)        # the donor's person is in the career
    elif I(ds, i * 110 + 0x39) in dutch: staff_of[i] = SH + len(new); new.append(i)
staff = lambda v: staff_of.get(v, -1)
W = {'player.dat': (70, 0x61), 'Preferences.dat': (52, 0x65), 'nonplayer.dat': (68, 0x69)}
rowsA = {n: len(A.get(n)) // w for n, (w, _) in W.items()}; PA, PD = rowsA['player.dat'], len(D.get('player.dat')) // 70
sub = {n: [] for n in W}; con = get(A, 'contract.dat'); dcon = get(D, 'contract.dat'); nc = I(con, 4); contracts = []
ag, dg = get(A, 'general.dat'), get(D, 'general.dat'); srow, grow = [], []
for i in new:
    r = bytearray(ds[i * 110:i * 110 + 110]); P(r, 0, staff(i)); P(r, 0x39, club(I(r, 0x39))); P(r, 0x24, club(I(r, 0x24)))
    for n, (w, o) in W.items():
        k = I(r, o)
        if k < 0: continue
        q = bytearray(D.get(n)[k * w:k * w + w]); at = rowsA[n] + len(sub[n]); P(q, 0, at); P(r, o, at)
        if n == 'Preferences.dat':
            for x in range(4, 28, 4): P(q, x, club(I(q, x)))
            for x in range(28, 52, 4): P(q, x, staff(I(q, x)))
        sub[n].append((q, k))
    srow.append(r)
    g = bytearray(dg[4007 + 79 * i:4086 + 79 * i]); m = I(g, 0)
    if m >= 0:
        q = bytearray(dcon[8 + 80 * m:88 + 80 * m]); P(q, 0, staff(i)); P(q, 4, club(I(q, 4))); P(g, 0, nc + len(contracts)); contracts.append(q)
    P(g, 4, -1); grow.append(g)
J = b''.join; K = len(new)

def after(name, at, add, count_at=None):
    b = get(A, name); b = b[:at] + J(add) + b[at:]
    if count_at is not None: P(b, count_at, I(b, count_at) + len(add))
    A.put(name, b)

me, ME = SA - 1 + K, SA - 1
for k in range(16): assert I(as_, 110 * (SH + k)) == SH + k; P(as_, 110 * (SH + k), SH + k + K)
A.put('staff.dat', as_[:110 * SH] + J(srow) + as_[110 * SH:])
for n, at in (('scout_manager.dat', None), ('news.dat', [9]), ('club history.tmp', [62]), ('staff history.tmp', [2753])):   # first day only
    b = get(A, n)
    if at is None: at = [o for o in range(102004, len(b) - 3, 680) if I(b, o) == ME]
    for o in at: assert I(b, o) == ME, n; P(b, o, me)
    A.put(n, b)
b = get(A, 'staff records.dat'); o = 210 * (rowsA['nonplayer.dat'] + 15) + 134; assert I(b, o) == ME; P(b, o, me); A.put('staff records.dat', b)
for n in W: A.put(n, get(A, n) + J(q for q, _ in sub[n]))
after('contract.dat', 8 + 80 * nc, contracts, 4)
after('general.dat', 4007 + 79 * SH, grow, 4003)
# Bans and injuries: the rows hold numbers of rows in other tables (four bans; first and last row in ban_history.tmp and
# injury_history.tmp at +20 and +24; the injury at +14), and those tables stay the career's. New people start with none.
after('discipline.dat', 29 * SH, [b'\xff' * 28 + b'\0'] * K)
for n in ('awol.dat', 'dispute.dat'): after(n, 4 + SH, [b'\0'] * K, 0)
after('fog.dat', 9 + 9 * SH, [get(D, 'fog.dat')[9 + 9 * i:18 + 9 * i] for i in new], 5)
dinj = get(D, 'injury.dat'); after('injury.dat', 31 * SH, [dinj[31 * i:31 * i + 14] + b'\xff' * 14 + dinj[31 * i + 28:31 * i + 31] for i in new])
NPD = len(D.get('nonplayer.dat')) // 68; dsr = get(D, 'staff records.dat')       # a row of 210 for each non-player, then 16 more
rec = [dsr[210 * k:210 * k + 210] for _, k in sub['nonplayer.dat']]; print('non-player records not empty', sum(any(r) for r in rec), 'of', len(rec))
after('staff records.dat', 210 * rowsA['nonplayer.dat'], [bytes(210)] * len(rec))
sr = get(A, 'staff records.dat'); after('staff records.dat', len(sr) - 4 - 8 * TA - 8 * 16, [b'\xff' * 8] * K)
def t8(s, T, n):
    b = s.get('transfer.dat'); o = 326; o += 4 + 8 * I(b, o); k = [I(b, o + 4 * i) for i in range(16)]; o += 68 + 24 * sum(k) + 1489 * T + 4
    o += 4 + 37 * I(b, o); o += 4 + 12 * I(b, o); return o
o, od, dtr = t8(A, TA, SA), t8(D, TD, SD), get(D, 'transfer.dat')
after('transfer.dat', o + 8 * SH, [dtr[od + 8 * i:od + 8 * i + 8] for i in new])
# the players: a season row (39 bytes, no history yet), languages, training
ps, dps = get(A, 'player stats.dat'), get(D, 'player stats.dat'); a, d = 8 + 32 * I(ps, 4), 8 + 32 * I(dps, 4)
players = [k for _, k in sub['player.dat']]
season = [dps[d + 4 + 39 * k:d + 4 + 39 * k + 24] + b'\xff' * 8 + bytes(7) for k in players]
end = a + 4 + 39 * PA; used = I(ps, end + 40); dend = d + 4 + 39 * PD
said = [dps[dend + 44 + 6 * k:dend + 50 + 6 * k] for k in range(I(dps, dend + 40))]; speak = []; fresh = set(new)
for r in said:
    if I(r, 0) in fresh: q = bytearray(r); P(q, 0, staff(I(r, 0))); speak.append(q)
speak.sort(key=lambda q: I(q, 0)); cap = used + len(speak)
own = [bytearray(ps[end + 44 + 6 * k:end + 50 + 6 * k]) for k in range(used)]
for q in own:
    if I(q, 0) >= SH: P(q, 0, I(q, 0) + K)
langs = J(sorted(own + speak, key=lambda q: I(q, 0))); P(ps, a, PA + len(players)); P(ps, end + 36, cap); P(ps, end + 40, cap)
A.put('player stats.dat', ps[:end] + J(season) + ps[end:end + 44] + langs)
dt = get(D, 'training.dat'); after('training.dat', 6 * PA, [dt[6 * k:6 * k + 6] for k in players])
# the Dutch clubs: chairman, directors, manager, squad, coaches, scouts, physios, team as the donor has them
done = {club(i) for i in dutch}
for i in dutch:
    c = club(i) * 581
    if c < 0: continue
    for o in list(range(0x9b, 0xb3, 4)) + list(range(0xbf, 0x1e4, 4)): P(ac, c + o, staff(I(dc, i * 581 + o)))
for c in range(CA):
    for o in range(0x9b, 0x1e4, 4):
        v = I(ac, c * 581 + o)
        if 0xb3 <= o < 0xbf or c in done or v < SH: continue
        P(ac, c * 581 + o, v + K if v < SA else -1)      # a new game leaves ids past the last person: nobody, until rows are added
A.put('club.dat', ac)
for k in range(22):
    o = 8 + 67 * k; n = bytes(ia[o:o + 30]).split(b'\0')[0].decode()
    if n == 'staff.dat': P(ia, o + 0x37, SA + K)
    if n in W: P(ia, o + 0x37, rowsA[n] + len(sub[n]))
A.put('index.dat', ia)
print('people added', K, 'players', len(players), 'contracts', len(contracts), 'languages', len(speak), 'in the career already', len(staff_of) - K)
A.save(sys.argv[3])
