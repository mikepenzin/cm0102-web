// A human manager's career in a saved game, season by season (docs/research/2026-12-03-season-review-in-save.md, the
// layouts and the original's functions; docs/superpowers/specs/2026-12-03-season-review-design.md). Read only. The
// Season review (review.js) shows one finished season of it; Achievements will read it too. Page and server alike: no
// i18n import (its errors carry key and vars, as savedit.js).
//
// A season is the game's (key_nation_get_club_season_year 0x669950): season Y runs from day 170 of Y (about 20 June)
// to day 169 of Y + 1. Its sources:
// - the manager's clubs and finishes: his staff history (`staff history.tmp`, kind-10 entries of
//   add_league_finish_records 0x86a070), through the index of `staff records.dat`;
// - the final table: every club's row of `club league history.tmp` (Club_History::record_comp_season 0x442e80) of that
//   league and season, through the index of `club history.dat`;
// - the results: the fixtures (`fixtures_<year>.tmp`: +0x43 and +0x44 the goals, -1 not played);
// - a league with two tables a season (Argentina: August to December, then February to May; seen in saves of the game's
//   own engine, not read from its code): the clubs' rows of both name the season's first year, the first half's first, and
//   a title of either half is a row of the year after. Each half is a season of its own here (half: 1 or 2);
// - trophies and finals lost: `club_comp_history.dat`, each row put in the season of the edition it names (trophies
//   below: a league title in May and a Club World Cup in December fall in different seasons);
// - the players: `player stats history.tmp` (PlayerStats::archive_player_stats 0x7c5fe0), the League records;
// - the signings and sales: the same lists, whose node at a club holds the fee of the move that ended his time there.
import { SaveGame } from './savedit.js';
import { BREAK, SEASON_DAY, calendarSeason, ordinal, seasonOf, titlesOf } from './seasonrules.js';
export { seasonOf };

const STAFF = 110, NAME = 60, COMP = 0x6b, HIST = 0x1a, FIXTURE = 0x4f, NONPLAYER = 0x44, MANAGER_RECORD = 0xd2;
const LEAGUE_NODE = 0x19, STATS_NODE = 0x2f, STAFF_NODE = 0x39, STATS_ENTRY = 0x27, STATS_RECORD = 0x20;
const HUMANS = 16;                       // the last 16 staff rows are the human places (0x86fc70, 0x600a50)
const GAME_DATE = 0xf85;                 // general.dat: the game's date (save_game_data 0x82e430)
const LEAGUE = 2;                        // the League category of the player stats (0x7c3920)
const FINISH = 10;                       // staff history: a league finish (0x86a070)
const JOB = 150;                         // staff history: a job taken (dword at 0x0d: 1) or left (0x869aa0)
const CLOSING = 90;                      // day of the year: a job held from here to the season's end makes its table the manager's (unwritten)
const TABLED = ['Croatia', 'Poland'];     // the nations with seasons whose finish is not (or not rightly) written (unwritten)
export const MIN_GAMES = 10;             // a player of the season played this many league games at least

// The members the career reads, besides those SaveGame reads itself.
export const CAREER_MEMBERS = ['general.dat', 'nonplayer.dat', 'staff records.dat', 'staff history.tmp', 'club history.dat',
  'club league history.tmp', 'club_comp.dat', 'nation_comp.dat', 'club_comp_history.dat', 'player stats.dat', 'player stats history.tmp'];

const fail = ({ key, vars }) => Object.assign(new Error(vars ? key.replace(/\{(\w+)\}/g, (_, k) => vars[k]) : key), { key, vars });
const latin1 = (b, o, n) => { let s = ''; for (let i = 0; i < n && b[o + i]; i++) s += String.fromCharCode(b[o + i]); return s; };
const dvOf = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const at = (year, day) => year * 1000 + day;            // a date as one number, for comparisons
// The dates of a season, from its league's finish: a finish in the first half of the year (May, June) ends a season
// that runs from day 170 to day 169 (2006: 20 June 2006 to 19 June 2007); a later finish (a calendar-year league: the
// Allsvenskan in November) ends a season of that calendar year. { from, to }: from inclusive, to exclusive.
const windowOf = (year, day) => (day < SEASON_DAY ? { from: at(year - 1, SEASON_DAY), to: at(year, SEASON_DAY) }
  : { from: at(year, 0), to: at(year + 1, 0) });
// The same of a half: its own part of the season.
const halfWindow = (y, half) => (half === 1 ? { from: at(y, SEASON_DAY), to: at(y + 1, 0) } : { from: at(y + 1, 0), to: at(y + 1, SEASON_DAY) });
const OWN_GOALS = 3;                     // league goals of a season that no player need have: the opponents' own goals
export const seasonText = (y) => `${y}/${String((y + 1) % 100).padStart(2, '0')}`;

// The files of one kind in a save: each its own member ("fixtures_2007.tmp"), or one merged member of 0.6.2 and later
// ("fixtures_#.tmp.parts": b"BEPARTS1", u32 count, then for each file u32 name length, the name, u32 size, the bytes;
// src/recomp_rt/win/save_parts.c). [{ name, b }].
export function partsOf(file, prefix) {
  const out = [], re = new RegExp(`^${prefix}_\\d+\\.tmp$`, 'i');
  for (const m of file.members) {
    if (re.test(m.name)) out.push({ name: m.name, b: file.read(m.name) });
    else if (m.name.toLowerCase() === `${prefix.toLowerCase()}_#.tmp.parts`) {
      const b = file.read(m.name), dv = dvOf(b);
      if (latin1(b, 0, 8) !== 'BEPARTS1') continue;
      let o = 12;
      for (let k = dv.getUint32(8, true); k > 0 && o + 4 <= b.length; k--) {
        const n = dv.getUint32(o, true), name = latin1(b, o + 4, n), size = dv.getUint32(o + 4 + n, true);
        out.push({ name, b: b.subarray(o + 8 + n, o + 8 + n + size) });
        o += 8 + n + size;
      }
    }
  }
  return out;
}

