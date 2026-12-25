// Clubs and people of an added nation for a career that has them not (docs/research/2026-12-23-add-leagues-stage2.md): they
// come from a second game, the donor, that the engine makes for this (leaguesrun.js). It is a new game with the same nations, started
// in the year of the career's date: that is the season in which a load makes an added nation (0x832682). The same work as
// add_clubs.py and add_people.py of tools/research/merge_leagues, byte for byte (same_page.mjs there compares them).
import { MIN_SQUAD, addLeagues, nationsOf, pastWinners } from './addleagues.js';
import { CLUB, Parts, STAFF, bytesOf, joined, latin1, nationalTeams, numberPlaces, pointerPlaces, range, saveMap, text } from './leaguesparts.js';

const PLAYER = 0x61, OWN = 0x39, JOB = 0x3d, NATION = 0x53, DIVISION = 0x57, HUMANS = 16, INDEX = 1947, NAMES = 79;
export const SQUAD_CUPS = [326, 328, 330];              // the cups that register squads (0x85a9b0): Champions League, UEFA Cup, Intertoto Cup
const LANGUAGES = ['dan', 'por', 'nor', 'eng', 'hol', 'ita', 'esp', 'ger', 'fra', 'swe'].map((l) => `${l}.lng`);
const fail = (why) => { throw new Error(why); };
export const view = (save, name) => bytesOf(save.get(name));
export const change = (save, name) => bytesOf(save.copy(name));
const push = (map, key, v) => { if (map.has(key)) map.get(key).push(v); else map.set(key, [v]); };

// ---- The same club, ground and person in two games ----

// The names of a save's own tables: clubs[number of index.dat], null for a national team; grounds[row of stadium.dat]. The season
// rules add clubs, grounds and cities after the database's rows, in an order that changes with the season a game starts in.
export function namesOf(save) {
  const lng = view(save, 'eng.lng'), ground = view(save, 'stadium.dat'), { first, count } = nationalTeams(save), at = view(save, 'index.dat').i4(INDEX + 4 * first);
  const clubs = range(0, lng.i4(0)).map((i) => text(lng.b, 32 + NAMES * i));
  if (at + count < clubs.length) clubs.fill(null, at, at + count); else clubs.splice(at, count);        // rows after them: addNames
  return { clubs, grounds: range(0, Math.floor(ground.length / 78)).map((i) => text(ground.b, 78 * i + 4)) };
}

// A club that the season rules found under one name in a game of one start season, and under another in all others: Australia's in Brisbane, in 2005.
const SAME_CLUB = { 'Queensland Roar': 'Brisbane Roar' };
export const clubName = (n) => SAME_CLUB[n] ?? n;

// [the place in `here` of each name of `there`], null for a name that is not in it. The database's rows keep their place, a few under a
// changed name; they end where the last long run of equal names ends. The rows after them are looked up: by name, or a club under
// its name of another season, alone between the same two, when same(place there, place here) agrees.
export function renumber(there, here, { run = 20, same = () => false } = {}) {
  let equal = 0, own = 0;
  for (let i = 0; i < Math.min(there.length, here.length); i++) { equal = there[i] === here[i] ? equal + 1 : 0; if (equal >= run) own = i + 1; }
  const late = new Map();
  for (let i = own; i < here.length; i++) { const n = clubName(here[i]); late.set(n, late.has(n) ? null : i); }        // a name that stands there twice says nothing
  const out = [...range(0, own), ...there.slice(own).map((n) => late.get(clubName(n)) ?? null)];
  for (let i = Math.max(own, 1); i < out.length - 1; i++) {
    const a = out[i - 1], b = out[i + 1];
    if (out[i] === null && a !== null && b === a + 2 && !out.includes(a + 1) && same(i, a + 1)) out[i] = a + 1;
  }
  return out;
}

// The number (index.dat) of each of the donor's clubs in the career's own tables; -1 for a club that they lack.
export function clubNumbers(donor, career) {
  const rows = (save) => { const x = view(save, 'index.dat'), c = view(save, 'club.dat'); return range(0, Math.floor(c.length / CLUB)).map((k) => [x.i4(INDEX + 4 * k), c.i4(CLUB * k + NATION)]); };
  const theirs = rows(donor), mine = new Map(rows(career)), nation = new Map(theirs);
  const to = renumber(namesOf(donor).clubs, namesOf(career).clubs, { same: (a, b) => nation.has(a) && nation.get(a) === mine.get(b) });
  return theirs.map(([n]) => to[n] ?? -1);
}

// Rows of the career's name tables, in each language, for these clubs of the donor: clubs that the season rules make for some start
// seasons only. They stand after the national teams' rows, which keep their numbers. A load does not compare the count of clubs (0x533ecb).
function addNames(donor, career, clubs) {
  const x = view(donor, 'index.dat');
  for (const name of LANGUAGES) {
    if (!career.has(name)) continue;
    const a = change(career, name), d = view(donor, name), n = a.i4(0), at = 32 + NAMES * n;
    a.put4(0, n + clubs.length);
    career.put(name, joined([a.b.subarray(0, at), ...clubs.map((k) => { const o = 32 + NAMES * x.i4(INDEX + 4 * k); return d.b.subarray(o, o + NAMES); }), a.b.subarray(at)]));
  }
}

