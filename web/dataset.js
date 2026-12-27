// The data set editor's model (web/README.md, "Edit a data set"): the database files that a new game loads, opened,
// their players changed or added, and the files written again. It runs in the page and in Node (the tests).
//
// Facts (docs/research/2026-11-10-data-set-editor.md has them with the reads):
// - index.dat: 8 bytes, then 22 entries of 0x43 bytes: file name, table, count, offset, format (read_index,
//   0x528734). A file may hold several tables one after another: in the 3.9.68 data staff.dat holds the staff (6),
//   table 8 (empty), the non-players (9) and the players (10).
// - The loader takes each table's rows from its offset and sizes its arrays from the counts (0x52990e); every id is
//   its row (the id pass 0x5315a0 links an id to that row). So a new row goes at the end of its table, with the id
//   of its row, and the tables after it in the same file move.
// - Staff rows in format 1 are 157 bytes (convert_staff 0x52caa1 reads them: names +4/+8/+0xc, born +0x10, year +0x18,
//   nation +0x1a, second nation +0x1e, club +0x39, job +0x3d, joined +0x3e, contract end +0x46, flags +0x5f,
//   preferences +0x61..+0x90, player row +0x91, non-player row +0x99); format 2 rows are 110 (the same up to +0x60,
//   player +0x61, preferences +0x65, non-player +0x69). Player rows are 70 bytes; attributes are 0..20, 0 random.
// - Format 2 staff (every Update Team data set, and the 3.9.60/3.9.65 originals) is the game's own 110-byte record,
//   read as it is (0x54e630 at 0x52c224: format 2 or the game stops, then fread of 0x6e bytes a row); the favourite
//   clubs and people are then table 22 in staff.dat after the players, 52 bytes a row: id, 6 clubs, 6 people (0x54fc10
//   at 0x52c2e4: format 1 or the game stops, then fread of 0x34). A new person needs a row there too
//   (docs/research/2026-12-09-update-team-create.md).
// - A club (581 bytes) lists its squad in 50 slots at +0xd7, -1 when empty, used slots first.
// - A name row (60 bytes): the name (51), its id +0x33, a nation +0x37, a count byte +0x3b.
import { ATTRIBUTES as SAVE_ATTRIBUTES, POSITIONS, clubsOfPlayers, filterPlayers, leagueNamesOf, positionText, readDate, writeDate } from './savedit.js';
import { keyFold } from './keyclubs.js';

const INDEX_ENTRIES = 22, INDEX_ENTRY = 0x43;
const ROW = { 0: 581, 1: 581, 2: 58, 3: 198, 4: 290, 5: 78, 7: 43, 8: 157, 9: 68, 10: 70, 11: 101, 12: 107, 13: 60, 14: 60,
  15: 60, 16: 107, 17: 17, 18: 58, 19: 26, 20: 26, 21: 56, 22: 52 };
export const DATA_SET_FILES = ['city.dat', 'club.dat', 'club_comp.dat', 'club_comp_history.dat', 'colour.dat', 'common_names.dat',
  'continent.dat', 'first_names.dat', 'index.dat', 'nat_club.dat', 'nation.dat', 'nation_comp.dat', 'nation_comp_history.dat',
  'officials.dat', 'second_names.dat', 'stadium.dat', 'staff.dat', 'staff_comp.dat', 'staff_comp_history.dat', 'staff_history.dat'];
const NO_DATE = { day: 31, year: 1900, leap: 1 };               // the data's "no date"
const GAME_START = { year: 2001, month: 7, day: 1 };            // joined, for a new player or a new club
const SQUAD = 0xd7, SQUAD_SLOTS = 50, TEAM = 0x1e0, TEAM_SLOTS = 20, CLUB_NATION = 0x53;
const PLAYER_JOB = 11;
const PREFS = 22, PREFS_ROW = 52;
const LAYOUT = { key: 'This data set\'s layout is not supported yet, so clubs and players cannot be made in it.', vars: {} };
const KIT = ['homeText', 'homeBack', 'awayText', 'awayBack', 'thirdText', 'thirdBack'];   // club +0x83.. (0x53b6ec)
const STADIUM = 5, COLOUR = 2;

// Throws a DataSetError with its English text (key, vars filled in) and the key and vars for the page's tables.
function refuse({ key, vars = {} }) {
  throw Object.assign(new DataSetError(key.replace(/\{(\w+)\}/g, (_, k) => vars[k])), { key, vars });
}

// The highest cash of a data set's club that the game uses at a reputation: Finance::init_for_club 0x5961d0 takes club
// +0x65 as the bank balance only when it is below 1.5 x reputation squared (0x5962c9..0x5962f1, the double at
// 0x968940); above, the balance comes from the reputation and the nation, and the cash is not used
// (docs/research/2026-12-06-create-your-own-club.md, section 1).
export const cashLimit = (reputation) => Math.ceil(1.5 * reputation * reputation) - 1;

// The attributes of the data: the same bytes as in a saved game, but each the rating itself (0 random).
export const ATTRIBUTES = SAVE_ATTRIBUTES.map((a) => ({ ...a, kind: 'raw' }));
export { POSITIONS };

const latin1 = (b, o, n) => { let e = o; while (e < o + n && b[e]) e++; return String.fromCharCode(...b.subarray(o, e)); };
const fold = (s) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v)) || 0));

export class DataSetError extends Error {}

