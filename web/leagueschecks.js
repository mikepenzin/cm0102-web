// Is a saved game with added leagues right? Every one is checked on the player's own save before it is offered; a fault in any check, and
// it is not. The same checks as check_*.py and national_ids.py in tools/research/merge_leagues, which say why each is there and were
// tried on every measured month (docs/research/2026-12-24-add-leagues-by-month.md). Each check answers a list of faults, in English: they
// go into the page's log, not on the screen.
import { CLUB, Parts, STAFF, nationalTeams, range, saveMap, teamNumbers, text } from './leaguesparts.js';
import { SQUAD_CUPS, TODAY, clubName, clubNumbers, fogMaps, lent, managersOf, namesOf, transferTables, unseated, view, yearAt } from './leaguesmerge.js';

const PLAYER = 0x61, OWN = 0x39, NATION = 0x53, DIVISION = 0x57, CUP = 0x1db, NATION_ROW = 290, SELECTED = 0x11c;
const rowsIn = (save, name, size) => Math.floor(save.get(name).length / size);
const some = (list, n = 4) => list.slice(0, n).join(', ') + (list.length > n ? `, ${list.length} in all` : '');

// Clubs of the nations added to this career, in a European cup, with fewer than 14 players registered for it (staff +0x6d = 2): the game
// stops at such a match (0x6b8973, 0x6b8aca). A club whose every player is registered is no fault, however few they are: before a match
// the game fills them with made-up players (0x90dae0), and it counts the club's players for that and not the registered ones (0x90d8f0).
export function shortSquads(career, save) {
  const club = view(save, 'club.dat'), staff = view(save, 'staff.dat'), before = career.get('nation.dat'), now = save.get('nation.dat'), marked = new Map(), squad = new Map();
  const more = (map, c) => map.set(c, (map.get(c) ?? 0) + 1);
  for (let o = 0; o < staff.length; o += STAFF) if (staff.i4(o + PLAYER) >= 0) { more(squad, staff.i4(o + OWN)); if (staff.u1(o + 0x6d) === 2) more(marked, staff.i4(o + OWN)); }
  return range(0, club.length / CLUB).filter((c) => {
    const n = club.i4(CLUB * c + NATION), at = n * NATION_ROW + SELECTED;
    return SQUAD_CUPS.includes(club.i4(CLUB * c + CUP)) && n >= 0 && now[at] && !before[at] && (marked.get(c) ?? 0) < Math.min(14, squad.get(c) ?? 0);
  }).map((c) => `nation ${club.i4(CLUB * c + NATION)}: club ${c} is in a European cup with ${marked.get(c) ?? 0} registered players`);
}

// Do the numbers that a person's row holds in discipline.dat and injury.dat point to rows that are there, and to rows of that person? The match engine
// stops on one that does not (box at 0x7e8651). And does each player with a club stand in
// that club's squad, and none in the place of its chairman or manager (C460)?
export function people(career, save) {
  const ban = view(save, 'discipline.dat'), hurt = view(save, 'injury.dat'), n = rowsIn(save, 'staff.dat', STAFF), out = [], bodies = [], seen = new Map();
  const size = (f) => (save.has(f) ? save.get(f).length : 0);
  for (let at = 29 * n; at + 6 <= ban.length;) {                    // each rule body: int n, n rows of 14 (+0 person), word m, m rows of 0x70
    const rows = ban.i4(at), end = at + 4 + 14 * rows;
    if (rows < 0 || rows > n || end + 2 > ban.length) break;
    const men = range(0, rows).map((k) => ban.i4(at + 4 + 14 * k)), m = ban.u2(end);
    if (end + 2 + 0x70 * m > ban.length || men.some((r) => r < -1 || r >= n)) break;
    bodies.push(men); at = end + 2 + 0x70 * m;
  }
  const injuries = hurt.i4(31 * n);
  for (let i = 0; i < n; i++) {
    for (let slot = 0; slot < 4; slot++) {
      const body = ban.u1(29 * i + 5 * slot), row = ban.i4(29 * i + 5 * slot + 1);
      if (row >= 0 && body < 2 && bodies[body]?.[row] !== i) out.push(`person ${i}: ban ${row} of rule body ${body}, which has ${bodies[body]?.length ?? 0}`);
    }
    for (const [part, b, width] of [['ban_history.tmp', ban, 29], ['injury_history.tmp', hurt, 31]]) {
      const first = b.i4(width * i + 20), key = `${part} at ${first}`;
      if (first < 0) continue;
      if (first >= size(part)) out.push(`person ${i}: ${key} of ${size(part)}`);
      if (seen.has(key)) out.push(`person ${i}: ${key} is person ${seen.get(key)}'s`); else seen.set(key, i);
    }
    if (hurt.i4(31 * i + 14) >= injuries) out.push(`person ${i}: injury ${hurt.i4(31 * i + 14)} of ${injuries}`);
  }
  return [...out, ...withoutSquad(career, save), ...shortSquads(career, save)];
}

