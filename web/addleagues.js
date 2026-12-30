// Add leagues to a career (docs/research/2026-12-23-add-leagues-tool.md): a saved game made with fewer leagues gets the
// parts that a load needs to play one more nation's leagues. It runs in the page and in Node; it uses no DOM.
// The saved game given is changed in memory only; the caller writes it as a new file (SaveFile.toBlob).
//
// Facts of the original, cm0102.exe 3.9.68:
// - A load builds the competitions, fixtures and competition table of every nation whose league byte (nation +0x11c)
//   is not 0 (0x669180); with no .tmp part of a competition its constructor makes the season new (0x687bef).
// - Two parts are streams of one object for each such nation in a fixed order, without a name or a length, so a new
//   nation's object must stand in its place: awards.dat (0x4135b0) and the rule bodies in discipline.dat (0x55d420).
// - The new game drops the competition history of the other nations (0x539ae0). A cup asks for its last winner at the
//   load (0x4afd80) and stops without one, so the rows come back from the database of the save.
import { CLUB_SIZE, NATION_SIZE, STAFF_SIZE, tablesOf } from './savedit.js';
import { MONTHS } from './addleaguesmonths.js';

const COMP = 107, HISTORY = 26, LEAGUES = 0x11c, SELECTED = 2, EXTRA_DIVISION = 4;
const COMP_NATION = 0x5d, CLUB_NATION = 0x53, CLUB_DIVISION = 0x57, LAST_DIVISION = 0x5b, LAST_PLACE = 0x5f, OLD_DIVISION = 0x60, STAFF_CLUB = 0x39, STAFF_HUMAN = 0x5f, STAFF_TEAM = 0x24, STAFF_PLAYER = 0x61, HUMANS = 16;
const CONTINENT = 198, DISCIPLINE_ROW = 0x1d, INDEX_ENTRY = 0x43, INDEX_COUNT = 0x37;
export const MAX_NATIONS = 15;            // the tool's own choice: careers of 15 nations were played, no limit of the engine is known
export const MIN_SQUAD = 11;
const TODAY = 3944, FIRST_DAY = 3965;     // general.dat: the date of the game and of its first day (day of the year, year)
const PEOPLE = 4003, PERSON = 79, PER_TEAM = 10;   // and at its end the count of people, 79 bytes for each, 6 and 4 for each team

const JULY = 181, AUGUST = 212, OCTOBER = 273, NOVEMBER = 304;   // the first of the month as a day of the year, from 0 (the game's dates)

// An added nation's matches are all put between today and the end of its season; with too few days a club plays twice on a
// day. The dates were measured on test saves (tools/research/merge_leagues/check_fixtures.py), the last good and the first
// bad one in the test. A season that is a calendar year is that of the career's first day (0xdd6eca, for example 0x83816f),
// not of today, so in a later year it is long over.
const CALENDAR_YEAR = ['Brazil', 'Finland', 'Japan', 'Norway', 'Russia', 'South Korea', 'Sweden'];
export function dateAgainst(name, today, first, rules = true) {
  // Its season ends in September, and its All-Star teams get their players on one day of July only (0x90a900): added after
  // it, the match comes with two empty teams and stops the game (0x90d4c1).
  if (name === 'United States') return 'the leagues of {nation} cannot be added to a career';
  if (CALENDAR_YEAR.includes(name) && (today.year !== first.year || today.day >= AUGUST)) return 'the leagues of {nation} can be added only before 1 August of the first year of a career';
  if (name === 'Republic of Ireland' && today.year >= 2003) return 'the leagues of {nation} can be added only before 2003';   // from then on a calendar year too
  if ((name === 'Argentina' || name === 'France') && today.day >= NOVEMBER) return 'the leagues of {nation} cannot be added in November and December';
  // Its third tier plays its groups from August to December, but in the forms of 2002 to 2004 and from 2010 on (season_tur_b_plan.c).
  const toSpring = rules && ((today.year >= 2002 && today.year <= 2004) || today.year >= 2010);
  if (name === 'Turkey' && today.day >= OCTOBER && !toSpring) return 'the leagues of {nation} cannot be added from October to December of this season';
  return null;
}

// Divisions that the game plays as one, [the joined one, its parts]. Their constructors join them in a season of 2001
// only (Belgium 0x4224ec, Germany 0x5db23e) and keep the old division at club +0x60. A nation's first season is in the
// year of the save's date (0x832682), so for a save of a later year the tool joins them.
const DATA_SEASON = 2001;
const JOINED = { Belgium: [107, [2, 3]], Germany: [105, [18, 19, 20, 21]] };

// The parts that addLeagues reads (SaveFile.load before it, for a saved game read from a Blob), and those of the database.
// SEASON is in the saved games of the Bosman Edition only.
const SEASON = 'bosman_season.dat';
const OPTIONS = 'bosman_rules.dat', EVERY_PLAYER = 30;            // the rule options of a career: a byte each from +8, by their number (rules_list.h)
const ENGLISH = 'eng.lng', LANGUAGE_FILES = [ENGLISH, 'fra.lng', 'ger.lng', 'ita.lng', 'esp.lng', 'dan.lng', 'hol.lng', 'nor.lng', 'por.lng', 'swe.lng'];
export const PARTS = [SEASON, OPTIONS, 'general.dat', 'index.dat', 'nation.dat', 'continent.dat', 'club.dat', 'club_comp_history.dat', 'staff.dat', 'awards.dat', 'discipline.dat', ...LANGUAGE_FILES];
export const DATABASE_PARTS = ['club.dat', 'club_comp.dat', 'club_comp_history.dat'];
export const SAME_CLUBS = 0.95;           // the share of the career's clubs that must have their name in the database (databaseFits)