// Map(row of the donor's person: row of the same person in the career); club() turns a donor's club into the career's. A name is no
// proof: hundreds of people share one, and the data gives many no birth date, so a new game draws one. In this order: the name and the
// date; the name, the year and the nation; the name, the nation, the club and player or not; and last a name that one person has in each
// game, with the nation. Nobody is taken twice. Anyone left is another person.
export function samePeople(donor, career, club = (v) => v) {
  const people = (save) => { const s = view(save, 'staff.dat'); return range(0, s.length - HUMANS * STAFF, STAFF).map((o) => ({ name: `${s.i4(o + 4)} ${s.i4(o + 8)} ${s.i4(o + 12)}`, born: s.i4(o + 16),
    year: s.i2(o + 18), nation: s.i4(o + 26), club: s.i4(o + OWN), plays: s.i4(o + PLAYER) >= 0 })); };
  const d = people(donor), c = people(career), out = new Map(), taken = new Set();
  const count = (list) => { const n = new Map(); for (const p of list) n.set(p.name, (n.get(p.name) ?? 0) + 1); return n; }, inC = count(c), inD = count(d);
  const rules = [(p) => `${p.name}/${p.born}`, (p) => `${p.name}/${p.year}/${p.nation}`, (p, k) => (k >= 0 ? `${p.name}/${p.nation}/${k}/${p.plays}` : null),
    (p) => (inC.get(p.name) === 1 && inD.get(p.name) === 1 ? `${p.name}/${p.nation}` : null)];
  for (const rule of rules) {
    const there = new Map();
    c.forEach((p, i) => { if (!taken.has(i)) push(there, rule(p, p.club), i); });
    d.forEach((p, i) => {
      if (out.has(i)) return;
      const k = rule(p, club(p.club)), men = k === null ? null : there.get(k);
      if (men?.length) { const v = men.shift(); out.set(i, v); taken.add(v); }
    });
  }
  return out;
}

// The countries that the game itself renames when their season comes (season_intl_rules.c).
const RENAMED = { Yugoslavia: 'Serbia and Montenegro', 'Serbia and Montenegro': 'Serbia', 'Netherlands Antilles': 'Cura\xe7ao', 'Czech Republic': 'Czechia', Swaziland: 'Eswatini',
  'FYR of Macedonia': 'North Macedonia', Turkey: 'T\xfcrkiye' };
export const countries = (save) => { const b = save.get('nation.dat'); return range(0, b.length, 290).map((o) => { let n = text(b, o + 4); while (RENAMED[n]) n = RENAMED[n]; return n; }); };

// The 50 places of a club's squad (0x90d2f0 counts them). Before them stand its chairman, directors (3), manager and assistant, after them its coaches (5), scouts (7) and
// physios (3): docs/research/2026-10-19-club-table-users.md.
const TOP = 0xbf, SQUAD = 0xd7, SQUAD_END = 0x19f;

// Gives each of these players a free place in the squad of the club at c (its row's first byte), unless he has one. No place for one: the merge ends there, with the
// club and the number in the log. noRoom sees to it that there is room.
export function seat(club, c, men) {
  const places = range(SQUAD, SQUAD_END, 4).map((o) => c + o), has = new Set(places.map((o) => club.i4(o)));
  let without = 0;
  for (const v of men) {
    if (has.has(v)) continue;
    const free = places.find((o) => club.i4(o) < 0);
    if (free === undefined) without += 1; else { club.put4(free, v); has.add(v); }
  }
  if (without) throw new Error(`no place in the squad of club ${c / CLUB} for ${without} players`);
}

// Does this person (his row at o in staff.dat) play? A player's row, and job 11 to 15: player, or player and manager, assistant or coach. In every save looked at these stand
// in their club's squad; a coach (8) or manager (5) who only played once has a player's row too, and stands in none.
export const playsStill = (staff, o) => staff.i4(o + PLAYER) >= 0 && staff.u1(o + JOB) >= 11 && staff.u1(o + JOB) <= 15;

// The players who have no place in the squad of their own club (+0x39; another club's squad is not enough), and the plain players (job 11) who stand as a chairman, director,
// manager or assistant. A lent player's row names the club he plays for, and he stands there; that he stands in his own club's squad too is leagueschecks.js clubs, and seat here.
export function unseated(save) {
  const club = view(save, 'club.dat'), staff = view(save, 'staff.dat'), squads = [], wrong = new Set(), people = Math.floor(staff.length / STAFF), plays = (v) => v >= 0 && v < people && playsStill(staff, STAFF * v);
  for (let c = 0; c < Math.floor(club.length / CLUB); c++) {
    squads.push(new Set(range(SQUAD, SQUAD_END, 4).map((o) => club.i4(CLUB * c + o))));
    for (let o = TOP; o < SQUAD; o += 4) { const v = club.i4(CLUB * c + o); if (plays(v) && staff.u1(STAFF * v + JOB) === 11) wrong.add(v); }
  }
  return range(0, people).filter((v) => { const c = staff.i4(STAFF * v + OWN); return plays(v) && (wrong.has(v) || (c >= 0 && !squads[c]?.has(v))); });
}

// Map(club: its players who play for another club now): such a man stands in both clubs' lists, and his +0x39 is the other club.
export function lent(save) {
  const club = view(save, 'club.dat'), staff = view(save, 'staff.dat'), people = Math.floor(staff.length / STAFF), out = new Map();
  for (let c = 0; c < Math.floor(club.length / CLUB); c++) for (let o = SQUAD; o < SQUAD_END; o += 4) {
    const v = club.i4(CLUB * c + o);
    if (v >= 0 && v < people && staff.i4(STAFF * v + PLAYER) >= 0 && ![-1, c].includes(staff.i4(STAFF * v + OWN))) push(out, c, v);
  }
  return out;
}