function withoutSquad(career, save) {
  const before = new Set(unseated(career)), staff = view(save, 'staff.dat');
  return unseated(save).filter((i) => !before.has(i)).map((i) => `person ${i}: a player of club ${staff.i4(STAFF * i + OWN)}, not in its squad`);
}

// The same of the save that the engine wrote; and the players whom the merged save has as lent, those that the second game brought too, still stand in their own club's squad.
export function squads(career, merged, done) {
  const now = lent(done);
  return [...withoutSquad(career, done), ...[...lent(merged)].flatMap(([c, men]) => { const gone = men.filter((v) => !now.get(c)?.includes(v)); return gone.length ? [`players lent, and no longer in the squad of club ${c}: ${some(gone)}`] : []; })];
}

// Is every club of the career still as it was? A club outside the added nations may differ only by the human manager's new number and the
// national teams' new ones; a club of an added nation also in its people and its division. And does each player out on loan still stand in his
// own club's list (C445)?
export function clubs(career, save, ids) {
  const a = view(career, 'club.dat'), b = view(save, 'club.dat'), { first, count } = nationalTeams(career), more = b.length / CLUB - first, faults = new Map();
  const me = rowsIn(career, 'staff.dat', STAFF) - 1, now = rowsIn(save, 'staff.dat', STAFF) - 1, isPerson = (o) => (o >= 0x9b && o < 0xb3) || (o >= 0xbf && o < 0x1db);
  const add = (what, v) => faults.set(what, [...faults.get(what) ?? [], v]);
  for (let k = 0; k < first; k++) {
    const row = CLUB * k, theirs = ids.includes(a.i4(row + NATION));
    for (let o = 0; o < CLUB; o++) {
      if (a.b[row + o] === b.b[row + o] || (theirs && (isPerson(o) || (o >= DIVISION && o < 0x65)))) continue;
      const at = row + 0x9b + Math.floor((o - 0x9b) / 4) * 4;
      if (isPerson(o) && a.i4(at) === me && b.i4(at) === now) continue;
      if (o >= 0xb3 && o < 0xbf && b.i4(at) - a.i4(at) === more && a.i4(at) >= first && a.i4(at) < first + count) continue;
      add(`+0x${o.toString(16)}`, k);
    }
  }
  for (let k = first; k < b.length / CLUB; k++) if (b.i4(CLUB * k + CUP) !== -1) add('a new club in a European cup', k);
  const loans = lent(save);
  for (const [c, men] of lent(career)) for (const v of men) if (!loans.get(c)?.includes(v)) add("a player out on loan, not in his own club's list", v);
  return [...faults].map(([what, v]) => `clubs: ${what}: ${some(v)}`);
}