// The nations of Select League(s). leagues: the divisions that the game plays (their ids in club_comp.dat, the parts
// that the game makes of the nation alone), as [id, clubs]; an id whose clubs are in other records has none.
export const NATIONS = {
  Argentina: { leagues: [[63, 20], [64, 25]] },
  Australia: { leagues: [[151, 13]] },
  Belgium: { leagues: [[0, 18], [1, 18]] },
  Brazil: { leagues: [[65, 28], [79, 28], [80, 56]] },
  Croatia: { leagues: [[138, 16], [152, 16], [153, 16]] },
  Denmark: { leagues: [[4, 12], [5, 16], [6, 16]] },
  England: { leagues: [[7, 20], [8, 24], [9, 24], [10, 24]] },
  Finland: { leagues: [[114, 12]] },
  France: { leagues: [[11, 18], [12, 20], [13, 20]] },
  Germany: { leagues: [[16, 18], [17, 18]] },
  Greece: { leagues: [[143, 16], [144, 16]] },
  Holland: { leagues: [[22, 18], [23, 18]] },
  Italy: { leagues: [[24, 18], [25, 20], [26, 18], [27, 18]] },
  Japan: { leagues: [[69, 16], [100, 12]] },
  'Northern Ireland': { leagues: [[154, 10], [155, 10]] },
  Norway: { leagues: [[315, 14], [316, 16]] },
  Poland: { leagues: [[133, 16], [134, 20]] },
  Portugal: { leagues: [[46, 18], [47, 18]] },
  'Republic of Ireland': { leagues: [[119, 12], [120, 10]] },
  Russia: { leagues: [[176, 16], [177, 18]] },
  Scotland: { leagues: [[34, 12], [35, 10], [36, 10], [37, 10]] },
  'South Korea': { leagues: [[229, 10]] },
  Spain: { leagues: [[52, 20], [53, 22]] },
  Sweden: { leagues: [[38, 14], [39, 16]] },
  Turkey: { leagues: [[174, 18], [285, 20]] },
  'United States': { leagues: [[31, 12]] },
  Wales: { leagues: [[186, 18]] },
};

// awards.dat, the 30 slots of 0x4135b0 in their order, each with the kinds of its items as its loader (vtable +0 of the
// object) reads them: Y a yearly award (0x92fe80: two ids), S one with a short list (0x417590), T a team of the year
// (0x8af520), M a monthly award (0x766e10). Read in the code and in a trace of a load with every nation. A second form
// is for the extra division (nation byte +4: 0x5788f4 England, 0x65feed Italy), a saved game of an older version
// (Norway, 0x793b40 and 0x793d94) or a database without the key award of the first (0x9cff70, 0x9cff7c, 0x9cff58).
const BRAZIL = 'TYYYTT' + 'YYYTT' + 'YYYT'.repeat(11) + 'YYY';
export const AWARD_SLOTS = [
  ['world', 'YT'], ['continent', 'SYYYYY', 'SYYYY', 'YYYYYY', 'YYYYY'], ['Europe', 'YYYY'], ['Argentina', 'TT'], ['Belgium', 'YYTYYYTYYTY'],
  ['Brazil', BRAZIL], ['Denmark', 'YTYYTYYTYY'], ['England', 'YYTMMMYTTMMMYTTMMMYTTMMMYT', 'YYTMMMYTTMMMYTTMMMYTTMMMYTTMMMYT'],
  ['Finland', 'YYYYYMMTTYMMTT', 'YYYYYMTTYTT'], ['France', 'YYYYYYTTYYYTTYYYTTYYY', 'YYYYYYTYYYTYYY'], ['Germany', 'YYYYYYTMYYTMYY'],
  ['Holland', 'YYYTYYYTYY'], ['Republic of Ireland', 'YYYMTYYYTYMTYYYTYM', 'YYYTYYYTYMTYYYTYM'],
  ['Italy', 'TTYYYYYYYYTTYYYTTYYYTTYYY', 'TTYYYYYYYYTTYYYTTYYYTTYYYTTYYYTTYYYTTYYY'], ['Japan', 'YYYYTTTT'],
  ['Norway', 'YYYYYTMMTMM', 'YYYYYTYYMMTYYMM'], ['Portugal', 'TYYYTYTYYYTY'], ['Scotland', 'YYYTMMMYTTMMMYTTMMMYTTMMMYT'], ['Spain', 'YYTYYTYY'],
  ['Sweden', 'YYYYYYYTYT'], ['United States', 'MYYYYYT'], ['Poland', 'TYYYMTYYYM'], ['Greece', 'YYTYYYTYYY'], ['Croatia', 'TYYTYYTYY'],
  ['Australia', 'TMMMYYYYY'], ['Northern Ireland', 'YTYYYYMTYYYYM'], ['Turkey', 'YYTTTT'], ['Russia', 'YTTMTTM'], ['Wales', 'TYYYYM'],
  ['South Korea', 'TMYYYYY'],
];

// discipline.dat, the rule bodies of 0x55d420 in their order. Every body has one format (the loader 0x7e78a0).
export const RULE_BODIES = ['world', 'continent', 'other', 'Argentina', 'Belgium', 'Belgium', 'Brazil', 'Brazil', 'Denmark', 'England', 'Finland', 'Finland',
  'France', 'Germany', 'Germany', 'Holland', 'Republic of Ireland', 'Italy', 'Italy', 'Japan', 'Japan', 'Norway', 'Norway', 'Portugal', 'Scotland', 'Scotland',
  'Spain', 'Spain', 'Sweden', 'Sweden', 'United States', 'Poland', 'Greece', 'Croatia', 'Australia', 'Oceania', 'Northern Ireland', 'Turkey', 'Turkey',
  'Russia', 'Wales', 'South Korea'];

