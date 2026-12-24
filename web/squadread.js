// The reader of Progress between saves (web/README.md, "Progress between saves"): what squadchange.js compares, from one
// save, a piece at a time (savepieces.js: no part of the save is ever whole in memory, but its few small ones). Read only.
// - peek(): the game's date and its managers, from the save's own summary, and how many people it has: a few kB, to tell the
//   saves of a career apart;
// - facts(): one number for each person of the save (who he is), his potential, his club and the one he plays for, the clubs' names, the human
//   managers and their Short Lists. The potential is only there to tell two careers apart; the page never shows it;
// - people(rows): these players as the game shows them.
// The layouts are savedit.js's and shortlist.js's (their heads name the original's functions). No i18n import, nothing of the
// page: it runs in squadworker.js, in the page where there are no module workers, and in Node.
import { ATTRIBUTES, CLUB_SIZE as CLUB, NAME_SIZE as NAME, PLAYER_SIZE as PLAYER, positionText, readDate, SaveFile, shown, STAFF_SIZE as STAFF, tablesOf } from './savedit.js';
import { bytesAt, Pieces, readerOf } from './savepieces.js';
import { MEMBER as LISTS, parseSearches } from './shortlist.js';

export const SQUAD_CALLS = ['peek', 'facts', 'people'];
const HUMANS = 16;                       // the last staff rows are the human managers' places (load_database 0x528540)
const GAME_DATE = 0xf85;                 // general.dat: the game's date (save_game_data 0x82e430)
const SUMMARY = 4 + 0x7e4, PLACE = 0x78; // general.dat: each place's manager and club, as text (0x5920e1)
const STATES = 4007, STATE = 79;         // general.dat: a record a staff row; the count is before it (save_game_data 0x82e91b)
const CONTRACT = 80, TALK = 21;          // contract.dat (0x4dc3a0): the talks, then the contracts, each with its count before it
const REMOVED = 1;                       // a player taken off a Short List (contains_player 0x7af600)

const fail = ({ key, vars }) => Object.assign(new Error(vars ? key.replace(/\{(\w+)\}/g, (_, k) => vars[k]) : key), { key, vars });
const latin1 = (b, o, n) => { let s = ''; for (let i = 0; i < n && b[o + i]; i++) s += String.fromCharCode(b[o + i]); return s; };
const dvOf = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const FNV = 0x811c9dc5, mix = (h, x) => Math.imul(h ^ x, 0x01000193);
// A name's number: FNV-1a of its bytes, the same in every save, whatever row the name has.
const textNumber = (b, o, n) => { let h = FNV; for (let i = 0; i < n && b[o + i]; i++) h = mix(h, b[o + i]); return h; };

export class SquadReader {
  // how: { check }, called before each piece; what it throws ends the read.
  static async open(blob, how = {}) {
    const r = new SquadReader();
    r.how = how;
    r.file = await SaveFile.open(blob);
    r.tables = tablesOf(await r.whole('index.dat'));
    return r;
  }

  need(name) { if (!this.file.has(name)) throw fail({ key: 'the saved game has no {name}', vars: { name } }); return name; }
  whole(name) { return bytesAt(this.file, this.need(name), 0, this.file.member(name).size, this.how); }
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

  async peek() {
    const b = await bytesAt(this.file, this.need('general.dat'), 0, GAME_DATE + 8, this.how), managers = [];
    if (b.length < GAME_DATE + 8) throw fail({ key: 'the part {part} of the save is damaged', vars: { part: 'general.dat' } });
    for (let place = 0; place < HUMANS; place++) {
      const name = latin1(b, SUMMARY + place * PLACE, 60).trim();
      if (name && b[SUMMARY + place * PLACE] >= 0x20) managers.push({ place, name, clubName: latin1(b, SUMMARY + place * PLACE + 60, 60) });
    }
    return { date: readDate(b, GAME_DATE), managers, people: this.table(6, STAFF).count };
  }