// Does every list that the engine keeps in a file of its own (FILE_LLIST, 0x58e280) lie inside that file, start on a node, hold its last node, and
// share no node with another? A row copied from another save brings places in that save's file.
export function lists(save) {
  const none = new Uint8Array(0), T = rowsIn(save, 'club.dat', CLUB) + rowsIn(save, 'nat_club.dat', CLUB), S = rowsIn(save, 'staff.dat', STAFF), bad = [];
  const stats = view(save, 'player stats.dat'), figures = stats.i4(4), season = 8 + 32 * figures, hurt = view(save, 'injury.dat'), taken = new Map();
  const slot = (what, k, v, n) => {                                  // a row number kept with a person, whose row no other person has
    if (v === -1) return;
    const key = `${what} ${v}`;
    if (v < 0 || v >= n) bad.push(`${what}: person ${k} has row ${v} of ${n}`); else if (taken.has(key)) bad.push(`${what}: persons ${taken.get(key)} and ${k} have the same row`);
    taken.set(key, k);
  };
  for (let k = 0; k < stats.i4(season); k++) for (let j = 0; j < 6; j++) slot("the season's figures", k, stats.i4(season + 4 + 39 * k + 4 * j), figures);       // 0x7c3920
  for (let k = 0; k < S; k++) slot('the injuries', k, hurt.i4(31 * k + 14), hurt.i4(31 * S));                                                                  // 0x62d432
  const records = save.get('club records.dat').length - 8 - 106 * T, staff = save.get('staff records.dat').length - 4 - 8 * T;
  for (const [file, node, table, at, width, rows, plus] of [
    ['club league history.tmp', 0x15, 'club history.dat', 4, 16, T, 0], ['club cup history.tmp', 0xb, 'club history.dat', 4, 16, T, 8],           // 0x442bef, 0x44302f, 0x442ca6, 0x4431a2
    ['club records history.tmp', 0x38d, 'club records.dat', records, 106, T, 8], ['club history.tmp', 0x31, 'staff records.dat', staff, 8, T, 0],  // 0x444661, 0x447fd2, 0x868542, 0x868f97
    ['staff history.tmp', 0x35, 'staff records.dat', staff - 8 * S, 8, S, 0], ['injury_history.tmp', 0x2c, 'injury.dat', 0, 31, S, 20],         // 0x8684fb, 0x86dccc, 0x62a7b1, 0x62d432
    ['ban_history.tmp', 0x14, 'discipline.dat', 0, 29, S, 20], ['player stats history.tmp', 0x2b, 'player stats.dat', season + 4, 39, stats.i4(season), 24]]) {   // 0x555606, 0x55cc09, 0x7bfeaa, 0x7c614d
    const b = save.has(file) ? view(save, file) : { length: 0, b: none }, t = view(save, table), w = node + 4, seen = new Map();
    for (let k = 0; k < rows; k++) {
      const first = t.i4(at + width * k + plus), last = t.i4(at + width * k + plus + 4), chain = new Set([-1]);       // -1: the list was cut (0x58f110); it can go on inside its chain
      if (first === -1 && last === -1) continue;
      let p = first;
      while (p !== -1) {
        if (p < 0 || p % w || p + w > b.length) { bad.push(`${file}: ${table} row ${k} points to ${p}, the file has ${b.length}`); break; }
        if (seen.has(p)) { bad.push(`${file}: ${table} rows ${seen.get(p)} and ${k} share a node`); break; }
        seen.set(p, k); chain.add(p); p = b.i4(p + w - 4);
      }
      if (p === -1 && !chain.has(last)) bad.push(`${file}: ${table} row ${k} never comes to its last node ${last}`);
    }
  }
  return bad;
}

// fog.dat (attribute masking) has a map for the career's manager, and each map a level (0 to 3) for every person.
export function masking(save) {
  const staff = view(save, 'staff.dat'), n = Math.floor(staff.length / STAFF), fog = view(save, 'fog.dat'), maps = fogMaps(fog, n), own = maps.map((o) => fog.i4(o)), want = managersOf(staff);
  return [...own.join() === want.join() ? [] : [`masking: maps of ${own}, managers ${want}`],
    ...maps.flatMap((o) => range(0, n).filter((i) => fog.u1(o + 4 + 9 * i) > 3).map((i) => `masking: level ${fog.u1(o + 4 + 9 * i)} of person ${i}`))];
}