// The clubs that a nation's cups and joined divisions ask for at the load, where a career can have too few of them: it
// holds the clubs with people and a few more, 7,500 of the 13,214 in the base database. [divisions (none: every club of
// the nation), clubs, true for the division of last season]. With fewer the game stops on an error, or never ends (Ireland).
export const CUPS = {
  Denmark: [[[], 92]],                                      // the Danish Cup, 0x551254
  Finland: [[[115], 10], [[116], 10]],                      // the First Division is joined from two halves, 0x593a82
  France: [[[], 222]],                                      // the French Cup, 0x5baa64
  Japan: [[[], 80]],                                        // the Emperor's Cup, 0x662510
  Poland: [[[135], 36, true]],                              // the Polish League Cup's lower clubs, 0x7c86a0
  'Republic of Ireland': [[[125], 5], [[126], 5], [[127], 5], [[124, 298], 5]],   // five of each regional league, 0x634969
  Turkey: [289, 290, 291, 292, 293].map((id) => [[id], 10]),   // the five groups of Category B, 0x90089d
};

const fail = (key, vars = {}) => Object.assign(new Error(key.replace(/\{(\w+)\}/g, (_, k) => vars[k])), { key, vars });
const dvOf = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const text = (b, o) => { let s = ''; for (let i = o; i < o + 51 && b[i]; i++) s += String.fromCharCode(b[i]); return s; };
const joined = (list) => { const out = new Uint8Array(list.reduce((a, x) => a + x.length, 0)); let o = 0; for (const x of list) { out.set(x, o); o += x.length; } return out; };
const put = (file, name, data) => { const m = file.member(name); m.data = data; m.changed = true; };

// The English name of a club or a nation in a saved game. A game in another language writes the names of its file over the records (0x5339a0), a save holds
// them so, with all ten files (C530). As the engine does (src/recomp_rt/win/season_english.c): where the record has the text of its row in the language's file, the
// name is that row of eng.lng; else the text stays, a name that the file leaves empty or that the season rules gave. The rows: a nation's id, a club's id in the database.
const LANGUAGE_ROWS = [[0, 0x4f], [1, 0xba], [2, 0x53], [3, 0x6d]];        // season_lng.c: [the count in the header, bytes a row]: clubs, continents, competitions of nations, nations
function languageRows(file, name) {
  if (!file.ready(name)) return null;
  const b = file.read(name), dv = dvOf(b), at = [];
  let end = 32;
  if (b.length < end) return null;
  for (const [k, size] of LANGUAGE_ROWS) { const count = dv.getInt32(4 * k, true); if (count < 0 || end + count * size > b.length) return null; at.push([end, size, count]); end += count * size; }
  const row = ([from, size, count]) => (i) => (i >= 0 && i < count ? text(b, from + size * i) : '');
  return { club: row(at[0]), nation: row(at[3]) };
}
const names = new WeakMap();                                 // file: { club(row, text), nation(row, text) }
function englishNames(file) {
  if (names.has(file)) return names.get(file);
  const table = file.read('nation.dat'), dv = dvOf(table), said = [], as = (kind, from, to) => (row, name) => (name && from[kind](row) === name && to[kind](row)) || name;
  for (let at = 0; at + NATION_SIZE <= table.length; at += NATION_SIZE) said.push([dv.getInt32(at, true), text(table, at + 4)]);
  // The language of the records: the file that most nations have their name from, its own or, where its row is empty, the English one. Without the second count
  // a Norwegian or a Swedish save is taken for a Danish one.
  const english = languageRows(file, ENGLISH), same = (rows) => said.filter(([row, name]) => name === (rows.nation(row) || english.nation(row))).length;
  let own = null, most = english ? same(english) : said.length;
  if (most < said.length * 0.9) for (const l of LANGUAGE_FILES.slice(1)) { const rows = languageRows(file, l), n = rows ? same(rows) : 0; if (n > most) { own = rows; most = n; } }
  const out = own ? { club: as('club', own, english), nation: as('nation', own, english) } : { club: (_, name) => name, nation: (_, name) => name };
  names.set(file, out);
  return out;
}

// The nations of the saved game's table by English name: { id, at (its row), byte (the league byte), continent }.
const NEW_NAMES = { 'Türkiye': 'Turkey' };                  // the 2026 data; the row (id 192) is the same nation
export function nationsOf(file) {
  const b = file.read('nation.dat'), dv = dvOf(b), english = englishNames(file), out = new Map();
  for (let at = 0; at + NATION_SIZE <= b.length; at += NATION_SIZE) {
    const id = dv.getInt32(at, true), name = english.nation(id, text(b, at + 4));
    out.set(NEW_NAMES[name] ?? name, { id, at, byte: b[at + LEAGUES], continent: dv.getInt32(at + 0x71, true) });
  }
  return out;
}

// ---- awards.dat ----

const SIZES = { Y: () => 8, T: () => 534, M: () => 133, S: (dv, at) => 8 + 4 + 14 * dv.getInt16(at + 8, true) + 40 };
const wrong = () => { throw fail('the awards of the saved game do not read as the game writes them'); };