  async facts() {
    const staff = this.table(6, STAFF), n = staff.count, players = this.table(10, PLAYER), first = Math.max(0, n - HUMANS);
    const { date } = await this.peek(), names = [], places = [];
    for (const t of [13, 14, 15]) {
      const list = this.table(t, NAME), out = new Int32Array(list.count);
      await this.rows(list.file, NAME, (_, b, o, k) => { out[k] = textNumber(b, o, 51); });
      names.push(out);
    }
    const who = new Int32Array(n), at = new Int32Array(n), pa = new Int16Array(n).fill(-1);
    // Each person's player record. Two can name one: who retired keeps his number, and the game gives the record to a youth player.
    const recordOf = new Int32Array(n).fill(-1), potential = new Int16Array(players.count);
    await this.rows(staff.file, STAFF, (dv, b, o, row) => {
      const d = dv.getInt32(o + 0x61, true);
      let h = FNV;
      names.forEach((list, k) => { h = mix(h, list[dv.getInt32(o + 4 + 4 * k, true)] ?? 0); });
      who[row] = mix(h, dv.getInt32(o + 0x10, true));                 // the day and the year he was born
      at[row] = dv.getInt32(o + 0x39, true);
      if (d >= 0 && d < players.count) recordOf[row] = d;
      else if (row >= first && b[o + 0x5f] !== 0) places.push({ place: n - 1 - row, row, club: at[row], names: [0, 1, 2].map((k) => dv.getInt32(o + 4 + 4 * k, true)) });
    });
    await this.rows(players.file, PLAYER, (dv, _, o, d) => { potential[d] = Math.max(0, dv.getInt16(o + 7, true)); });
    recordOf.forEach((d, row) => { if (d >= 0) pa[row] = potential[d]; });
    const club = at.slice();
    for (const [row, c] of await this.contracts((_, lent) => lent)) if (c.club !== null) club[row] = c.club;
    const clubs = [];
    for (const t of [0, 1]) await this.rows(this.table(t, CLUB).file, CLUB, (dv, b, o) => { clubs.push([dv.getInt32(o, true), latin1(b, o + 4, 51)]); });
    const lists = await this.shortLists(), text = await this.namesOf(places.map((p) => p.names));
    const managers = places.map((p, i) => ({ place: p.place, name: text[i], club: p.club, list: lists.get(p.row) ?? [] })).filter((m) => m.name).sort((a, b) => a.place - b.place);
    return { date, managers, who, pa, club, at, clubs };
  }

  // The Short List of each manager's staff row: the staff rows on it.
  async shortLists() {
    const out = new Map();
    if (!this.file.has(LISTS)) return out;
    for (const s of parseSearches(await this.whole(LISTS)).searches) {
      if (s.slot === 0) out.set(s.manager, s.results.filter((r) => !(r[0x20] & REMOVED)).map((r) => dvOf(r).getInt32(0x0c, true)));
    }
    return out;
  }

  // The names of [first, second, common] ids: the common name, or the first and the second.
  async namesOf(list) {
    const text = [];
    for (const [k, t] of [13, 14, 15].entries()) {
      const want = new Set(list.map((x) => x[k])), out = new Map();
      if (list.length) await this.rows(this.table(t, NAME).file, NAME, (_, b, o, i) => { if (want.has(i)) out.set(i, latin1(b, o, 51)); });
      text.push(out);
    }
    return list.map(([f, s, c]) => text[2].get(c) || `${text[0].get(f) ?? ''} ${text[1].get(s) ?? ''}`.trim());
  }

  // What the game knows of these people beside their row: Map row -> { retired, wage, end, club }, the last three of the main
  // contract (null without one). want(row, lent): lent, whether he is on loan. general.dat's record of a person names his main
  // contract and his loan's (get_loan_contract 0x4cf6f9). His staff row has a wage of its own (+0x4e) that the game does not keep:
  // it is 0 for most of a new game. Its club (+0x39) is the one he plays for, so on a loan only the contract names his own club.
  async contracts(want) {
    const out = new Map(), main = new Map();
    if (!this.file.has('general.dat')) return out;
    await this.spaced('general.dat', STATES, STATE, this.table(6, STAFF).count, (dv, b, o, row) => {
      if (!want(row, dv.getInt32(o + 4, true) >= 0)) return;
      const c = { row, retired: ((b[o + 0x0b] >> 4) & 3) === 2, wage: 0, end: null, club: null };
      out.set(row, c);
      if (dv.getInt32(o, true) >= 0) main.set(dv.getInt32(o, true), c);
    });
    if (!main.size || !this.file.has('contract.dat')) return out;
    const int = async (o) => dvOf(await bytesAt(this.file, 'contract.dat', o, 4, this.how)).getInt32(0, true);
    const from = 4 + (await int(0)) * TALK;
    await this.spaced('contract.dat', from + 4, CONTRACT, await int(from), (dv, b, o, k) => {
      const c = main.get(k);
      if (c && dv.getInt32(o, true) === c.row) Object.assign(c, { club: dv.getInt32(o + 4, true), wage: dv.getInt32(o + 0x0c, true), end: readDate(b, o + 0x2d) });
    });
    return out;
  }

