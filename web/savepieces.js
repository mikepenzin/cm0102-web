// The reader of the Career diary (docs/superpowers/specs/2026-12-22-career-diary-design.md, sections 1 and 3): the
// finished seasons of a save's human managers, read a piece at a time. A piece is 1 MB of a part's unpacked bytes; no
// part of the save is ever whole in memory, so a save of 690 MB can be read beside the running game. Read only. The
// layouts are career.js's (docs/research/2026-12-03-season-review-in-save.md, with the original's functions), and so
// are the facts: diary.test's stand-in careers are read by both and compared. What differs, on purpose:
// - every finish is a season, also two in one year (career.js keeps one), and the second's matches start after the first;
// - a player's League records of one season at the club are added up (he left and came back), not the last alone;
// - his own league's second place is no final lost;
// - a league with two tables a season (Argentina) is two seasons, each with its own table, matches and title.
// No i18n import (errors carry key and vars, as savedit.js), and nothing of the page: it runs in diaryworker.js too.
import { SaveFile, STAFF_SIZE as STAFF, NAME_SIZE as NAME, CLUB_SIZE as CLUB, tablesOf } from './savedit.js';
import { FEW_GOALS, keyOf, resultKey, seasonMark } from './diary.js';
import { BREAK, SEASON_DAY, calendarSeason, ordinal, seasonOf, titlesOf } from './seasonrules.js';

const PIECE = 1 << 20;
const COMP = 0x6b, HIST = 0x1a, FIXTURE = 0x4f, NONPLAYER = 0x44, MANAGER_RECORD = 0xd2;
const LEAGUE_NODE = 0x19, STATS_NODE = 0x2f, STAFF_NODE = 0x39, STATS_ENTRY = 0x27, STATS_RECORD = 0x20;
const HUMANS = 16, GAME_DATE = 0xf85, LEAGUE = 2, FINISH = 10, JOB = 150, CLOSING = 90, NATION = 290;
const PASSES = 50;                       // a list that goes back in its part this often is no list
const ARCHIVED = 90;                     // days after a season by which every league has put its players' records away

const fail = ({ key, vars }) => Object.assign(new Error(vars ? key.replace(/\{(\w+)\}/g, (_, k) => vars[k]) : key), { key, vars });
const damaged = (part) => fail({ key: 'the part {part} of the save is damaged', vars: { part } });
const latin1 = (b, o, n) => { let s = ''; for (let i = 0; i < n && b[o + i]; i++) s += String.fromCharCode(b[o + i]); return s; };
const dvOf = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const at = (year, day) => year * 1000 + day;
const windowOf = (year, day) => (day < SEASON_DAY ? { from: at(year - 1, SEASON_DAY), to: at(year, SEASON_DAY) } : { from: at(year, 0), to: at(year + 1, 0) });
const daysAfter = (g, to) => ordinal(Math.floor(g / 1000), g % 1000) - ordinal(Math.floor(to / 1000), to % 1000);

// ---- A part, piece by piece ----

// The unpacked bytes of a part, in pieces of whole records of step bytes. how: { check, piece }: check runs before each
// piece (it throws to stop), piece is the size of one (the tests make it small).
class Pieces {
  constructor(file, name, step, { check, piece = PIECE } = {}) {
    const m = file.member(name);
    this.name = name; this.src = m.raw; this.length = m.raw.size ?? m.raw.length; this.size = m.size; this.packed = file.compressed; this.check = check; this.piece = piece;
    this.cap = Math.max(1, Math.floor(piece / step)) * step;
    this.out = new Uint8Array(Math.min(this.cap, this.size)); this.dv = dvOf(this.out);
    this.raw = new Uint8Array(0); this.i = 0; this.at = 0;           // the packed bytes in hand, and how far they go
    this.run = 0; this.value = 0; this.half = 0;                     // a run not yet written out; one cut between two reads
    this.done = 0;
  }

  // The next piece: { b, dv, base (its first byte's place in the part), n }, good until the next call; null at the end.
  async next() {
    const n = Math.min(this.cap, this.size - this.done);
    if (n <= 0) return null;
    this.check?.();
    const base = this.done, out = this.out;
    for (let o = 0; o < n;) {
      if (this.run) {
        const k = Math.min(this.run, n - o);
        out.fill(this.value, o, o + k); o += k; this.run -= k;
        continue;
      }
      if (this.i >= this.raw.length) {
        if (this.at >= this.length) throw fail({ key: 'a member ends early: {got} of {size} bytes', vars: { got: base + o, size: this.size } });
        const end = Math.min(this.length, this.at + this.piece);
        this.raw = this.src instanceof Uint8Array ? this.src.subarray(this.at, end) : new Uint8Array(await this.src.slice(this.at, end).arrayBuffer());
        if (!this.raw.length) throw damaged(this.name);
        this.at += this.raw.length; this.i = 0;
        if (this.half) { this.run = this.half; this.half = 0; this.value = this.raw[this.i++]; }
        continue;
      }
      const raw = this.raw, len = raw.length;
      let i = this.i;
      if (!this.packed) {
        const k = Math.min(n - o, len - i);
        out.set(raw.subarray(i, i + k), o); o += k; i += k;
      } else {
        while (o < n && i < len) {
          const c = raw[i++];
          if (c < 0x81) { out[o++] = c; continue; }
          if (i >= len) { this.half = c - 0x80; break; }
          const v = raw[i++], k = c - 0x80;
          if (k > n - o) { this.run = k; this.value = v; break; }
          for (const e = o + k; o < e;) out[o++] = v;
        }
      }
      this.i = i;
    }
    this.done += n;
    return { b: out, dv: this.dv, base, n };
  }
}

// len bytes of a part from offset from (fewer at its end); what comes before them is unpacked and let go.
async function bytesAt(file, name, from, len, how) {
  const p = new Pieces(file, name, 1, how), out = new Uint8Array(Math.max(0, Math.min(len, p.size - from)));
  for (let got = 0; got < out.length;) {
    const x = await p.next(), o = Math.max(0, from + got - x.base);
    if (o >= x.n) continue;
    const part = x.b.subarray(o, Math.min(x.n, o + out.length - got));
    out.set(part, got); got += part.length;
  }
  return out;
}