// The end of the object that starts at `at` with these items: the items, then a flag and with it a list of month
// ratings (0x767b20: count, 12 a row, a byte, a word). -1 when it runs past the end.
function awardEnd(b, dv, at, kinds) {
  for (const k of kinds) { if (at + 12 > b.length) return -1; const n = SIZES[k](dv, at); if (n < 8) return -1; at += n; }
  if (at + 4 > b.length) return -1;
  const flag = dv.getInt32(at, true); at += 4;
  if (flag === 0) return at;
  if (flag !== 1 || at + 4 > b.length) return -1;
  const n = dv.getInt32(at, true);
  return n < 0 || at + 7 + 12 * n > b.length ? -1 : at + 7 + 12 * n;
}

// The two lists of year ratings after the objects (0x931390: count, 21 a row) end the part exactly.
function ratingsFit(dv, at, length) {
  for (let k = 0; k < 2; k++) {
    if (at + 4 > length) return false;
    const n = dv.getInt32(at, true);
    if (n < 0) return false;
    at += 4 + 21 * n;
  }
  return at === length;
}

// { objects: [{ slot, from, to }], end }: the objects of the slots that the save has. A slot with two forms is tried
// with each; only a reading that ends the part exactly counts.
export function readAwards(b, active) {
  const dv = dvOf(b), slots = AWARD_SLOTS.map(([name, ...forms], slot) => ({ slot, name, forms })).filter((s) => active(s.name));
  const walk = (k, at) => {
    if (k === slots.length) return ratingsFit(dv, at, b.length) ? [] : null;
    for (const f of slots[k].forms) {
      const to = awardEnd(b, dv, at, f);
      const rest = to < 0 ? null : walk(k + 1, to);
      if (rest) return [{ slot: slots[k].slot, from: at, to }, ...rest];
    }
    return null;
  };
  const objects = walk(0, 0) ?? wrong();
  return { objects, end: objects.length ? objects[objects.length - 1].to : 0 };
}

// ---- discipline.dat ----

const badBodies = () => fail('the discipline part of the saved game does not read as the game writes it');

// [{ body, from, to }]: the rule bodies after the staff rows (0x7e78a0: int n, n rows of 14, word m, m rows of 0x70).
export function readBodies(b, staff, active) {
  const dv = dvOf(b), out = [];
  let at = staff * DISCIPLINE_ROW;
  RULE_BODIES.forEach((name, body) => {
    if (!active(name)) return;
    const from = at, bad = () => { throw badBodies(); };
    if (at + 6 > b.length) bad();
    at += 4 + 14 * dv.getInt32(at, true);
    if (at < from + 4 || at + 2 > b.length) bad();
    at += 2 + 0x70 * dv.getUint16(at, true);
    if (at > b.length) bad();
    out.push({ body, from, to: at });
  });
  return out;
}

// The end of discipline.dat (the writer 0x555dd0): one more body, which no nation has, then three counted lists of 20, 8
// and 10 bytes a row, to the last byte.
function disciplineEnds(b, at) {
  const dv = dvOf(b), room = (n) => at + n <= b.length;
  if (!room(6)) return false;
  at += 4 + 14 * dv.getUint32(at, true);
  if (!room(2)) return false;
  at += 2 + 0x70 * dv.getUint16(at, true);
  for (const row of [20, 8, 10]) { if (!room(2)) return false; at += 2 + row * dv.getUint16(at, true); }
  return at === b.length;
}

// ---- What the tool takes ----

// Every part that is read has the size that the counts of index.dat give it. The game stops at the load of a save with a
// short part (0x767d3c for the past winners); the merge writes a count of its own, so it would hide the damage.
function wholeSave(file) {
  const tables = Object.values(tablesOf(file.read('index.dat')));
  const rowsOf = (name) => tables.find((t) => t.file === name)?.count ?? -1;
  const sized = (name, want) => { if (file.read(name).length !== want) throw fail('the saved game is damaged: {name} has not the size that the game gave it', { name }); };
  const people = rowsOf('staff.dat'), teams = rowsOf('club.dat') + rowsOf('nat_club.dat');
  for (const [name, row] of [['club.dat', CLUB_SIZE], ['staff.dat', STAFF_SIZE], ['nation.dat', NATION_SIZE], ['continent.dat', CONTINENT], ['club_comp_history.dat', HISTORY]]) {
    if (rowsOf(name) <= 0) throw fail('the saved game has no {name}', { name });
    sized(name, rowsOf(name) * row);
  }
  sized('general.dat', PEOPLE + 4 + PERSON * people + PER_TEAM * teams);
  const active = selection(file, nationsOf(file)), discipline = file.read('discipline.dat');
  readAwards(file.read('awards.dat'), active);
  if (!disciplineEnds(discipline, readBodies(discipline, people, active).at(-1).to)) throw badBodies();
}

function wholeDatabase(database) {
  for (const [name, row] of [['club.dat', CLUB_SIZE], ['club_comp.dat', COMP], ['club_comp_history.dat', HISTORY]])
    if (!database?.[name]?.length || database[name].length % row) throw fail('the database has no whole {name}', { name });
}