const MAX_NAME_COUNT = 100;                    // the highest count byte of a name in the game's data (nameId)

// A text for a name field: Latin-1 (the game's code page for names is 1252; these are its Latin-1 part), at most 50.
export function nameBytes(text) {
  const t = String(text ?? '').trim();
  if (t.length > 50) throw Object.assign(new DataSetError(`"${t}" is longer than 50 letters`), { key: '"{name}" is longer than 50 letters', vars: { name: t } });
  for (const ch of t) {
    if (ch.charCodeAt(0) > 0xff || ch.charCodeAt(0) < 0x20) {
      throw Object.assign(new DataSetError(`"${t}" has a letter the game cannot show: ${ch}`), { key: '"{name}" has a letter the game cannot show: {letter}', vars: { name: t, letter: ch } });
    }
  }
  return t;
}

// A date moved by years; 29 February in a year that is not a leap year becomes 28 February, as the runtime does
// (season_dates.c, shift_date), and no year goes below 1901.
const leapYear = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
function movedDate(d, years) {
  const year = Math.max(1901, d.year + years);
  return { ...d, year, day: d.month === 2 && d.day === 29 && !leapYear(year) ? 28 : d.day };
}

// The year shift of a data set against the game's own data (base, the 3.9.68 files), as the runtime measures it for a
// Custom database (src/recomp_rt/win/season_dates.c, measure_folder): among the people that both hold, by first
// name, second name and day of the year of birth (a key that the game's data has twice does not count), the most
// common difference of the years of birth, from -20 to 60. It counts when 2000 people or more match and 80% of them
// agree; else 0, as the runtime then moves nothing.
export function dateShift(set, base) {
  const keyOf = (ds, i) => {
    const s = ds.row(6, i), year = u16(s, 0x12), f = i32(s, 0x04), n = i32(s, 0x08);
    if (year <= 1900 || f < 0 || n < 0 || f >= ds.entry(13).count || n >= ds.entry(14).count) return null;
    return [`${ds.name(13, f)}\u0000${ds.name(14, n)}\u0000${i16(s, 0x10)}`, year];
  };
  const years = new Map();
  for (let i = 0; i < base.entry(6).count; i++) {
    const k = keyOf(base, i);
    if (k) years.set(k[0], years.has(k[0]) ? -1 : k[1]);
  }
  const hist = new Array(81).fill(0);
  let total = 0;
  for (let i = 0; i < set.entry(6).count; i++) {
    const k = keyOf(set, i), y = k && years.get(k[0]);
    if (!(y > 0)) continue;
    const d = y - k[1];
    if (d >= -20 && d <= 60) { hist[d + 20]++; total++; }
  }
  let best = 0;
  for (let d = 1; d < 81; d++) if (hist[d] > hist[best]) best = d;
  return total >= 2000 && hist[best] * 10 >= total * 8 ? best - 20 : 0;
}

export class DataSet {
  // files: { name (any case): Uint8Array } with the 20 database files.
  constructor(files) {
    this.files = new Map();
    for (const [name, bytes] of Object.entries(files)) this.files.set(name.toLowerCase(), { name, bytes });
    const missing = DATA_SET_FILES.filter((f) => !this.files.has(f));
    if (missing.length) throw Object.assign(new DataSetError(`the data set lacks ${missing.join(', ')}`), { key: 'the data set lacks {files}', vars: { files: missing.join(', ') } });
    const index = this.files.get('index.dat').bytes;
    if (index.length < 8 + INDEX_ENTRIES * INDEX_ENTRY) throw Object.assign(new DataSetError('index.dat is too short'), { key: 'index.dat is too short' });
    const dv = new DataView(index.buffer, index.byteOffset, index.byteLength);
    this.entries = [];
    for (let k = 0; k < INDEX_ENTRIES; k++) {
      const o = 8 + k * INDEX_ENTRY;
      this.entries.push({ pos: o, file: latin1(index, o, 0x33).toLowerCase(), table: dv.getInt32(o + 0x33, true),
        count: dv.getInt32(o + 0x37, true), offset: dv.getInt32(o + 0x3b, true), format: dv.getInt32(o + 0x3f, true) });
    }
    const staff = this.entry(6);
    if (staff.format !== 1 && staff.format !== 2) throw Object.assign(new DataSetError(`the staff table has format ${staff.format}`), { key: 'the staff table has format {format}', vars: { format: staff.format } });
    this.format = staff.format;
    this.staffSize = staff.format === 1 ? 157 : 110;
    this.link = staff.format === 1 ? { player: 0x91, nonPlayer: 0x99 } : { player: 0x61, nonPlayer: 0x69 };
    for (const e of this.entries) {
      if (e.count === 0 || !(e.table in ROW) && e.table !== 6) continue;
      const f = this.files.get(e.file), size = this.rowSize(e.table);
      if (!f || e.offset < 0 || e.count < 0 || e.offset + e.count * size > f.bytes.length)
        throw Object.assign(new DataSetError(`table ${e.table} (${e.count} rows of ${size} at ${e.offset}) runs past the end of ${e.file}`),
          { key: 'table {table} ({rows} rows of {size} at {offset}) runs past the end of {file}', vars: { table: e.table, rows: e.count, size, offset: e.offset, file: e.file } });
    }
    this.shift = 0;                     // the years its dates of birth and old contract ends lie early (dateShift)
    this.added = new Map();             // table -> [Uint8Array row]
    this.changedFiles = new Set();
    this.nameIndex = {};
    this.list = null;
    this.made = new Set();              // the staff rows that addMade wrote in this session
    this.placed = new Map();            // staff row -> the club it had, for a player put into another one (handPlaced)
    this.layout = undefined;            // layoutProblem's answer, once
  }