// Each added club is the donor's club in the career's own tables (the name behind its number, index.dat), and plays on the donor's ground. A ground
// that the career has not is none, as 640 clubs of the original's own divisions have it.
export function places(career, donor, save) {
  const a = namesOf(save), d = namesOf(donor), cd = view(donor, 'club.dat'), cn = view(save, 'club.dat'), xd = view(donor, 'index.dat'), xn = view(save, 'index.dat'), theirs = new Map(), held = new Set(a.grounds), out = [];
  const key = (b, k) => `${b.i4(k * CLUB + NATION)} ${text(b.b, k * CLUB + 4)}`;
  for (let k = 0; k < cd.length / CLUB; k++) theirs.set(key(cd, k), [...theirs.get(key(cd, k)) ?? [], k]);
  for (let k = nationalTeams(career).first; k < cn.length / CLUB; k++) {
    const club = a.clubs[xn.i4(1947 + 4 * k)] ?? null, ground = a.grounds[cn.i4(k * CLUB + 0x69)] ?? null;
    const ok = (theirs.get(key(cn, k)) ?? []).some((r) => {
      const g = d.grounds[cd.i4(r * CLUB + 0x69)] ?? null;
      return clubName(d.clubs[xd.i4(1947 + 4 * r)]) === clubName(club) && (ground === null ? g === null || !held.has(g) : g === ground);
    });
    if (!ok) out.push(`${text(cn.b, k * CLUB + 4)}: ${club}, ${ground}: not the donor's club or ground`);
  }
  return out;
}

// Has the new save every past winner of these nations' competitions that the donor has, when the winner is in the save (C443)? The Spanish and the Turkish
// super cup ask for the last winner at the load (0x858b48) and stop the game without one.
export function winners(donor, save, ids) {
  const comps = view(donor, 'club_comp.dat'), ours = new Set(), index = view(save, 'index.dat'), held = new Set(range(0, nationalTeams(save).first).map((k) => index.i4(1947 + 4 * k))), numbers = clubNumbers(donor, save);
  for (let o = 0; o < comps.length; o += 0x6b) if (ids.includes(comps.i4(o + 0x5d))) ours.add(comps.i4(o));
  const rows = (s) => ['club_comp_history.dat', 'nation_comp_history.dat'].flatMap((n) => { const b = view(s, n); return range(0, b.length - 25, 26).filter((o) => b.i4(o + 4) >= 0).map((o) => ({ comp: b.i4(o + 4), year: b.u2(o + 8), won: b.i4(o + 10) })); });
  const there = new Set(rows(save).map((r) => `${r.comp} ${r.year}`));
  const lost = rows(donor).filter((r) => ours.has(r.comp) && held.has(numbers[r.won] ?? -1) && !there.has(`${r.comp} ${r.year}`));
  return lost.length ? [`past winners missing: ${some(lost.map((r) => `competition ${r.comp} in ${r.year}`))}`] : [];
}

// Does the engine read every part of the new save as it was written? back: the new save loaded and saved once. A plain career comes back byte for byte.
// Here only what a load itself changes may differ: check_round.py tells each. Anything else was put in a wrong place.
// May this byte of news.dat differ after the load? A ring of 100 items of 223 bytes from +4; at the end the next place, how many are held, and how many there ever were. The
// load of a day may write news of the added countries, into the next places (over whatever stood there).
const ITEMS = 100, ITEM = 223;
export function newNews(x, y) {
  const end = x.length - 12, [next, held, total] = range(0, 3).map((i) => x.i4(end + 4 * i)), more = y.i4(end + 8) - total;
  const right = more > 0 && more <= ITEMS && y.i4(end) === (next + more) % ITEMS && y.i4(end + 4) === Math.min(ITEMS, held + more);
  return (p) => right && (p >= end || (p >= 4 && p < 4 + ITEMS * ITEM && (Math.floor((p - 4) / ITEM) - next + ITEMS) % ITEMS < more));
}