// What seasons() reads, and what a review needs besides.
const SEASON_MEMBERS = ['general.dat', 'nonplayer.dat', 'staff records.dat', 'staff history.tmp'];
const LEAGUE_ROWS = ['club history.dat', 'club league history.tmp'];
const NEEDED = ['staff records.dat', 'staff history.tmp', 'club history.dat', 'club league history.tmp', 'club_comp_history.dat',
  'player stats.dat', 'player stats history.tmp', 'nonplayer.dat'];

// Whether a save has a finished season to review (the Saved games button is dimmed otherwise): its header, the tables
// SaveGame reads and the staff history, a few MB of a save of 690 MB. False for a file that is no saved game.
export async function hasSeasonReview(blob) {
  try {
    const light = await openSeasons(blob);
    if (!light.game.file.has('club league history.tmp')) return false;     // the first winter: no table yet, nothing to review
    if (light.hasReview() || !light.maybeUnwritten()) return light.hasReview();
    await light.game.file.load([...LEAGUE_ROWS, 'club_comp.dat']);        // a season whose finish the game never wrote (C266)
    return new Career(light.game, { light: true }).hasReview();
  } catch { return false; }
}
// A save's managers and their seasons only (light: managers() and seasons(), no review): the year ledger (yearbook.js)
// reads this to see whether a save has a season it has not seen, before it opens the whole career. marks: the clubs'
// league rows too, which mark() needs.
export async function openSeasons(blob, { marks = false } = {}) {
  const game = await SaveGame.open(blob);
  await game.file.load([...SEASON_MEMBERS, ...(marks ? [...LEAGUE_ROWS, 'club_comp.dat'] : [])].filter((n) => game.file.has(n)));
  return new Career(game, { light: true });
}

// A save opened for its career: the SaveGame and the career's members read. blob: the file.
export async function openCareer(blob) {
  const game = await SaveGame.open(blob);
  await game.file.load([...CAREER_MEMBERS, ...game.file.members.map((m) => m.name).filter((n) => /^fixtures_/i.test(n))]);
  return new Career(game);
}

export class Career {
  // light: only the manager's seasons are read (hasSeasonReview), not the tables, results and players.
  constructor(game, { light = false } = {}) {
    this.game = game;
    this.light = light;
    const f = game.file;
    for (const n of light ? SEASON_MEMBERS.slice(1) : NEEDED) if (!f.ready(n)) throw fail({ key: 'the saved game has no {name}', vars: { name: n } });
    this.comps = new Map();
    this.tabled = new Map();                         // the leagues and cups of the nations of TABLED, by id: the nation's name
    const tabled = new Map([...game.nations].filter(([, name]) => TABLED.includes(name)));
    for (const n of ['club_comp.dat', 'nation_comp.dat']) {
      if (!f.ready(n)) continue;
      const b = f.read(n), dv = dvOf(b);
      for (let o = 0; o + COMP <= b.length; o += COMP) { const name = latin1(b, o + 4, 51); if (name) this.comps.set(dv.getInt32(o, true), name);
        if (n === 'club_comp.dat' && tabled.has(dv.getInt32(o + 0x5d, true))) this.tabled.set(dv.getInt32(o, true), tabled.get(dv.getInt32(o + 0x5d, true))); }
    }
    this.date = (() => {
      if (!f.ready('general.dat')) return null;
      const b = f.read('general.dat');
      if (b.length < GAME_DATE + 4) return null;
      const dv = dvOf(b), day = dv.getInt16(GAME_DATE, true), year = dv.getInt16(GAME_DATE + 2, true);
      return day >= 0 && day < 366 && year > 1900 ? { year, day } : null;
    })();
    this._fixtures = null;
    this._runs = new Map();
    this._tables = new Map();
    this._firstYear = null;
    this._stats = null;
    this._people = new Map();
  }

  staffName(row) {
    const g = this.game, s = g.staff, o = row * STAFF;
    const id = (k) => s.dv.getInt32(o + k, true), at = (list, k) => (k >= 0 && k < list.length ? list[k] : '');
    return at(g.commonNames, id(0x0c)) || `${at(g.firstNames, id(0x04))} ${at(g.secondNames, id(0x08))}`.trim();
  }

  clubName(id) { return this.game.clubs.get(id) ?? ''; }
  compName(id) { return this.comps.get(id) ?? ''; }

  // The human managers with a name: [{ id (staff row), name, club (id, -1 none), clubName }].
  managers() {
    const s = this.game.staff, out = [];
    for (let row = Math.max(0, s.count - HUMANS); row < s.count; row++) {
      const name = this.staffName(row);
      if (!name) continue;
      const club = s.dv.getInt32(row * STAFF + 0x39, true);
      out.push({ id: row, name, club, clubName: club >= 0 ? this.clubName(club) : '' });
    }
    return out;
  }