// The linked lists of a part, all in one go. Its nodes are step bytes and hold the next one's offset at nextAt; the game
// only adds nodes at the end, so a list goes forward and one pass is enough. A list that goes back waits for another pass.
// heads, lasts: each list's first and last offset; visit(list, dv, b, o): a node, at o of the piece (true: the list is done).
async function follow(file, name, { step, nextAt, heads, lasts, guard, how }, visit) {
  const size = file.member(name).size, end = size - step, n = heads.length;
  const where = Int32Array.from(heads), link = new Int32Array(n), steps = new Int32Array(n);
  let back = Array.from({ length: n }, (_, i) => i);
  for (let pass = 0; back.length; pass++) {
    if (pass >= PASSES) throw damaged(name);
    const pieces = new Pieces(file, name, step, how), cap = pieces.cap;
    const waiting = new Int32Array(Math.ceil(size / cap) || 1).fill(-1);    // for each piece the lists that go on in it
    let left = 0;
    const put = (i, o) => {
      if (o < 0 || o > end) return;
      if (o % step) throw damaged(name);
      const c = Math.floor(o / cap);
      where[i] = o; link[i] = waiting[c]; waiting[c] = i; left++;
    };
    for (const i of back) put(i, where[i]);
    back = [];
    for (let c = 0; left; c++) {
      const x = await pieces.next(), { b, dv, base } = x, stop = base + x.n;
      for (let i = waiting[c]; i >= 0;) {
        const after = link[i];
        left--;
        for (let o = where[i]; ;) {
          if (visit(i, dv, b, o - base) || o === lasts[i] || ++steps[i] >= guard) break;
          const to = dv.getInt32(o - base + nextAt, true);
          if (to >= base && to < stop && to % step === 0) { o = to; continue; }
          if (to >= 0 && to < base) { if (to % step) throw damaged(name); where[i] = to; back.push(i); } else put(i, to);
          break;
        }
        i = after;
      }
    }
  }
}

// The files inside the merged part of a kind ("fixtures_#.tmp.parts", career.js partsOf), or each its own member:
// open(name, size) says whether a file is wanted, and records(dv, b, o) gets each of its records after the count.
async function fixtureFiles(file, open, record, how) {
  for (const m of file.members) {
    const own = /^fixtures_\d+\.tmp$/i.test(m.name);
    if (!own && m.name.toLowerCase() !== 'fixtures_#.tmp.parts') continue;
    const p = new Pieces(file, m.name, 1, how);
    let x = null, o = 0;
    const more = async () => { x = await p.next(); o = 0; return Boolean(x); };
    // n bytes, copied when a piece ends inside them; null at the part's end.
    const take = async (n) => {
      if (x && x.n - o >= n) { const r = x.b.subarray(o, o + n); o += n; return r; }
      const r = new Uint8Array(n);
      for (let got = 0; got < n;) {
        if ((!x || o >= x.n) && !(await more())) return null;
        const k = Math.min(n - got, x.n - o);
        r.set(x.b.subarray(o, o + k), got); got += k; o += k;
      }
      return r;
    };
    const skip = async (n) => { while (n > 0) { if ((!x || o >= x.n) && !(await more())) return; const k = Math.min(n, x.n - o); o += k; n -= k; } };
    const one = async (name, size) => {
      if (size < 4) return skip(size);
      const head = await take(4);
      if (!head) return undefined;
      const count = dvOf(head).getInt32(0, true);
      if (count < 0 || 4 + count * FIXTURE !== size || !open(name, count)) return skip(size - 4);
      for (let k = 0; k < count;) {
        if (x && x.n - o >= FIXTURE) { for (; k < count && x.n - o >= FIXTURE; k++, o += FIXTURE) record(x.dv, x.b, o); continue; }
        const r = await take(FIXTURE);
        if (!r) return undefined;
        record(dvOf(r), r, 0); k++;
      }
      return undefined;
    };
    if (own) { await one(m.name, m.size); continue; }
    const head = await take(12);
    if (!head || latin1(head, 0, 8) !== 'BEPARTS1') continue;
    for (let k = dvOf(head).getUint32(8, true); k > 0; k--) {
      const len = await take(4), text = len && dvOf(len).getUint32(0, true) < 260 ? await take(dvOf(len).getUint32(0, true)) : null;
      const name = text && latin1(text, 0, text.length), size = text && await take(4);
      if (!size) { if (len) throw damaged(m.name); break; }
      await one(name, dvOf(size).getUint32(0, true));
    }
  }
}

// ---- The save ----

const id = (place, key) => `${place}|${key}`;

// A second table can have the first one's results in its rows, with the count of its own matches only (Turkey's third level).
const carries = (r) => r.w + r.d + r.l > r.p, playedOf = (r) => Math.max(r.p, r.w + r.d + r.l);

// The nations with a league that plays on in the spring after a first phase with finishes of its own.
const PHASED = new Set(['Poland']);

export class SaveReader {
  // blob: the save. how: { check }, called before each piece; what it throws ends the read.
  static async open(blob, how = {}) {
    const r = new SaveReader();
    r.how = how;
    r.file = await SaveFile.open(blob);
    r.tables = tablesOf(await r.whole('index.dat'));
    r.names = new Map([13, 14, 15].map((t) => [t, new Map()]));
    r.clubs = new Map();
    return r;
  }

  need(name) { if (!this.file.has(name)) throw fail({ key: 'the saved game has no {name}', vars: { name } }); return name; }
  whole(name) { return bytesAt(this.file, this.need(name), 0, this.file.member(name).size, this.how); }
  // A table of index.dat, its size as SaveGame wants it: { file, count }.
  table(n, size) {
    const t = this.tables[n];
    if (!t || !this.file.has(t.file)) throw fail({ key: 'the saved game has no table {id}', vars: { id: n } });
    const bytes = this.file.member(t.file).size;
    if (bytes !== t.count * size) throw fail({ key: '{file} holds {bytes} bytes, not {rows} rows of {size}', vars: { file: t.file, bytes, rows: t.count, size } });
    return t;
  }

  async rows(name, step, fn) {
    const p = new Pieces(this.file, name, step, this.how);
    for (let x; (x = await p.next());) for (let o = 0; o + step <= x.n; o += step) fn(x.dv, x.b, o, (x.base + o) / step);
  }