// Which of the second game's players stay out. A squad has 50 places: the career's own players keep theirs, and so do those it has out on loan, who come back one day
// (C445). The best of the newcomers get the rest. One whom the second game has lent to another club needs a place in both squads.
// theirs: the second game's clubs of the added nations; club: their numbers in the career; same: its people whom the career has.
export function noRoom(career, donor, theirs, club, same) {
  const as = view(career, 'staff.dat'), ds = view(donor, 'staff.dat'), dc = view(donor, 'club.dat'), dp = view(donor, 'player.dat'), away = lent(career), ownAt = new Map(), comers = new Map(), out = new Set();
  const ability = (i) => dp.i2(70 * ds.i4(STAFF * i + PLAYER) + 5), people = ds.length / STAFF, comes = (i) => theirs.has(ds.i4(STAFF * i + OWN)) && playsStill(ds, STAFF * i) && !same.has(i);
  for (let v = 0; v < as.length / STAFF - HUMANS; v++) if (playsStill(as, STAFF * v)) { const c = as.i4(STAFF * v + OWN); ownAt.set(c, (ownAt.get(c) ?? 0) + 1); }
  for (let i = 0; i < people; i++) if (comes(i)) push(comers, ds.i4(STAFF * i + OWN), i);
  for (const c of theirs) for (const o of range(SQUAD, SQUAD_END, 4)) { const v = dc.i4(CLUB * c + o); if (v >= 0 && v < people && comes(v) && ds.i4(STAFF * v + OWN) !== c) push(comers, c, v); }
  for (const [c, men] of comers) {
    const room = Math.max(0, 50 - (ownAt.get(club(c)) ?? 0) - (away.get(club(c))?.length ?? 0));
    for (const v of men.sort((a, b) => ability(b) - ability(a)).slice(room)) out.add(v);
  }
  return out;
}

// Who of a club's players ({ v, ability, keeper, mark: staff +0x6d }) gets registered for Europe too: the best up to 25 with those who are
// already, three keepers among them. One with another mark is left alone (0x18: not allowed this season, 0x85aba1).
export function toRegister(men) {
  const on = men.filter((m) => m.mark === 2), best = men.filter((m) => !m.mark).sort((a, b) => b.ability - a.ability);
  const first = best.filter((m) => m.keeper).slice(0, Math.max(0, 3 - on.filter((m) => m.keeper).length));
  return [...first, ...best.filter((m) => !first.includes(m))].slice(0, Math.max(0, 25 - on.length)).map((m) => m.v);
}

// transfer.dat (0x8bd4b0): the starts of its rows for each team (9 bytes, 40 of 37, 16) and for each person (8).
export function transferTables(t, teams, staff) {
  let o = 0;
  for (let k = 0; k < 2; k++) {                          // two lists of offers (0x8bd677, 0x8bd7c6), each after a number of its own
    let n = t.i4(o + 4); o += 8;
    while (n--) { o += 65; o += 2 + 4 * t.i2(o); o += 2 + 7 * t.i2(o); }        // an offer (0x8e5b4d), then two lists of 4 and of 7
  }
  for (let k = 0; k < 150; k++) o += 2 + 4 * t.i2(o);
  o += 10; o += 4 + 8 * t.i4(o);
  o += 68 + 24 * range(0, 16).reduce((n, k) => n + t.i4(o + 4 * k), 0);
  const nine = o, places = nine + 9 * teams;
  o = places + 40 * 37 * teams + 4; o += 4 + 37 * t.i4(o); o += 4 + 12 * t.i4(o);
  const people = o;
  o += 8 * staff; o += 2 + 13 * t.i2(o);
  for (let k = 0; k < 3; k++) o += 4 + 13 * t.i4(o);
  const last = o;
  o += 16 * teams + 2; o += 4 + 14 * t.i4(o) + 2;
  if (o !== t.length) fail(`transfer.dat ends at ${o} of ${t.length}`);
  return { nine, places, last, people };
}

// fog.dat (attribute masking, 0x5afad0): the offsets of its maps, each the manager's row and then 9 bytes a person.
export function fogMaps(fog, people) {
  const out = [];
  let o = 1;
  for (let k = 0; k < HUMANS; k++) {
    const there = fog.i4(o); o += 4;
    if (there !== 0 && there !== 1) fail(`fog.dat: ${there} at ${o - 4}`);
    if (there) { out.push(o); o += 4 + 9 * people; }
  }
  if (o !== fog.length) fail(`fog.dat: its maps end at ${o}, of ${fog.length}`);
  return out;
}
export const managersOf = (staff) => { const n = Math.floor(staff.length / STAFF); return range(0, HUMANS).map((k) => n - 1 - k).filter((v) => staff.u1(STAFF * v + 0x5f)); };

const seasonOf = (save) => { if (!save.has('bosman_season.dat')) return { start: 2001, rules: 0 }; const s = view(save, 'bosman_season.dat'); return { start: s.i4(8), rules: s.i4(12) }; };
export const TODAY = 3946, FIRST = 3967;                 // general.dat: the year of the game's date, and of its first day
export const yearAt = (save, o) => view(save, 'general.dat').i2(o);

// ---- The clubs ----

