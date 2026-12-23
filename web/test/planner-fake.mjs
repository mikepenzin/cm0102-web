// A made-up saved game with a whole squad for the Squad planner (planner.js), and the two members it reads that no other
// check writes. Shared by planner.test.js, planner-check.mjs and the component test: it uses no Node module of its own.
import { SaveGame, writeDate } from '../savedit.js';
import { fakeSaveGame } from './fakes.mjs';

const day = (year, month, d) => ({ year, month, day: d });

// injury.dat: the persons, the count, the injuries. injuries: [[person, type, start, injured days, all days]].
export function injuryDat(staff, injuries) {
  const b = Buffer.alloc(staff * 31 + 4 + injuries.length * 0x30);
  for (let i = 0; i < staff; i++) { b.writeInt16LE(10000, i * 31 + 8); b.writeInt16LE(9000, i * 31 + 0x0a); b.writeInt32LE(-1, i * 31 + 0x0e); }
  b.writeInt32LE(injuries.length, staff * 31);
  injuries.forEach(([id, type, start, out, all], k) => {
    const o = staff * 31 + 4 + k * 0x30;
    b.writeInt32LE(k, id * 31 + 0x0e); b[o] = type; writeDate(b, o + 0x20, start); b.writeInt16LE(all, o + 0x28); b.writeInt16LE(out, o + 0x2a);
  });
  return b;
}

// discipline.dat: bodies: [[[person, ban]]], slots: [[person, slot, entry]], bans: [{ matches, served, days, start }].
export function disciplineDat(staff, { bodies = [], slots = [], bans = [] }) {
  const people = Buffer.alloc(staff * 29);
  for (let i = 0; i < staff; i++) for (let s = 0; s < 4; s++) { people[i * 29 + s * 5] = 0xff; people.writeInt32LE(-1, i * 29 + s * 5 + 1); }
  for (const [id, s, j] of slots) { people[id * 29 + s * 5] = 1; people.writeInt32LE(j, id * 29 + s * 5 + 1); }
  const body = (list) => { const b = Buffer.alloc(4 + list.length * 14 + 2 + 0x70, 0x20); b.writeInt32LE(list.length, 0);
    list.forEach(([id, ban], j) => { b.writeInt32LE(id, 4 + j * 14); b.writeInt16LE(ban, 4 + j * 14 + 6); }); b.writeUInt16LE(1, 4 + list.length * 14); return b; };
  const ban = ({ matches = -1, served = 0, days = -1, start = day(2001, 9, 1), flags = 0 }) => { const b = Buffer.alloc(20); b.writeInt8(matches, 0); b.writeInt8(served, 1); b.writeInt16LE(days, 2); writeDate(b, 4, start); b[0x13] = flags; return b; };
  const n = (v) => { const b = Buffer.alloc(2); b.writeInt16LE(v, 0); return b; };
  return Buffer.concat([people, ...bodies.map(body), n(bans.length), ...bans.map(ban), n(1), Buffer.alloc(8), n(0)]);
}