  // These players: [{ row, name, club (his own), at (the one he plays for: another one on loan), born, age, value, wage, contract
  // (its end), retired, pos (the text), positions (12 ratings), attrs (ATTRIBUTES' order) }]. A row without a player's record is
  // { row, name, club, at, retired, out: true }.
  async people(rows) {
    const staff = this.table(6, STAFF), players = this.table(10, PLAYER), want = new Set(rows), found = new Map(), byPlayer = new Map();   // byPlayer: record -> its people (facts)
    await this.rows(staff.file, STAFF, (dv, b, o, row) => {
      if (!want.has(row)) return;
      const d = dv.getInt32(o + 0x61, true), at = dv.getInt32(o + 0x39, true);
      const p = { row, name: '', club: at, at, born: readDate(b, o + 0x10), retired: false, ids: [0, 1, 2].map((k) => dv.getInt32(o + 4 + 4 * k, true)), staff: b.slice(o, o + STAFF) };
      found.set(row, p);
      if (d >= 0 && d < players.count) byPlayer.set(d, [...(byPlayer.get(d) ?? []), p]); else p.out = true;
    });
    await this.rows(players.file, PLAYER, (dv, b, o, d) => {
      for (const p of byPlayer.get(d) ?? []) {
        const s = p.staff, sv = dvOf(s), ability = dv.getInt16(o + 5, true), positions = [...b.subarray(o + 0x0f, o + 0x1b)];
        Object.assign(p, { age: sv.getUint16(0x18, true), value: sv.getInt32(0x52, true), wage: 0, contract: null, positions, pos: positionText(positions),
          attrs: ATTRIBUTES.map((a) => shown(a, a.from === 'staff' ? s[a.off] : b[o + a.off], ability, positions[0])) });
      }
    });
    const lent = new Set();
    for (const [row, c] of await this.contracts((r, l) => { if (l) lent.add(r); return want.has(r); })) {
      const p = found.get(row);
      if (!p) continue;
      p.retired = c.retired;
      if (!p.out) Object.assign(p, { wage: c.wage, contract: c.end }, lent.has(row) && c.club !== null ? { club: c.club } : {});
    }
    const list = rows.map((row) => found.get(row)).filter(Boolean), names = await this.namesOf(list.map((p) => p.ids));
    return list.map(({ ids, staff: _, ...p }, i) => ({ ...p, name: names[i] }));
  }

  // The records of step bytes from a place in a part that is no whole number of them: fn(dv, b, o, its number).
  async spaced(name, start, step, count, fn) {
    const p = new Pieces(this.file, name, 1, this.how), half = new Uint8Array(step), hv = dvOf(half);
    let k = 0, have = 0;
    for (let x; k < count && (x = await p.next());) {
      let o = Math.max(0, start - x.base);
      while (k < count && o < x.n) {
        if (!have && o + step <= x.n) { fn(x.dv, x.b, o, k++); o += step; continue; }
        const m = Math.min(step - have, x.n - o);
        half.set(x.b.subarray(o, o + m), have); have += m; o += m;
        if (have === step) { fn(hv, half, 0, k++); have = 0; }
      }
    }
  }
}

const makeWorker = () => (typeof Worker === 'function' ? new Worker(new URL('./squadworker.js', import.meta.url), { type: 'module' }) : null);
// A save's reader in a worker of its own: { peek, facts, people (SquadReader's), end() }.
export const squadReaderOf = (blob, options = {}) => readerOf(blob, { makeWorker, open: (b, how) => SquadReader.open(b, how), calls: SQUAD_CALLS, ...options });
