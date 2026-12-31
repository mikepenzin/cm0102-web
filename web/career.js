// A human manager's career in a saved game, season by season (docs/research/2026-12-03-season-review-in-save.md, the
// layouts and the original's functions; docs/superpowers/specs/2026-12-03-season-review-design.md). Read only. The
// Season review (review.js) shows one finished season of it; Achievements will read it too. Page and server alike: no
// i18n import (its errors carry key and vars, as savedit.js). What a season is (its year, half, table, title) is told by
// seasonrules.js, for this file and the Career diary's reader alike.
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
import { clubNationName, SaveGame } from './savedit.js';
import { at, finalOf, firstSeason, isFinal, kindsOf, oneYear, ordinal, placeSeasons, playedOf, putTitled, runsOf, SEASON_DAY, seasonName, seasonOf, seasonsOf, SUMMER, TABLED, tablesFor, titleByMatches, titleOf, titleYear, toLastMatch, windowOf } from './seasonrules.js';
export { seasonOf };

const STAFF = 110, NAME = 60, COMP = 0x6b, HIST = 0x1a, FIXTURE = 0x4f, NONPLAYER = 0x44, MANAGER_RECORD = 0xd2;
const LEAGUE_NODE = 0x19, STATS_NODE = 0x2f, STAFF_NODE = 0x39, STATS_ENTRY = 0x27, STATS_RECORD = 0x20;
const HUMANS = 16;                       // the last 16 staff rows are the human places (0x86fc70, 0x600a50)
const GAME_DATE = 0xf85;                 // general.dat: the game's date (save_game_data 0x82e430)
const LEAGUE = 2;                        // the League category of the player stats (0x7c3920)
const FINISH = 10;                       // staff history: a league finish (0x86a070)
const JOB = 150;                         // staff history: a job taken (dword at 0x0d: 1) or left (0x869aa0)
export const MIN_GAMES = 10;             // a player of the season played this many league games at least

// The members the career reads, besides those SaveGame reads itself.
export const CAREER_MEMBERS = ['general.dat', 'nonplayer.dat', 'staff records.dat', 'staff history.tmp', 'club history.dat',
  'club league history.tmp', 'club_comp.dat', 'nation_comp.dat', 'club_comp_history.dat', 'player stats.dat', 'player stats history.tmp'];

