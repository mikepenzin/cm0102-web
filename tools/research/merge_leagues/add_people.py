"""add_people.py <donor.sav> <in.sav> <out.sav> <nation id>...: after add_clubs.py, append the donor's people of every club of these nations that the
career lacks, with their rows, and give those clubs the donor's squads. PROTOTYPE, stage 2."""
import struct, sys, collections
import savio
I = lambda b, o: struct.unpack_from('<i', b, o)[0]
P = lambda b, o, v: struct.pack_into('<i', b, o, v)
D, A = savio.Save(sys.argv[1]), savio.Save(sys.argv[2])
get = lambda s, n: bytearray(s.get(n)); NATIONS = {int(x) for x in sys.argv[4:]}; NT = len(A.get('nat_club.dat')) // 581
ac, dc = get(A, 'club.dat'), get(D, 'club.dat'); CA, CD = len(ac) // 581, len(dc) // 581; TA, TD = CA + NT, CD + NT
ia, idd = get(A, 'index.dat'), get(D, 'index.dat')
there = {I(ia, 1947 + 4 * i): i for i in range(CA)}
club_of = {i: there[x] for i, x in enumerate(savio.club_numbers(D, A)) if x in there}
club_of.update({CD + k: CA + k for k in range(NT)})
club = lambda v: club_of.get(v, -1)
as_, ds = get(A, 'staff.dat'), get(D, 'staff.dat'); SA, SD = len(as_) // 110, len(ds) // 110
SH = SA - 16                      # the last 16 rows are the human managers' (0x7654a7, 0x5ff5e0): the new people go in before them
same = savio.same_people(D, A, club)
staff_of, new, theirs = dict(same), [], {i for i in range(CD) if I(dc, i * 581 + 0x53) in NATIONS}
# A club's list has 50 places: the career's own players keep theirs, and the best of the newcomers get the rest.
dp = D.get('player.dat'); ability = lambda i: struct.unpack_from('<h', dp, 70 * I(ds, 110 * i + 0x61) + 5)[0]
keeper = lambda i: dp[70 * I(ds, 110 * i + 0x61) + 15] >= 15
own_at = collections.Counter(I(as_, 110 * v + 0x39) for v in range(SH) if I(as_, 110 * v + 0x61) >= 0); comers = collections.defaultdict(list)
for i in range(SD):
    if I(ds, 110 * i + 0x39) in theirs and I(ds, 110 * i + 0x61) >= 0 and i not in same: comers[I(ds, 110 * i + 0x39)].append(i)
away = savio.lent(A)                                      # they come back one day, and have to stand in their own club's list then (C445)
left_out = set()
for i, men in comers.items():
    # others: its coaches, and the players it has on loan from another club
    others = sum(0 <= v < SD and (I(ds, 110 * v + 0x61) < 0 or I(ds, 110 * v + 0x39) != i) for v in (I(dc, 581 * i + o) for o in range(0xbf, 0x187, 4)))
    left_out |= set(sorted(men, key=lambda m: -ability(m))[max(0, 50 - others - own_at[club(i)] - len(away.get(club(i), []))):])
for i in range(SD):
    if i in left_out or i in same: continue
    if i < SD - 16 and I(ds, i * 110 + 0x39) in theirs: staff_of[i] = SH + len(new); new.append(i)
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
# The human manager's id moves with the row. Where it stands: columns of person ids, and in the news the id with the three
# name numbers of the person's row after it. Any other place that holds the number is printed.
names = as_[110 * ME + 4:110 * ME + 16]; stats = 8 + 32 * I(get(A, 'player stats.dat'), 4); spoken = stats + 4 + 39 * I(get(A, 'player stats.dat'), stats) + 44
COLUMN = {'club.dat': (0, 581, range(0x9b, 0x1db, 4)), 'Preferences.dat': (0, 52, range(28, 52, 4)), 'scout_manager.dat': (102004, 680, (0,)),
          'staff records.dat': (0, 210, (134,)), 'fog.dat': (5, 1 << 30, (0,)), 'club history.tmp': (0, 53, (9,)), 'staff history.tmp': (0, 57, (17,)),
          'past_year_awards.tmp': (0, 78, (14, 38, 62)), 'player stats.dat': (spoken, 6, (0,))}
for m in list(A.members):
    if m.name in ('index.dat', 'staff.dat', 'general.dat') or m.name.endswith(('.lng', '_names.dat', '.parts')): continue
    b = get(A, m.name); raw = struct.pack('<i', ME); q = b.find(raw); start, w, cols = COLUMN.get(m.name, (0, 1, ())); done = []
    while q >= 0:
        if (q >= start and (q - start) % w in cols) or (m.name == 'news.dat' and b[q + 4:q + 16] == names): P(b, q, me); done.append(q)
        else: print('  not moved: the number', ME, 'in', m.name, 'at', q)
        q = b.find(raw, q + 1)
    if done: A.put(m.name, b); print('  human manager:', m.name, len(done))