  // Reads the names of these ids (staff names of a table 13 to 15; clubs), those not read yet.
  async loadNames(n, ids) {
    const t = this.table(n, NAME), have = this.names.get(n), want = new Set([...ids].filter((i) => i >= 0 && i < t.count && !have.has(i)));
    if (want.size) await this.rows(t.file, NAME, (_, b, o, k) => { if (want.has(k)) have.set(k, latin1(b, o, 51)); });
  }
  async loadClubs(ids) {
    const want = new Set([...ids].filter((i) => i >= 0 && !this.clubs.has(i)));
    if (!want.size) return;
    for (const n of [0, 1]) await this.rows(this.table(n, CLUB).file, CLUB, (dv, b, o) => { const i = dv.getInt32(o, true); if (want.has(i)) this.clubs.set(i, latin1(b, o + 4, 51)); });
    for (const i of want) if (!this.clubs.has(i)) this.clubs.set(i, '');
  }
  // The names of staff rows ({ first, second, common }: their name ids): the common name, or the first and second.
  async staffNames(rows) {
    for (const [n, field] of [[13, 'first'], [14, 'second'], [15, 'common']]) await this.loadNames(n, rows.map((r) => r[field]));
    const get = (n, i) => this.names.get(n).get(i) ?? '';
    return rows.map((r) => get(15, r.common) || `${get(13, r.first)} ${get(14, r.second)}`.trim());
  }
  async loadComps() {
    if (this.comps) return;
    this.comps = new Map();
    for (const n of ['club_comp.dat', 'nation_comp.dat']) {
      if (this.file.has(n)) await this.rows(n, COMP, (dv, b, o) => { const name = latin1(b, o + 4, 51); if (name) this.comps.set(dv.getInt32(o, true), name); });
    }
  }
  // A competition of the first team: one the save names, not a reserve league or a friendly.
  firstTeam(comp) { const n = this.comps.get(comp); return Boolean(n) && !/reserve|friendl/i.test(n); }

  // ---- The finishes and the tables ----

  // The human managers with their finished seasons, by date: this.people = [{ place, name, club, seasons: [{ y, fin, club,
  // comp (ids), pos, from, to }] }]. What the year ledger asks a save (yearbook.js) and the diary starts from.
  async managers() {
    if (this.humans) return this.humans;
    this.date = null;
    if (this.file.has('general.dat')) {
      const b = await bytesAt(this.file, 'general.dat', GAME_DATE, 4, this.how);
      if (b.length === 4) { const day = dvOf(b).getInt16(0, true), year = dvOf(b).getInt16(2, true); if (day >= 0 && day < 366 && year > 1900) this.date = { year, day }; }
    }
    this.g = this.date ? at(this.date.year, this.date.day) : 0;
    const staff = this.table(6, STAFF), first = Math.max(0, staff.count - HUMANS), n = staff.count - first;
    const rows = await bytesAt(this.file, staff.file, first * STAFF, n * STAFF, this.how), rv = dvOf(rows);
    const nonPlayers = Math.floor(this.file.member(this.need('nonplayer.dat')).size / NONPLAYER);
    const index = await bytesAt(this.file, this.need('staff records.dat'), (nonPlayers + HUMANS) * MANAGER_RECORD + first * 8, n * 8, this.how), iv = dvOf(index);
    const lists = Array.from({ length: n }, (_, k) => (k * 8 + 8 <= index.length ? [iv.getInt32(k * 8, true), iv.getInt32(k * 8 + 4, true)] : [-1, -1]));
    const found = lists.map(() => []), jobs = lists.map(() => []);
    await follow(this.file, this.need('staff history.tmp'), { step: STAFF_NODE, nextAt: 0x35, heads: lists.map((l) => l[0]), lasts: lists.map((l) => l[1]), guard: 100000, how: this.how },
      (k, dv, b, o) => {
        if (b[o + 0x0c] !== FINISH && b[o + 0x0c] !== JOB) return;
        const day = dv.getInt16(o, true), year = dv.getInt16(o + 2, true);
        if (b[o + 0x0c] === JOB) { jobs[k].push({ at: at(year, day), club: dv.getInt32(o + 8, true), taken: dv.getInt32(o + 0x0d, true) === 1 }); return; }
        found[k].push({ y: seasonOf(year, day), fin: [year, day], club: dv.getInt32(o + 8, true), comp: dv.getInt32(o + 0x0d, true), pos: dv.getInt32(o + 0x15, true), ...windowOf(year, day) });
      });
    const names = await this.staffNames(lists.map((_, k) => ({ first: rv.getInt32(k * STAFF + 4, true), second: rv.getInt32(k * STAFF + 8, true), common: rv.getInt32(k * STAFF + 0x0c, true) })));
    this.humans = lists.map((_, k) => ({ place: n - 1 - k, row: first + k, name: names[k], club: rv.getInt32(k * STAFF + 0x39, true), order: found[k], jobs: jobs[k],
      seasons: [...found[k]].sort((a, b) => at(...a.fin) - at(...b.fin)) })).filter((p) => p.name);
    return this.humans;
  }