  // Why new people cannot be added to this data set's layout, or null. Format 1: the game's own (convert_staff
  // 0x52caa1 makes the preferences of each row). Format 2: the one shape of the 25 format 2 data sets of the Library
  // (the research note above): table 22 in format 1 (0x54fc10 needs it), the staff, non-player, player and preferences
  // tables in staff.dat, one preferences row for each staff row, every id its row and every staff row's preferences its
  // own row, player links inside the player table. Anything else: nothing is added (the game would read the rows of a
  // shape the page does not know). The rows of the files are checked, once.
  layoutProblem() {
    if (this.layout !== undefined) return this.layout;
    this.layout = this.format === 1 ? null : this.format2Problem() ? LAYOUT : null;
    return this.layout;
  }

  format2Problem() {
    const prefs = this.entries.find((e) => e.table === PREFS), staff = this.entry(6), players = this.entry(10);
    if (this.format !== 2 || !prefs || prefs.format !== 1 || prefs.count !== staff.count) return true;
    if (![staff, this.entry(9), players, prefs].every((e) => e.file === 'staff.dat')) return true;
    const sb = this.files.get('staff.dat').bytes, dv = new DataView(sb.buffer, sb.byteOffset, sb.byteLength);
    for (let i = 0; i < staff.count; i++) {
      const o = staff.offset + i * 110, pl = dv.getInt32(o + 0x61, true);
      if (dv.getInt32(o, true) !== i || dv.getInt32(o + 0x65, true) !== i || pl >= players.count) return true;
      if (dv.getInt32(prefs.offset + i * PREFS_ROW, true) !== i) return true;
    }
    return false;
  }

  entry(table) {
    const e = this.entries.find((x) => x.table === table);
    if (!e) throw Object.assign(new DataSetError(`index.dat has no table ${table}`), { key: 'index.dat has no table {table}', vars: { table } });
    return e;
  }

  rowSize(table) { return table === 6 ? this.staffSize : ROW[table]; }
  count(table) { return this.entry(table).count + (this.added.get(table)?.length ?? 0); }

  // The bytes of a row, to read or change in place.
  row(table, i) {
    const e = this.entry(table), size = this.rowSize(table);
    if (i < 0 || i >= this.count(table)) throw Object.assign(new DataSetError(`row ${i} is not in table ${table}`), { key: 'row {row} is not in table {table}', vars: { row: i, table } });
    if (i >= e.count) return this.added.get(table)[i - e.count];
    return this.files.get(e.file).bytes.subarray(e.offset + i * size, e.offset + (i + 1) * size);
  }

  touch(table) { if (table >= 0) this.changedFiles.add(this.entry(table).file); this.list = null; }

  // ---- Reading ----

  name(table, id) { return id >= 0 && id < this.count(table) ? latin1(this.row(table, id), 0, 51) : ''; }

  clubName(id) {
    if (id < 0) return '';
    const own = this.entry(0).count;
    if (id < own) return latin1(this.row(0, id), 4, 51);
    return id - own < this.count(1) ? latin1(this.row(1, id - own), 4, 51) : '';
  }

  nationName(id) { return id >= 0 && id < this.count(4) ? latin1(this.row(4, id), 4, 51) : ''; }

  // A club's league: its division (club +0x57) in club_comp.dat (+4 the name); '' for a national side or none.
  leagueOf(club) {
    if (club < 0 || club >= this.entry(0).count) return '';
    const comps = this.entries.find((e) => e.file === 'club_comp.dat');
    const div = i32(this.row(0, club), 0x57);
    return comps && div >= 0 && div < this.count(comps.table) ? latin1(this.row(comps.table, div), 4, 51) : '';
  }

  // A club of club.dat as Create your own club shows it, or null (a national team, or no such row): its names, nation,
  // division (club +0x57) and league, reputation (+0x80), cash (+0x65), professional status (+0x64), kit (+0x83, six
  // colour ids), squad (+0xd7) and ground (+0x69 into stadium.dat: name +0x04, capacity +0x3c; shared when another club
  // or national team names it too).
  club(id) {
    if (!(id >= 0 && id < this.count(0))) return null;
    const r = this.row(0, id), st = i32(r, 0x69);
    const squad = [];
    for (let k = 0; k < SQUAD_SLOTS; k++) { const v = i32(r, SQUAD + 4 * k); if (v >= 0) squad.push(v); }
    let stadium = null;
    if (st >= 0 && st < this.count(STADIUM)) {
      const g = this.row(STADIUM, st);
      stadium = { id: st, name: latin1(g, 4, 51), capacity: i32(g, 0x3c), shared: this.groundUsers(st).some((c) => c !== id) };
    }
    return { id, name: latin1(r, 4, 51), short: latin1(r, 0x38, 26), nation: i32(r, CLUB_NATION), division: i32(r, 0x57),
      league: this.leagueOf(id), reputation: i16(r, 0x80), cash: i32(r, 0x65), status: r[0x64],
      kit: Object.fromEntries(KIT.map((k, n) => [k, i32(r, 0x83 + 4 * n)])), squad, stadium };
  }