  // The manager in a place of the game (savepieces.js: 0 is the last staff row), as managers() names them: the staff row.
  managerAt(place) { return this.game.staff.count - 1 - place; }

  // The manager's finished league seasons, newest first: [{ year, club, clubName, comp, compName, pos (from 1) }],
  // from his staff history's league finishes; then the running season (running: true) when he has a club now. Two leagues
  // finished in one season at two clubs (a November league, then one that ends in May) are two seasons of that year; for
  // one club a season counts once, its first finish; but both halves of a league with two tables a season count (half: 1
  // or 2, endDay: the day it ended, and second: true for a second half whose first is in the list too).
  seasons(manager) {
    const f = this.game.file, idx = f.read('staff records.dat'), hist = f.read('staff history.tmp');
    const np = Math.floor(f.read('nonplayer.dat').length / NONPLAYER);
    const node = (np + HUMANS) * MANAGER_RECORD + manager * 8, dv = dvOf(hist), out = [], days = new Map(), jobs = [];
    if (node + 8 <= idx.length) {
      const iv = dvOf(idx);
      let o = iv.getInt32(node, true);
      const last = iv.getInt32(node + 4, true);
      for (let guard = 0; o >= 0 && o + STAFF_NODE <= hist.length && guard < 100000; guard++) {
        if (hist[o + 0x0c] === FINISH) {
          const day = dv.getInt16(o, true), year = dv.getInt16(o + 2, true), club = dv.getInt32(o + 8, true), comp = dv.getInt32(o + 0x0d, true);
          // Written when the league ends: May 2007 is season 2006, a calendar-year league's November 2007 is 2007.
          out.push({ year: seasonOf(year, day), club, clubName: this.clubName(club), comp,
            compName: this.compName(comp), pos: dv.getInt32(o + 0x15, true), endYear: year, ...windowOf(year, day) });
          days.set(out.at(-1), day);
        } else if (hist[o + 0x0c] === JOB) jobs.push({ at: at(dv.getInt16(o + 2, true), dv.getInt16(o, true)), club: dv.getInt32(o + 8, true), taken: dv.getInt32(o + 0x0d, true) === 1 });
        if (o === last) break;
        o = dv.getInt32(o + 0x35, true);
      }
    }
    const more = this.unwritten(jobs, out);
    if (more.length) {
      for (const x of more) {
        days.set(x, SEASON_DAY - 1);
        const autumn = out.findIndex((w) => w.comp === x.comp && w.year === x.year && w.club === x.club);
        if (autumn >= 0) [x.autumn] = out.splice(autumn, 1);             // Poland: in place of the autumn's
        if (x.autumn && x.autumn.pos !== x.pos) x.wasPos = x.autumn.pos;
      }
      out.push(...more);
      out.sort((a, b) => at(a.endYear, days.get(a)) - at(b.endYear, days.get(b)));
    }
    const seen = new Set(), finished = [];
    if (this.hasTables) this.readTables(out.flatMap((x) => [[x.comp, x.year - 1], [x.comp, x.year]]));
    for (const x of out) {
      const half = this.hasTables ? this.halfOf(x) : 0, once = `${x.year}/${x.club}`, second = half === 2 && seen.has(once);
      const key = second ? `${once}/2` : once;
      if (seen.has(key)) continue;
      seen.add(key);
      // A second half alone (the manager came in the winter) has wasPos: the club's place in the first, which this file gave
      // the season before it knew halves.
      const wasPos = half === 2 && !second ? this.leagueRow(x.club, x.comp, x.year)?.pos ?? 0 : 0;
      finished.push(half ? { ...x, ...halfWindow(x.year, half), half, endDay: days.get(x), ...(second ? { second } : {}), ...(wasPos ? { wasPos } : {}) } : x);
    }
    if (!this.light) this.toLastMatch(finished);
    // Of one year the first finished comes last, so the last of the list stays the career's first season.
    finished.reverse().sort((a, b) => b.year - a.year);
    const now = this.managers().find((m) => m.id === manager);
    if (this.date && now?.club >= 0) {
      const y = seasonOf(this.date.year, this.date.day);
      if (!finished.some((x) => x.year === y)) finished.unshift({ year: y, club: now.club, clubName: now.clubName, running: true,
        ...windowOf(y + 1, 0) });
    }
    return finished;
  }

  // Brazil's national league can end on 1 January (review C278): the season goes on to its last match, and the club's next one
  // starts then. list: finished seasons.
  toLastMatch(list) {
    for (const s of list) {
      // No table: the league isn't over, or it is Argentina's first half.
      const last = s.half || s.endYear !== s.year || !this.leagueRowOf(s) ? null : this.leagueGames(s).at(-1);
      if (!last || last.at < s.to) continue;
      for (const n of list) if (n !== s && n.club === s.club && n.from >= s.to && n.from <= last.at) n.from = last.at + 1;
      s.to = last.at + 1;
    }
  }
  // The club's league matches of a season of a calendar year, by date.
  leagueGames(s) { return calendarSeason(this.fixtures().filter((m) => m.comp === s.comp && (m.home === s.club || m.away === s.club)), s.year); }

  // The year on the title of a season of a calendar year, and whether another season's title has it too (seasonrules.js
  // titlesOf): { year, shared }; null for any other season, and when it can't be told.
  titleYear(s) {
    if (s.half || s.endYear !== s.year || !this.hasTables || s.year <= this._firstYear) return null;
    const b = this.game.file.read('club_comp_history.dat'), dv = dvOf(b), rows = [];
    for (let o = 0; o + HIST <= b.length; o += HIST) if (dv.getInt32(o + 4, true) === s.comp) rows.push({ year: dv.getUint16(o + 8, true) });
    const t = titlesOf(this._tableYears.get(s.comp) ?? [], rows, this._firstYear)?.get(s.year);
    return t ? { year: t.rows[0].year, shared: t.shared } : null;
  }