  // The seasons whose finish the game never wrote (C266). League::check_complete (0x689ad0) writes the finishes
  // (add_league_finish_records 0x86a070) only with the league's flag +0xe6 at 0. Croatia's three leagues begin a season with 1
  // (0x51497e, 0x515e80, 0x516f9e) and put it back only when no two neighbours of the table are level on points (0x514da8,
  // 0x516238, 0x517358); Italy and Russia, the others with the flag, clear it after their play-off. The final table is there:
  // the season is the manager's when he had taken the job and no job of his changed from CLOSING to the season's end. Its
  // finish is given the last day of a season, which every later save gives too.
  // Poland's first division (0x7c9450, 0x7c9b60) plays two groups of eight to November and two more to May. The finishes
  // are written after the first two, for only a table's own rounds are asked (0x689b3d) and the last groups are too small
  // (+0xa9 not above 8, 0x689b78): the place in the autumn's group, no finish at all. Such a season is the table's too.
  // Brazil's state championships end by May, and their table and title have that same year, not the one before: s.spring.
  async unwritten() {
    if (!this.humans.length || !this.file.has('nation.dat') || !this.file.has('club_comp.dat')) return;
    const nations = new Map(), leagues = new Set(), phased = new Set(), states = new Set();
    await this.rows('nation.dat', NATION, (dv, b, o) => { const name = latin1(b, o + 4, 51); if (name === 'Croatia' || name === 'Brazil' || PHASED.has(name)) nations.set(dv.getInt32(o, true), name); });
    if (nations.size) await this.rows('club_comp.dat', COMP, (dv, _, o) => {
      const name = nations.get(dv.getInt32(o + 0x5d, true));
      if (name === 'Brazil') { states.add(dv.getInt32(o, true)); return; }
      if (name) leagues.add(dv.getInt32(o, true));
      if (PHASED.has(name)) phased.add(dv.getInt32(o, true));
    });
    for (const p of this.humans) {
      p.seasons = p.seasons.filter((s) => s.fin[0] !== s.y || !phased.has(s.comp));
      for (const s of p.seasons) if (states.has(s.comp) && s.fin[0] > s.y) Object.assign(s, { y: s.fin[0], from: at(s.fin[0], 0), to: at(s.fin[0], SEASON_DAY), spring: true });
    }
    const people = this.humans.filter((p) => p.jobs?.some((j) => j.taken));
    if (!leagues.size || !people.length || !this.file.has('club league history.tmp')) return;       // none in a save's first winter
    const index = await this.whole('club history.dat'), iv = dvOf(index), tables = new Map();
    const clubs = [...new Set(people.flatMap((p) => p.jobs.map((j) => j.club)))].filter((c) => c >= 0 && 12 + c * 16 <= index.length);
    const of = (o) => clubs.map((c) => iv.getInt32(o + c * 16, true));
    await follow(this.file, 'club league history.tmp', { step: LEAGUE_NODE, nextAt: 0x15, heads: of(4), lasts: of(8), guard: 1000, how: this.how }, (k, dv, _, o) => {
      const list = tables.get(clubs[k]) ?? []; tables.set(clubs[k], list);
      list.push({ comp: dv.getInt32(o, true), y: dv.getInt16(o + 4, true), pos: dv.getInt8(o + 6) + 1 });
    });
    for (const p of people) {
      const jobs = p.jobs.filter((j) => tables.has(j.club)).sort((a, b) => a.at - b.at), known = [...p.seasons];      // a national team has no table
      for (const [club, list] of tables) {
        for (const { comp, y, pos } of list) {
          const from = at(y + 1, CLOSING), to = at(y + 1, SEASON_DAY), job = jobs.filter((j) => j.at < from).at(-1);
          if (!leagues.has(comp) || this.g < to || !job?.taken || job.club !== club || jobs.some((j) => j.at >= from && j.at < to)) continue;
          if (list.filter((x) => x.y === y).length > 1 || known.some((s) => s.y === y && s.fin[0] === y + 1)) continue;
          p.seasons.push({ y, fin: [y + 1, SEASON_DAY - 1], club, comp, pos, ...windowOf(y + 1, SEASON_DAY - 1) });
        }
      }
      p.seasons.sort((a, b) => at(...a.fin) - at(...b.fin));
    }
  }