// Is this the database that the career was made from? Data sets reuse the ids for other clubs, and with the clubs of
// another one a load can stop the game (0x5dc7d4). Of the 7,500 clubs of a career of the base data, all have their name
// there, 6,722 in November 2007 and 997 in October 2024. A player renames a few, or makes one (Create club). October 2003
// and September 2005 have 7,489 and 7,426 of them: too near to tell, so the caller must know the career's data set.
const OTHER_DATABASE = 'this is not the database that the career was made from';
function databaseFits(file, fromDatabase, db) {
  const ddv = dvOf(db), names = new Map();
  for (let at = 0; at + CLUB_SIZE <= db.length; at += CLUB_SIZE) names.set(ddv.getInt32(at, true), text(db, at + 4));
  const clubs = file.read('club.dat'), english = englishNames(file), other = (id, i) => names.get(id) !== english.club(id, text(clubs, i * CLUB_SIZE + 4)), same = fromDatabase.filter((id, i) => !other(id, i)).length;
  if (same < fromDatabase.length * SAME_CLUBS) throw fail(OTHER_DATABASE);
  return fromDatabase.filter((id, i) => names.has(id) && other(id, i)).length;
}

// Which award objects and rule bodies a saved game has, by name; with `adding`, those that it has after the merge.
export function selection(file, nations, adding = new Set()) {
  const s = file.has(SEASON) ? dvOf(file.read(SEASON)) : null, on = (n) => !!nations.get(n)?.byte || adding.has(n);
  // Australia left Oceania on 1 January 2006; a game with changing rules from before keeps the body of Oceania
  // (src/recomp_rt/win/season_intl.c rt_discipline_oceania_body).
  const moved = !!s?.getInt32(12, true) && s.getInt32(8, true) < 2006 && on('Australia');
  return (name) => {
    if (['world', 'continent', 'other'].includes(name)) return true;
    if (name === 'Oceania' && moved) return true;
    if (name === 'Europe' || name === 'Oceania') {
      const home = continentId(file, name);
      return [...nations].some(([n, x]) => (x.byte || adding.has(n)) && x.continent === home);
    }
    return on(name);
  };
}

// ---- The fresh objects of a nation ----

// The months of a nation's monthly awards (0 January), the first and the last: read from the objects that the game makes
// (a new game with every nation). The constructor 0x766e10 writes one entry for each month, over the new year.
const AWARD_MONTHS = { England: [7, 4], Finland: [4, 9], Germany: [7, 4], 'Republic of Ireland': [8, 3], Norway: [3, 9], Scotland: [7, 4],
  'United States': [3, 10], Poland: [6, 4], Australia: [9, 4], 'Northern Ireland': [7, 3], Russia: [3, 10], Wales: [7, 3], 'South Korea': [2, 10] };
// The nations whose object keeps month ratings from the start (its flag is 1).
const MONTH_RATINGS = new Set(['England', 'Finland', 'Germany', 'Republic of Ireland', 'Norway', 'Scotland', 'United States', 'Australia', 'Northern Ireland', 'Wales', 'South Korea']);
const NO_DATE = [40, 0, 0xb4, 7, 1, 0, 0, 0];           // the game's "no date yet" of these items: day 40 of 1972

function freshTeam() {
  const b = new Uint8Array(534);
  b.set(NO_DATE, 0);
  for (let k = 0; k < 20; k++) b.fill(0xff, 8 + 25 * k, 28 + 25 * k);
  b.set(NO_DATE, 508); b.set(NO_DATE, 516);
  b[525] = 3; b.fill(0xff, 526, 534);
  return b;
}

function freshMonths([from, to], year) {
  const b = new Uint8Array(133), dv = dvOf(b);
  let month = from, count = 0;
  for (; count < 12; count++) {
    b.fill(0xff, 11 * count, 11 * count + 8);
    b[11 * count + 8] = month; dv.setUint16(11 * count + 9, year, true);
    if (month === to) { count++; break; }
    if (++month > 11) { month = 0; year++; }
  }
  b[132] = count;
  return b;
}

// A slot's object as a new game makes it, for the season that starts in `year`.
export function freshAwards(slot, year) {
  const [name, kinds] = AWARD_SLOTS[slot];
  const items = [...kinds].map((k) => (k === 'Y' ? new Uint8Array(8).fill(0xff) : k === 'T' ? freshTeam() : freshMonths(AWARD_MONTHS[name], year)));
  return joined([...items, MONTH_RATINGS.has(name) ? new Uint8Array([1, 0, 0, 0, 0, 0, 0, 0, 0xff, 0, 0]) : new Uint8Array(4)]);
}

// ---- The merge ----

// The database id of each club of the saved game (index.dat, the writer 0x52dad0: 8 bytes, the 22 tables, a byte and
// 0x1cc bytes, then at 0x5314cf the count of clubs and national teams and with 0x5314e0..0x531476 their database ids; a count of
// -1 for a game without the map).
const CLUB_MAP = 8 + 22 * INDEX_ENTRY + 1 + 0x1cc;
function databaseClubs(index, clubs, nationals) {
  const dv = dvOf(index);
  if (index.length < CLUB_MAP + 4 * (clubs + nationals + 2) || dv.getInt32(CLUB_MAP, true) !== clubs + nationals) throw fail('the saved game does not say which clubs of its database it holds');
  return Array.from({ length: clubs }, (_, i) => dv.getInt32(CLUB_MAP + 4 + 4 * i, true));
}

function setCount(index, name, count) {
  for (let at = 8; at + INDEX_ENTRY <= index.length; at += INDEX_ENTRY)
    if (text(index, at) === name) return dvOf(index).setInt32(at + INDEX_COUNT, count, true);
  throw fail('the saved game has no {name}', { name });
}