  // The seasons whose finish the game never wrote (review C266; the same rule as savepieces.js unwritten). League::
  // check_complete (0x689ad0) writes the managers' finishes (0x86a070) only with the league's flag +0xe6 at 0; Croatia's three
  // leagues begin a season with 1 (0x51497e, 0x515e80, 0x516f9e) and put it back only when no two neighbours of the table are
  // level on points (0x514da8, 0x516238, 0x517358). The final table is there: the season is the manager's when he had taken the
  // job before CLOSING and no job of his changed from then to the season's end. jobs: [{ at, club, taken }]; known: the
  // finishes written. Any doubt: no season of the table.
  // Poland's first division (0x7c9450, 0x7c9b60) plays two groups to November and two more to May, and its finishes are
  // written after the first two (only a table's own rounds are asked, 0x689b3d, and the last groups are too small, 0x689b78):
  // the place in the autumn's group. The table's season takes its place (autumn: the one written, wasPos: its place).
  unwritten(jobs, known) {
    if (!this.tabled.size || !this.hasTables || !this.date) return [];
    const now = at(this.date.year, this.date.day), out = [], rows = new Map(jobs.filter((j) => j.club >= 0).map((j) => [j.club, this.leagueYears(j.club)]).filter(([, l]) => l.length));
    const mine = jobs.filter((j) => rows.has(j.club)).sort((a, b) => a.at - b.at);           // a national team has no table
    for (const [club, list] of rows) {
      for (const { comp, year, pos } of list) {
        const from = at(year + 1, CLOSING), to = at(year + 1, SEASON_DAY), job = mine.filter((j) => j.at < from).at(-1);
        if (!this.tabled.has(comp) || now < to || !job?.taken || job.club !== club || mine.some((j) => j.at >= from && j.at < to)) continue;
        if (list.filter((x) => x.year === year).length > 1 || known.some((x) => x.year === year && x.endYear === year + 1)) continue;
        out.push({ year, club, clubName: this.clubName(club), comp, compName: this.compName(comp), pos, endYear: year + 1, ...windowOf(year + 1, SEASON_DAY - 1), unwritten: true });
      }
    }
    return out;
  }

  // Whether a save without a finished season could have one that unwritten() finds, before the clubs' rows are read.
  maybeUnwritten() { return !this.hasTables && [...this.game.nations.values()].some((n) => TABLED.includes(n)); }

  // The final tables a club stands in: [{ comp, year, pos }].
  leagueYears(club) {
    const f = this.game.file, idx = f.read('club history.dat'), hist = f.read('club league history.tmp'), iv = dvOf(idx), hv = dvOf(hist), out = [];
    if (4 + club * 16 + 8 > idx.length) return out;
    let o = iv.getInt32(4 + club * 16, true);
    const last = iv.getInt32(8 + club * 16, true);
    for (let guard = 0; o >= 0 && o + LEAGUE_NODE <= hist.length && guard < 1000; guard++) {
      out.push({ comp: hv.getInt32(o, true), year: hv.getInt16(o + 4, true), pos: hv.getInt8(o + 6) + 1 });
      if (o === last) break;
      o = hv.getInt32(o + 0x15, true);
    }
    return out;
  }

  // Every first-team match of the save: [{ comp, home, away, hg, ag, year, day, season }] (played ones only).
  fixtures() {
    if (this._fixtures) return this._fixtures;
    const out = [];
    for (const { b } of partsOf(this.game.file, 'fixtures')) {
      if (b.length < 4) continue;
      const dv = dvOf(b), count = dv.getInt32(0, true);
      if (count < 0 || 4 + count * FIXTURE !== b.length) continue;
      for (let i = 0; i < count; i++) {
        const o = 4 + i * FIXTURE, hg = dv.getInt8(o + 0x43), ag = dv.getInt8(o + 0x44);
        if (hg < 0 || ag < 0) continue;
        const comp = dv.getInt32(o, true), year = dv.getInt16(o + 0x28, true), day = dv.getInt16(o + 0x2a, true);
        if (!this.firstTeam(comp) || year < 1900 || day < 0 || day > 365) continue;
        out.push({ comp, home: dv.getInt32(o + 0x0c, true), away: dv.getInt32(o + 0x10, true), hg, ag, year, day, at: at(year, day),
          ord: ordinal(year, day) });
      }
    }
    return (this._fixtures = out);
  }

  // A competition of the first team: one the save names, not a reserve league or a friendly.
  firstTeam(comp) {
    const n = this.compName(comp);
    return Boolean(n) && !/reserve|friendl/i.test(n);
  }