// Appends the donor's clubs of these nations (ids) that the career lacks, with their rows in every table that has one a club, and no people.
// Places in tables come from the donor; references to people are cleared. career: the save as the engine writes it (Parts), changed
// here; map: its map; raised: the same with the national teams' ids 1000 higher.
// The rows (of clubs, the career's club.dat, with their numbers) of the clubs of these nations that the season rules founded for the career's season, and that the names of
// the donor's season do not have, in a division: Drweca plays in 2005/06 only. A career with Database Normal or Maximum holds them, and the league would have a club too many.
export const foundedElsewhere = (numbers, clubs, names, donors, nations) => {
  const known = new Set(donors.map(clubName));
  return range(0, numbers.length).filter((i) => nations.has(clubs.i4(i * CLUB + NATION)) && clubs.i4(i * CLUB + DIVISION) >= 0 && names[numbers[i]] !== undefined && !known.has(clubName(names[numbers[i]])));
};

export function addClubs(career, map, raised, donor, ids) {
  const A = career, D = donor, nations = new Set(ids), { first: CA, count: NT } = nationalTeams(A), CD = nationalTeams(D).first, TA = CA + NT, TD = CD + NT;
  if (D.has('bosman_season.dat') && D.get('bosman_season.dat').length === 16 && seasonOf(D).rules) fail("the donor was made without the seasons' rules table");
  if (countries(A).join('\n') !== countries(D).join('\n')) fail("the donor was made with another data set than the career's");
  if (!seasonOf(A).rules !== !seasonOf(D).rules) fail('changing rules: on in one of the career and the donor, off in the other');
  const year = yearAt(A, TODAY);
  if (seasonOf(D).start !== year || yearAt(D, FIRST) !== year) fail(`the donor starts in ${seasonOf(D).start}, and the career's date is in ${year}`);
  const places = [pointerPlaces(A, raised), numberPlaces(A, map)];

  const own = range(0, CA).map((i) => view(A, 'index.dat').i4(INDEX + 4 * i)), dc = view(D, 'club.dat');
  let theirs = clubNumbers(D, A);
  // Some clubs are made by the season rules for a few start seasons only, so the career's tables have no name for them. One that
  // plays in a division gets a row there; the others stay out.
  const unnamed = range(0, CD).filter((i) => theirs[i] < 0 && nations.has(dc.i4(i * CLUB + NATION)) && dc.i4(i * CLUB + DIVISION) >= 0);
  if (unnamed.length) {
    addNames(D, A, unnamed); theirs = clubNumbers(D, A);
    const twice = unnamed.filter((i) => theirs[i] < 0);
    if (twice.length) fail(`two clubs of one name: ${twice.map((i) => text(dc.b, i * CLUB + 4)).join(', ')}`);
  }
  const there = new Map(own.map((x, i) => [x, i])), fresh = range(0, CD).filter((i) => theirs[i] >= 0 && !there.has(theirs[i]) && nations.has(dc.i4(i * CLUB + NATION))), K = fresh.length;
  const mine = namesOf(A), grounds = renumber(namesOf(D).grounds, mine.grounds), clubOf = new Map();
  theirs.forEach((x, i) => { if (there.has(x)) clubOf.set(i, there.get(x)); });
  fresh.forEach((i, k) => clubOf.set(i, CA + k));
  for (let k = 0; k < NT; k++) clubOf.set(CD + k, CA + K + k);
  const ref = (v) => clubOf.get(v) ?? -1;

  // The national teams' ids first, all of them higher by the clubs added, while every part is still as the engine wrote it.
  for (const part of new Set(places.flatMap((p) => [...p.keys()]))) {
    const b = change(A, part);
    for (const o of new Set(places.flatMap((p) => [...p.get(part) ?? []]))) { const v = b.i4(o); b.put4(o, v > 0 ? v + K : v - K); }
    A.put(part, b.b);
  }

  // The new clubs' rows after the career's last club, in a table that starts at `a` in the career and at `d` in the donor.
  const insert = (name, a, d, width, fix = null) => {
    const mine = A.get(name), other = D.get(name), at = a + width * CA;
    const rows = fresh.map((i) => { const r = other.slice(d + width * i, d + width * (i + 1)); fix?.(bytesOf(r)); return r; });
    const out = bytesOf(joined([mine.subarray(0, at), ...rows, mine.subarray(at)]));
    if (a >= 4 && out.i4(a - 4) === TA) out.put4(a - 4, TA + K);         // a count before the rows
    A.put(name, out.b);
  };
  insert('club.dat', 0, 0, CLUB, (r) => {
    r.put4(0, ref(r.i4(0)));
    for (const o of [...range(0x9b, 0xb3, 4), ...range(0xbf, 0x1e4, 4)]) r.put4(o, -1);
    for (const o of range(0xb3, 0xbf, 4)) r.put4(o, ref(r.i4(o)));
    if (r.i4(0x69) >= 0) r.put4(0x69, grounds[r.i4(0x69)] ?? -1);
  });
  // The nation's clubs that the career holds already take their division from the donor too: division, last season's division and place,
  // the division before a join, professional or not (+0x64).
  if (year > 2001) {
    const b = A.copy('club.dat'), now = new Map([...own, ...fresh.map((i) => theirs[i])].map((x, i) => [x, i]));
    theirs.forEach((x, i) => { if (now.has(x) && nations.has(dc.i4(i * CLUB + NATION))) b.set(dc.b.subarray(i * CLUB + DIVISION, i * CLUB + 0x65), now.get(x) * CLUB + DIVISION); });
    // One that this season does not have plays in no division now, as a new game keeps such a club (-1; last season's stays).
    const rows = bytesOf(b);
    for (const i of foundedElsewhere(own, rows, mine.clubs, namesOf(D).clubs, nations)) rows.put4(i * CLUB + DIVISION, -1);
    A.put('club.dat', b);
  }
  const index = change(A, 'index.dat'), ends = INDEX + 4 * CA, numbers = bytesOf(new Uint8Array(4 * K));
  index.put4(INDEX - 4, TA + K);
  fresh.forEach((i, k) => numbers.put4(4 * k, theirs[i]));
  setCounts(index, { 'club.dat': CA + K });
  A.put('index.dat', joined([index.b.subarray(0, ends), numbers.b, index.b.subarray(ends)]));

  // The tables with a row for each club.
  const size = (s, n) => s.get(n).length, both = (n, f) => [f(view(A, n), TA), f(view(D, n), TD)], fromEnd = (n, w, tail = 0) => both(n, (b, teams) => b.length - tail - w * teams);
  insert('general.dat', ...fromEnd('general.dat', 10), 6);
  { // The last table lists all teams, the best reputation first (club +0x80): row numbers, so the nationals' move here too.
    const b = change(A, 'general.dat'), at = b.length - 4 * TA, order = range(0, TA).map((i) => b.i4(at + 4 * i)), club = view(A, 'club.dat'), nat = view(A, 'nat_club.dat');
    if (new Set(order).size !== TA || order.some((x) => x < 0 || (x >= CA && x < CA + K) || x >= TA + K)) fail("the list of all teams is not the career's teams");
    const reputation = (x) => (x < CA + K ? club.i2(x * CLUB + 0x80) : nat.i2((x - CA - K) * CLUB + 0x80));
    const list = [...order, ...range(CA, CA + K)].sort((x, y) => reputation(y) - reputation(x)), rows = bytesOf(new Uint8Array(4 * list.length));     // equal ones keep the career's order
    list.forEach((x, k) => rows.put4(4 * k, x));
    A.put('general.dat', joined([b.b.subarray(0, at), rows.b]));
  }
  // Lists kept in a file of their own (FILE_LLIST, 0x58e280): the donor's places mean nothing in the career's files, so an added
  // club starts with none. A donor whose season is under way has some.
  const none = (r) => r.b.fill(0xff);
  insert('staff records.dat', ...fromEnd('staff records.dat', 8, 4), 8, none);
  insert('club history.dat', 4, 4, 16, none);
  insert('club records.dat', ...fromEnd('club records.dat', 106, 8), 106, (r) => r.b.fill(0xff, 0, 16));     // its two rows of 907 bytes, its list of past seasons
  insert('fine.dat', ...both('fine.dat', (b) => 8 + 14 * b.i4(0)), 1);                    // the list of fines comes first (0x5a5180)
  insert('finance.dat', 0, 0, 359);
  const money = change(A, 'finance.dat');
  for (let i = CA; i < TA + K; i++) money.put4(359 * i + 8, i);                            // +8: the row's own number
  A.put('finance.dat', money.b);
  insert('man_conf.dat', 4, 4, 73);
  insert('club_dates.tmp', 0, 0, 2);
  insert('national_teams.dat', ...both('national_teams.dat', (b) => { let o = 110 * (NT / 2); for (let k = 0; k < 2; k++) o += 4 + 4 * b.i4(o); return o + 2 + 18 * b.i2(o); }), 6,
    (r) => r.b.fill(0));                                                                 // +5: how many rows of 9 bytes follow the table
  const t = transferTables(view(A, 'transfer.dat'), TA, size(A, 'staff.dat') / STAFF), u = transferTables(view(D, 'transfer.dat'), TD, size(D, 'staff.dat') / STAFF);
  const free = Uint8Array.from([0x0b, ...Array(14).fill(0), ...Array(12).fill(0xff), 1, 0, 0xcd, 7, 0, 0, 0, 0, 0xff, 0x1e]);        // a free place of a club's 40; the donor's rows name people
  insert('transfer.dat', t.last, u.last, 16);                                              // from the end, so the earlier starts stay
  insert('transfer.dat', t.places, u.places, 40 * 37, (r) => { for (let k = 0; k < 40; k++) r.b.set(free, 37 * k); });
  insert('transfer.dat', t.nine, u.nine, 9);
  const [ta, td] = both('tactics.dat', (b) => { let o = 0; for (let k = 0; k < 2; k++) o += 4 + 6371 * b.i4(o); return o; });
  insert('tactics.dat', ta + 4, td + 4, 145);
  const tactics = change(A, 'tactics.dat');
  tactics.put4(ta, tactics.i4(ta) + K);
  A.put('tactics.dat', tactics.b);
  return { clubs: K };
}