for n in W: A.put(n, get(A, n) + J(q for q, _ in sub[n]))
after('contract.dat', 8 + 80 * nc, contracts, 4)
after('general.dat', 4007 + 79 * SH, grow, 4003)
# Bans and injuries: the rows hold numbers of rows in other tables (four bans; first and last row in ban_history.tmp and
# injury_history.tmp at +20 and +24; the injury at +14), and those tables stay the career's. New people start with none.
after('discipline.dat', 29 * SH, [b'\xff' * 28 + b'\0'] * K)
for n in ('awol.dat', 'dispute.dat'): after(n, 4 + SH, [b'\0'] * K, 0)
# Attribute masking: level 0 on today's date. Each game day the engine raises a level to what that manager knows of that
# person (0x5b0260, 0x5b06e0), so the first day after the load sets it, for the career's own manager.
from check_masking import managers, maps
if managers(bytes(as_)) != [ME]: sys.exit(f'a career with one manager only: here {len(managers(bytes(as_)))}')
fog, day = get(A, 'fog.dat'), bytes(get(A, 'general.dat')[3944:3952])
for o in reversed(maps(bytes(fog), SA)): fog[o + 4 + 9 * SH:o + 4 + 9 * SH] = (b'\0' + day) * K
A.put('fog.dat', fog)
dinj = get(D, 'injury.dat'); after('injury.dat', 31 * SH, [dinj[31 * i:31 * i + 14] + b'\xff' * 14 + dinj[31 * i + 28:31 * i + 31] for i in new])
NPD = len(D.get('nonplayer.dat')) // 68; dsr = get(D, 'staff records.dat')       # a row of 210 for each non-player, then 16 more
rec = [dsr[210 * k:210 * k + 210] for _, k in sub['nonplayer.dat']]; print('non-player records not empty', sum(any(r) for r in rec), 'of', len(rec))
after('staff records.dat', 210 * rowsA['nonplayer.dat'], [bytes(210)] * len(rec))
sr = get(A, 'staff records.dat'); after('staff records.dat', len(sr) - 4 - 8 * TA - 8 * 16, [b'\xff' * 8] * K)
dtr = get(D, 'transfer.dat'); o, od = savio.transfer_tables(get(A, 'transfer.dat'), TA, SA)[3], savio.transfer_tables(dtr, TD, SD)[3]
after('transfer.dat', o + 8 * SH, [dtr[od + 8 * i:od + 8 * i + 8] for i in new])
# the players: a season row (39 bytes), languages, training. The row starts with six numbers of rows in the season's figures
# (0x7c3920) and the places of the past seasons in their file: the donor's mean nothing here, so a new player starts with none.
ps, dps = get(A, 'player stats.dat'), get(D, 'player stats.dat'); a, d = 8 + 32 * I(ps, 4), 8 + 32 * I(dps, 4)
players = [k for _, k in sub['player.dat']]
season = [b'\xff' * 32 + bytes(7) for k in players]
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
# those clubs: chairman, directors, manager, squad, coaches, scouts, physios, team as the donor has them
# A person the career has at another club by now stays there; a player it has at one of these clubs gets a free place.
st = get(A, 'staff.dat'); at_club = lambda v: I(st, 110 * v + 0x39); plays = lambda v: I(st, 110 * v + 0x61) >= 0
done = {club(i) for i in theirs}; own_men = collections.defaultdict(list); gone = placed = 0
for v in range(SH):
    if at_club(v) in done: own_men[at_club(v)].append(v)
for i in theirs:
    n = club(i); c = n * 581
    if n < 0: continue
    for o in list(range(0x9b, 0xb3, 4)) + list(range(0xbf, 0x1db, 4)):
        v = staff(I(dc, i * 581 + o))
        if 0 <= v < SH and o >= 0xbf and at_club(v) != n and v not in away.get(n, []): v = -1; gone += 1
        P(ac, c + o, v)
    listed = {I(ac, c + o) for o in range(0xbf, 0x1db, 4)}
    for v in own_men[n] + away.get(n, []):
        if v in listed or not plays(v): continue
        free = next((o for o in range(0xbf, 0x187, 4) if I(ac, c + o) < 0), None)
        if free is None: print('  no free place at club', n, 'for person', v); continue
        P(ac, c + free, v); placed += 1
# A club that is in a European cup of the career, once the clubs of its entry round are registered: its best newcomers are registered too
# (+0x6d = 2, at most 25 with three keepers), or it has fewer than 11 for its match (box at 0x6b8973).
registered = collections.Counter(at_club(v) for v in range(SH) if st[110 * v + 0x6d] == 2); entered = 0; rounds = savio.rounds_with_squads(A)
for i, men in comers.items():
    n = club(i)
    if (I(ac, 581 * n + 0x1db), ac[581 * n + 0x1df]) not in rounds: continue
    men = sorted((m for m in men if m in staff_of), key=lambda m: -ability(m)); goal = [m for m in men if keeper(m)][:3]
    for m in (goal + [m for m in men if m not in goal])[:max(0, 25 - registered[n])]: st[110 * staff(m) + 0x6d] = 2; entered += 1
A.put('staff.dat', st)
print('left out, no place', len(left_out), '; registered for Europe', entered)
print('at another club by now', gone, '; the career\'s own players given a place', placed)
for c in range(CA):
    for o in range(0x9b, 0x1db, 4):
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