// Juventus (club 0) on 14 July 2001 under Klaus Kastelmann, 20 players: a left back alone, no right midfielder, a left
// midfielder only as cover, strikers over 30, attacking midfielders whose contracts end; one out on loan and one in, two
// injured, two banned, one in the reserves. second: another manager without a club.
// Place numbers: savedit.js POSITIONS (0 goalkeeper, 2 defender, 3 defensive, 4 midfielder, 5 attacking, 6 attacker; 8 right, 9 left, 10 centre).
const SQUAD = [
  // name, ability, year of birth, places, the year his contract ends (30 June), what else
  ['Ivo', 'Keeper', 150, 1975, [0], 2004], ['Per', 'Glove', 110, 1980, [0], 2003],
  ['Ola', 'Right', 141, 1977, [2, 8], 2004], ['Uwe', 'Kid', 80, 1983, [2, 8], 2005, 'reserve'], ['Jan', 'Flank', 128, 1978, [2, 8], 2003],
  ['Max', 'Centre', 160, 1976, [2, 10], 2004], ['Leo', 'Card', 152, 1979, [2, 10], 2003, 'card'], ['Kai', 'Stone', 131, 1973, [2, 10], 2002],
  ['Nils', 'Left', 139, 1978, [2, 9], 2004],
  ['Finn', 'Anchor', 144, 1977, [3, 10], 2004], ['Ben', 'Screen', 126, 1980, [3, 10], 2004],
  ['Tom', 'Middle', 158, 1978, [4, 10], 2004], ['Vic', 'Maker', 149, 1979, [4, 10, 9], 2003, 'cover'], ['Pau', 'Hurt', 133, 1980, [4, 10], 2004, 'hurt'], ['Eli', 'In', 129, 1981, [4, 10], 2004, 'in'],
  ['Ray', 'Ten', 166, 1974, [5, 10], 2002], ['Sid', 'Hole', 137, 1980, [5, 10], 2002, 'knock'],
  ['Alessandro', 'Fury', 181, 1969, [6, 10], 2004, 'fury'], ['Gus', 'Goal', 147, 1970, [6, 10], 2004], ['Dan', 'Out', 120, 1968, [6, 10], 2003, 'out'],
];
export async function squadSave({ second = false } = {}) {
  const at = (what) => SQUAD.findIndex((p) => p[6] === what), n = SQUAD.length;
  const players = SQUAD.map(([first, last, ca, year], i) => ({ first, second: last, ca, pa: ca + 5, gk: 1, born: [year, 2, 1], club: i === at('out') ? 1 : 0, fill: 12 }));
  const managers = [{ first: 'Klaus', second: 'Kastelmann', club: 0 }, ...(second ? [{ first: 'Jo', second: 'Free', club: null }] : [])];
  const people = n + 1 + managers.length + 1;               // the players, the coach, the managers and the empty place after them
  const discipline = disciplineDat(people, { bodies: [[], [[at('card'), 0], [at('fury'), 1]]], slots: [[at('card'), 0, 0], [at('fury'), 1, 1]],
    bans: [{ matches: 3, served: 1, start: day(2001, 7, 1) }, { days: 90, start: day(2001, 7, 1) }] });
  const injury = injuryDat(people, [[at('hurt'), 3, day(2001, 7, 10), 30, 40], [at('knock'), 3, day(2001, 7, 1), 7, 30]]);
  // The contracts as the game keeps them: row i is player i's main one, then the two loans.
  const contracts = new Uint8Array(8 + (n + 2) * 80), cv = new DataView(contracts.buffer);
  cv.setInt32(4, n + 2, true);
  const contract = (row, id, club, end) => { cv.setInt32(8 + row * 80, id, true); cv.setInt32(12 + row * 80, club, true); writeDate(contracts, 8 + row * 80 + 0x2d, end); };
  SQUAD.forEach((p, i) => contract(i, i, i === at('in') ? 1 : 0, day(p[5], 6, 30)));
  contract(n, at('out'), 1, day(2001, 12, 31));
  contract(n + 1, at('in'), 0, day(2002, 6, 30));
  const game = new SaveGame(await fakeSaveGame(players, { contracts: true, managers, extra: [['discipline.dat', discipline]] }));
  for (const [f, data] of [['contract.dat', contracts], ['injury.dat', injury]]) { game.file.member(f).data = data; game.file.changed(f); }
  SQUAD.forEach(([, , , , places, , what], i) => {
    const pos = game.player.b.subarray(i * 70 + 0x0f, i * 70 + 0x1b);
    pos.fill(1);
    for (const p of places) pos[p] = 20;
    if (what === 'cover') pos[9] = 16;
    if (what === 'reserve') game.staff.b[i * 110 + 0x5e] = 2;
  });
  const general = game.file.read('general.dat'), gv = new DataView(general.buffer, general.byteOffset);
  for (let i = 0; i < n; i++) gv.setInt32(4007 + i * 79 + 4, i === at('out') ? n : i === at('in') ? n + 1 : -1, true);
  for (const f of ['player.dat', 'staff.dat', 'general.dat']) game.file.changed(f);
  return game.toBytes();
}
