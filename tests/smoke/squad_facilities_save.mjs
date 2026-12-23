// The save reader of squad_facilities_run.py, over the page's own reader of saves (web/savedit.js).
//   node squad_facilities_save.mjs <save> [survey | fill <new save>]
// One JSON object: { players: { case: { name, status, club } }, clubs: { words: { name, level } } }. The players and clubs
// are picked from the save by rule, each with a name that the game's Find lists alone, so no name stands in the check:
//   status1..status7  a computer club's player with that status, his club assessed (any_squad_status.c)
//   default           a player of a club never assessed: status 2 as every contract starts with (0x85e9c1)
//   loan              on loan from a computer club that is assessed: the lender's status
//   free              no club
//   own               Arsenal's (the human's club in start.sav)
//   top, good, adequate, some, major, awful   a club with each of the six texts of 0x461506..0x46159f
// fill <new save>: the same, and the new save has three bonuses and all five clauses in the contract of status5, so his tab has
// no row left in classic mode (12 rows). No player of the saves has so many. And status2 gets the contract of a player that the
// game has just created: from one day to the same day a year later (0x85eda4), as no player of start.sav is one.
// survey: a line for each kind of club instead, how many players have each status (docs/research/2026-12-23-squad-status-and-facilities.md).
import { readFileSync, writeFileSync } from 'node:fs';
import { SaveGame } from '../../web/savedit.js';

const game = await SaveGame.open(new Blob([readFileSync(process.argv[2])]));
await game.loadMore();
await game.file.load(['transfer.dat']);
const view = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const staff = game.staff.dv, STAFF = 0x6e, CLUB = 581, SLOTS = 40 * 0x25;

// transfer.dat, the part of Shortlist_Manager::save 0x83b370: 9 bytes for each club, first the address of its 40 slots (they
// were allocated one after the other), then the slots themselves. Byte +0x23 of a club's first slot is 0xff until the club
// is assessed (0x83cbb4). National sides have a place too.
const T = game.file.read('transfer.dat'), t = view(T);
const clubs = game.clubTables[0], total = clubs.count + game.clubTables[1].count;
const address = (at, i) => t.getUint32(at + 9 * i, true);
const isTable = (at) => {
  if (address(at, 0) < 0x10000 || address(at, 1) - address(at, 0) > SLOTS + 64) return false;
  let near = 0;
  for (let i = 1; i < total; i++) {
    const step = address(at, i) - address(at, i - 1);
    if (step < SLOTS) return false;
    if (step < SLOTS + 64) near++;
  }
  return near > total * 0.9;
};
let at = 0;
while (!isTable(at)) if (++at + (9 + SLOTS) * total > T.length) throw new Error('no table of shortlists in transfer.dat');
const assessed = (club) => T[at + 9 * total + SLOTS * club + 0x23] !== 0xff;

// contract.dat (0x4dc3a0): n talks of 21 bytes, then n contracts of 80. A player on loan has two: staff +0x39 is the club that
// borrowed him, and his main contract (0x4cf5a0), the one the Contract tab shows, is the other club's.
const C = game.file.read('contract.dat'), c = view(C), start = 4 + c.getInt32(0, true) * 21 + 4;
// The rows that the original gives a contract (0x87cd90): Type, Wages, Expires, Notes, the bonuses and the clauses, or None.
const rowsOf = (o) => 4 + Math.max(1, [0, 1, 2].filter((i) => c.getInt32(o + 0x10 + 4 * i, true) >= 0).length) +
  Math.max(1, [0, 1, 2, 3, 4].filter((i) => C[o + 0x1c + i]).length);