// The counts of rows in index.dat's first table: 22 rows of 67 bytes, the name first.
function setCounts(index, counts) {
  for (let k = 0; k < 22; k++) { const o = 8 + 67 * k, n = text(index.b, o, 30); if (n in counts) index.put4(o + 0x37, counts[n]); }
}

// ---- The people ----

const LINKED = { 'player.dat': [70, 0x61], 'Preferences.dat': [52, 0x65], 'nonplayer.dat': [68, 0x69] };

// After addClubs: the donor's people of every club of these nations that the career lacks, with their rows, and those clubs get the
// donor's squads. A person whom the career has at another club by now stays there.
export function addPeople(career, donor, ids) {
  const A = career, D = donor, nations = new Set(ids), ac = change(A, 'club.dat'), dc = view(D, 'club.dat'), { first: CA, count: NT } = nationalTeams(A), CD = nationalTeams(D).first, TA = CA + NT, TD = CD + NT;
  const own = view(A, 'index.dat'), there = new Map(range(0, CA).map((i) => [own.i4(INDEX + 4 * i), i])), clubOf = new Map();
  clubNumbers(D, A).forEach((x, i) => { if (there.has(x)) clubOf.set(i, there.get(x)); });
  for (let k = 0; k < NT; k++) clubOf.set(CD + k, CA + k);
  const club = (v) => clubOf.get(v) ?? -1;
  const as = change(A, 'staff.dat'), ds = view(D, 'staff.dat'), SA = as.length / STAFF, SD = ds.length / STAFF;
  const SH = SA - HUMANS;                   // the last 16 rows are the human managers' (0x7654a7, 0x5ff5e0): the new people go in before them
  const same = samePeople(D, A, club), staffOf = new Map(same), theirs = new Set(range(0, CD).filter((i) => nations.has(dc.i4(i * CLUB + NATION))));

  const away = lent(A), leftOut = noRoom(A, D, theirs, club, same), before = new Set(unseated(A));
  const fresh = [];
  for (let i = 0; i < SD - HUMANS; i++) if (!leftOut.has(i) && !same.has(i) && theirs.has(ds.i4(STAFF * i + OWN))) { staffOf.set(i, SH + fresh.length); fresh.push(i); }
  const staff = (v) => staffOf.get(v) ?? -1, K = fresh.length;

  const rowsOf = Object.fromEntries(Object.entries(LINKED).map(([n, [w]]) => [n, Math.floor(A.get(n).length / w)])), sub = Object.fromEntries(Object.keys(LINKED).map((n) => [n, []]));
  const PA = rowsOf['player.dat'], dcon = view(D, 'contract.dat'), nc = view(A, 'contract.dat').i4(4), contracts = [], dg = view(D, 'general.dat'), rows = [], general = [];
  for (const i of fresh) {
    const r = bytesOf(ds.b.slice(STAFF * i, STAFF * (i + 1)));
    r.put4(0, staff(i)); r.put4(OWN, club(r.i4(OWN))); r.put4(0x24, club(r.i4(0x24)));
    for (const [n, [w, o]] of Object.entries(LINKED)) {
      const k = r.i4(o);
      if (k < 0) continue;
      const q = bytesOf(D.get(n).slice(k * w, k * w + w)), at = rowsOf[n] + sub[n].length;
      q.put4(0, at); r.put4(o, at);
      if (n === 'Preferences.dat') { for (let x = 4; x < 28; x += 4) q.put4(x, club(q.i4(x))); for (let x = 28; x < 52; x += 4) q.put4(x, staff(q.i4(x))); }
      sub[n].push({ row: q.b, k });
    }
    rows.push(r.b);
    const g = bytesOf(dg.b.slice(4007 + 79 * i, 4086 + 79 * i)), m = g.i4(0);
    if (m >= 0) { const q = bytesOf(dcon.b.slice(8 + 80 * m, 88 + 80 * m)); q.put4(0, staff(i)); q.put4(4, club(q.i4(4))); g.put4(0, nc + contracts.length); contracts.push(q.b); }
    g.put4(4, -1); general.push(g.b);
  }
  const after = (name, at, add, count = null) => {
    const b = A.get(name), out = bytesOf(joined([b.subarray(0, at), ...add, b.subarray(at)]));
    if (count !== null) out.put4(count, out.i4(count) + add.length);
    A.put(name, out.b);
  };

  const ME = SA - 1, me = ME + K;
  for (let k = 0; k < HUMANS; k++) { if (as.i4(STAFF * (SH + k)) !== SH + k) fail(`staff.dat: row ${SH + k} has another number`); as.put4(STAFF * (SH + k), SH + k + K); }
  A.put('staff.dat', joined([as.b.subarray(0, STAFF * SH), ...rows, as.b.subarray(STAFF * SH)]));
  const left = moveManager(A, ME, me, as.b.slice(STAFF * ME, STAFF * ME + 16));
  for (const n of Object.keys(LINKED)) A.put(n, joined([A.get(n), ...sub[n].map((x) => x.row)]));
  after('contract.dat', 8 + 80 * nc, contracts, 4);
  after('general.dat', 4007 + 79 * SH, general, 4003);
  const filled = (size, v = 0, last = v) => range(0, K).map(() => { const r = new Uint8Array(size).fill(v); r[size - 1] = last; return r; });
  // Bans and injuries: the rows hold numbers of rows in other tables (four bans; first and last row in ban_history.tmp and
  // injury_history.tmp at +20 and +24; the injury at +14), and those tables stay the career's. New people start with none.
  after('discipline.dat', 29 * SH, filled(29, 0xff, 0));
  for (const n of ['awol.dat', 'dispute.dat']) after(n, 4 + SH, filled(1), 0);
  // Attribute masking: level 0 on today's date. Each game day the engine raises a level to what that manager knows of that
  // person (0x5b0260, 0x5b06e0), so the first day after the load sets it, for the career's own manager.
  const managers = managersOf(as);
  if (managers.length !== 1 || managers[0] !== ME) fail(`a career with one manager only: here ${managers.length}`);
  const fog = view(A, 'fog.dat'), day = view(A, 'general.dat').b.slice(3944, 3952), level = Uint8Array.from([0, ...day]);
  let at = 0;
  const parts = fogMaps(fog, SA).flatMap((o) => { const to = o + 4 + 9 * SH, own = fog.b.subarray(at, to); at = to; return [own, ...range(0, K).map(() => level)]; });
  A.put('fog.dat', joined([...parts, fog.b.subarray(at)]));
  const dinj = D.get('injury.dat');
  after('injury.dat', 31 * SH, fresh.map((i) => dinj.slice(31 * i, 31 * i + 31).fill(0xff, 14, 28)));
  after('staff records.dat', 210 * rowsOf['nonplayer.dat'], sub['nonplayer.dat'].map(() => new Uint8Array(210)));       // a row of 210 for each non-player, then 16 more
  after('staff records.dat', A.get('staff records.dat').length - 4 - 8 * TA - 8 * HUMANS, filled(8, 0xff));
  const dtr = view(D, 'transfer.dat'), od = transferTables(dtr, TD, SD).people;
  after('transfer.dat', transferTables(view(A, 'transfer.dat'), TA, SA).people + 8 * SH, fresh.map((i) => dtr.b.subarray(od + 8 * i, od + 8 * i + 8)));

  // The players: a season row (39 bytes), languages, training. The row starts with six numbers of rows in the season's figures
  // (0x7c3920) and the places of the past seasons in their file: the donor's mean nothing here, so a new player starts with none.
  const ps = change(A, 'player stats.dat'), dps = view(D, 'player stats.dat'), a = 8 + 32 * ps.i4(4), d = 8 + 32 * dps.i4(4), PD = Math.floor(D.get('player.dat').length / 70), players = sub['player.dat'];
  const end = a + 4 + 39 * PA, used = ps.i4(end + 40), dend = d + 4 + 39 * PD, isNew = new Set(fresh), languages = [];
  for (let k = 0; k < used; k++) { const q = bytesOf(ps.b.slice(end + 44 + 6 * k, end + 50 + 6 * k)); if (q.i4(0) >= SH) q.put4(0, q.i4(0) + K); languages.push(q); }
  const spoken = [];
  for (let k = 0; k < dps.i4(dend + 40); k++) { const q = bytesOf(dps.b.slice(dend + 44 + 6 * k, dend + 50 + 6 * k)); if (isNew.has(q.i4(0))) { q.put4(0, staff(q.i4(0))); spoken.push(q); } }
  languages.push(...spoken.sort((x, y) => x.i4(0) - y.i4(0)));
  languages.sort((x, y) => x.i4(0) - y.i4(0));
  ps.put4(a, PA + players.length); ps.put4(end + 36, languages.length); ps.put4(end + 40, languages.length);
  A.put('player stats.dat', joined([ps.b.subarray(0, end), ...players.map(() => new Uint8Array(39).fill(0xff, 0, 32)), ps.b.subarray(end, end + 44), ...languages.map((q) => q.b)]));
  const training = D.get('training.dat');
  after('training.dat', 6 * PA, players.map(({ k }) => training.subarray(6 * k, 6 * k + 6)));

  // Those clubs: chairman, directors, manager, squad, coaches, scouts, physios, team as the donor has them. A person the career has at
  // another club by now stays there; a player it has at one of these clubs gets a free place.
  const st = change(A, 'staff.dat'), atClub = (v) => st.i4(STAFF * v + OWN), plays = (v) => playsStill(st, STAFF * v), done = new Set([...theirs].map(club)), men = new Map();
  for (let v = 0; v < SH; v++) if (done.has(atClub(v))) push(men, atClub(v), v);
  for (const i of theirs) {
    const n = club(i), c = n * CLUB, out = away.get(n) ?? [];
    if (n < 0) continue;
    for (const o of [...range(0x9b, 0xb3, 4), ...range(0xbf, 0x1db, 4)]) {
      const v = staff(dc.i4(i * CLUB + o));
      ac.put4(c + o, v >= 0 && v < SH && o >= TOP && ((atClub(v) !== n && !out.includes(v)) || (o >= SQUAD && o < SQUAD_END && !plays(v))) ? -1 : v);
    }
    seat(ac, c, [...men.get(n) ?? [], ...out].filter((v) => plays(v) && !before.has(v)));          // one whom the career has in no squad stays as he is
  }
  // A club that is in a European cup of the career: the best of its squad are registered (+0x6d = 2), or it has fewer than 11 for its
  // match (box at 0x6b8973). Always, also before the game's own day for it (leagueschecks.js shortSquads says why).
  const ap = view(A, 'player.dat'), squads = new Map();
  for (let v = 0; v < st.length / STAFF; v++) {
    const n = atClub(v);
    if (!done.has(n) || !plays(v) || !SQUAD_CUPS.includes(ac.i4(CLUB * n + 0x1db))) continue;
    const row = 70 * st.i4(STAFF * v + PLAYER);
    push(squads, n, { v, ability: ap.i2(row + 5), keeper: ap.u1(row + 15) >= 15, mark: st.u1(STAFF * v + 0x6d) });
  }
  for (const list of squads.values()) for (const v of toRegister(list)) st.b[STAFF * v + 0x6d] = 2;
  A.put('staff.dat', st.b);
  for (let c = 0; c < CA; c++) if (!done.has(c)) for (const o of [...range(0x9b, 0xb3, 4), ...range(0xbf, 0x1db, 4)]) {
    const v = ac.i4(c * CLUB + o);
    if (v >= SH) ac.put4(c * CLUB + o, v < SA ? v + K : -1);           // a new game leaves ids past the last person: nobody, until rows are added
  }
  A.put('club.dat', ac.b);
  const index = change(A, 'index.dat');
  setCounts(index, { 'staff.dat': SA + K, ...Object.fromEntries(Object.keys(LINKED).map((n) => [n, rowsOf[n] + sub[n].length])) });
  A.put('index.dat', index.b);
  return { people: K, players: players.length, leftOut: leftOut.size, manager: left };
}