// What the checks and the merge read of a saved game: the nations, the players of each club, each club's database id, and
// the club rows as they stand with every nation's last season back (clubRows).
function careerOf(file, database) {
  wholeSave(file); wholeDatabase(database);
  const nations = nationsOf(file), tables = tablesOf(file.read('index.dat')), count = (id) => tables[id].count;
  const fromDatabase = databaseClubs(file.read('index.dat'), count(0), count(1));
  databaseFits(file, fromDatabase, database['club.dat']);
  const staff = file.read('staff.dat'), sdv = dvOf(staff), squad = new Uint32Array(count(0));
  for (let at = 0; at + STAFF_SIZE <= staff.length; at += STAFF_SIZE)
    if (sdv.getInt32(at + STAFF_PLAYER, true) >= 0) { const c = sdv.getInt32(at + STAFF_CLUB, true); if (c >= 0 && c < squad.length) squad[c]++; }
  const all = [...nations.values()].filter((n) => !n.byte).map((n) => n.id);
  return { nations, count, fromDatabase, squad, ...calendarOf(file), clubs: clubRows(file, all, database, fromDatabase) };
}

// Is the career one with the rule option load_all_players? Everyone is in it already, so the clubs that the game founds have no squad to bring (Australia, 2005).
export const everyPlayer = (file) => file.has(OPTIONS) && file.read(OPTIONS)[8 + EVERY_PLAYER] > 0;

export const calendarOf = (file) => {
  const general = dvOf(file.read('general.dat')), date = (at) => ({ day: general.getInt16(at, true), year: general.getInt16(at + 2, true) });
  const bosman = file.has(SEASON) ? dvOf(file.read(SEASON)) : null;
  return { today: date(TODAY), first: date(FIRST_DAY), season: { start: bosman?.getInt32(8, true) ?? DATA_SEASON, rules: !!bosman?.getInt32(12, true) } };
};

// The reasons that the saved game alone gives, before a second game is made for these nations: an Error with key and vars, or null.
// The people of a second game go in before the last 16 rows of staff.dat, the human managers' (0x7654a7; +0x5f is not 0 for one
// in use), and what the game keeps of a manager by its row was moved and tested for one manager with a club.
const FIXED_RULES = ['France', 'Holland'];                   // the ones that were built and played in such careers
// measuring: only for the runs that make the table of months (tools/research/merge_leagues/months.py); the page never sets it.
export function careerAgainst(file, names, { measuring = false } = {}) {
  const staff = file.read('staff.dat'), dv = dvOf(staff), managers = [];
  for (let k = 1; k <= HUMANS; k++) { const at = staff.length - k * STAFF_SIZE; if (at >= 0 && staff[at + STAFF_HUMAN]) managers.push([dv.getInt32(at + STAFF_CLUB, true), dv.getInt32(at + STAFF_TEAM, true)]); }
  if (managers.length !== 1) return fail('leagues can be added only to a career with one manager, and this one has {count}', { count: managers.length });
  if (managers[0][1] >= 0) return fail('leagues cannot be added while the manager of the career has a national team');
  if (managers[0][0] < 0) return fail('leagues can be added only while the manager of the career has a club');
  const nations = nationsOf(file), { today, first, season } = calendarOf(file), now = [...nations.values()].filter((n) => n.byte).length;
  const start = season.start !== DATA_SEASON ? season.start : first.year;
  if (!season.rules && start !== DATA_SEASON) return fail('leagues can be added to a career without changing rules only when it starts in 2001, and this one starts in {year}', { year: start });
  for (const nation of names) {
    if (!NATIONS[nation] || !nations.has(nation)) return fail('the saved game has no leagues of {nation}', { nation });
    if (nations.get(nation).byte) return fail('the leagues of {nation} are in this career already', { nation });
    const date = dateAgainst(nation, today, first, season.rules);
    if (date) return fail(date, { nation });
    if (!season.rules && !FIXED_RULES.includes(nation)) return fail('in a career without changing rules, only the leagues of France and Holland can be added so far');
    const untried = !measuring && monthAgainst(nation, today, season.rules);
    if (untried) return untried;
  }
  return now + names.length > MAX_NATIONS ? fail('a career can have {max} nations at most, and this one has {count}', { max: MAX_NATIONS, count: now }) : null;
}

// The months in which a nation was added to test careers and nothing was wrong: the engine's log, the clubs of each division and
// the matches as in a new game of that season (addleaguesmonths.js, made from the runs). Every other month is refused before
// the minutes of work, whether it failed or nobody has tried it.
const MONTHS_FIXED = { France: { 2003: '........+...' }, Holland: { 2003: '........+...' } };           // the same without changing rules
export function monthAgainst(nation, { day, year }, rules, table = rules ? MONTHS : MONTHS_FIXED) {
  const date = new Date(Date.UTC(year, 0, 1 + day));
  return table[nation]?.[year]?.[date.getUTCMonth()] === '+' ? null
    : fail('the leagues of {nation} cannot be added in {month} yet', { nation, month: date.toLocaleString('en', { month: 'long', year: 'numeric', timeZone: 'UTC' }) });
}

// The first month from this day on in which the nation can be added, { month (0 January), year }, or null: none that was measured.
export function openMonth(nation, { day, year }, table = MONTHS) {
  const now = new Date(Date.UTC(year, 0, 1 + day)).getUTCMonth();
  for (let k = now; k < now + 24; k++) if (table[nation]?.[year + Math.floor(k / 12)]?.[k % 12] === '+') return { month: k % 12, year: year + Math.floor(k / 12) };
  return null;
}

// Was the career made from another data set than this database? An Error with key and vars, or null. Careers of the original's own data have no club of it under
// another name, also ten seasons on; the Library's databases of October 2003 and September 2005 have 4 and 25 of 2,090 (review C458). One may differ: a name
// changed with another program.
export function dataSetAgainst(file, database) {
  try {
    const tables = tablesOf(file.read('index.dat')), ids = databaseClubs(file.read('index.dat'), tables[0].count, tables[1].count);
    return databaseFits(file, ids, database['club.dat']) > 1 ? fail(OTHER_DATABASE) : null;
  } catch (e) { if (e.key) return e; throw e; }
}