export function round(save, back, donor) {
  const out = [], club = view(save, 'club.dat'), first = nationalTeams(save).first, T = first + nationalTeams(save).count, year2001 = yearAt(save, TODAY) === 2001;
  const transfer = transferTables(view(save, 'transfer.dat'), T, rowsIn(save, 'staff.dat', STAFF)).nine;
  const heap = view(save, 'transfer.dat').i4(8) >>> 0 < 0x70000000 ? 0x30000000 : 0x70000000, u4 = (b, o) => b.i4(o) >>> 0, HISTORY = ['nation_comp_history.dat', 'club_comp_history.dat'];
  // With its first South American nation a load makes the season's Libertadores places (0x4c61b0, 0x4c6430)
  const south = back.has('conmebol_seeding.tmp') && (!save.has('conmebol_seeding.tmp') || view(save, 'conmebol_seeding.tmp').i2(111) !== view(back, 'conmebol_seeding.tmp').i2(111));
  const history = (s) => HISTORY.flatMap((n) => { const b = s.get(n); return range(0, b.length - 25, 26).map((i) => b.subarray(i + 4, i + 26).join()); }).sort().join('\n');
  let sameHistory = null, numberOf = null, news = null;
  const theirs = view(donor, 'club.dat'), index = view(save, 'index.dat');
  const donors = (p, y) => {
    numberOf ??= new Map(clubNumbers(donor, save).map((x, i) => [x, i]).filter(([x]) => x >= 0));
    const i = numberOf.get(index.i4(1947 + 4 * Math.floor(p / CLUB)));
    return i !== undefined && theirs.b[i * CLUB + p % CLUB] === y.b[p];
  };
  const may = {
    'transfer.dat': (p, x, y) => {                                   // a club's row of 9 bytes, +5: a load raises the number to the club's reputation (+0x80)
      const r = Math.floor((p - transfer) / 9), c = (p - transfer) % 9, at = transfer + 9 * r + 5;
      return r >= 0 && r < first && (c === 5 || c === 6) && y.i2(at) === club.i2(CLUB * r + 0x80) && y.i2(at) > x.i2(at);
    },
    'news.dat': (p, x, y) => (news ??= newNews(x, y))(p),
    'general.dat': (p) => p >= 4 && p < 520,                         // the names of the leagues
    'index.dat': (p) => p < 8 + 67 * 22 && p >= 8 && (p - 8) % 67 >= 0x3b && (p - 8) % 67 < 0x3f,
    'club.dat': (p, x, y) => { const o = p % CLUB;
      return o === 0x64 || (south && ((o >= 0x1db && o < 0x1e0) || (o >= 0x5b && o < 0x60)))
        || (o === 0x60 && club.i4(p - 0x60 + NATION) === 192 && [x.b[p], y.b[p]].every((v) => v >= 33 && v <= 37))       // Turkey's lower clubs: the group of the third tier, drawn again (0x8fe580)
        || (year2001 && o >= DIVISION && o < 0x64 && donors(p, y)); },
  };
  for (const name of save.names) {
    if (name.endsWith('.parts') || name.startsWith('fixtures_2') || name === 'club_dates.tmp' || name === 'tactics.dat' || (south && name === 'conmebol_seeding.tmp')) continue;
    if (!back.has(name)) { out.push(`${name}: not written again`); continue; }
    const x = view(save, name), y = view(back, name), other = [];
    if (x.length !== y.length) { out.push(`${name}: ${x.length} bytes, and ${y.length} after a load`); continue; }
    if (HISTORY.includes(name) && (sameHistory ??= history(save) === history(back))) continue;       // one list in the game, cut in two by count: any order, either file
    for (let p = 0; p < x.length; p++) {
      if (x.b[p] === y.b[p] || may[name]?.(p, x, y)) continue;
      let address = false;                                           // some rows hold memory addresses
      for (let q = Math.max(0, p - 3); q <= p && q + 4 <= x.length; q++) if ([x, y].every((b) => u4(b, q) >= heap && u4(b, q) < 0xf0000000)) address = true;
      if (!address) other.push(p);
    }
    const nations = name === 'club.dat' ? ` (nations ${[...new Set(other.map((p) => club.i4(Math.floor(p / CLUB) * CLUB + NATION)))].join(', ')})` : '';
    if (other.length) out.push(`${name}: read otherwise than written at ${some(other)}${nations}`);
  }
  return out;
}

