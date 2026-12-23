// A small saved game with injured and banned players and a next match, in the save's layouts (docs/research/
// 2026-12-23-injuries-and-bans-in-a-save.md): unavailable.test.js and unavailable-check.mjs read it. 20 October 2001.
import { builtSave } from './career-fake.mjs';

export const YORK = 0, LEEDS = 2, BURY = 3, LEAGUE = 7, CUP = 70, RESERVES = 900, FRIENDLY = 901;
// (club 1 is left out: the national team of fakes.mjs has that id)
export const TODAY = [2001, 292];
const date = (b, o, [year, day]) => { b.writeInt16LE(day, o); b.writeInt16LE(year, o + 2); };

// injuries: [{ row, kind, on: [year, day], days, training }].
export function injuryDat(staff, injuries) {
  const rows = Buffer.alloc(staff * 31), list = Buffer.alloc(4 + injuries.length * 0x30);
  for (let i = 0; i < staff; i++) { rows.writeInt16LE(10000, i * 31 + 8); rows.writeInt16LE(9500, i * 31 + 0x0a); rows.writeInt32LE(-1, i * 31 + 0x0e); }
  list.writeInt32LE(injuries.length, 0);
  injuries.forEach(({ row, kind, on, days, training }, k) => {
    const o = 4 + k * 0x30;
    rows.writeInt32LE(k, row * 31 + 0x0e);
    list[o] = kind; date(list, o + 0x20, on); list.writeInt16LE(days, o + 0x28); list.writeInt16LE(training, o + 0x2a);
  });
  return Buffer.concat([rows, list, Buffer.alloc(4 + 4 + 2)]);
}

// bans: [{ row, matches, served, days, on, bodies: [ruling body ids], in: [places in the file], reason, amount, flags }].
// bodies: how many ruling bodies the save has; waiting: pending bans in the first of them.
export function disciplineDat(staff, bans, { bodies = 5, waiting = 0 } = {}) {
  const parts = [Buffer.alloc(staff * 29, 0xff)];
  for (let k = 0; k < bodies; k++) {
    const mine = bans.map((b, i) => [b, i]).filter(([b]) => (b.in ?? [3]).includes(k)), n = mine.length + 1, w = k === 0 ? waiting : 0;
    const part = Buffer.alloc(4 + n * 14 + 2 + w * 0x70, 1);
    part.writeInt32LE(n, 0);
    [...mine, [{ row: 0 }, -1]].forEach(([b, i], j) => { part.writeInt32LE(b.row, 4 + j * 14); part.writeInt16LE(i, 4 + j * 14 + 6); });     // and one with bookings only
    part.writeUInt16LE(w, 4 + n * 14);
    parts.push(part);
  }
  const list = Buffer.alloc(2 + bans.length * 20);
  list.writeInt16LE(bans.length, 0);
  bans.forEach((b, k) => {
    const o = 2 + k * 20;
    list.writeInt8(b.matches ?? -1, o); list.writeInt8(b.served ?? 0, o + 1); list.writeInt16LE(b.days ?? -1, o + 2); date(list, o + 4, b.on);
    for (let i = 0; i < 4; i++) list[o + 0x0c + i] = b.bodies[i] ?? 0xff;
    list[o + 0x10] = b.reason ?? 1; list.writeInt16LE(b.amount ?? 5, o + 0x11); list[o + 0x13] = b.flags ?? 0;
  });
  return Buffer.concat([...parts, list, Buffer.from([1, 0]), Buffer.alloc(8, 3), Buffer.alloc(2)]);
}

const person = (first, second, club = YORK) => ({ first, second, club, records: [] });
// The players by their row. York: Ashdown to Fielding; Leeds: Gordon and Hughes.
export const PLAYERS = [person('Adam', 'Ashdown'), person('Ben', 'Barlow'), person('Carl', 'Cropper'), person('Dean', 'Dunn'), person('Eric', 'Ellis'),
  person('Fred', 'Fielding'), person('Gary', 'Gordon', LEEDS), person('Hugh', 'Hughes', LEEDS)];
const STAFF = PLAYERS.length + 3;                    // and the coach, the manager and the empty place

export const INJURIES = [
  { row: 0, kind: 21, on: [2001, 270], days: 130, training: 100 },          // a broken leg: 108 days to go
  { row: 1, kind: 0, on: [2001, 290], days: 5, training: 1 },               // a cold: trains again, 3 days
  { row: 2, kind: 28, on: [2001, 200], days: 30, training: 20 },            // healed long ago, its record still there
  { row: 6, kind: 28, on: [2001, 292], days: 10, training: 7 },
];
export const BANS = [
  { row: 3, matches: 3, served: 1, on: [2001, 280], bodies: [9], reason: 2, amount: 1 },
  { row: 4, matches: 1, on: [2001, 296], bodies: [9, 9, 1, 0], in: [0, 1, 3], reason: 1, amount: 5 },     // from 24 October
  { row: 4, matches: 2, served: 2, on: [2001, 250], bodies: [1], in: [1], reason: 1, amount: 2 },          // served
  { row: 7, days: 60, on: [2001, 262], bodies: [9], reason: 3, amount: 0 },                               // 30 days to go
];
export const MATCHES = [[LEAGUE, YORK, BURY, 2, 1, 2001, 285], [RESERVES, YORK, BURY, -1, -1, 2001, 293], [CUP, LEEDS, YORK, -1, -1, 2001, 297],
  [LEAGUE, YORK, BURY, -1, -1, 2001, 305], [LEAGUE, BURY, LEEDS, -1, -1, 2002, 3]];

export const unavailableSave = ({ injuries = INJURIES, bans = BANS, matches = MATCHES, club = YORK, managers = null, discipline = {}, more = [], without = [] } = {}) => builtSave({
  date: TODAY, clubs: ['York City', '-', 'Leeds United', 'Bury'], nations: ['England', 'Scotland'],
  comps: [[LEAGUE, 'English First Division'], [CUP, 'English FA Cup'], [RESERVES, 'English Reserve League'], [FRIENDLY, 'Friendly']],
  managers: managers ?? [{ first: 'Anna', second: 'Testa', club, finishes: [], jobs: [] }], tables: [], players: PLAYERS, matches,
  more: [['injury.dat', injuryDat(STAFF + (managers ? managers.length - 1 : 0), injuries)],
    ['discipline.dat', disciplineDat(STAFF + (managers ? managers.length - 1 : 0), bans, discipline)], ...more], without });