  // Each season's final table, its mark, and the club's trophies.
  // A league can have two tables a season (Argentina: August to December, February to May; seen in a save of the game's own
  // engine, 22 December 2026). The clubs' rows of both name the season's first year, the first half's first, and a title of
  // either half is a row of the year after. s.half: 0 a whole season, 1 its first half, 2 its second. A half that is not
  // sure yet (the first December of a save) counts as whole, and a title then waits for a sign (s.doubt).
  async marks() {
    if (this.marked) return;
    await this.managers();
    await this.unwritten();
    const all = (await this.managers()).flatMap((p) => p.seasons), want = new Map();      // league and season -> the rows of its table
    for (const s of all) for (const y of [s.y - 1, s.y]) want.set(s.comp * 65536 + y, [[], []]);
    const tabled = new Map(all.map((s) => [s.comp, new Set()]));      // league -> the seasons it has a table of
    let start = Infinity;                                           // the save's first season: older titles are the database's
    if (want.size) {
      const index = await this.whole('club history.dat'), iv = dvOf(index), clubs = Math.max(0, Math.min(iv.getInt32(0, true), Math.floor((index.length - 4 + 8) / 16)));
      const heads = new Int32Array(clubs), lasts = new Int32Array(clubs);
      for (let c = 0; c < clubs; c++) { heads[c] = iv.getInt32(4 + c * 16, true); lasts[c] = iv.getInt32(8 + c * 16, true); }
      // In the first winter the save has no such part yet: no league is over with all its stages (C276).
      if (this.file.has('club league history.tmp')) await follow(this.file, 'club league history.tmp', { step: LEAGUE_NODE, nextAt: 0x15, heads, lasts, guard: 1000, how: this.how }, (c, dv, b, o) => {
        const y = dv.getInt16(o + 4, true), rows = want.get(dv.getInt32(o, true) * 65536 + y)?.find((t) => !t.some((r) => r.club === c));
        start = Math.min(start, y);
        tabled.get(dv.getInt32(o, true))?.add(y);
        if (rows) {
          rows.push({ pos: dv.getInt8(o + 6) + 1, club: c, p: b[o + 0x0b], w: b[o + 0x0c], d: b[o + 0x0d], l: b[o + 0x0e],
            gf: dv.getInt16(o + 0x0f, true), ga: dv.getInt16(o + 0x11, true), pts: dv.getInt16(o + 0x13, true) });
        }
      });
    }
    // No table at all: the first winter. The managers' first finish is then of the save's first season.
    if (start === Infinity) start = Math.min(...all.map((s) => s.y));
    this.start = start;
    const mine = new Set(all.map((s) => s.club)), titles = new Map(all.map((s) => [s.comp, []]));    // league -> its titles, any club's
    const doubled = (s, y) => want.get(s.comp * 65536 + y)[1].length > 1;
    this.rowsWon = [];
    if (mine.size) {
      await this.rows(this.need('club_comp_history.dat'), HIST, (dv, _, o) => {
        const first = dv.getInt32(o + 0x0a, true), second = dv.getInt32(o + 0x0e, true), row = { comp: dv.getInt32(o + 4, true), year: dv.getUint16(o + 8, true), first, second };
        titles.get(row.comp)?.push(row);
        if (mine.has(first) || mine.has(second)) this.rowsWon.push(row);
      });
    }
    const inOrder = new Map([...titles].map(([comp, rows]) => [comp, titlesOf(tabled.get(comp), rows, start)]));
    const unplayed = (s) => s.half > 0 && s.lg?.[0] === 0;
    for (const p of this.humans) {
      p.seasons.forEach((s, i) => {
        const autumn = s.fin[0] === s.y && !s.spring, two = doubled(s, s.y), tables = want.get(s.comp * 65536 + s.y);
        s.half = two ? (autumn ? 1 : 2) : autumn && doubled(s, s.y - 1) ? 1 : 0;
        if (s.spring && two) this.springHalf(s, tables, p.seasons.find((x) => x !== s && x.comp === s.comp && x.club === s.club && x.y === s.y));
        else if (s.half === 1) s.from = at(s.y, SEASON_DAY); else if (s.half) s.from = at(s.y + 1, 0);
        const year = s.half && !s.spring ? s.y + 1 : s.fin[0], ends = at(s.spring ? s.y : s.y + 1, SEASON_DAY);      // of a half's title, and of both halves
        const table = tables[s.half === 2 ? 1 : 0].sort((a, b) => a.pos - b.pos), own = table.find((r) => r.club === s.club), places = new Set(table.map((r) => r.pos));
        s.table = table;
        s.mark = seasonMark({ fin: s.fin, club: s.club, comp: s.comp, pos: s.pos, table });
        s.key = keyOf(s.y, s.mark);
        s.lg = own ? [playedOf(own), own.w, own.d, own.l, own.gf, own.ga, own.pts] : null;
        s.whole = own?.pos === s.pos && table.every((_, k) => places.has(k + 1) || k + 1 > table.at(-1).pos);
        s.over = this.g >= s.to;
        // A league that ends around New Year: its title can have the next year on it (seasonrules.js titlesOf).
        const own1 = autumn && !s.half && s.y > start ? inOrder.get(s.comp)?.get(s.y) : null;
        const won = own1?.rows ?? titles.get(s.comp).filter((r) => r.year === year), title = won.find((r) => r.first === s.club);
        s.titled = won.length ? won[0].year : year;
        // Two titles a season: each is its table's first. One: it is the second half's, known once the season is over. The
        // first season's title of a league that ends in the autumn can be the database's (a season before the save) unless
        // it names the table's first two: then the club's matches say (results).
        const all2 = won.length >= 2 || !two, wholeYear = this.g >= ends;
        s.rivals = own1?.shared ? won.filter((r) => r.first === s.club).map((r) => r.second) : null;     // of its titles of that year, one is this season's perhaps
        s.doubt = Boolean(title) && (Boolean(s.rivals) || (!s.half && autumn && s.y <= start && !(s.pos === 1 && table.some((r) => r.pos === 2 && r.club === title.second))));
        s.champ = Boolean(title) && !s.doubt && (!s.half || (all2 ? s.pos === 1 : s.half === 2 && wholeYear));
        // The season's players' records hold both halves: all the goals they can add up to, and when they are put away.
        const both = (f) => {
          if (!s.half) return own ? f(own) : NaN;
          const [a, z] = tables.map((t2) => t2.find((x) => x.club === s.club));
          return a && z ? (carries(z) ? f(z) : f(a) + f(z)) : NaN;
        };
        s.goals = both((x) => x.gf); s.games = both(playedOf);
        s.sole = won.length === 1 ? title?.second : undefined;
        s.ends = s.spring ? at(s.y + 1, 0) : s.half ? ends : s.to;               // of the players' records: Brazil's are of the year
        s.late = autumn && s.y <= start ? at(s.y + 1, SEASON_DAY) : s.ends;     // perhaps a half
        // A second finish of the same time at the club: its matches begin where the first one's season ends.
        for (const e of p.seasons.slice(0, i)) if (!unplayed(e) && e.club === s.club && e.to > s.from && e.to < s.to) s.from = e.to;
      });
      // A place of the autumn that the season's final table doesn't have was no finish (Poland's, should another league do it).
      p.seasons = p.seasons.filter((s, i) => p.seasons.findIndex((x) => x.key === s.key) === i && !unplayed(s) && !(s.over && !s.half && s.fin[0] === s.y && s.lg && !s.whole && s.table.some((r) => r.club === s.club && r.pos !== s.pos)));
    }
    await this.loadComps();
    await this.loadClubs(mine);
    this.marked = true;
  }

  // Two tables in one spring (Bahia, Pernambuco): the manager's finishes in their order; one alone by the table that has
  // his place, else by its day (the first tables end in March). When the second began is known only with the first's finish.
  springHalf(s, tables, other) {
    const has = tables.map((t) => t.some((r) => r.club === s.club && r.pos === s.pos));
    s.half = other ? (at(...s.fin) < at(...other.fin) ? 1 : 2) : has[0] !== has[1] ? (has[0] ? 1 : 2) : s.fin[1] < 100 ? 1 : 2;
    if (s.half === 1) s.to = at(s.fin[0], s.fin[1] + 1); else if (!other) s.lost = true;
    else if (tables[0].find((r) => r.club === s.club)?.p) s.from = at(other.fin[0], other.fin[1] + 1);        // else all of the spring: the club joined only now (Bahia)
  }

  // ---- The results ----