// Does every team kept as a plain number name the same team in both saves? Rows that stand where they stood are compared one by one: a row never used
// holds any bytes, which look like a team in one save and not in the other.
export function teams(career, map, save, saveMapOf) {
  const { first, count } = nationalTeams(career), more = nationalTeams(save).first - first, isTeam = (v) => v >= first && v < first + count, bad = [];
  const values = (s, m) => {
    const out = new Map();
    for (const { part, site, at } of teamNumbers(s, m)) {
      const b = view(s, part), key = `${part} ${site}`;
      if (!out.has(key)) out.set(key, { part, list: [] });
      for (const o of at) out.get(key).list.push(b.i4(o));
    }
    return out;
  };
  const old = values(career, map), now = values(save, saveMapOf), whole = new Map();
  for (const { part, list } of now.values()) whole.set(part, (whole.get(part) ?? []).concat(list));
  for (const [key, { part, list }] of old) {
    const y = now.get(key)?.list ?? whole.get(part) ?? [], there = list.length === y.length ? null : new Set(y);        // rows were added or dropped: every team is still there
    if (!list.every((v, k) => !isTeam(v) || (there ? there.has(v + more) : y[k] === v + more))) bad.push(`national teams' numbers in ${key.replace(/ (\d+)$/, (_, s) => (s === '0' ? '' : `, 0x${Number(s).toString(16)}`))}`);
  }
  return bad;
}

// Has each added nation the clubs of each division that the donor has?
export function divisions(save, donor, ids) {
  const of = (s, n) => {
    const c = view(s, 'club.dat'), out = new Map();
    if (s.get('nation.dat')[NATION_ROW * n + SELECTED]) for (let o = 0; o < c.length; o += CLUB) { const d = c.i4(o + DIVISION); if (c.i4(o + NATION) === n && d >= 0) out.set(d, [...out.get(d) ?? [], clubName(text(c.b, o + 4))]); }
    return out;
  };
  return ids.flatMap((n) => {
    const a = of(save, n), b = of(donor, n);
    if (!a.size || !b.size) return [`nation ${n}: not selected in both`];
    return [...new Set([...a.keys(), ...b.keys()])].filter((d) => (a.get(d) ?? []).sort().join('\n') !== (b.get(d) ?? []).sort().join('\n'))
      .map((d) => `nation ${n}: division ${d}: ${a.get(d)?.length ?? 0} and ${b.get(d)?.length ?? 0} clubs`);
  });
}

// ---- The matches ----

const DAY = 86400000;
function* matches(save) {
  for (const name of save.names) {
    if (!name.startsWith('fixtures_2') || name.endsWith('.parts')) continue;
    const b = view(save, name), start = Date.UTC(Number(name.slice(9, 13)), 0, 1) / DAY;
    for (let o = 4; o < b.length - 78; o += 79) yield [b.i4(o + 12), b.i4(o + 16), b.i4(o + 20), start + b.i2(o + 42), b.i2(o + 44)];
  }
}

// Map(competition: Map(the club's number in the database: [[day, season, opponent]])) of the matches between clubs of the nation. before: a save
// whose matches do not count; career: the save whose numbers a donor's clubs get.
function leagues(save, nation, { before = null, numbers = null } = {}) {
  const c = view(save, 'club.dat'), index = view(save, 'index.dat'), n = Math.floor(c.length / CLUB), of = range(0, n).map((k) => c.i4(k * CLUB + NATION)), out = new Map(), old = new Map();
  const number = (k) => (numbers ? (numbers[k] >= 0 ? numbers[k] : -1 - k) : index.i4(1947 + 4 * k));
  if (before) for (const m of matches(before)) old.set(m.join(), (old.get(m.join()) ?? 0) + 1);
  for (const m of matches(save)) {
    const [home, away, comp, day, season] = m, had = old.get(m.join());
    if (had) { old.set(m.join(), had - 1); continue; }
    if (home < 0 || away < 0 || home >= n || away >= n || of[home] !== nation || of[away] !== nation) continue;
    if (!out.has(comp)) out.set(comp, new Map());
    const l = out.get(comp);
    for (const [x, y] of [[home, away], [away, home]]) { if (!l.has(number(x))) l.set(number(x), []); l.get(number(x)).push([day, season, number(y)]); }
  }
  return out;
}