  // A short mark of the career: its first finished season (year, club, league, place) and the club's own row of that final
  // table. It never changes, a copy or a later save of the career has the same, and another career with the same manager
  // name and first club has another. null: no finished season, or its row is not in the save (or was not read).
  mark(manager) { return this.markOf(this.seasons(manager).filter((x) => !x.running).at(-1)); }
  // Of a career that begins with a season the game wrote no finish of: how a page from before that rule knew it, by its first
  // written one: { first, mark }, else null (yearledger.js).
  older(manager) {
    const list = this.seasons(manager).filter((x) => !x.running), s = list.at(-1)?.unwritten ? list.map((x) => (x.unwritten ? x.autumn : x)).filter(Boolean).at(-1) : null;
    return s && (s !== list.at(-1).autumn || s.pos !== list.at(-1).pos) ? { first: `${s.year}/${s.clubName}`, mark: this.markOf(s) } : null;
  }
  markOf(s) {
    if (!s) return null;
    const row = this.leagueRowOf(s);
    if (!row) return null;
    let h = 0x811c9dc5;                                     // FNV-1a, 32 bits
    for (const ch of [s.year, s.club, s.comp, s.pos, row.p, row.w, row.d, row.l, row.gf, row.ga, row.pts].join()) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
    return h.toString(16).padStart(8, '0');
  }

  // Whether the clubs' league rows were read (openSeasons without marks leaves them out).
  get hasTables() { return LEAGUE_ROWS.every((n) => this.game.file.ready(n)); }

  // The club's row in the final table of a season (one of seasons()), or null (also when the rows were not read).
  leagueRowOf(s) { return this.hasTables ? this.leagueRow(s.club, s.comp, s.year, s.half) : null; }

  // The final tables of these league seasons ([[comp, year]]), in one pass over the clubs' rows: _tables, [the clubs' first
  // rows, their second rows], each by position. Kept once read.
  readTables(list) {
    const wants = new Map(), keyOf = (comp, year) => comp * 65536 + year;
    for (const [comp, year] of list) if (!this._tables.has(keyOf(comp, year))) wants.set(keyOf(comp, year), [[], []]);
    if (!wants.size) return;
    const f = this.game.file, idx = f.read('club history.dat'), hist = f.read('club league history.tmp');
    const iv = dvOf(idx), hv = dvOf(hist), clubs = iv.getInt32(0, true);
    let start = Infinity;
    this._tableYears = new Map();                  // league -> the seasons it has a table of
    for (let club = 0; club < clubs && 4 + club * 16 + 8 <= idx.length; club++) {
      let o = iv.getInt32(4 + club * 16, true);
      const last = iv.getInt32(8 + club * 16, true);
      for (let guard = 0; o >= 0 && o + LEAGUE_NODE <= hist.length && guard < 1000; guard++) {
        const year = hv.getInt16(o + 4, true), rows = wants.get(keyOf(hv.getInt32(o, true), year))?.find((r) => r.at(-1)?.club !== club);
        if (year < start) start = year;
        const comp = hv.getInt32(o, true);
        if (!this._tableYears.get(comp)?.add(year)) this._tableYears.set(comp, new Set([year]));
        rows?.push({ pos: hv.getInt8(o + 6) + 1, club, clubName: this.clubName(club), p: hist[o + 0x0b], w: hist[o + 0x0c], d: hist[o + 0x0d],
          l: hist[o + 0x0e], gf: hv.getInt16(o + 0x0f, true), ga: hv.getInt16(o + 0x11, true), pts: hv.getInt16(o + 0x13, true) });
        if (o === last) break;
        o = hv.getInt32(o + 0x15, true);
      }
    }
    if (start === Infinity && this.date) start = seasonOf(this.date.year, this.date.day);      // no table at all: the first winter
    this._firstYear = start;                       // the save's first season: an older title is the database's
    for (const [key, two] of wants) this._tables.set(key, two.map((rows) => rows.sort((a, b) => a.pos - b.pos)));
  }

  // Whether a league had two tables in a season: more than one club has a second row. In games played for this (England,
  // Scotland, Belgium, Poland, Denmark, Italy, Norway, Croatia and more) only Argentina's clubs do, also where a league splits
  // in spring; its second division has 24 matches, then 14, and one club less.
  doubled(comp, year) {
    this.readTables([[comp, year]]);
    return this._tables.get(comp * 65536 + year)[1].length > 1;
  }

  // Which half of its season a finish ended: 1 the first (in December), 2 the second (in May), 0 none: a whole season, or
  // not known yet (the first December of a save, whose league has no second table so far).
  halfOf({ comp, year, endYear }) {
    const autumn = endYear === year;
    if (this.doubled(comp, year)) return autumn ? 1 : 2;
    return autumn && this.doubled(comp, year - 1) ? 1 : 0;
  }

  // A club's row in the final table of a league season (half 2: of its second half), or null.
  leagueRow(club, comp, year, half = 0) { return this.table(comp, year, half).find((r) => r.club === club) ?? null; }

  // The final table of a league season (half 2: of its second half), by position: [{ pos, club, clubName, p, w, d, l, gf,
  // ga, pts }].
  table(comp, year, half = 0) {
    this.readTables([[comp, year]]);
    return this._tables.get(comp * 65536 + year)[half === 2 ? 1 : 0];
  }

  // The club's matches of a competition, cut into runs at breaks of more than BREAK days, by date: [[match]].
  runs(club, comp) {
    const key = `${club}/${comp}`;
    if (this._runs.has(key)) return this._runs.get(key);
    const list = [];
    for (const g of this.fixtures().filter((m) => m.comp === comp && (m.home === club || m.away === club)).sort((a, b) => a.ord - b.ord)) {
      const last = list.at(-1);
      if (last && g.ord - last.at(-1).ord <= BREAK) last.push(g); else list.push([g]);
    }
    this._runs.set(key, list);
    return list;
  }