  // The clubs and national teams (by id: the national teams' ids follow the clubs') whose ground is stadium row st.
  groundUsers(st) {
    const out = [], own = this.entry(0).count;
    for (const [table, first] of [[0, 0], [1, own]]) {
      for (let i = 0; i < this.count(table); i++) if (i32(this.row(table, i), 0x69) === st) out.push(first + i);
    }
    return out;
  }

  // colour.dat's colours, { id, name }, in the order of their ids.
  colours() {
    return Array.from({ length: this.count(COLOUR) }, (_, id) => ({ id, name: latin1(this.row(COLOUR, id), 4, 51) }));
  }

  // The clubs a player can join (club.dat, not the national teams), by name.
  clubs() {
    const out = [];
    for (let i = 0; i < this.count(0); i++) {
      const r = this.row(0, i), name = latin1(r, 4, 51);
      if (name) out.push({ id: i, name, nation: i32(r, CLUB_NATION) });
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
  }

  nations() {
    const out = [];
    for (let i = 0; i < this.count(4); i++) { const n = this.nationName(i); if (n) out.push({ id: i, name: n }); }
    return out.sort((a, b) => a.name.localeCompare(b.name));
  }

  players() {
    if (this.list) return this.list;
    const out = [], nP = this.count(10);
    for (let i = 0; i < this.count(6); i++) {
      const s = this.row(6, i), d = i32(s, this.link.player);
      if (!(s[0x5f] & 2) || d < 0 || d >= nP) continue;
      const p = this.row(10, d);
      // The list shows the common name when there is one; the search finds him by every name he has.
      const common = this.name(15, i32(s, 0x0c)), both = `${this.name(13, i32(s, 0x04))} ${this.name(14, i32(s, 0x08))}`.trim();
      const full = common || both;
      out.push({ row: i, data: d, name: full || '(no name)', key: fold(`${both} ${common}`), club: this.clubName(i32(s, 0x39)),
        clubId: i32(s, 0x39), league: this.leagueOf(i32(s, 0x39)),
        nation: this.nationName(i32(s, 0x1a)), born: this.bornOut(readDate(s, 0x10))?.year ?? u16(s, 0x18),
        ca: i16(p, 5), pa: i16(p, 7), pos: positionText(p.subarray(0x0f, 0x1b)) });
    }
    this.list = out;
    return out;
  }

  // The nations of the players, by name, sorted (the Nationality filter; nations is the id map).
  nationNames() { return [...new Set(this.players().map((x) => x.nation).filter(Boolean))].sort((a, b) => a.localeCompare(b)); }

  // The leagues of the players' clubs, by name, sorted (the League filter), and the clubs with players of one league
  // ('' every club), { id, name } by name (the Club filter).
  leagueNames() { return leagueNamesOf(this.players()); }
  clubsOf(league = '') { return clubsOfPlayers(this.players(), league); }

  // nation: only the players of that nation (its name as nations() gives it); '' every nation. more: { league (a name
  // of leagueNames), club (an id of clubsOf) }, each left out for every one.
  search(text, limit = 60, nation = '', more = {}) {
    const words = fold(text).split(/\s+/).filter(Boolean);
    const all = filterPlayers(this.players(), nation, more);
    const hit = words.length ? all.filter((x) => words.every((w) => x.key.includes(w) || fold(x.club).includes(w))) : all;
    // A player whose name as the list shows it has the words comes first ("Mendonca": Mendonça before Marcelo Mattos,
    // who is Marcelo Mendonça de Mattos), then the best known.
    const shown = new Set(hit.filter((x) => words.every((w) => fold(x.name).includes(w))));
    return [...hit].sort((a, b) => shown.has(b) - shown.has(a) || b.ca - a.ca || a.name.localeCompare(b.name)).slice(0, limit);
  }

  read(row) {
    const s = this.row(6, row), p = this.row(10, i32(s, this.link.player));
    const attrs = {};
    for (const a of ATTRIBUTES) attrs[a.name] = a.from === 'staff' ? s[a.off] : p[a.off];
    const end = readDate(s, 0x46);
    return { first: this.name(13, i32(s, 0x04)), second: this.name(14, i32(s, 0x08)), common: this.name(15, i32(s, 0x0c)),
      born: this.bornOut(readDate(s, 0x10)), nation: i32(s, 0x1a), nation2: i32(s, 0x1e), club: i32(s, 0x39), contractEnd: this.endOut(end),
      ca: i16(p, 5), pa: i16(p, 7), positions: [...p.subarray(0x0f, 0x1b)], attrs };
  }

  // ---- Dates as the game uses them ----
  // An Update Team database keeps the dates of a 2001 start: a player born in 2007 is in the data as born in 1982, and
  // the game moves the dates when a game starts in the data's own season, 2001 + shift (season_dates.c,
  // plan_for_folder for a Custom database: dates of birth by the shift; a contract end before that season or before
  // 2009 by the shift, a later one is a real year already; none more than 6 years after the season). The editor
  // shows and takes those dates; the files keep the data's own.
  get season() { return 2001 + this.shift; }
  bornOut(d) { return d && this.shift ? movedDate(d, this.shift) : d; }
  bornIn(d) { return d && this.shift ? movedDate(d, -this.shift) : d; }
  endOut(d) {
    if (!d || !this.shift || (d.year >= this.season && d.year >= 2009)) return d;
    const m = movedDate(d, this.shift);
    return m.year > this.season + 6 ? { ...m, year: this.season + 6 } : m;
  }
  // A shown end in the data's season or later (and 2009 or later) is kept as a real year, which the game keeps too.
  endIn(d) { return d && this.shift && !(d.year >= this.season && d.year >= 2009) ? movedDate(d, -this.shift) : d; }

  // ---- Writing ----

  // The id of a name in a name table: the row with that text, else a new row (count 1, no nation).
  // The game keeps one run of rows for each nation and finds a nation's names through it
  // (database_build_nation_name_index 0x539750, at every new game and every load of a save): it stores a run when the
  // nation of the rows changes, over the nation's own. A new row with a nation would end the run before it, so new rows
  // of two nations in turn would put the first nation's names on the new rows alone. The builder skips a row with no
  // nation and does not end a run there (0x53988c..0x53989b), so a new row has none (-1). Its count stays at 100, the
  // highest of the game's data: the pickers compare it as a signed byte (0x539cf3), so above 127 it would never win.
  // count: false (addMade, Create player and the made squad; code review C61): an existing row as it is, its count
  // unchanged, so only a name the tables lack adds a row (no nation, count 1).
  nameId(table, text, { count = true } = {}) {
    const t = nameBytes(text);
    if (!t && table === 15) return 0;                            // row 0 of the common names is empty: no common name
    if (!this.nameIndex[table]) {
      const m = new Map();
      for (let i = 0; i < this.count(table); i++) { const n = latin1(this.row(table, i), 0, 51); if (!m.has(n)) m.set(n, i); }
      this.nameIndex[table] = m;
    }
    const m = this.nameIndex[table];
    if (m.has(t)) {
      const r = this.row(table, m.get(t));
      if (count && r[0x3b] < MAX_NAME_COUNT) { r[0x3b]++; this.touch(table); }
      return m.get(t);
    }
    const id = this.count(table), r = new Uint8Array(60);
    for (let k = 0; k < t.length; k++) r[k] = t.charCodeAt(k);
    set32(r, 0x33, id);
    set32(r, 0x37, -1);
    r[0x3b] = 1;
    this.append(table, r);
    m.set(t, id);
    return id;
  }

  append(table, bytes) {
    if (!this.added.has(table)) this.added.set(table, []);
    this.added.get(table).push(bytes);
    this.touch(table);
    this.changedFiles.add('index.dat');
  }

  // Takes the staff id out of a club's squad (the slots stay packed) and its 20 selected players.
  leaveClub(club, id) {
    if (club < 0 || club >= this.count(0)) return;
    const c = this.row(0, club);
    const squad = [];
    for (let k = 0; k < SQUAD_SLOTS; k++) { const v = i32(c, SQUAD + 4 * k); if (v >= 0 && v !== id) squad.push(v); }
    for (let k = 0; k < SQUAD_SLOTS; k++) set32(c, SQUAD + 4 * k, k < squad.length ? squad[k] : -1);
    for (let k = 0; k < TEAM_SLOTS; k++) if (i32(c, TEAM + 4 * k) === id) set32(c, TEAM + 4 * k, -1);
    this.touch(0);
  }

  joinClub(club, id) {
    if (club < 0) return;
    if (club >= this.count(0)) throw Object.assign(new DataSetError('a player can join a club, not a national team'), { key: 'a player can join a club, not a national team' });
    const c = this.row(0, club);
    for (let k = 0; k < SQUAD_SLOTS; k++) {
      const v = i32(c, SQUAD + 4 * k);
      if (v === id) return;
      if (v < 0) { set32(c, SQUAD + 4 * k, id); this.touch(0); return; }
    }
    throw Object.assign(new DataSetError(`${this.clubName(club)} has ${SQUAD_SLOTS} players already: the game takes no more`),
      { key: '{club} has {count} players already: the game takes no more', vars: { club: this.clubName(club), count: SQUAD_SLOTS } });
  }

  // The players of a club that were put into it since the data set was opened: made for it, or moved there. A made squad's are
  // taken out of placed by its maker (ownclub.js makeClub), and Save hands placed on (hub.js writeSet).
  handPlaced(club) { return this.club(club)?.squad.filter((r) => this.placed.has(r)) ?? []; }

  // Writes the fields of a player (as read gives them, changed).
  write(row, f) {
    const s = this.row(6, row), p = this.row(10, i32(s, this.link.player));
    const ids = f.names;                       // addMade: name rows by id
    if (ids ? !this.name(15, ids.common) && !(this.name(13, ids.first) && this.name(14, ids.second))
      : !nameBytes(f.common) && !(nameBytes(f.first) && nameBytes(f.second))) throw Object.assign(new DataSetError('a player needs a first name and a surname, or a common name'), { key: 'a player needs a first name and a surname, or a common name' });
    // The club first: a full club stops the change before anything else moves.
    const club = Number(f.club), old = i32(s, 0x39);
    if (club !== old) {
      this.joinClub(club, row);
      this.leaveClub(old, row);
      if (!this.placed.has(row)) this.placed.set(row, old);
      if (this.placed.get(row) === club) this.placed.delete(row);          // back where he was
      set32(s, 0x39, club);
      s[0x3d] = club >= 0 ? PLAYER_JOB : 0;
      writeDate(s, 0x3e, GAME_START);
    }
    const nation = clamp(f.nation, 0, this.count(4) - 1);
    // A name as it is keeps its row and its count: only a changed name goes through nameId (an edit of a made player
    // or of any player moves no name count then, code review C61).
    const named = (table, off, text) => {
      const now = i32(s, off);
      return now >= 0 && this.name(table, now) === nameBytes(text) ? now : this.nameId(table, text);
    };
    set32(s, 0x04, ids ? ids.first : named(13, 0x04, f.first));
    set32(s, 0x08, ids ? ids.second : named(14, 0x08, f.second));
    set32(s, 0x0c, ids ? ids.common : named(15, 0x0c, f.common));
    if (f.born) { const b = this.bornIn(f.born); writeDate(s, 0x10, b); set16(s, 0x18, b.year); }
    set32(s, 0x1a, nation);
    // No second nation: what the row has (-2 in the game's own data, -1 in format 2), -2 for a row that had one.
    set32(s, 0x1e, f.nation2 >= 0 ? clamp(f.nation2, 0, this.count(4) - 1) : i32(s, 0x1e) < 0 ? i32(s, 0x1e) : -2);
    if (f.contractEnd) writeDate(s, 0x46, this.endIn(f.contractEnd));
    else writeRaw(s, 0x46, NO_DATE);
    set16(p, 5, clamp(f.ca, 0, 200));
    set16(p, 7, clamp(f.pa, -2, 200));
    f.positions.forEach((v, k) => { p[0x0f + k] = clamp(v, 0, 20); });
    for (const a of ATTRIBUTES) (a.from === 'staff' ? s : p)[a.off] = clamp(f.attrs[a.name], 0, 20);
    this.touch(6);
    this.touch(10);
  }

  // A new player: a staff row and a player row at the ends of their tables, the defaults of most players of the data
  // (no second nation, no national team, no caps, value and wage 0, personality 0), then the fields. Returns its row.
  // Format 2: the 110-byte row (none is -1 there, as in the data's players; +0x60 and +0x6d 0, as the game's own reserve
  // rows, 0x52a1c2), its player, its preferences row (+0x65) and no non-player row, and a preferences row of no
  // favourites at the end of table 22. A refused add takes its rows out again: the files stay as they were.
  add(f) {
    const problem = this.layoutProblem();
    if (problem) refuse(problem);
    const two = this.format === 2, none = two ? -1 : -2;
    const id = this.count(6), data = this.count(10);
    const s = new Uint8Array(this.staffSize), p = new Uint8Array(70);
    set32(s, 0x00, id);
    writeRaw(s, 0x10, NO_DATE);
    set32(s, 0x1a, none); set32(s, 0x1e, none); set32(s, 0x24, none); set32(s, 0x39, -1);
    writeRaw(s, 0x31, NO_DATE);
    writeRaw(s, 0x3e, NO_DATE);
    writeRaw(s, 0x46, NO_DATE);
    s[0x5e] = 1;                                               // as 122,683 of the 138,477 players of 3.9.68
    s[0x5f] = 2;                                               // player data, no non-player data
    let prefs = null;
    if (two) {
      const pr = this.count(PREFS);
      set32(s, 0x61, data);
      set32(s, 0x65, pr);
      set32(s, 0x69, -1);
      prefs = new Uint8Array(PREFS_ROW);
      set32(prefs, 0, pr);
      for (let k = 0; k < 12; k++) set32(prefs, 4 + 4 * k, -1);   // no favourite clubs or people
    } else {
      for (let k = 0; k < 12; k++) set32(s, 0x61 + 4 * k, -1);   // no favourite clubs or people
      set32(s, 0x91, data);
      set32(s, 0x95, -1);
      set32(s, 0x99, -1);
    }
    set32(p, 0, data);
    const changed = new Set(this.changedFiles);
    this.append(6, s);
    this.append(10, p);
    if (prefs) this.append(PREFS, prefs);
    try {
      this.write(id, f);                                       // the club: the row starts with none, so it joins
    } catch (err) {                                            // a refused add leaves no row behind
      this.dropRows(prefs ? [6, 10, PREFS] : [6, 10]);
      this.changedFiles = changed;
      this.list = null;
      throw err;
    }
    return id;
  }

  // Takes the last added row of each table out (add, dropMade).
  dropRows(tables) {
    for (const t of tables) {
      this.added.get(t).pop();
      if (this.added.get(t).length === 0) this.added.delete(t);
    }
  }

  // ---- Create your own club (docs/features/ideas/create-your-own-club/README.md) ----

  // Why a club cannot be taken over, or null. keys: the folded names of the key clubs (keyclubs.js, keyClubNames).
  // A key club keeps its name (the game looks for it by name at every new game and load: set_key_ids 0x601a40,
  // match_club_key_id 0x6146b0); a club with no division plays in no league; made players need staff rows of the
  // layout the page knows (add, layoutProblem).
  takeOverProblem(id, keys) {
    if (!(keys instanceof Set)) refuse({ key: 'the list of key clubs is needed' });
    const c = this.club(id);
    if (!c) return { key: 'no such club', vars: {} };
    const layout = this.layoutProblem();
    if (layout) return layout;
    if (keys.has(keyFold(c.name))) return { key: '{club} is a club the game itself looks for: it cannot be replaced', vars: { club: c.name } };
    if (!c.league) return { key: '{club} plays in no league', vars: { club: c.name } };
    return null;
  }

  // Makes club `id` the player's new club: f = { name, short, reputation (1..10,000), cash (0..cashLimit), status (1
  // professional, 2 semi-professional, 3 amateur), kit ({ homeText, homeBack, awayText, awayBack, thirdText,
  // thirdBack }: colour ids, -2 or -1 none), stadium (its name), capacity (1..250,000) }. Every check comes first, so a
  // refused take over writes nothing. The club keeps its row, nation and division; its players are released (out of
  // the squad and the 20 selected, no club, no job: free agents at a new game, CONTRACT_MANAGER 0x4c7832..0x4c7837).
  // A ground that another club or national team names too is left to them: the club gets a copy of its own. Returns
  // { released: [staff ids], stadium: its stadium row }. keepSquad: the made club's details applied again (Create club,
  // Apply the details): its squad and its 20 selected stay as they are, whoever has joined it since. keep: the staff ids of
  // players who stay when the others are released.
  takeOver(id, f, keys, { keepSquad = false, keep = [] } = {}) {
    const p = this.takeOverProblem(id, keys);
    if (p) refuse(p);
    const c = this.club(id);
    const name = nameBytes(f.name), short = nameBytes(f.short), ground = nameBytes(f.stadium);
    if (!name || !short || !ground) refuse({ key: 'the club needs a name, a short name and a ground\'s name' });
    if (short.length > 25) refuse({ key: '"{name}" is longer than 25 letters', vars: { name: short } });
    if (keys.has(keyFold(name))) refuse({ key: '{name} is a name the game itself looks for: choose another', vars: { name } });
    const lower = name.toLowerCase();
    for (let i = 0; i < this.count(0); i++) {
      const r = this.row(0, i);
      if (i !== id && i32(r, CLUB_NATION) === c.nation && latin1(r, 4, 51).toLowerCase() === lower) {
        refuse({ key: '{name} is the name of another club of {nation}', vars: { name, nation: this.nationName(c.nation) } });
      }
    }
    const reputation = Math.round(Number(f.reputation));
    if (!(reputation >= 1 && reputation <= 10000)) refuse({ key: 'a reputation is 1 to 10,000' });
    const cash = Math.max(0, Math.round(Number(f.cash) || 0)), limit = cashLimit(reputation);
    if (cash > limit) refuse({ key: 'at a reputation of {reputation} the game uses a cash of at most {limit}', vars: { reputation, limit: limit.toLocaleString('en-GB') } });
    if (![1, 2, 3].includes(Number(f.status))) refuse({ key: 'no such professional status' });
    const colours = this.count(COLOUR);
    if (!f.kit || KIT.some((k) => { const v = Number(f.kit[k]); return !(v === -2 || v === -1 || (Number.isInteger(v) && v >= 0 && v < colours)); })) refuse({ key: 'no such colour' });
    const capacity = Math.round(Number(f.capacity));
    if (!(capacity >= 1 && capacity <= 250000)) refuse({ key: 'a capacity is 1 to 250,000' });

    const r = this.row(0, id);
    const text = (o, n, t) => { r.fill(0, o, o + n); for (let k = 0; k < t.length; k++) r[o + k] = t.charCodeAt(k); };
    text(4, 51, name);
    text(0x38, 26, short);
    r[0x64] = Number(f.status);
    set32(r, 0x65, cash);
    set16(r, 0x80, reputation);
    KIT.forEach((k, n) => set32(r, 0x83 + 4 * n, Number(f.kit[k])));
    // The ground: its own, or a copy (same city, seats, expansion and the rest) when it is shared or there is none.
    let st = c.stadium?.id ?? -1;
    if (st < 0 || c.stadium.shared) {
      const g = st >= 0 ? this.row(STADIUM, st).slice() : new Uint8Array(ROW[STADIUM]);
      if (st < 0) set32(g, 0x38, -1);
      st = this.count(STADIUM);
      set32(g, 0, st);
      this.append(STADIUM, g);
      set32(r, 0x69, st);
    }
    const g = this.row(STADIUM, st);
    g.fill(0, 4, 4 + 51);
    for (let k = 0; k < ground.length; k++) g[4 + k] = ground.charCodeAt(k);
    set32(g, 0x3c, capacity);
    set32(g, 0x40, Math.min(i32(g, 0x40), capacity));
    set32(g, 0x44, Math.max(i32(g, 0x44), capacity));
    this.touch(STADIUM);
    if (keepSquad) { this.touch(0); return { released: [], stadium: st }; }
    // A new club: whoever left the old one before has not been at this one, so put into it he is placed by hand (code review C605).
    for (const [sid, from] of this.placed) if (from === id) this.placed.set(sid, -1);
    // The old squad: released.
    const stay = c.squad.filter((sid) => keep.includes(sid)), released = c.squad.filter((sid) => !keep.includes(sid));
    for (const sid of released) {
      this.placed.delete(sid);
      if (sid >= this.count(6)) continue;
      const s = this.row(6, sid);
      if (i32(s, 0x39) === id) { set32(s, 0x39, -1); s[0x3d] = 0; }
    }
    for (let k = 0; k < SQUAD_SLOTS; k++) set32(r, SQUAD + 4 * k, k < stay.length ? stay[k] : -1);
    for (let k = 0; k < TEAM_SLOTS; k++) set32(r, TEAM + 4 * k, -1);
    if (c.squad.length) this.touch(6);
    this.touch(0);
    return { released, stadium: st };
  }

  // A made player (the squad of a made club, or Create player): a new player as add writes him, with names as ids of
  // rows the name tables have already (f.names = { first, second, common }), so no name row is added and no count
  // moves (docs/research/2026-12-06-own-club-generated-players.md, section 7). Returns his staff row.
  // A name may also be given as its text (Create player): the row of that text, its count unchanged, or a new row
  // when the tables lack it (nameId with count false).
  addMade(f) {
    const layout = this.layoutProblem();                      // before a name row is written
    if (layout) refuse(layout);
    // A full club refuses him before a name row is written (a new name would otherwise stay in the tables).
    const club = Number(f.club);
    if (club >= 0 && club < this.count(0)) {
      const c = this.row(0, club);
      let used = 0;
      for (let k = 0; k < SQUAD_SLOTS; k++) if (i32(c, SQUAD + 4 * k) >= 0) used++;
      if (used >= SQUAD_SLOTS) refuse({ key: '{club} has {count} players already: the game takes no more', vars: { club: this.clubName(club), count: SQUAD_SLOTS } });
    }
    const given = f.names ?? {}, n = {};
    for (const [k, table] of [['first', 13], ['second', 14], ['common', 15]]) {
      if (typeof given[k] === 'string') { nameBytes(given[k]); continue; }
      if (!(Number.isInteger(given[k]) && given[k] >= 0 && given[k] < this.count(table))) refuse({ key: 'no such name' });
      n[k] = given[k];
    }
    if (!(typeof given.common === 'string' ? nameBytes(given.common) : this.name(15, given.common))
      && !((typeof given.first === 'string' ? nameBytes(given.first) : this.name(13, given.first))
        && (typeof given.second === 'string' ? nameBytes(given.second) : this.name(14, given.second)))) {
      refuse({ key: 'a player needs a first name and a surname, or a common name' });
    }
    for (const [k, table] of [['first', 13], ['second', 14], ['common', 15]]) if (typeof given[k] === 'string') n[k] = this.nameId(table, given[k], { count: false });
    const id = this.add({ ...f, names: n });
    this.made.add(id);
    return id;
  }

  // Make again: takes made players out again. They must be the last rows of the staff and player tables (rows added in
  // this session, so no id moves); each leaves his club first.
  dropMade(rows) {
    const list = [...rows].sort((a, b) => b - a);
    if (list.some((r) => !this.made.has(r))) refuse({ key: 'only players made in this session can be taken out' });
    list.forEach((r, k) => { if (r !== this.count(6) - 1 - k) refuse({ key: 'only the last made players can be taken out' }); });
    for (const r of list) {
      const s = this.row(6, r);
      if (i32(s, this.link.player) !== this.count(10) - 1) refuse({ key: 'only the last made players can be taken out' });
      if (this.format === 2 && i32(s, 0x65) !== this.count(PREFS) - 1) refuse({ key: 'only the last made players can be taken out' });
      this.leaveClub(i32(s, 0x39), r);
      this.dropRows(this.format === 2 ? [6, 10, PREFS] : [6, 10]);
      this.made.delete(r);
      this.placed.delete(r);
    }
    this.touch(6);
  }

  // The files to write: each changed file rebuilt with its tables' new rows, and index.dat with the new counts and
  // offsets. { name: Uint8Array } with the names as the data set has them.
  output() {
    const out = {};
    const index = this.files.get('index.dat').bytes.slice();
    for (const file of this.changedFiles) {
      if (file === 'index.dat') continue;
      const f = this.files.get(file), tables = this.entries.filter((e) => e.file === file).sort((a, b) => a.offset - b.offset);
      const parts = [];
      let at = 0, size = 0;
      const push = (b) => { parts.push(b); size += b.length; };
      for (const e of tables) {
        if (e.offset > at) push(f.bytes.subarray(at, e.offset));          // bytes between tables stay
        const newOffset = size;
        const rows = e.count * this.rowSize(e.table);
        push(f.bytes.subarray(e.offset, e.offset + rows));
        for (const r of this.added.get(e.table) ?? []) push(r);
        at = Math.max(at, e.offset + rows);
        const dv = new DataView(index.buffer);
        dv.setInt32(e.pos + 0x37, this.count(e.table), true);
        dv.setInt32(e.pos + 0x3b, newOffset, true);
      }
      if (at < f.bytes.length) push(f.bytes.subarray(at));
      const b = new Uint8Array(size);
      let o = 0;
      for (const part of parts) { b.set(part, o); o += part.length; }
      out[f.name] = b;
    }
    out[this.files.get('index.dat').name] = index;
    return out;
  }
}

function i32(b, o) { return new DataView(b.buffer, b.byteOffset, b.byteLength).getInt32(o, true); }
function i16(b, o) { return new DataView(b.buffer, b.byteOffset, b.byteLength).getInt16(o, true); }
function u16(b, o) { return new DataView(b.buffer, b.byteOffset, b.byteLength).getUint16(o, true); }
function set32(b, o, v) { new DataView(b.buffer, b.byteOffset, b.byteLength).setInt32(o, v, true); }
function set16(b, o, v) { new DataView(b.buffer, b.byteOffset, b.byteLength).setInt16(o, v, true); }
function writeRaw(b, o, { day, year, leap }) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  dv.setInt16(o, day, true); dv.setUint16(o + 2, year, true); dv.setUint32(o + 4, leap, true);
}