// The distance between the two saves' addresses of a competition: the one that puts most clubs in the same league, and no others there. One with more matches in both
// counts for more: a cup can have the very clubs of the league (Wales).
const most = (l) => Math.max(...[...l.values()].map((x) => x.length));      // the matches of the club that has most
function moved(donor, save) {
  const votes = new Map();
  for (const [a, x] of donor) for (const [b, y] of save) {
    const both = [...x.keys()].filter((c) => y.has(c)).length;
    votes.set(b - a, (votes.get(b - a) ?? 0) + both ** 2 / (x.size + y.size - both) * Math.min(most(x), most(y)));
  }
  return [...votes].reduce((best, v) => (v[1] > best[1] ? v : best), [0, -1])[0];
}
const week = (l) => Math.max(...l.map(([a]) => l.filter(([d]) => a <= d && d < a + 7).length));
function groups(l) {                                                 // the groups of a tier: the clubs that meet each other
  const left = new Set(l.keys()), out = [];
  for (const first of l.keys()) {
    if (!left.has(first)) continue;
    const group = [first]; left.delete(first);
    for (const c of group) for (const [, , o] of l.get(c)) if (left.has(o)) { left.delete(o); group.push(o); }
    out.push(group);
  }
  return out;
}
const near = (x) => { const r = Math.round(x); return r - x === 0.5 && r % 2 ? r - 1 : r; };      // a half goes to the even number, as in the Python

// Does each league of an added nation play the season that is on now, as the donor's own calendar has it (check_fixtures.py says what is right)?
// save: the finished one, whose matches the engine made at the first load; before: the save that it loaded.
export function fixtures(before, save, donor, ids) {
  const g = view(save, 'general.dat'), year = g.i2(TODAY), today = Date.UTC(year, 0, 1) / DAY + g.i2(TODAY - 2), numbers = clubNumbers(donor, before);
  const c = view(donor, 'club.dat'), division = new Map(Array.from(numbers, (x, k) => [x >= 0 ? x : -1 - k, c.i4(k * CLUB + DIVISION)]));
  return ids.flatMap((n) => compareLeagues(leagues(donor, n, { numbers }), leagues(save, n, { before }), { today, year, division }).map((t) => `nation ${n}: ${t}`));
}
// division: Map(the club's number in the database: its division in the donor). Of a lowest tier with more clubs than places the engine takes the first ones, and those
// that the career holds already stand first, so a club that the donor has in a division whose clubs play in that league is no other club.
export function compareLeagues(donor, now, { today, year, division = new Map() }) {
  const by = moved(donor, now), isLeague = (l) => !!l && most(l) >= 10, faults = [];
  const keys = [...new Set([...[...donor.keys()].map((k) => k + by), ...now.keys()])].sort((x, y) => x - y).filter((k) => isLeague(donor.get(k - by)) || isLeague(now.get(k)));
  if (!keys.length) return ['no matches'];
  keys.forEach((k, at) => {
    const a = donor.get(k - by), b = now.get(k), say = (t) => faults.push(`league ${at + 1}: ${t}`);
    if (!a || !b) { say(a ? 'no matches' : 'not in the donor'); return; }
    // How often the clubs of a group meet, from the donor; a group drawn again can have another size.
    const days = [...b.values()].flat(), len = (l, g, f) => f(...g.map((c) => l.get(c).length)), rounds = Math.max(...groups(a).map((x) => len(a, x, Math.max) / Math.max(x.length - 1, 1)));
    const fewer = Math.max(...groups(b).map((x) => near(rounds * (x.length - 1)) - len(b, x, Math.min))), more = Math.max(...groups(b).map((x) => len(b, x, Math.max) - near(rounds * (x.length - 1))));
    const busy = Math.max(...[...b.values()].map(week)), own = Math.max(...[...a.values()].map(week));
    if (a.size !== b.size) say(`${b.size} clubs, the donor ${a.size}`);
    const tiers = new Set([...a.keys()].map((c) => division.get(c)));                    // two and more with second teams: France's fifth has those of the third
    if ([...b.keys()].filter((c) => !a.has(c) && !(division.has(c) && tiers.has(division.get(c)))).length * 10 > b.size) say("other clubs than the donor's");
    if (more > 0) say(`${more} matches more than the donor's`);
    if (fewer * (b.size > 30 ? 5 : 10) > most(a)) say(`${fewer} matches fewer than the donor's`);
    if (busy > own + 1) say(`${busy} matches in seven days, the donor ${own}`);
    if ([...b.values()].some((l) => new Set(l.map(([d]) => d)).size < l.length)) say('twice on a day');
    if (days.some(([, s]) => s < year - 1)) say('an old season');
    if (days.some(([d]) => d < today)) say('matches before today');
  });
  return faults;
}