  // The matches of the managers' clubs, every season in one read.
  async loadMatches() {
    if (this.matches) return;
    this.matches = new Map((await this.managers()).flatMap((p) => p.seasons).map((s) => [s.club, []]));
    this.since = Infinity;                                          // the first year whose fixtures the save still has
    const own = this.matches, early = this.early = new Map(this.rowsWon.filter((r) => r.year === this.start).map((r) => [r.comp, []]));
    await fixtureFiles(this.file, (name, count) => { if (count) this.since = Math.min(this.since, Number(/\d+/.exec(name)?.[0] ?? Infinity)); return count > 0; }, (dv, _, o) => {
      const home = dv.getInt32(o + 0x0c, true), away = dv.getInt32(o + 0x10, true), a = own.get(home), b = own.get(away);
      const comp = dv.getInt32(o, true), year = dv.getInt16(o + 0x28, true), all = year <= this.start + 1 && early.get(comp);
      if (!a && !b && !all) return;
      const hg = dv.getInt8(o + 0x43), ag = dv.getInt8(o + 0x44), day = dv.getInt16(o + 0x2a, true);
      if (hg < 0 || ag < 0 || year < 1900 || day < 0 || day > 365 || !this.firstTeam(comp)) return;
      const m = { comp, home, away, hg, ag, year, day, at: at(year, day), ord: ordinal(year, day) };
      if (all) all.push([m.ord, home, away]);
      a?.push(m);
      if (b !== a) b?.push(m);
    }, this.how);
    // Brazil's national league can end on 1 January: the season goes on to its last match, and the club's next one starts then.
    for (const p of this.humans) for (const s of p.seasons) {
      if (s.half || s.spring || s.fin[0] !== s.y || !s.lg) continue;          // no table: not over, or Argentina's first half
      const last = this.leagueOf(s).at(-1);
      if (!last || last.at < s.to) continue;
      for (const n of p.seasons) if (n !== s && n.club === s.club && n.from >= s.to && n.from <= last.at) n.from = last.at + 1;
      s.to = last.at + 1;
    }
  }
  // The club's league matches of a season of a calendar year.
  leagueOf(s) { return calendarSeason(this.matches.get(s.club).filter((m) => m.comp === s.comp), s.y); }

  // The match was its competition's final: no tie of two other clubs in the days before it (it was no earlier round; the
  // finalists' own semi-finals may be days before), and no match of anybody else after it.
  isFinal(m) {
    const two = [m.home, m.away];
    return !(this.early.get(m.comp) ?? []).some(([ord, h, a]) => ord >= m.ord - 6 && ord <= m.ord + BREAK && !(two.includes(h) && two.includes(a)) && (ord >= m.ord || !(two.includes(h) || two.includes(a))));
  }
  isTitle(s) {
    const list = this.leagueOf(s), last = list.at(-1), other = last?.home === s.club ? last.away : last?.home;
    if (!(list.length > s.games)) return false;                      // no more than the table's rounds: no play-off
    return s.rivals ? s.rivals.includes(other) : s.sole !== undefined && other === s.sole && this.isFinal(last);
  }

  // When each trophy and lost final of a club happened, but for its seasons' own leagues: [{ comp, won, at }]. A row
  // names a calendar year, and two editions of a cup can end in one: it is the run of matches whose last one was
  // against the row's other finalist. A row of the managers' years that fits none is left out and goes to this.odd.
  // The database has the winners of the year the game begins in too, from before its first match (C262): a row of that
  // year counts only with its final, and is the database's without one.
  placed(club) {
    const isFinal = (m) => this.isFinal(m);
    const mine = this.humans.flatMap((p) => p.seasons).filter((s) => s.club === club), leagues = new Set(mine.flatMap((s) => (s.half || s.fin[0] > s.y ? [s.y, s.y + 1] : [s.y, s.titled]).map((y) => `${s.comp}|${y}`)));
    const years = new Set(mine.flatMap((s) => [Math.floor(s.from / 1000), Math.floor((s.to - 1) / 1000)])), runs = new Map(), out = [];
    for (const m of [...this.matches.get(club)].sort((a, b) => a.ord - b.ord)) {
      const list = runs.get(m.comp) ?? [], last = list.at(-1);
      if (last && m.ord - last.at(-1).ord <= BREAK) last.push(m); else list.push([m]);
      runs.set(m.comp, list);
    }
    for (const r of this.rowsWon) {
      if ((r.first !== club && r.second !== club) || leagues.has(`${r.comp}|${r.year}`) || !this.firstTeam(r.comp)) continue;
      const won = r.first === club, other = won ? r.second : r.first, ends = (runs.get(r.comp) ?? []).map((x) => x.at(-1)).filter((m) => m.year === r.year);
      const first = r.year === this.start, finals = ends.filter((m) => (m.home === other || m.away === other) && (!first || isFinal(m)));
      const fits = finals.length > 1 ? finals.filter((m) => { const d = m.home === club ? m.hg - m.ag : m.ag - m.hg; return won ? d >= 0 : d <= 0; }) : finals;
      const end = fits[0] ?? finals[0] ?? (ends.length === 1 && !first ? ends[0] : null);
      if (end) out.push({ comp: r.comp, won, at: end.at });
      else if (!first && (r.year > this.since || (r.year === this.since && ends.length)) && years.has(r.year)) this.odd.push({ comp: this.comps.get(r.comp), year: r.year, won, ends: ends.length });
    }
    return out;
  }