// The human manager's id moves with the row. Where it stands: columns of person ids, and in the news the id with the three
// name numbers of the person's row after it. Returns the other places that hold the number: [part, offset].
const LOG = 'bosman_player_log.dat';
export function moveManager(A, from, to, row) {
  const ps = view(A, 'player stats.dat'), stats = 8 + 32 * ps.i4(4), spoken = stats + 4 + 39 * ps.i4(stats) + 44, all = 2 ** 30;
  const COLUMN = { 'club.dat': [0, CLUB, range(0x9b, 0x1db, 4)], 'Preferences.dat': [0, 52, range(28, 52, 4)], 'scout_manager.dat': [102004, 680, [0]], 'staff records.dat': [0, 210, [134]],
    'fog.dat': [5, all, [0]], 'club history.tmp': [0, 53, [9]], 'staff history.tmp': [0, 57, [17]], 'past_year_awards.tmp': [0, 78, [14, 38, 62]], 'player stats.dat': [spoken, 6, [0]],
    [LOG]: [A.has(LOG) ? 16 + 16 * view(A, LOG).i4(8) : 0, 16, [0]] };                 // the last scout ratings, after the clean sheets (player_log.h)
  const left = [], number = bytesOf(new Uint8Array(4));
  number.put4(0, from);
  for (const name of A.names) {
    if (['index.dat', 'staff.dat', 'general.dat'].includes(name) || /(\.lng|_names\.dat|\.parts)$/.test(name)) continue;
    const old = A.get(name), [start, width, columns] = COLUMN[name] ?? [0, 1, []];
    let b = null;
    for (let q = find(old, number.b, 0); q >= 0; q = find(b?.b ?? old, number.b, q + 1)) {
      const now = b?.b ?? old, news = name === 'news.dat' && latin1(now, q + 4, q + 16) === latin1(row, 4, 16);
      if ((q >= start && columns.includes((q - start) % width)) || news) { b ??= bytesOf(new Uint8Array(old)); b.put4(q, to); } else left.push([name, q]);
    }
    if (b) A.put(name, b.b);
  }
  return left;
}
function find(b, [w, x, y, z], from) {
  for (let q = b.indexOf(w, from); q >= 0 && q + 4 <= b.length; q = b.indexOf(w, q + 1)) if (b[q + 1] === x && b[q + 2] === y && b[q + 3] === z) return q;
  return -1;
}