// Why this nation cannot join this career (an Error with key and vars), or null.
function reasonAgainst({ nations, squad, clubs, today, first, season, source }, name) {
  const own = nations.get(name), vars = { nation: name };
  if (!NATIONS[name] || !own) return fail('the saved game has no leagues of {nation}', vars);
  if (own.byte) return fail('the leagues of {nation} are in this career already', vars);
  // The clubs and league sizes of a later season are made at a new game, for the nations it is started with.
  // A save of another program has no bosman_season.dat, so the first day counts too.
  const start = season.start !== DATA_SEASON ? season.start : first.year;
  // source: a new game that the nation's clubs and people come from, { year: its start, sizes: Map(division: clubs), full: Map(division: clubs with a squad) }. A load
  // makes an added nation in the season of the year of the save's date (0x832682), so a source of that year has its clubs and
  // league sizes. The dates hold for it all the same.
  const sameSeason = source?.year === today.year;
  if (!sameSeason && start !== DATA_SEASON) return fail('leagues can be added only to a career that starts in 2001, and this one starts in {year}', { ...vars, year: start });
  if (!sameSeason && season.rules && (today.year > first.year + 1 || (today.year === first.year + 1 && today.day >= JULY)))
    return fail('leagues can be added to a career with changing rules only in its first season', vars);
  const date = dateAgainst(name, today, first, season.rules);
  if (date) return fail(date, vars);
  const dv = dvOf(clubs), rows = [];
  for (let at = 0; at + CLUB_SIZE <= clubs.length; at += CLUB_SIZE)
    rows.push({ id: at / CLUB_SIZE, nation: dv.getInt32(at + CLUB_NATION, true), now: dv.getInt32(at + CLUB_DIVISION, true), last: dv.getInt32(at + LAST_DIVISION, true) });
  const ofNation = rows.filter((c) => c.nation === own.id);
  let short = false;
  for (const [league, clubsOf] of NATIONS[name].leagues) {
    const here = rows.filter((c) => c.now === league), full = here.filter((c) => squad[c.id] >= MIN_SQUAD).length;
    // A few small clubs without a squad are in the database itself; a career without the nation's people has nearly none.
    // With a source, a league has the squads that it has there: Denmark's third tier in 2008/09 has 10 for 17 clubs.
    const there = sameSeason && season.rules && source.full ? source.full.get(league) ?? 0 : undefined;
    if (full < (there ?? here.length) * 0.75 || (!full && there !== 0)) return fail('this career has no players for the leagues of {nation}', vars);
    if (here.length < (sameSeason && season.rules ? source.sizes.get(league) ?? 0 : clubsOf)) short = true;
  }
  if (!sameSeason || !season.rules) for (const [divisions, need, last] of CUPS[name] ?? [])
    if (ofNation.filter((c) => !divisions.length || divisions.includes(last ? c.last : c.now)).length < need) short = true;
  return short ? fail('this career does not hold all the clubs that the leagues of {nation} need', vars) : null;
}

// For the choice on the page: every nation of NATIONS, with null (it can be added) or the reason why not.
export function nationsToAdd(file, database) {
  const career = careerOf(file, database);
  return new Map(Object.keys(NATIONS).map((name) => [name, reasonAgainst(career, name)]));
}

// Adds these nations' leagues to the saved game (a SaveFile whose PARTS are loaded). database: the bytes of the
// DATABASE_PARTS that the career was made from; the caller must know the data set, databaseFits refuses only one far off.
// Returns what was done.
export function addLeagues(file, names, database, { source = null, measuring = false } = {}) {
  const career = { ...careerOf(file, database), source }, { nations, count, fromDatabase } = career, adding = new Set(names);
  const season = career.today.year, firstSeason = source?.year ?? career.first.year;
  const no = source && careerAgainst(file, names, { measuring });
  if (no) throw no;
  for (const name of adding) { const reason = reasonAgainst(career, name); if (reason) throw reason; }
  const selectedNow = [...nations.values()].filter((n) => n.byte).length;
  if (selectedNow + adding.size > MAX_NATIONS) throw fail('a career can have {max} nations at most, and this one has {count}', { max: MAX_NATIONS, count: selectedNow });
  const before = selection(file, nations), after = selection(file, nations, adding);

  const awards = file.read('awards.dat'), read = readAwards(awards, before);
  const objects = AWARD_SLOTS.map(([name], slot) => {
    const had = read.objects.find((o) => o.slot === slot);
    return had ? awards.subarray(had.from, had.to) : after(name) ? freshAwards(slot, season) : new Uint8Array(0);
  });
  const newAwards = joined([...objects, awards.subarray(read.end)]);

  const discipline = file.read('discipline.dat'), bodies = readBodies(discipline, count(6), before);
  const start = count(6) * DISCIPLINE_ROW, end = bodies.length ? bodies[bodies.length - 1].to : start;
  const newDiscipline = joined([discipline.subarray(0, start), ...RULE_BODIES.map((name, body) => {
    const had = bodies.find((x) => x.body === body);
    return had ? discipline.subarray(had.from, had.to) : new Uint8Array(after(name) ? 6 : 0);   // no bans yet: n 0, m 0
  }), discipline.subarray(end)]);

  const ids = names.map((n) => nations.get(n).id);
  const history = historyRows(file, ids, database, fromDatabase, firstSeason);
  const clubs = clubRows(file, ids, database, fromDatabase);
  if (season !== DATA_SEASON) for (const name of adding) if (JOINED[name]) joinDivisions(clubs, ...JOINED[name]);

  // Every part is made: change the saved game.
  put(file, 'club.dat', clubs);
  put(file, 'awards.dat', newAwards);
  put(file, 'discipline.dat', newDiscipline);
  put(file, 'club_comp_history.dat', history.data);
  setCount(file.read('index.dat'), 'club_comp_history.dat', history.data.length / HISTORY); file.changed('index.dat');
  for (const name of names) file.read('nation.dat')[nations.get(name).at + LEAGUES] = SELECTED;
  file.changed('nation.dat');
  return { nations: [...names], history: history.added, left: history.left };
}