  // The results of these seasons: s.res and s.rk, or s.none when their matches are no longer in the save.
  async results(list) {
    if (!list.length) return;
    await this.loadMatches();
    this.odd = [];
    const cache = new Map(), games = new Map();
    for (const { s } of list) {
      if (!cache.has(s.club)) cache.set(s.club, this.placed(s.club));
      if (s.lost || this.since > Math.floor(s.from / 1000)) { s.none = 1; continue; }
      const mine = this.matches.get(s.club).filter((m) => m.at >= s.from && m.at < s.to).map((m) => {
        const home = m.home === s.club;
        return { ...m, us: home ? m.hg : m.ag, them: home ? m.ag : m.hg, atHome: home, other: home ? m.away : m.home };
      });
      // The doubtful title: the league began before the summer, so its season is the year's, and so is the title. Or the
      // league's last match was the final against the other club of the only title of that year (Brazil's in December 2001).
      if (s.doubt && this.isTitle(s)) { s.champ = true; s.doubt = false; }
      if (s.doubt && !s.rivals && this.matches.get(s.club).some((m) => m.comp === s.comp && m.year === s.y && m.day < SEASON_DAY)) { s.champ = true; s.doubt = false; }
      const by = (sign) => mine.filter((m) => (m.us - m.them) * sign > 0).sort((a, b) => sign * ((b.us - b.them) - (a.us - a.them)) || (sign > 0 ? b.us - a.us : b.them - a.them) || a.at - b.at)[0];
      games.set(s, [by(1), by(-1)]);
      const got = cache.get(s.club).filter((t) => t.at >= s.from && t.at < s.to), name = (c) => [c, this.comps.get(c) ?? ''];
      const comps = (won) => [...new Set(got.filter((t) => t.won === won).map((t) => t.comp))];
      const won = comps(true), rec = mine.reduce((r, m) => [r[0] + (m.us > m.them), r[1] + (m.us === m.them), r[2] + (m.us < m.them), r[3] + m.us, r[4] + m.them], [0, 0, 0, 0, 0]);
      s.res = { g: this.g, rec, won: [...(s.champ ? [s.comp] : []), ...won].map(name), lost: comps(false).filter((c) => !won.includes(c)).map(name) };
      s.rk = resultKey(mine.map((m) => [m.year, m.day, m.comp, m.home, m.away, m.hg, m.ag]).sort((a, b) => { for (let i = 0; i < 7; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; }));
    }
    await this.loadClubs([...games.values()].flat().filter(Boolean).map((m) => m.other));
    for (const [s, [big, bad]] of games) {
      const show = (m) => (m ? [m.us, m.them, this.clubs.get(m.other), this.comps.get(m.comp) ?? '', m.atHome ? 1 : 0] : null);
      s.res.big = show(big); s.res.bad = show(bad);
    }
  }

  // ---- The players ----

  // The players of these seasons: s.ppl (diary.js), or null while the season's records are not in the save yet.
  async players(list) {
    if (!list.length) return;
    const ps = await this.whole('player stats.dat'), pv = dvOf(ps), entries = 8 + pv.getInt32(4, true) * STATS_RECORD;
    if (entries < 8 || entries + 4 > ps.length) throw damaged('player stats.dat');
    const count = Math.max(0, Math.min(pv.getInt32(entries, true), Math.floor((ps.length - entries - 4) / STATS_ENTRY)));
    const heads = new Int32Array(count), lasts = new Int32Array(count);
    for (let d = 0; d < count; d++) { heads[d] = pv.getInt32(entries + 4 + d * STATS_ENTRY + 0x18, true); lasts[d] = pv.getInt32(entries + 4 + d * STATS_ENTRY + 0x1c, true); }
    const byYear = new Map(), jobs = [];                            // one job a club and season (two managers, two leagues)
    for (const { s } of list) {
      let j = jobs.find((x) => x.club === s.club && x.y === s.y);
      if (!j) { j = { club: s.club, y: s.y, p: new Map(), in: null, out: null }; jobs.push(j); byYear.set(s.y, [...(byYear.get(s.y) ?? []), j]); }
    }
    // A move: the fee is on the last record at the old club, the new club is the next one in the player's list.
    const nowAt = new Int32Array(count).fill(-1), leaving = new Map();
    const best = (x, d, fee, club) => (!x || fee > x.fee || (fee === x.fee && d < x.d) ? { d, fee, club } : x);
    await follow(this.file, this.need('player stats history.tmp'), { step: STATS_NODE, nextAt: 0x2b, heads, lasts, guard: 4000, how: this.how }, (d, dv, b, o) => {
      const c = dv.getInt32(o + 2, true);
      if (c !== nowAt[d]) {
        const l = leaving.get(d);
        if (l) {
          leaving.delete(d);
          for (const { y, fee } of l) for (const j of byYear.get(y)) {
            const from = nowAt[d];
            if (c === j.club && !(j.seenIn ??= new Set()).has(d)) { j.seenIn.add(d); j.in = best(j.in, d, fee, from); }
            if (from === j.club && !(j.seenOut ??= new Set()).has(d)) { j.seenOut.add(d); j.out = best(j.out, d, fee, c); }
          }
        }
        nowAt[d] = c;
      }
      const y = dv.getInt16(o, true), year = byYear.get(y);
      if (!year) return;
      const kind = b[o + 0x2a], fee = dv.getInt32(o + 0x26, true);
      if (kind >> 3 === LEAGUE) {
        for (const j of year) {
          if (j.club !== c) continue;
          const x = j.p.get(d) ?? [0, 0, 0, 0];
          x[0] += b[o + 6]; x[1] += b[o + 8]; x[2] += dv.getInt16(o + 0x14, true); x[3] += b[o + 0x13];
          j.p.set(d, x);
        }
      }
      if (fee >= 0 && (kind & 7) === 0) { const l = leaving.get(d); if (l) l.push({ y, fee }); else leaving.set(d, [{ y, fee }]); }
    });
    const want = new Set(jobs.flatMap((j) => [...[...j.p].filter(([, x]) => x[0] > 0).map(([d]) => d), ...[j.in, j.out].filter(Boolean).map((m) => m.d)])), who = new Map();
    const staff = this.table(6, STAFF);
    if (want.size) {
      await this.rows(staff.file, STAFF, (dv, _, o) => { const d = dv.getInt32(o + 0x61, true); if (want.has(d)) who.set(d, { first: dv.getInt32(o + 4, true), second: dv.getInt32(o + 8, true), common: dv.getInt32(o + 0x0c, true) }); });
    }
    const ids = [...who.keys()], names = new Map((await this.staffNames([...who.values()])).map((n, k) => [ids[k], n]));
    await this.loadClubs(jobs.flatMap((j) => [j.in, j.out].filter(Boolean).map((m) => m.club)));
    await this.loadMatches();
    const move = (m) => (m ? [names.get(m.d) ?? '', m.fee, this.clubs.get(m.club) ?? ''] : undefined);
    for (const { s } of list) {
      const j = jobs.find((x) => x.club === s.club && x.y === s.y);
      const p = [...j.p].filter(([, x]) => x[0] > 0).sort((a, b) => a[0] - b[0]).map(([d, x]) => [d, names.get(d) ?? '', ...x]);
      const found = p.reduce((n, x) => n + x[3], 0), all = this.allGoals(s);
      const missing = all === undefined ? s.goals - found : Math.max(0, all - found);      // NaN: not known
      const done = (this.g >= s.ends && missing >= 0 && missing <= FEW_GOALS) || daysAfter(this.g, s.late) >= ARCHIVED;
      s.ppl = p.length || done ? { g: this.g, ...(done ? { done: 1 } : {}), ...(all === undefined ? {} : { all }), p, ...(j.in ? { in: move(j.in) } : {}), ...(j.out ? { out: move(j.out) } : {}) } : null;
    }
  }

  // The goals of the club that its players' league records of a whole season can hold: they count play-offs, which the
  // table does not (C263); the table counts Japan's extra time, which the matches do not. undefined: not every match is
  // in the save, or only one half of a season is known (the records are of both, and so are these goals).
  allGoals(s) {
    if (!s.lg || !(s.games > 0)) return undefined;
    const from = s.half ? at(s.y, SEASON_DAY) : s.from, to = s.half ? at(s.y + 1, SEASON_DAY) : s.to;
    const mine = this.matches.get(s.club).filter((m) => m.comp === s.comp && m.at >= from && m.at < to);
    return mine.length < s.games ? undefined : Math.max(s.goals, mine.reduce((n, m) => n + (m.home === s.club ? m.hg : m.ag), 0));
  }

  // ---- What the diary asks ----

  // The seasons as diary.js addLook takes them; results only where they were read.
  shown(p) {
    return { place: p.place, name: p.name, g: this.g, seasons: p.seasons.map((s) => ({ y: s.y, fin: s.fin, club: [s.club, this.clubs.get(s.club) ?? ''],
      comp: [s.comp, this.comps.get(s.comp) ?? ''], pos: s.pos, mark: s.mark, lg: s.lg, champ: s.champ, whole: s.whole, over: s.over, half: s.half,
      ...(s.res ? { res: s.res, rk: s.rk } : {}), ...(s.none ? { none: 1 } : {}) })) };
  }

  // The look after a save: { g, places, odd }. results false: the finishes, tables and league titles alone. known:
  // { '<place>|<season key>': 1 a season the diary has, 2 one whose results it has too, 3 one of a removed career }. The
  // results are read for the seasons that lack them, the last one (a cup final can have been played again), and the one
  // before a new season (which of its endings the new one follows).
  async look({ results = true, known = {} } = {}) {
    await this.marks();
    const list = [];
    for (const p of this.humans) {
      const of = (s) => known[id(p.place, s.key)] ?? 0;
      if (!results || p.seasons.some((s) => of(s) === 3)) continue;
      p.seasons.forEach((s, i) => { const next = p.seasons[i + 1]; if (of(s) < 2 || !next || !of(next)) list.push({ p, s }); });
    }
    await this.results(list);
    return { g: this.g, places: this.humans.filter((p) => p.seasons.length).map((p) => this.shown(p)), odd: this.odd ?? [] };
  }

  // The results and players of some seasons, [{ place, key }]: { g, places, people: [{ place, key, ppl }], odd }. A season
  // that this save does not have is left out.
  async read(ids, { results = true } = {}) {
    await this.marks();
    const list = ids.map(({ place, key }) => { const p = this.humans.find((x) => x.place === place); return { p, s: p?.seasons.find((x) => x.key === key) }; }).filter((x) => x.s);
    if (results) await this.results(list.filter(({ s }) => !s.res && !s.none));
    await this.players(list);
    const places = new Set(list.map((x) => x.p));
    return { g: this.g, places: [...places].map((p) => this.shown(p)), people: list.filter(({ s }) => s.ppl).map(({ p, s }) => ({ place: p.place, key: s.key, ppl: s.ppl })), odd: this.odd ?? [] };
  }
}

// ---- Beside the page ----

// The worker's side (diaryworker.js): one save, one call at a time. port: the worker's own global.
export function serve(port) {
  let reader = null;
  port.onmessage = async ({ data: { n, blob, call, args } }) => {
    try {
      if (blob) reader = SaveReader.open(blob);
      const r = await reader;
      port.postMessage({ n, value: await (call === 'read' ? r.read(...args) : r.look(...args)) });
    } catch (e) { port.postMessage({ n, error: { key: e.key, vars: e.vars, text: String(e.message) } }); }
  };
}

const stopped = () => Object.assign(new Error('stopped'), { stopped: true });
const moduleWorker = () => (typeof Worker === 'function' ? new Worker(new URL('./diaryworker.js', import.meta.url), { type: 'module' }) : null);
// A save's reader in a worker of its own: { look, read (SaveReader's), end() }. end ends the worker at once, whatever it
// does: what is asked then fails with { stopped: true }. A browser that has no module workers reads in the page.
export function readerOf(blob, { makeWorker = moduleWorker } = {}) {
  const waiting = new Map();
  let worker = null, ended = false, answered = false, page = null, asked = 0;
  const inPage = async (call, args) => {
    page ??= SaveReader.open(blob, { check: () => { if (ended) throw stopped(); } });
    return (await page)[call](...args);
  };
  try { worker = makeWorker(); } catch { worker = null; }
  if (worker) {
    worker.onmessage = ({ data: { n, value, error } }) => {
      const w = waiting.get(n);
      answered = true; waiting.delete(n);
      if (error) w?.fail(Object.assign(new Error(error.text), error.key ? { key: error.key, vars: error.vars } : {})); else w?.done(value);
    };
    // A worker that never started: its calls are done here. One that broke later (out of memory) is not tried again here.
    worker.onerror = (e) => {
      e?.preventDefault?.();
      const calls = [...waiting.values()];
      waiting.clear(); worker?.terminate(); worker = null;
      if (answered) ended = true;
      for (const w of calls) if (answered) w.fail(new Error('the reader broke off')); else inPage(w.call, w.args).then(w.done, w.fail);
    };
    worker.onmessageerror = worker.onerror;
  }
  const ask = (call) => (...args) => {
    if (ended) return Promise.reject(stopped());
    if (!worker) return inPage(call, args);
    return new Promise((done, failed) => {
      const n = ++asked;
      waiting.set(n, { call, args, done, fail: failed });
      worker.postMessage({ n, call, args, ...(n === 1 ? { blob } : {}) });
    });
  };
  return { look: ask('look'), read: ask('read'), end() {
    ended = true;
    worker?.terminate(); worker = null;
    for (const w of waiting.values()) w.fail(stopped());
    waiting.clear();
  } };
}