  // The run of matches that a row of the history (its year, the club's other finalist, whether the club won) ends, or
  // undefined. Two editions can end for a club in one year (a cup won in March, out of the next one in November), so of
  // the runs that ended in the year (review C230): those whose last match was against the other finalist; of these, those
  // whose last match the row's winner did not lose (none: a final of two matches; all stay); the earliest. With none
  // against the finalist (a competition without a final): the year's only run; of several, the last (not known which).
  finalRun(club, comp, year, other, won) { return this.finalRuns(club, comp, year, other, won)[0]; }

  // That run first, then whether it is sure: the one run whose last match was the row's final. The database has the winners
  // of the year a new game begins in too, from before its first match (review C264): a row of that year counts only with
  // its final, and is the database's without one (as savepieces.js placed).
  finalRuns(club, comp, year, other, won) {
    const first = this.databaseYear(year), ended = this.runs(club, comp).filter((r) => r.at(-1).year === year);
    const finals = ended.filter((r) => (r.at(-1).home === other || r.at(-1).away === other) && (!first || this.isFinal(r.at(-1))));
    const fits = finals.filter((r) => { const g = r.at(-1), ahead = (g.home === club ? 1 : -1) * (g.hg - g.ag); return won ? ahead >= 0 : ahead <= 0; });
    return [fits[0] ?? finals[0] ?? (first ? undefined : ended.at(-1)), fits.length === 1];
  }
  // Whether a trophy's year is the save's first season: some of its rows can be the database's.
  databaseYear(year) { return year === this._firstYear; }
  // Whether a match was its competition's last: no two other clubs played in it from a week before to BREAK days after.
  isFinal(m) {
    const pair = (x) => (x.home === m.home && x.away === m.away) || (x.home === m.away && x.away === m.home);
    return !this.fixtures().some((x) => x.comp === m.comp && !pair(x) && x.ord >= m.ord - 6 && x.ord <= m.ord + BREAK);
  }

  // The club's trophies and finals lost in a season (one of seasons()): [{ comp, compName, won }], the won first. A row
  // of the history names a calendar year: the season's own league is the row of the year it finished in; of any other
  // competition, and of a league with two titles a year (Argentina and Mexico: two rows of one year, history_check.py
  // SEVERAL_TITLES), the row is the season's when its run (finalRun) ended in the season's window. A half's own league:
  // halfTitle.
  trophies(club, season) {
    const b = this.game.file.read('club_comp_history.dat'), dv = dvOf(b), out = [];
    const late = club === season.club ? this.titleYear(season) : null, titled = season.half ? season.year + 1 : late?.year ?? season.endYear;
    let titles = 0;
    for (let o = 0; o + HIST <= b.length; o += HIST) titles += dv.getInt32(o + 4, true) === season.comp && dv.getUint16(o + 8, true) === titled;
    for (let o = 0; o + HIST <= b.length; o += HIST) {
      const comp = dv.getInt32(o + 4, true), first = dv.getInt32(o + 0x0a, true), second = dv.getInt32(o + 0x0e, true);
      if (first !== club && second !== club) continue;
      const year = dv.getUint16(o + 8, true), won = first === club, own = comp === season.comp && club === season.club;
      if (own && year === season.endYear && this.olderTitle(season, first, second)) continue;
      if (own && late) {
        if (year !== titled || (late.shared && !this.wonFinal(season, won ? second : first))) continue;
        if (!out.some((t) => t.comp === comp)) out.push({ comp, compName: this.compName(comp), won });
        continue;
      }
      if (own && season.half) { if (year !== titled || !this.halfTitle(season, first, second, titles)) continue; }
      else if (own && titles < 2) { if (year !== season.endYear) continue; }
      else {
        const end = this.finalRun(club, comp, year, won ? second : first, won)?.at(-1);
        if (!end || end.at < season.from || end.at >= season.to) continue;
      }
      if (!out.some((t) => t.comp === comp)) out.push({ comp, compName: this.compName(comp), won });
    }
    return out.sort((a, b2) => b2.won - a.won);
  }

  // Whether a title of the year after (its two clubs; titles: how many the league has that year) is this half's. With a
  // title for each half, or with only the first half played, the winner leads the half's table. One title a season (the
  // Argentine second division) is decided in the second half, and known when the season is over.
  halfTitle(season, first, second, titles) {
    const table = this.table(season.comp, season.year, season.half);
    if (titles > 1 || !this.doubled(season.comp, season.year)) return table[0]?.club === first && (first === season.club || table[1]?.club === second);
    return season.half === 2 && this.date !== null && at(this.date.year, this.date.day) >= season.to;
  }

  // Whether the season's league went on after the table, to a last match against that club.
  wonFinal(s, other) {
    const list = this.leagueGames(s), last = list.at(-1);
    return list.length > (this.leagueRowOf(s)?.p ?? Infinity) && (last.home === other || last.away === other);
  }

  // Whether a title of the year in which a league ended in the autumn of the save's first season is the season before's, from
  // the database: it does not name the table's first two, and every match of the table was played since the summer (a
  // league of a calendar year has older ones). With no table yet (Argentina and Poland in the first winter, C275) the matches
  // alone tell.
  olderTitle(season, first, second) {
    if (season.half || season.endYear !== season.year) return false;
    const table = this.table(season.comp, season.year), row = table.find((r) => r.club === season.club);
    if (season.year > this._firstYear || (table.length && (!row || (table[0].club === first && table[1]?.club === second)))) return false;
    const played = this.fixtures().filter((m) => m.comp === season.comp && m.year === season.year && (m.home === season.club || m.away === season.club));
    return played.length >= (row?.p ?? 1) && played.every((m) => m.day >= SEASON_DAY);
  }