// ---- The whole of it ----

// What addLeagues takes from the donor: { source: its season and league sizes, database: the original's files with the donor's clubs of these
// nations in the career's numbers and the donor's past winners }.
export function seasonOfDonor(donor, career, ids, database) {
  const numbers = clubNumbers(donor, career), nations = new Set(ids), rows = view(donor, 'club.dat'), staff = view(donor, 'staff.dat');
  const sizes = new Map(), full = new Map(), squad = new Uint32Array(numbers.length);
  for (let o = 0; o < staff.length; o += STAFF) { const c = staff.i4(o + OWN); if (staff.i4(o + PLAYER) >= 0 && c >= 0 && c < squad.length) squad[c]++; }
  numbers.forEach((_, i) => {
    const league = rows.i4(i * CLUB + DIVISION);
    sizes.set(league, (sizes.get(league) ?? 0) + 1);
    full.set(league, (full.get(league) ?? 0) + (squad[i] >= MIN_SQUAD));
  });
  const first = bytesOf(new Uint8Array(database['club.dat'])), at = new Map(range(0, first.length, CLUB).map((o) => [first.i4(o), o])), clubs = [first.b];
  numbers.forEach((id, i) => {                                                      // a club that the database has not goes last
    if (id < 0 || !nations.has(rows.i4(i * CLUB + NATION))) return;
    const row = bytesOf(rows.b.slice(i * CLUB, (i + 1) * CLUB));
    row.put4(0, id);
    if (at.has(id)) first.b.set(row.b, at.get(id)); else clubs.push(row.b);
  });
  const history = bytesOf(pastWinners(donor.file)), used = [];
  for (let o = 0; o < history.length; o += 26) {
    if (history.i4(o + 4) < 0) continue;
    for (let k = 10; k < 26; k += 4) { const c = history.i4(o + k); history.put4(o + k, c >= 0 ? numbers[c] ?? -1 : -1); }
    used.push(history.b.subarray(o, o + 26));
  }
  return { source: { year: yearAt(donor, FIRST), sizes, full }, database: { ...database, 'club.dat': joined(clubs), 'club_comp_history.dat': joined(used) } };
}

// The career with these nations' clubs, people and leagues, for the engine's first load (leaguesrun.js). plain, map, raised: the three files of the
// career's own run; donor: the second game; names: the nations. All are bytes. Returns { bytes, ids, clubs, people, ... }; ids: the nations' numbers.
export function mergeLeagues({ plain, map, raised, donor }, names, database, { measuring = false } = {}) {
  const career = new Parts(plain), from = new Parts(donor), table = nationsOf(career.file), ids = names.map((n) => table.get(n).id);
  const done = { ...addClubs(career, saveMap(map, career), new Parts(raised), from, ids), ...addPeople(career, from, ids) };
  const season = seasonOfDonor(from, career, ids, database);
  return { ids, ...done, ...addLeagues(career.file, names, season.database, { source: season.source, measuring }), bytes: career.toBytes() };
}