const fail = ({ key, vars }) => Object.assign(new Error(vars ? key.replace(/\{(\w+)\}/g, (_, k) => vars[k]) : key), { key, vars });
const latin1 = (b, o, n) => { let s = ''; for (let i = 0; i < n && b[o + i]; i++) s += String.fromCharCode(b[o + i]); return s; };
const dvOf = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const OWN_GOALS = 3;                     // league goals of a season that no player need have: the opponents' own goals
export const seasonText = (y) => seasonName(y);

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
    const nations = [];
    for (const n of ['club_comp.dat', 'nation_comp.dat']) {
      if (!f.ready(n)) continue;
      const b = f.read(n), dv = dvOf(b);
      for (let o = 0; o + COMP <= b.length; o += COMP) { const name = latin1(b, o + 4, 51); if (name) this.comps.set(dv.getInt32(o, true), name);
        if (n === 'club_comp.dat') nations.push([dv.getInt32(o, true), dv.getInt32(o + 0x5d, true)]); }
    }
    this.kinds = kindsOf(game.nations, nations);      // the leagues with rules of their own
    this._rules = new WeakMap();                      // a season that seasons() gave -> what seasonrules.js knows of it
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
    const id = (k) => s.dv.getInt32(o + k, true), at = (list, k) => (k >= 0 && k < list.length ? list.at(k) : '');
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

  nationOf(club) { return clubNationName(this.game, club); }

  // The manager in a place of the game (savepieces.js: 0 is the last staff row), as managers() names them: the staff row.
  managerAt(place) { return this.game.staff.count - 1 - place; }

  // What a manager's staff history says, in its order: { finishes: [{ fin: [year, day], club, comp, pos }], jobs: [{ at, club,
  // taken }] }.
  history(manager) {
    const f = this.game.file, idx = f.read('staff records.dat'), hist = f.read('staff history.tmp'), finishes = [], jobs = [];
    const np = Math.floor(f.read('nonplayer.dat').length / NONPLAYER), node = (np + HUMANS) * MANAGER_RECORD + manager * 8, dv = dvOf(hist);
    if (node + 8 > idx.length) return { finishes, jobs };
    const iv = dvOf(idx), last = iv.getInt32(node + 4, true);
    let o = iv.getInt32(node, true);
    for (let guard = 0; o >= 0 && o + STAFF_NODE <= hist.length && guard < 100000; guard++) {
      const day = dv.getInt16(o, true), year = dv.getInt16(o + 2, true), club = dv.getInt32(o + 8, true), value = dv.getInt32(o + 0x0d, true);
      if (hist[o + 0x0c] === FINISH) finishes.push({ fin: [year, day], club, comp: value, pos: dv.getInt32(o + 0x15, true) });
      else if (hist[o + 0x0c] === JOB) jobs.push({ at: at(year, day), club, taken: value === 1 });
      if (o === last) break;
      o = dv.getInt32(o + 0x35, true);
    }
    return { finishes, jobs };
  }

  // The manager's finished league seasons, newest first: [{ year, club, clubName, comp, compName, pos (from 1), endYear, from,
  // to }] (seasonrules.js seasonsOf, placeSeasons); then the running season (running: true) when he has a club now. On some:
  // - called: on each, its name (seasonrules.js seasonName): "2002" or "2002/03";
  // - n: 2 or 3, when it is his second or third of that year at that club, in the order they finished; second: true with it.
  //   A half of a league with two tables a season (half: 1 or 2, endDay: the day it ended), or in Brazil the national
  //   league after the state championship. Two clubs in one year are a season each, with no n;
  // - unwritten: true, the game wrote no finish of it (Croatia, Poland); autumn: Poland's finish of the autumn it stands
  //   for; doubtful: true, such a finish without a season of the final table;
  // - wasPos: the place the season had before this file knew that (the autumn's, or a second half alone: the first half's);
  // - was: how the page before n showed the same finish, when that was another way (Brazil, Turkey's third level): null not
  //   at all, else { year, second, pos, half, row, mark, live }: row the club's row it read, mark what markOf gave for it,
  //   live whether the page of before 22 December 2026, which showed one finish a year, had it too.
  seasons(manager) {
    const { finishes, jobs } = this.history(manager), g = this.date ? at(this.date.year, this.date.day) : 0;
    const years = this.hasTables && this.kinds.tabled.size ? new Map(jobs.filter((j) => j.club >= 0).map((j) => [j.club, this.leagueYears(j.club)]).filter(([, l]) => l.length)) : null;
    const all = seasonsOf({ finishes, jobs, years, kinds: this.kinds, g }), list = [];
    this.readTables(tablesFor(all));
    const tables = (comp, year) => this._tables.get(comp * 65536 + year), count = new Map();
    const placed = placeSeasons([...all], tables, g), before = this.before(all, tables);      // before() asks for the halves
    if (!this.light) {                                                 // the year ledger's quick read has no titles and no matches
      putTitled(placed, (comp) => this._tableYears?.get(comp) ?? [], (comp) => this.titleRows((r) => r.comp === comp), this._firstYear);
      toLastMatch(placed, (s) => this.runs(s.club, s.comp).flat());
    }
    for (const s of placed) {
      const once = `${s.y}/${s.club}`, n = (count.get(once) ?? 0) + 1;
      // A second finish of a year at the club counts as a second half (no half is known before the tables are written and
      // read), and in Brazil, where two leagues a year are the rule. Any other is a stray: the first counts.
      if (n > 1 && s.half !== 2 && !(this.kinds.states.has(s.comp) && !list.some((x) => x.club === s.club && x.comp === s.comp && x.year === s.y))) continue;
      count.set(once, n);
      const name = (x) => ({ year: s.y, club: s.club, clubName: this.clubName(s.club), comp: s.comp, compName: this.compName(s.comp), pos: x.pos, endYear: x.fin[0], called: seasonName(s.y, oneYear(s)) });
      const wasPos = s.autumn && s.autumn.pos !== s.pos ? s.autumn.pos : s.half === 2 && n === 1 ? this.leagueRow(s.club, s.comp, s.y)?.pos ?? 0 : 0;
      const x = { ...name(s), from: s.from, to: s.to, ...(s.unwritten ? { unwritten: true } : {}), ...(s.autumn ? { autumn: name(s.autumn) } : {}), ...(s.doubtful ? { doubtful: true } : {}), ...(this.kinds.states.has(s.comp) ? { spring: Boolean(s.spring) } : {}),
        ...(s.half ? { half: s.half, endDay: s.fin[1] } : {}), ...(n > 1 ? { n, second: true } : {}), ...(wasPos ? { wasPos } : {}) };
      const was = before.get(s);
      if (was === null) x.was = null;
      else if (was.year !== x.year || was.half !== (x.half ?? 0) || was.second !== Boolean(x.second)) x.was = { ...was, row: this.leagueRow(s.club, s.comp, was.year, was.half), mark: this.markOf({ ...x, ...was }) };
      this._rules.set(x, s);
      list.push(x);
    }
    // The titles that are another season's of his at the club: Brazil's state final can come after the summer day.
    for (const x of list) { const s = this._rules.get(x); s.others = new Set(list.filter((o) => o !== x && o.club === x.club && o.comp !== x.comp).map((o) => `${o.comp}|${titleYear(this._rules.get(o))}`)); }
    // Of one year the first finished comes last, so the last of the list stays the career's first season.
    const finished = list.reverse().sort((a, b) => b.year - a.year), now = this.managers().find((m) => m.id === manager);
    if (this.date && now?.club >= 0) {
      const old = seasonOf(this.date.year, this.date.day), nation = this.nationOf(now.club), brazil = this.kinds.states.size > 0 && nation === 'Brazil', y = brazil ? this.date.year : old;
      // Its name, before its end tells it: as his last season at the club, else as the country's leagues. Such a one that runs in
      // the spring is this year's, not the one that ended in the autumn.
      const last = list.find((x) => x.club === now.club && !x.doubtful && !this._rules.get(x).open), one = last ? oneYear(this._rules.get(last)) : SUMMER.includes(nation);
      if (!finished.some((x) => x.year === y)) finished.unshift({ year: y, club: now.club, clubName: now.clubName, running: true, called: seasonName(one ? this.date.year : y, one),
        ...(brazil ? windowOf(y, SEASON_DAY) : windowOf(y + 1, 0)), ...(y !== old ? { was: [...before.values()].some((x) => x?.year === old) ? null : { year: old } } : {}) });
    }
    return finished;
  }

  // The finishes as the page before n showed them: season (of seasonsOf) -> { year, second, pos, half, live }, or null for one
  // it left out. A year's first finish at a club counted, and a real second half; Brazil's spring was of the year before.
  before(all, tables) {
    const out = new Map(), seen = new Set(), live = new Set(), two = (comp, year) => (tables(comp, year)?.[1].length ?? 0) > 1;
    for (const s of all) {
      const year = s.spring ? s.y - 1 : s.y, autumn = s.fin[0] === year, once = `${year}/${s.club}`;
      const half = two(s.comp, year) ? (autumn ? 1 : 2) : autumn && two(s.comp, year - 1) ? 1 : 0;
      const second = half === 2 && seen.has(once), key = second ? `${once}/2` : once, first = !live.has(year) && (!s.unwritten || Boolean(s.autumn));
      if (first) live.add(year);
      out.set(s, seen.has(key) ? null : { year, second, pos: s.pos, half, live: first });
      seen.add(key);
    }
    // A half without a match is no season any more: what was kept of it is the next one's there.
    for (const s of all) if (s.half && s.row && !s.played && out.get(s)) { const next = all.find((x) => x.comp === s.comp && x.club === s.club && x.y === s.y && out.get(x) === null); if (next) out.set(next, out.get(s)); }
    return out;
  }

  // Whether a save without a finished season could have one that the game wrote no finish of, before the clubs' rows are read.
  maybeUnwritten() { return !this.hasTables && [...this.game.nations.values()].some((n) => TABLED.includes(n)); }

  // The final tables a club stands in: [{ comp, y, pos }].
  leagueYears(club) {
    const f = this.game.file, idx = f.read('club history.dat'), hist = f.read('club league history.tmp'), iv = dvOf(idx), hv = dvOf(hist), out = [];
    if (4 + club * 16 + 8 > idx.length) return out;
    let o = iv.getInt32(4 + club * 16, true);
    const last = iv.getInt32(8 + club * 16, true);
    for (let guard = 0; o >= 0 && o + LEAGUE_NODE <= hist.length && guard < 1000; guard++) {
      out.push({ comp: hv.getInt32(o, true), y: hv.getInt16(o + 4, true), pos: hv.getInt8(o + 6) + 1 });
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
  // How an older page knew a career that begins another way now, by its first season there: { first, mark }, else null
  // (yearledger.js). With a season the game wrote no finish of: the first written one. In Brazil: the year before.
  older(manager) {
    const list = this.seasons(manager).filter((x) => !x.running), s = list.at(-1);
    if (!s) return null;
    const then = list.map((x) => (x.unwritten ? x.autumn : x.was === undefined ? x : x.was && { ...x, half: 0, ...x.was })).filter(Boolean).sort((a, b) => b.year - a.year).at(-1);
    if (!then) return null;
    const was = { first: `${then.year}/${then.clubName}`, mark: this.markOf(then) };
    return was.first !== `${s.year}/${s.clubName}` || was.mark !== this.markOf(s) ? was : null;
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
    if (!this.hasTables) { for (const [key, two] of wants) this._tables.set(key, two); return; }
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
    this._firstYear = this.date || start !== Infinity ? firstSeason(start, [], this.date && at(this.date.year, this.date.day)) : start;      // an older title is the database's
    for (const [key, two] of wants) this._tables.set(key, two.map((rows) => rows.sort((a, b) => a.pos - b.pos)));
  }

  _tablesOf(comp, year) { this.readTables([[comp, year]]); return this._tables.get(comp * 65536 + year); }

  // A club's row in the final table of a league season (half 2: of its second half), or null.
  leagueRow(club, comp, year, half = 0) { return this.table(comp, year, half).find((r) => r.club === club) ?? null; }

  // The final table of a league season (half 2: of its second half), by position: [{ pos, club, clubName, p, w, d, l, gf,
  // ga, pts }].
  table(comp, year, half = 0) {
    return this._tablesOf(comp, year)[half === 2 ? 1 : 0];
  }

  // The club's matches of a competition, cut into runs at long breaks, by date: [[match]].
  runs(club, comp) {
    const key = `${club}/${comp}`;
    if (!this._runs.has(key)) this._runs.set(key, runsOf(this.fixtures().filter((m) => m.comp === comp && (m.home === club || m.away === club))));
    return this._runs.get(key);
  }

  // The match that a row of the history names as the club's final (seasonrules.js finalOf): { match, sure }, or null.
  finalOf(row, club) {
    return finalOf(row, club, this.runs(club, row.comp).map((r) => r.at(-1)).filter((m) => m.year === row.year), this._firstYear, (m) => this.isFinal(m));
  }
  isFinal(m) {
    this._ties ??= new Map();
    if (!this._ties.has(m.comp)) this._ties.set(m.comp, this.fixtures().filter((x) => x.comp === m.comp).map((x) => [x.ord, x.home, x.away]));
    return isFinal(m, this._ties.get(m.comp));
  }

  // The rows of the competitions' history with the club in them: [{ comp, year, first, second }]; first won.
  titleRows(test) {
    const b = this.game.file.read('club_comp_history.dat'), dv = dvOf(b), out = [];
    for (let o = 0; o + HIST <= b.length; o += HIST) {
      const row = { comp: dv.getInt32(o + 4, true), year: dv.getUint16(o + 8, true), first: dv.getInt32(o + 0x0a, true), second: dv.getInt32(o + 0x0e, true) };
      if (test(row)) out.push(row);
    }
    return out;
  }

  // The club's trophies and finals lost in a season (one of seasons()): [{ comp, compName, won }], the won first. A row
  // of the history names a calendar year: the season's own league is the row of the year it finished in; of any other
  // competition, and of a league with two titles a year (Argentina and Mexico: two rows of one year, history_check.py
  // SEVERAL_TITLES), the row is the season's when its final (finalOf) was in the season's window. A half's own league, and a
  // title of the save's first year that can be the database's: seasonrules.js titleOf, titleByMatches.
  trophies(club, season) {
    const s = club === season.club ? this._rules.get(season) : undefined, year = s && titleYear(s), out = [];
    const titles = s ? this.titleRows((r) => r.comp === s.comp && r.year === year) : [];
    for (const row of this.titleRows((r) => r.first === club || r.second === club)) {
      const { comp } = row, won = row.first === club, own = s && comp === s.comp;
      if (s?.others.has(`${comp}|${row.year}`)) continue;
      if (own && (s.half || s.titled || titles.length < 2)) {
        if (row.year !== year) continue;
        const { ours, doubt, rivals } = titleOf(s, row, titles, this._firstYear, this.date ? at(this.date.year, this.date.day) : 0);
        if (doubt ? this.olderTitle(s, rivals) : !ours) continue;
      } else {
        const end = this.finalOf(row, club)?.match;
        if (!end || end.at < season.from || end.at >= season.to) continue;
      }
      if (!out.some((t) => t.comp === comp)) out.push({ comp, compName: this.compName(comp), won });
    }
    return out.sort((a, b2) => b2.won - a.won);
  }

  // Whether a doubtful title is the season before's, from the database: every match of the table is in the save, and they do
  // not say that it is this season's. With no table yet (Argentina and Poland in the first winter, C275) the matches alone tell.
  olderTitle(s, rivals) {
    if (s.titled?.shared) return !titleByMatches(s, rivals, this.runs(s.club, s.comp).flat(), (m) => this.isFinal(m));
    const played = this.fixtures().filter((m) => m.comp === s.comp && m.year === s.y && (m.home === s.club || m.away === s.club));
    return played.length >= (s.row?.p ?? 1) && !titleByMatches(s, rivals, this.runs(s.club, s.comp).flat(), (m) => this.isFinal(m));
  }

  // The competitions (names) whose finals of the club in a season's years are not all placed for sure, each by a final of
  // its own: a trophy that trophies() does not give the season may be missing for that. cups: what the career's story asks
  // (story.js): without the leagues, which have no final and whose titles trophies() places by the year, and a final of
  // two matches (the last two of its run against one club) is placed whoever won the second. The year ledger asks without it.
  unplaced(club, season, { cups = false } = {}) {
    const leagues = new Set(cups ? [season.comp, ...this.leagueYears(club).map((x) => x.comp)] : []);
    const pair = (m) => { const before = this.runs(club, m.comp).find((r) => r.at(-1) === m)?.at(-2); return before?.home === m.away && before.away === m.home; };
    const out = new Set(), taken = new Set(), years = [Math.floor(season.from / 1000), Math.floor((season.to - 1) / 1000)];
    for (const row of this.titleRows((r) => (r.first === club || r.second === club) && years.includes(r.year))) {
      const { comp } = row, final = this.finalOf(row, club), run = final?.match, sure = final?.sure || (cups && final?.only && pair(run));
      if (leagues.has(comp)) continue;
      if (!run && row.year === this._firstYear) continue;        // the database's: nobody's season is short of it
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
    const gf = this._rules.get(s)?.both((r) => r.gf);
    return gf >= 0 ? { gf } : null;
  }

  // The goals of all the club's leagues of a year, for unsureOf: in Brazil the players' records of the state championship and
  // of the national league are one. { gf: the tables', scored: the matches' when all are in the save, else null }; null when
  // the club has no other league that year.
  yearGoals(s) {
    if (!this.kinds.states.has(s.comp)) return null;
    const comps = new Set(this.leagueYears(s.club).filter((x) => x.y === s.year && this.kinds.states.has(x.comp)).map((x) => x.comp));
    if (comps.size < 2) return null;
    const rows = [...comps].flatMap((comp) => this._tablesOf(comp, s.year).map((t) => t.find((r) => r.club === s.club))).filter(Boolean);
    const games = this.fixtures().filter((m) => m.year === s.year && comps.has(m.comp) && (m.home === s.club || m.away === s.club)), all = games.length >= rows.reduce((n, r) => n + playedOf(r), 0);
    return { gf: rows.reduce((n, r) => n + r.gf, 0), scored: all ? games.reduce((n, m) => n + (m.home === s.club ? m.hg : m.ag), 0) : null };
  }

  // The club's matches in a season (one of seasons()), counted only.
  gamesOf(s) {
    return this.fixtures().reduce((n, m) => n + (m.at >= s.from && m.at < s.to && (m.home === s.club || m.away === s.club)), 0);
  }

  // One finished season of the manager: { year, club, clubName, comp, compName, pos, row, table, trophies, record,
  // biggestWin, worstDefeat, topScorer, playerOfSeason, signing, sale } (each fact null when the save has none),
  // unsure (unsureOf), unplaced (names of competitions), full: every league match of the season is in the save. club, half,
  // n: which of the seasons of that year (n as seasons() gives it, 1 for one without; none: the first one finished). The players' records are the whole season's, so both halves give the same ones.
  // shared: true, they are of two leagues of the year (Brazil: the state's and the national one).
  // A second half whose first is not the manager's has wasPos too: the club's place in the first (yearledger.js keyIn).
  review(manager, year, club = null, half = null, n = null) {
    const s = this.seasons(manager).filter((x) => x.year === year && !x.running && (club === null || x.club === club) && (!half || x.half === half) && (!n || (x.n ?? 1) === n)).at(-1);
    if (!s) throw fail({ key: 'no finished season {season} in this saved game', vars: { season: seasonText(year) } });
    return this.reviewOf(s);
  }
  // The same of a season that seasons() gave.
  reviewOf(s) {
    const { year } = s;
    // games: a row's matches, where the game counted only the last groups' (Turkey's third level).
    const table = this.table(s.comp, year, s.half).map((r) => (playedOf(r) > r.p ? { ...r, games: playedOf(r) } : r)), row = table.find((r) => r.club === s.club) ?? null;
    const gamesFrom = (from) => this.fixtures().filter((m) => m.at >= from && m.at < s.to && (m.home === s.club || m.away === s.club)).map((m) => {
      const home = m.home === s.club, us = home ? m.hg : m.ag, them = home ? m.ag : m.hg;
      return { ...m, us, them, home, opponent: this.clubName(home ? m.away : m.home), compName: this.compName(m.comp) };
    });
    const games = gamesFrom(s.from);
    const recordOf = (list) => list.reduce((r, g) => ({ p: r.p + 1, w: r.w + (g.us > g.them), d: r.d + (g.us === g.them), l: r.l + (g.us < g.them),
      gf: r.gf + g.us, ga: r.ga + g.them }), { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 });
    const record = recordOf(games);
    const byDate = (a, b) => a.at - b.at;
    const biggestWin = games.filter((g) => g.us > g.them).sort((a, b) => (b.us - b.them) - (a.us - a.them) || b.us - a.us || byDate(a, b))[0] ?? null;
    const worstDefeat = games.filter((g) => g.us < g.them).sort((a, b) => (b.them - b.us) - (a.them - a.us) || b.them - a.them || byDate(a, b))[0] ?? null;
    const { players, signings, sales } = this.people(s.club, year);
    const both = this.yearGoals(s), league = games.filter((g) => g.comp === s.comp), full = Boolean(row) && league.length >= row.p;
    const topScorer = [...players].sort((a, b) => b.goals - a.goals || a.apps - b.apps || b.rating - a.rating)[0] ?? null;
    const ranked = players.filter((p) => p.apps >= MIN_GAMES).sort((a, b) => b.rating - a.rating || b.apps - a.apps);
    return { ...s, row, table, trophies: this.trophies(s.club, s), record, games: games.length, biggestWin, worstDefeat,
      topScorer: topScorer?.goals > 0 ? topScorer : null, playerOfSeason: ranked[0] ?? null, runnerUp: ranked[1] ?? null,
      signing: signings[0] ?? null, sale: sales[0] ?? null,
      // The players' records hold both halves of a season: the two tables' goals, never one half's matches.
      unsure: both ? this.unsureOf(players, both, both.scored) : s.half ? this.unsureOf(players, this.wholeGoals(s)) : this.unsureOf(players, row, full ? league.reduce((n, g) => n + g.us, 0) : null),
      unplaced: this.unplaced(s.club, s), full, ...(both ? { shared: true } : {}),
      // An autumn half's table comes in the summer, and a national league of Brazil can lack a match: then the club's matches
      // since January, which an older page kept as that season (the year ledger asks).
      ...((s.half === 1 || s.spring === false) && !full ? { sinceJanuary: recordOf(gamesFrom(at(s.year, 0))) } : {}) };
  }

  // True when the manager has a finished season to review (the Season review button is dimmed otherwise).
  hasReview() { return this.managers().some((m) => this.seasons(m.id).some((x) => !x.running)); }
}

// The managers and seasons of openSeasons (marks: true) from what a worker read of the save, a piece at a time
// (savepieces.js light): the seasons are made here, by the same code.
export class LightCareer extends Career {
  constructor(read) {
    super({ clubs: read.clubs, nations: new Map(), file: { ready: (n) => SEASON_MEMBERS.slice(1).includes(n) } }, { light: true });
    this.read = read;
    this.date = read.date; this.kinds = read.kinds; this.comps = read.comps;
    for (const [key, two] of read.tables) this._tables.set(key, two.map((rows) => rows.map((r) => ({ ...r, clubName: this.clubName(r.club) })).sort((a, b) => a.pos - b.pos)));
  }
  get hasTables() { return this.read.hasTables; }
  managers() { return this.read.managers.map(({ id, name, club }) => ({ id, name, club, clubName: club >= 0 ? this.clubName(club) : '' })); }
  history(manager) { return this.read.managers.find((m) => m.id === manager) ?? { finishes: [], jobs: [] }; }
  leagueYears(club) { return this.read.years.get(club) ?? []; }
  readTables(list) { for (const [comp, year] of list) if (!this._tables.has(comp * 65536 + year)) this._tables.set(comp * 65536 + year, [[], []]); }
  nationOf(club) { return this.read.lands.get(club) ?? ''; }
}