  // The competitions (names) whose finals of the club in a season's years are not all placed for sure, each by a final of
  // its own: a trophy that trophies() does not give the season may be missing for that.
  unplaced(club, season) {
    const b = this.game.file.read('club_comp_history.dat'), dv = dvOf(b), out = new Set(), taken = new Set();
    const years = [Math.floor(season.from / 1000), Math.floor((season.to - 1) / 1000)];
    for (let o = 0; o + HIST <= b.length; o += HIST) {
      const comp = dv.getInt32(o + 4, true), year = dv.getUint16(o + 8, true), first = dv.getInt32(o + 0x0a, true), second = dv.getInt32(o + 0x0e, true);
      if ((first !== club && second !== club) || !years.includes(year)) continue;
      const won = first === club, [run, sure] = this.finalRuns(club, comp, year, won ? second : first, won);
      if (!run && this.databaseYear(year)) continue;             // the database's: nobody's season is short of it
      if (!sure || taken.has(run)) out.add(this.compName(comp));
      taken.add(run);
    }
    return [...out];
  }

  // The club's league records of a season and the moves of its players: { players: [{ name, apps, goals, rating, mom }],
  // signings: [{ name, fee, from }], sales: [{ name, fee, to }] }, each by the biggest first. Kept once read.
  people(club, year) {
    const key = `${club}/${year}`;
    if (!this._people.has(key)) for (const _ of this.readPlayers([[club, year]])) { /* in one go */ }
    return this._people.get(key);
  }

  // The same of several seasons ([[club, year]]) in one pass over the save's players, for people() to give at once.
  // pause(): awaited after each slice (ms) of work, so that the page goes on meanwhile.
  async readPeople(list, pause, { slice = 12, step = 200 } = {}) {
    let since = Date.now();
    for (const _ of this.readPlayers(list, step)) {
      if (Date.now() - since < slice) continue;
      await pause();
      since = Date.now();
    }
  }

  // The pass itself; it stops (yields) after every step players.
  *readPlayers(list, step = Infinity) {
    const f = this.game.file, wants = new Map(), done = [];      // wants: year -> [{ club, out }]
    for (const [club, year] of list) {
      const key = `${club}/${year}`;
      if (this._people.has(key) || done.some((x) => x.key === key)) continue;
      const out = { players: [], signings: [], sales: [] };
      done.push({ key, out });
      wants.set(year, [...(wants.get(year) ?? []), { club, out }]);
    }
    if (!done.length) return;
    const ps = f.read('player stats.dat'), hist = f.read('player stats history.tmp'), pv = dvOf(ps), hv = dvOf(hist);
    const records = pv.getInt32(4, true), entries = 8 + records * STATS_RECORD, count = pv.getInt32(entries, true);
    if (!this._stats) {
      this._stats = new Map();
      for (const p of this.game.players()) this._stats.set(p.data, p);
      yield;
    }
    for (let d = 0; d < count; d++) {
      const e = entries + 4 + d * STATS_ENTRY;
      if (e + STATS_ENTRY > ps.length) break;
      if (d && d % step === 0) yield;
      let o = pv.getInt32(e + 0x18, true);
      const last = pv.getInt32(e + 0x1c, true), nodes = [], years = new Set();
      for (let guard = 0; o >= 0 && o + STATS_NODE <= hist.length && guard < 4000; guard++) {
        const y = hv.getInt16(o, true);
        nodes.push(o);
        if (wants.has(y)) years.add(y);
        if (o === last) break;
        o = hv.getInt32(o + 0x2b, true);
      }
      for (const y of years) for (const { club, out } of wants.get(y)) this.addPlayer(out, club, y, nodes, hist, hv, this._stats.get(d)?.name ?? '');
    }
    for (const { key, out } of done) {
      out.signings.sort((a, b) => b.fee - a.fee);
      out.sales.sort((a, b) => b.fee - a.fee);
      this._people.set(key, out);
    }
  }

  // What one player's records (nodes, in order) say of a club's season, added to out (people's shape).
  addPlayer(out, club, year, nodes, hist, hv, name) {
    let league = null, bought = null, sold = null;
    nodes.forEach((n, i) => {
      const y = hv.getInt16(n, true), c = hv.getInt32(n + 2, true), fee = hv.getInt32(n + 0x26, true);
      if (y !== year) return;
      if (c === club && hist[n + 0x2a] >> 3 === LEAGUE) {
        const r = n + 6;
        // One who was sold, or back from a loan, has more than one record of the season at the club (review C265).
        league ??= { apps: 0, goals: 0, ratingSum: 0, mom: 0 };
        league.apps += hist[r]; league.goals += hist[r + 2]; league.ratingSum += hv.getInt16(r + 0x0e, true); league.mom += hist[r + 0x0d];
      }
      if (fee >= 0 && (hist[n + 0x2a] & 7) === 0) {
        const next = nodes.slice(i + 1).map((m) => hv.getInt32(m + 2, true)).find((x) => x !== c);
        if (next === club && c !== club && !bought) bought = { fee, from: c };
        if (c === club && next !== undefined && next !== club && !sold) sold = { fee, to: next };
      }
    });
    if (league && league.apps > 0) out.players.push({ name, apps: league.apps, goals: league.goals, mom: league.mom,
      rating: Math.round((league.ratingSum / league.apps) * 100) / 100 });
    if (bought) out.signings.push({ name, fee: bought.fee, from: this.clubName(bought.from) });
    if (sold) out.sales.push({ name, fee: sold.fee, to: this.clubName(sold.to) });
  }