const main = new Map(), loan = new Set(), here = new Map();
for (let o = start, k = c.getInt32(start - 4, true); k--; o += 80) {
  const id = c.getInt32(o, true), club = c.getInt32(o + 4, true);
  if (id < 0 || id >= game.staff.count || club < 0) continue;
  const lent = club !== staff.getInt32(id * STAFF + 0x39, true);
  if (lent) loan.add(id);
  if (lent || !main.has(id)) main.set(id, { club, status: C[o + 0x4f] >> 4, rows: rowsOf(o), at: o });
  if (!lent) here.set(id, o);
}
for (const id of loan) if (main.has(id)) main.get(id).rows += 1 + (here.has(id) ? !C[here.get(id) + 0x1c] + !C[here.get(id) + 0x1d] : 2);
const people = game.players();
const word = (club) => {        // 0x461506..0x46159f
  const level = clubs.dv.getInt8(club * CLUB + 0x7f), most = Math.trunc(clubs.dv.getInt16(club * CLUB + 0x80, true) / Math.max(1, level));
  return level > 15 ? 'top' : most <= 400 ? 'good' : most <= 600 ? 'adequate' : most <= 800 ? 'some' : most <= 1000 ? 'major' : 'awful';
};
if (process.argv[3] === 'survey') {
  const rows = {}, long = [];
  for (const p of people) {
    const m = main.get(p.row);
    if (!m || m.club < 0 || m.club >= clubs.count) continue;
    const small = clubs.dv.getInt16(m.club * CLUB + 0x80, true) < 4000;
    const r = rows[`${assessed(m.club) ? 'assessed' : 'never assessed'}, reputation ${small ? 'below' : 'from'} 4000`] ??= { clubs: new Set(), status: Array(8).fill(0) };
    r.clubs.add(m.club), r.status[m.status]++;
    if (assessed(m.club) && m.status) long[m.rows] = (long[m.rows] ?? 0) + 1;
  }
  for (const [k, r] of Object.entries(rows)) console.log(`${k}: ${r.clubs.size} clubs, status 0 to 7: ${r.status.join(' ')}`);
  console.log(`rows of the Contract tab, players: ${Object.entries(long).map(([n, k]) => `${n}: ${k}`).join(', ')}`);
} else {
  const plain = (s) => /^[A-Z][a-z]{4,11}$/.test(s);
  const lower = people.map((p) => p.name.toLowerCase()), clubNames = [...Array(clubs.count).keys()].map((i) => game.clubs.get(i) ?? '');
  const alone = (name) => lower.filter((n) => n.includes(name.toLowerCase())).length === 1;
  const own = clubNames.indexOf('Arsenal');
  const kind = (p) => {
    const m = main.get(p.row);
    if (!m || m.club < 0) return p.clubId < 0 && !loan.has(p.row) ? 'free' : '';
    if (loan.has(p.row)) return m.club !== own && assessed(m.club) && m.status ? 'loan' : '';
    if (m.club === own) return 'own';
    return !assessed(m.club) ? (m.status === 2 ? 'default' : '') : m.status ? `status${m.status}` : '';
  };
  const out = { players: {}, clubs: {} };
  for (const p of people) {
    const k = kind(p), name = p.name.split(/[ ,]+/).pop();
    if (!k || out.players[k] || !plain(name) || !alone(name)) continue;
    out.players[k] = { name, status: main.get(p.row)?.status ?? 0, club: clubNames[main.get(p.row)?.club] ?? '' };
  }
  for (let i = 0; i < clubs.count; i++) {
    const w = word(i), n = clubNames[i];
    if (out.clubs[w] || !plain(n) || clubNames.filter((x) => x.toLowerCase().includes(n.toLowerCase())).length > 1) continue;
    out.clubs[w] = { name: n, level: clubs.dv.getInt8(i * CLUB + 0x7f) };
  }
  if (process.argv[3] === 'fill') {
    const o = main.get(people.find((p) => p.name.endsWith(out.players.status5.name)).row).at;
    for (const i of [0, 1, 2]) c.setInt32(o + 0x10 + 4 * i, 100, true);
    C.fill(1, o + 0x1c, o + 0x21);
    const created = main.get(people.find((p) => p.name.endsWith(out.players.status2.name)).row).at;
    for (const [i, year] of [[0x25, 2001], [0x2d, 2002]]) {         // 30 June
      c.setInt16(created + i, 180, true), c.setUint16(created + i + 2, year, true), c.setUint32(created + i + 4, 0, true);
    }
    game.file.changed('contract.dat');
    writeFileSync(process.argv[4], new Uint8Array(await game.file.toBlob().arrayBuffer()));
  }
  console.log(JSON.stringify(out, null, 1));
}