// What the player is told of the added nations: { first: for each, { day (of the year, from 0), year } of its first league match or null, cups: the names of
// their cups that wait for the next season }. A match names its competition by the address of its row in the game's table of club_comp.dat (107 bytes a
// row), so a league match, whose division its clubs name, gives the table's address. A competition's own part ends in its number: a cup waits when the
// donor has one and this save has none. All others are played, also from a round whose day is past (played on from 22 October 2023, with 14 nations).
const COMP = 107, COMP_NATION = 0x5d, OF_NATIONS = 463;                    // the numbers after the table's 433 are the engine's new ones, up to here those of national teams
export function added(save, donor, ids) {
  const c = view(save, 'club.dat'), n = Math.floor(c.length / CLUB), division = (k) => (k >= 0 && k < n ? c.i4(k * CLUB + DIVISION) : -1), votes = new Map(), leagues = new Set(range(0, n).map(division));
  const rows = [...matches(save)], g = view(save, 'general.dat'), today = Date.UTC(g.i2(TODAY), 0, 1) / DAY + g.i2(TODAY - 2);
  for (const [home, away, comp] of rows) if (division(home) >= 0 && division(home) === division(away)) { const b = comp - COMP * division(home); votes.set(b, (votes.get(b) ?? 0) + 1); }
  const base = [...votes].reduce((best, v) => (v[1] > best[1] ? v : best), [0, 0])[0], comps = view(save, 'club_comp.dat'), nation = new Map(), first = new Map();
  for (let o = 0; o + COMP <= comps.length; o += COMP) nation.set(comps.i4(o), comps.i4(o + COMP_NATION));
  for (const [, , comp, day] of rows) { const id = (comp - base) / COMP; if (leagues.has(id) && day >= today) first.set(nation.get(id), Math.min(day, first.get(nation.get(id)) ?? Infinity)); }
  const parts = (s) => new Map(s.names.map((name) => /^(.*)_(\d+)\.tmp$/.exec(name)).filter((m) => m && !m[1].startsWith('fixtures')).map(([, name, id]) => [Number(id), name])), here = parts(save);
  const plain = (name) => { const b = Uint8Array.from(name, (x) => x.charCodeAt(0)); try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return name; } };
  return {
    first: ids.map((x) => { if (!first.has(x)) return null; const year = new Date(first.get(x) * DAY).getUTCFullYear(); return { day: first.get(x) - Date.UTC(year, 0, 1) / DAY, year }; }),
    cups: [...parts(donor)].filter(([id]) => !here.has(id) && (nation.has(id) ? ids.includes(nation.get(id)) : id > OF_NATIONS)).map(([, name]) => plain(name)).sort(),
  };
}

// Every check, for the page. plain and its map: the career; merged: the save that the engine loaded; done and its map: what it wrote, the save for the
// player; donor: the second game. All are bytes. A check that cannot read its part is a fault too.
export function faultsOf({ plain, map, merged, done, doneMap, donor }, ids, saves = [plain, merged, done, donor].map((b) => new Parts(b))) {
  const [a, m, s, d] = saves, out = [];
  for (const [name, check] of Object.entries({
    people: () => people(a, m), squads: () => squads(a, m, s), clubs: () => clubs(a, m, ids), lists: () => lists(m), masking: () => masking(m), places: () => places(a, d, m), winners: () => winners(d, m, ids), round: () => round(m, s, d),
    teams: () => teams(a, saveMap(map, a), s, saveMap(doneMap, s)), divisions: () => divisions(s, d, ids), fixtures: () => fixtures(m, s, d, ids),
  })) { try { out.push(...check().map((t) => `${name}: ${t}`)); } catch (e) { out.push(`${name}: ${e.message}`); } }
  return out;
}

// The same for the page's worker, with what the player is told: { faults, told (added) }.
export function checked(files, ids) {
  const saves = [files.plain, files.merged, files.done, files.donor].map((b) => new Parts(b)), faults = faultsOf(files, ids, saves);
  return { faults, told: faults.length ? null : added(saves[2], saves[3], ids) };
}