  // Whether the facts about a season's players can be told for sure. The game removes a retired player from the save
  // (process_retirements 0x7a59e0, docs/research/2026-11-26-condition-retirement-fields.md; his place goes to a new player,
  // 0x7abac0) and his season with him, so an old season's squad can be incomplete. scored: the club's goals in its
  // matches of that league, when the save has them all (the play-offs' too, which the players' league goals have and the
  // table has not; review C263), else null: the table's, and also when it has more (Japan's extra time). missing is how
  // many of them the players found do not have.
  // null: all there (own goals aside). Else { found, total, scorer }: scorer true when a player who is gone could have scored
  // as many as the top scorer. More goals found than the table has, without all the matches: nothing is certain; with
  // them, nobody is missing (one who is gone can only make it fewer).
  unsureOf(players, row, scored = null) {
    if (!row) return null;
    const total = Math.max(scored ?? 0, row.gf), found = players.reduce((n, p) => n + p.goals, 0), missing = total - found;
    if (missing <= OWN_GOALS && (missing >= 0 || scored !== null)) return null;
    return { found, total, scorer: missing < 0 || Math.max(0, ...players.map((p) => p.goals)) <= missing };
  }

  // The league goals of both halves of a season, as a row for unsureOf; null when one half is not known (yet).
  wholeGoals(s) {
    const rows = [1, 2].map((half) => this.leagueRow(s.club, s.comp, s.year, half));
    return this.doubled(s.comp, s.year) && rows.every(Boolean) ? { gf: rows[0].gf + rows[1].gf } : null;
  }

  // The club's matches in a season (one of seasons()), counted only.
  gamesOf(s) {
    return this.fixtures().reduce((n, m) => n + (m.at >= s.from && m.at < s.to && (m.home === s.club || m.away === s.club)), 0);
  }

  // One finished season of the manager: { year, club, clubName, comp, compName, pos, row, table, trophies, record,
  // biggestWin, worstDefeat, topScorer, playerOfSeason, signing, sale } (each fact null when the save has none),
  // unsure (unsureOf), unplaced (names of competitions), full: every league match of the season is in the save. club:
  // which of two leagues finished that year (none: the first one finished); half: which half of a league with two tables a
  // season (none: the first one finished). The players' records are the whole season's, so both halves give the same ones.
  // A second half whose first is not the manager's has wasPos too: the club's place in the first (yearledger.js keyIn).
  review(manager, year, club = null, half = null) {
    const s = this.seasons(manager).filter((x) => x.year === year && !x.running && (club === null || x.club === club) && (!half || x.half === half)).at(-1);
    if (!s) throw fail({ key: 'no finished season {season} in this saved game', vars: { season: seasonText(year) } });
    const table = this.table(s.comp, year, s.half), row = table.find((r) => r.club === s.club) ?? null;
    const games = this.fixtures().filter((m) => m.at >= s.from && m.at < s.to && (m.home === s.club || m.away === s.club)).map((m) => {
      const home = m.home === s.club, us = home ? m.hg : m.ag, them = home ? m.ag : m.hg;
      return { ...m, us, them, home, opponent: this.clubName(home ? m.away : m.home), compName: this.compName(m.comp) };
    });
    const record = games.reduce((r, g) => ({ p: r.p + 1, w: r.w + (g.us > g.them), d: r.d + (g.us === g.them), l: r.l + (g.us < g.them),
      gf: r.gf + g.us, ga: r.ga + g.them }), { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 });
    const byDate = (a, b) => a.at - b.at;
    const biggestWin = games.filter((g) => g.us > g.them).sort((a, b) => (b.us - b.them) - (a.us - a.them) || b.us - a.us || byDate(a, b))[0] ?? null;
    const worstDefeat = games.filter((g) => g.us < g.them).sort((a, b) => (b.them - b.us) - (a.them - a.us) || b.them - a.them || byDate(a, b))[0] ?? null;
    const { players, signings, sales } = this.people(s.club, year);
    const league = games.filter((g) => g.comp === s.comp), full = Boolean(row) && league.length >= row.p;
    const topScorer = [...players].sort((a, b) => b.goals - a.goals || a.apps - b.apps || b.rating - a.rating)[0] ?? null;
    const ranked = players.filter((p) => p.apps >= MIN_GAMES).sort((a, b) => b.rating - a.rating || b.apps - a.apps);
    return { ...s, row, table, trophies: this.trophies(s.club, s), record, games: games.length, biggestWin, worstDefeat,
      topScorer: topScorer?.goals > 0 ? topScorer : null, playerOfSeason: ranked[0] ?? null, runnerUp: ranked[1] ?? null,
      signing: signings[0] ?? null, sale: sales[0] ?? null,
      // The players' records hold both halves of a season: the two tables' goals, never one half's matches.
      unsure: s.half ? this.unsureOf(players, this.wholeGoals(s)) : this.unsureOf(players, row, full ? league.reduce((n, g) => n + g.us, 0) : null),
      unplaced: this.unplaced(s.club, s), full };
  }

  // True when the manager has a finished season to review (the Season review button is dimmed otherwise).
  hasReview() { return this.managers().some((m) => this.seasons(m.id).some((x) => !x.running)); }
}