// The clubs of these nations as a new game with the nation has them. A new game clears the division and the place of last
// season (+0x5b, +0x5f) of the other nations' clubs, and the cups and leagues ask for them at the load (0x5dc750: the
// German League Cup looks for the first 6): they come back from the database, for a division of the club's own nation.
// The divisions that the game joins or cuts for 2001 (Belgium's third, Greece's 14 clubs) are the constructors' work
// (0x4224ec: with the season 2001 they move the clubs), so the division stays as it is.
function clubRows(file, nationIds, database, fromDatabase) {
  const out = new Uint8Array(file.read('club.dat')), dv = dvOf(out), db = database['club.dat'], ddv = dvOf(db);
  const comps = database['club_comp.dat'], cdv = dvOf(comps), home = new Map(), rowOf = new Map();
  for (let at = 0; at + COMP <= comps.length; at += COMP) home.set(cdv.getInt32(at, true), cdv.getInt32(at + COMP_NATION, true));
  for (let at = 0; at + CLUB_SIZE <= db.length; at += CLUB_SIZE) rowOf.set(ddv.getInt32(at, true), at);
  fromDatabase.forEach((id, i) => {
    const at = i * CLUB_SIZE, nation = dv.getInt32(at + CLUB_NATION, true), row = rowOf.get(id);
    if (!nationIds.includes(nation) || row === undefined) return;
    const last = ddv.getInt32(row + LAST_DIVISION, true);
    if (home.get(last) === nation) { dv.setInt32(at + LAST_DIVISION, last, true); out[at + LAST_PLACE] = db[row + LAST_PLACE]; }
  });
  return out;
}

function joinDivisions(clubs, joinedOne, parts) {
  const dv = dvOf(clubs);
  for (let at = 0; at + CLUB_SIZE <= clubs.length; at += CLUB_SIZE) {
    const now = dv.getInt32(at + CLUB_DIVISION, true);
    if (parts.includes(now)) { dv.setInt32(at + OLD_DIVISION, now, true); dv.setInt32(at + CLUB_DIVISION, joinedOne, true); }
  }
}

function continentId(file, name) {
  const b = file.read('continent.dat'), dv = dvOf(b);
  for (let at = 0; at + CONTINENT <= b.length; at += CONTINENT) if (text(b, at + 4) === name) return dv.getInt32(at, true);
  return null;
}

// The rows of past winners of a game, as a copy: a game that was made new puts the last ones of the clubs' list into the
// national teams' file (0x539ae0 leaves the count at 0xae2384 as it was). Both are one table in memory.
export const pastWinners = (file) => joined(['club_comp_history.dat', 'nation_comp_history.dat'].map((n) => file.read(n)));

// The saved game's history rows and the database's for these nations' competitions, up to the year that the career
// started in, the
// clubs in the saved game's ids. A row whose winner is not in the saved game is left out. The free rows of the table
// (no competition, 0x4afce0 fills them from the first after the last row in use) stay at its end.
function historyRows(file, nationIds, database, clubs, year) {
  const rows = (b) => Array.from({ length: Math.floor(b.length / HISTORY) }, (_, i) => b.subarray(i * HISTORY, (i + 1) * HISTORY));
  const comps = database['club_comp.dat'], cdv = dvOf(comps), ours = new Set();
  for (let at = 0; at + COMP <= comps.length; at += COMP) if (nationIds.includes(cdv.getInt32(at + COMP_NATION, true))) ours.add(cdv.getInt32(at, true));
  const compOf = (r) => dvOf(r).getInt32(4, true), yearOf = (r) => dvOf(r).getUint16(8, true);
  const own = rows(file.read('club_comp_history.dat')), used = own.filter((r) => compOf(r) >= 0 && yearOf(r) > 0), free = own.filter((r) => !used.includes(r));
  const has = new Set(used.map((r) => `${compOf(r)} ${yearOf(r)}`)), here = new Map(clubs.map((id, i) => [id, i]));
  const added = [];
  let left = 0;
  for (const row of rows(database['club_comp_history.dat'])) {
    if (!ours.has(compOf(row)) || yearOf(row) > year || has.has(`${compOf(row)} ${yearOf(row)}`)) continue;
    const r = new Uint8Array(row), dv = dvOf(r);          // a copy, also of a Buffer (its slice is a view)
    for (let k = 10; k < HISTORY; k += 4) { const c = dv.getInt32(k, true); if (c >= 0) dv.setInt32(k, here.get(c) ?? -1, true); }
    if (dv.getInt32(10, true) < 0) { left++; continue; }
    added.push(r);
  }
  const all = [...used, ...added].sort((a, b) => compOf(a) - compOf(b) || yearOf(b) - yearOf(a));
  return { data: joined([...all, ...free]), added: added.length, left };
}
