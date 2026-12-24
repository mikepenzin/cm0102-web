// Tests of the save editor's model (savedit.js) on a small saved game in the game's format (test/fakes.mjs).
// Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ATTRIBUTES, SaveFile, SaveGame, decodeRuns, encodeRuns, rating, readDate, shown, storedFor, writeDate } from '../savedit.js';
import { fakeSaveGame } from './fakes.mjs';

test('the run code: the encoder of the game, and back', () => {
  assert.deepEqual([...encodeRuns(new Uint8Array([1, 2, 2, 2, 0x90, 5]))], [1, 0x83, 2, 0x81, 0x90, 5], 'a single byte of 0x81 or more is a run of one');
  assert.deepEqual([...encodeRuns(new Uint8Array(300).fill(9))], [0xff, 9, 0xff, 9, 0xae, 9], 'runs of 0x7f at most');
  const data = new Uint8Array(5000).map((_, i) => (i * 7919) % 251 > 200 ? 0 : i % 256);
  assert.deepEqual(decodeRuns(encodeRuns(data), data.length).data, data);
  assert.throws(() => decodeRuns(new Uint8Array([1, 2]), 5), /ends early/);
  // Runs of zeros and of others, one that is longer than what is left, and how much of raw was used.
  assert.deepEqual(decodeRuns(new Uint8Array([7, 0x83, 0, 0x82, 9, 0xff, 5, 1]), 8), { data: new Uint8Array([7, 0, 0, 0, 9, 9, 5, 5]), used: 7 });
});

test('dates as Date.cpp keeps them: day of the year from 0, the leap flag', () => {
  const b = new Uint8Array(8);
  writeDate(b, 0, { year: 1980, month: 2, day: 29 });
  assert.deepEqual([b[0] | b[1] << 8, b[2] | b[3] << 8, b[4]], [59, 1980, 1]);
  assert.deepEqual(readDate(b, 0), { year: 1980, month: 2, day: 29 });
  writeDate(b, 0, { year: 2001, month: 12, day: 31 });
  assert.deepEqual([b[0] | b[1] << 8, b[4]], [364, 0]);
  writeDate(b, 0, { year: 1974, month: 1, day: 1 });
  assert.equal(b[0] | b[1] << 8, 0);
  b[2] = 0x6c; b[3] = 0x07;                                 // 1900: no date
  assert.equal(readDate(b, 0), null);
});

test('ratings of relative bytes as 0x544380 and 0x5442f0, and the byte for a rating', () => {
  assert.equal(rating(0, 100), 13);
  assert.equal(rating(127, 1), 20);
  assert.equal(rating(-128, 200), 4, 'the lowest that ability 200 can show');
  const by = (n) => ATTRIBUTES.find((a) => a.name === n);
  assert.equal(shown(by('Finishing'), 0x88, 180, 1), rating(-120, 180), 'an outfield player: the whole ability');
  assert.equal(shown(by('Finishing'), 0x88, 180, 20), rating(-120, 18), 'a goalkeeper (rating 20): a tenth of it');
  assert.equal(shown(by('Handling'), 0x88, 180, 1), rating(-120, 18), 'Handling of an outfield player (below 15): a tenth');
  assert.equal(shown(by('Handling'), 0x88, 180, 15), rating(-120, 180));
  assert.equal(shown(by('Pace'), 17, 180, 1), 17, 'a raw byte is the rating');
  for (const a of ATTRIBUTES.filter((x) => x.kind !== 'raw'))
    for (const ca of [1, 50, 120, 200]) for (const gk of [1, 20]) for (let want = 1; want <= 20; want++) {
      const r = storedFor(a, want, ca, gk);
      assert.equal(shown(a, r.byte, ca, gk), r.shows, `${a.name} ${want} at ${ca}`);
      if (r.shows !== want) assert.ok(Math.abs(r.shows - want) <= Math.abs(shown(a, ca > 100 ? 0x80 : 0x7f, ca, gk) - want) + 20);
    }
  const r = storedFor(by('Heading'), 3, 195, 1);
  assert.deepEqual([r.shows], [4], 'out of reach: the nearest that shows');
});

test('the saved game: the players\' leagues (club +0x57, club_comp.dat) and a search of one league or one club', async () => {
  const g = new SaveGame(await fakeSaveGame([
    { first: 'Alessandro', second: 'Del Piero', ca: 181, pa: 190, gk: 1, born: [1974, 11, 9], club: 0, fill: 15 },
    { first: 'Free', second: 'Agent', ca: 90, pa: 100, gk: 1, born: [1980, 1, 1], club: -1, fill: 10 }]));
  assert.deepEqual(g.players().map((p) => [p.name, p.league, p.clubId]), [['Alessandro Del Piero', 'Italian Serie A', 0], ['Free Agent', '', -1]]);
  assert.deepEqual(g.leagueNames(), ['Italian Serie A']);
  assert.deepEqual(g.clubsOf('Italian Serie A'), [{ id: 0, name: 'Juventus' }]);
  assert.deepEqual(g.search('', 60, '', { league: 'Italian Serie A' }).map((p) => p.name), ['Alessandro Del Piero']);
  assert.deepEqual(g.search('', 60, '', { club: 0 }).map((p) => p.name), ['Alessandro Del Piero']);
  assert.equal(g.search('', 60, '', {}).length, 2);
});

test('the saved game: players, search, read, write; only the changed tables change', async () => {
  const bytes = await fakeSaveGame();
  const g = new SaveGame(bytes);
  assert.deepEqual(g.players().map((p) => [p.name, p.club, p.nation, p.born, p.ca]), [['Alessandro Del Piero', 'Juventus', 'Italy', 1974, 181],
    ['Gianluigi Buffon', 'Juventus', 'Italy', 1978, 187]], 'the coach has no player data');
  assert.deepEqual(g.search('buffon').map((p) => p.name), ['Gianluigi Buffon']);
  assert.deepEqual(g.search('juv').map((p) => p.name), ['Gianluigi Buffon', 'Alessandro Del Piero'], 'by club, best first');
  assert.deepEqual(g.toBytes(), bytes, 'nothing changed: the same bytes');
  const row = g.search('del piero')[0].row;
  const f = g.read(row);
  assert.equal(f.attrs.Pace, 15);
  assert.equal(f.attrs.Determination, 16, 'from the staff row');
  assert.deepEqual(f.born, { year: 1974, month: 11, day: 9 });
  Object.assign(f.attrs, { Pace: 20, Finishing: 19, Determination: 20 });
  f.ca = 195; f.pa = 200; f.positions[6] = 20; f.positions[5] = 18;
  f.born = { year: 1982, month: 3, day: 1 };
  assert.deepEqual(g.write(row, f), {});
  const out = g.toBytes();
  const h = new SaveGame(out);
  const back = h.read(h.search('del piero')[0].row);
  assert.deepEqual([back.ca, back.pa, back.attrs.Pace, back.attrs.Finishing, back.attrs.Determination, back.positions[5], back.born.year],
    [195, 200, 20, 19, 20, 18, 1982]);
  assert.equal(back.attrs.Heading, f.attrs.Heading, 'an attribute left alone keeps the number it showed, with the new ability too');
  const before = new SaveFile(bytes), after = new SaveFile(out);
  const differ = before.members.map((m) => m.name).filter((n) => !Buffer.from(before.read(n)).equals(Buffer.from(after.read(n))));
  assert.deepEqual(differ, ['staff.dat', 'player.dat']);
  assert.equal(h.read(h.search('buffon')[0].row).attrs.Pace, 12, 'the other player is as he was');
});

test('a saved game keeps the age at staff +0x18: only a new year of birth moves it', async () => {
  const g = new SaveGame(await fakeSaveGame());
  const row = g.search('del piero')[0].row;
  const f = g.read(row);
  assert.equal(f.age, 26, 'born 9 November 1974, a game of 14 July 2001');
  f.attrs.Pace = 20;
  g.write(row, f);
  assert.equal(g.read(row).age, 26, 'a change of ratings leaves the age (it once got 1974: "Age -74" in the game)');
  g.write(row, { ...g.read(row), born: { year: 1980, month: 11, day: 9 } });
  assert.equal(g.read(row).age, 20, 'six years younger');
});

test('a file that is not a saved game, or not one this editor knows', async () => {
  assert.throws(() => new SaveGame(new Uint8Array(100)), /too short/);
  const b = await fakeSaveGame();
  b[0] = 9;
  assert.throws(() => new SaveGame(b), /not a saved game/);
});

// A Blob that counts the bytes read from it (each slice read with arrayBuffer); its slices count into the same counter.
class CountingBlob extends Blob {
  constructor(parts, counter) { super(parts); this.counter = counter; }
  slice(a, b) { return new CountingBlob([super.slice(a, b)], this.counter); }
  async arrayBuffer() { this.counter.read += this.size; return super.arrayBuffer(); }
}
function countingBlob(bytes) {
  const counter = { read: 0 };
  return { blob: new CountingBlob([bytes], counter), counter };
}

test('a saved game from a Blob: only the header and the edited tables are read; the edited save is a Blob of the parts', async () => {
  const bytes = await fakeSaveGame();
  // Padding after the tables, as a large save has megabytes of members the editor never touches.
  const big = new Uint8Array(bytes.length + (8 << 20));
  big.set(bytes);
  const { blob, counter } = countingBlob(big);
  const g = await SaveGame.open(blob);
  assert.deepEqual(g.players().map((p) => p.name), ['Alessandro Del Piero', 'Gianluigi Buffon']);
  const tables = ['index.dat', 'staff.dat', 'player.dat', 'first_names.dat', 'second_names.dat', 'common_names.dat', 'club.dat',
    'nat_club.dat', 'nation.dat', 'club_comp.dat'];   // club_comp.dat: the leagues of the League filter
  const f0 = new SaveFile(big);
  const need = 0x416ec + f0.members.filter((m) => tables.includes(m.name)).reduce((a, m) => a + m.raw.length, 0);
  assert.ok(counter.read <= need, `read ${counter.read} bytes, the header and the tables are ${need}`);
  assert.deepEqual(new Uint8Array(await (await g.toBlob()).arrayBuffer()), big, 'nothing changed: the same bytes');
  const row = g.search('del piero')[0].row;
  const f = g.read(row);
  f.ca = 199;
  g.write(row, f);
  const out = new Uint8Array(await (await g.toBlob()).arrayBuffer());
  const h = new SaveGame(out);
  assert.equal(h.read(h.search('del piero')[0].row).ca, 199);
  assert.deepEqual(new SaveGame(bytes).search('buffon').map((p) => p.ca), h.search('buffon').map((p) => p.ca));
  // The bytes path gives the same file.
  const viaBytes = new SaveGame(big);
  viaBytes.write(viaBytes.search('del piero')[0].row, f);
  assert.deepEqual(out, viaBytes.toBytes());
  await assert.rejects(SaveGame.open(new Blob([new Uint8Array(100)])), /too short/);
});

test('the saved game\'s search: every name of a player, accents aside, though the list shows his common name', async () => {
  const g = new SaveGame(await fakeSaveGame([
    { first: 'Paulo', second: 'da Silva Mendonça', common: 'Mendonça', ca: 120, pa: 150, gk: 1, born: [1980, 3, 3], club: 0, fill: 10 },
    { first: 'Marcelo', second: 'Mendonça de Mattos', common: 'Marcelo Mattos', ca: 187, pa: 194, gk: 1, born: [1984, 2, 10], club: 0, fill: 12 },
  ]));
  const names = (text) => g.search(text).map((p) => p.name);
  assert.deepEqual(names('mendonca'), ['Mendonça', 'Marcelo Mattos'], 'the name as the list shows it first, then the better player');
  assert.deepEqual(names('Paulo Mendonca'), ['Mendonça'], 'his first name and his common name');
  assert.deepEqual(names('paulo silva'), ['Mendonça'], 'his first and second names');
});

test('nationality: the nations of the players, and a search of one nation (with or without a name)', async () => {
  const g = new SaveGame(await fakeSaveGame([
    { first: 'Alessandro', second: 'Del Piero', ca: 181, pa: 190, gk: 1, born: [1974, 11, 9], club: 0, fill: 15 },
    { first: 'Thierry', second: 'Henry', ca: 185, pa: 192, gk: 1, born: [1977, 8, 17], club: 0, fill: 15, nation: 1 },
  ]));
  assert.deepEqual(g.nationNames(), ['France', 'Italy']);
  assert.deepEqual(g.search('', 60, 'France').map((p) => p.name), ['Thierry Henry']);
  assert.deepEqual(g.search('del', 60, 'France'), []);
  assert.equal(g.search('', 60).length, 2, 'no nation: every player');
});

test('manager attributes: the twelve the game shows, from the staff row and the non-player record (0x543fd0)', async () => {
  const { managerAttributes, MANAGER_ATTRIBUTES } = await import('../savedit.js');
  // Klaus: ability 200, Coaching Outfield Players byte -11 (18), Discipline 5, Youngsters 7, Adaptability 13, Determination 8.
  const g = new SaveGame(await fakeSaveGame(undefined, { managers: [
    { first: 'Klaus', second: 'Kastelmann', adaptability: 13, determination: 8, np: { 0x10: -11, 0x14: 5, 0x22: 7, 0x21: 20, 0x17: -2 } },
    { first: 'Mike', second: 'Penzin', ca: 100, np: { 0x1b: 0 } }] }));
  assert.equal(MANAGER_ATTRIBUTES.length, 12);
  const k = managerAttributes(g, 3), by = Object.fromEntries(k.attrs.map((a) => [a.name, a.value]));
  assert.deepEqual([k.ca, k.pa], [200, 200]);
  assert.deepEqual([by.Adaptability, by.Determination, by['Coaching Outfield Players'], by['Level of Discipline'], by['Working With Youngsters']], [13, 8, 18, 5, 7]);
  assert.equal(by['Tactical Knowledge'], 20, 'a relative byte at ability 200');
  assert.equal(managerAttributes(g, 4).attrs.find((a) => a.name === 'Motivating').value, rating(0, 100), 'ability 100: the relative formula');
  assert.equal(managerAttributes(g, 0), null, 'a player has no non-player record');
});

test('club finances: the balance, the wage bill and the year blocks of finance.dat (0x59b3b0, 359 bytes a club)', async () => {
  const { clubFinances } = await import('../savedit.js');
  const g = new SaveGame(await fakeSaveGame(undefined, { finance: { balance: 59516431, wageBill: 889495, topWage: 65497,
    thisYear: { 0x00: 3000000, 0x08: 19491130, 0x20: 9000000, 0x38: 250000, 0x48: 5985625, 0x10: 120000, 0x18: 5000, 0x28: 40000, 0x2c: 60000 },
    lastYear: { 0x48: 4000000 } } }));
  const f = clubFinances(g, 0);
  assert.deepEqual([f.balance, f.wageBill, f.topWage], [59516431, 889495, 65497]);
  assert.deepEqual(f.thisYear, { bought: 3000000, sold: 19491130, otherCosts: 120000, fines: 5000, wages: 9000000, bonuses: 40000,
    signOn: 60000, prize: 250000, tv: 5985625 });
  assert.equal(f.lastYear.tv, 4000000);
  assert.equal(clubFinances(g, 7), null, 'no such club');
  assert.equal(clubFinances(new SaveGame(await fakeSaveGame()), 0), null, 'no finance.dat');
});

test('a club: what Squad Hub edits of club.dat, finance.dat, stadium.dat, city.dat and colour.dat; changes written back', async () => {
  const { clubInfo, writeClub, clubFinances } = await import('../savedit.js');
  const g = new SaveGame(await fakeSaveGame(undefined, { finance: { balance: 1000000, topWage: 40000, wageLimit: 60000, bankrupt: 0 } }));
  const c = clubInfo(g, 0);
  assert.deepEqual({ ...c, kit: undefined, stadium: undefined, favourites: undefined }, { id: 0, name: 'Juventus', nation: 'Italy', status: 1, training: 18,
    reputation: 9200, plc: true, linked: false, euroSeeding: 2, attendance: 41000, minAttendance: 20000, maxAttendance: 67000, matchDay: 6,
    owns: true, disliked: [-1, -1, -1], rivals: [-1, -1, -1], balance: 1000000, topWage: 40000, wageLimit: 60000, bankrupt: 0,
    kit: undefined, stadium: undefined, favourites: undefined });
  assert.deepEqual(c.favourites, [1, -1, -1]);
  assert.deepEqual(c.kit, { homeText: 0, homeBack: 1, awayText: -1, awayBack: -1, thirdText: -1, thirdBack: -1 });
  assert.deepEqual(c.stadium, { id: 0, name: 'Stadio delle Alpi', capacity: 69000, seating: 67000, expansion: 71000, roof: false, heating: true,
    city: { id: 0, name: 'Turin', attraction: 15 } });
  assert.deepEqual(clubInfo(g, 0, { colours: true }).colours, [{ id: 0, name: 'White', rgb: [255, 255, 255] }, { id: 1, name: 'Black', rgb: [0, 0, 0] }]);
  assert.equal(clubInfo(g, 1).name, 'Italy', 'a national team: nat_club.dat');
  assert.equal(clubInfo(g, 7), null, 'no such club');
  writeClub(g, 0, { balance: 25000000, reputation: 12000, training: 0, status: 3, plc: false, matchDay: 5, minAttendance: 15000,
    favourites: [-1, 2, -1], rivals: [1, -1, -1], kit: { awayBack: 1 }, capacity: 70000, roof: true, attraction: 30, wageLimit: 75000, bankrupt: 1 });
  const back = clubInfo(new SaveGame(await g.toBytes()), 0);
  assert.equal(back.balance, 25000000, 'the balance in finance.dat');
  assert.deepEqual([back.reputation, back.training, back.status, back.plc, back.matchDay, back.minAttendance], [10000, 1, 3, false, 5, 15000],
    'cut to the game\'s ranges: 1..10000, 1..20');
  assert.deepEqual([back.favourites, back.rivals, back.kit.awayBack], [[-1, 2, -1], [1, -1, -1], 1]);
  assert.deepEqual([back.stadium.capacity, back.stadium.roof, back.stadium.city.attraction, back.wageLimit, back.bankrupt], [70000, true, 20, 75000, 1]);
  writeClub(g, 0, { balance: -5e9 });
  assert.equal(clubFinances(g, 0).balance, -2000000000, 'the balance within a signed 32-bit cash figure');
  assert.throws(() => writeClub(g, 0, { matchDay: 9 }), /match day/);
});

test('a player as the GK editor shows him: nations, caps, value, squads, morale, reputations, personality, contract', async () => {
  const g = new SaveGame(await fakeSaveGame(undefined, { contracts: true }));
  const m = g.read(1).more;
  assert.deepEqual({ ...m, personality: undefined, contract: undefined, condition: undefined, loan: undefined, retiring: undefined }, { nation: 0, nation2: -1, caps: 5, goals: 2, value: 4000001,
    clubMain: true, clubReserve: false, nationMain: false, nationU21: false, euro: 0, morale: 14, homeRep: 7000, currentRep: 7500, worldRep: 6800, prefs: null,
    personality: undefined, contract: undefined, condition: undefined, loan: undefined, retiring: undefined });
  assert.deepEqual(m.personality, { Adaptability: 10, Ambition: 11, Loyalty: 13, Pressure: 14, Professionalism: 15, Sportsmanship: 16, Temperament: 17 });
  assert.deepEqual(m.contract, { wage: 21000, start: null, end: { year: 2004, month: 6, day: 30 }, number: 2, status: 2, goalBonus: 0, assistBonus: 0,
    cleanSheetBonus: 0, listed: false, loanListed: false, listedByRequest: false, nonPromotion: false, minFee: false, nonPlaying: false,
    relegation: false, managerJob: false, fee: 0, nonPromotionActive: false, nonPlayingActive: false, relegationActive: false, bosman: false,
    playedInRow: 0, missedInRow: 0, grievances: 0, clubGrievances: 0 });
  const f = g.read(1);
  Object.assign(f.more, { nation: 1, caps: 40, value: 9000000, clubReserve: true, morale: 25, currentRep: 9000,
    personality: { ...f.more.personality, Ambition: 20 },
    contract: { ...f.more.contract, wage: 55000, start: { year: 2001, month: 7, day: 1 }, end: { year: 2007, month: 6, day: 30 }, number: 9, status: 1,
      goalBonus: 2500, listed: true, minFee: true, relegation: true, fee: 30000000 } });
  g.write(1, f);
  const back = new SaveGame(await g.toBytes()), b = back.read(1).more;
  assert.deepEqual([b.nation, b.caps, b.value, b.clubMain, b.clubReserve, b.morale, b.currentRep, b.personality.Ambition], [1, 40, 9000000, true, true, 20, 9000, 20]);
  assert.deepEqual(b.contract, { wage: 55000, start: { year: 2001, month: 7, day: 1 }, end: { year: 2007, month: 6, day: 30 }, number: 9, status: 1,
    goalBonus: 2500, assistBonus: 0, cleanSheetBonus: 0, listed: true, loanListed: false, listedByRequest: false, nonPromotion: false, minFee: true,
    nonPlaying: false, relegation: true, managerJob: false, fee: 30000000, nonPromotionActive: false, nonPlayingActive: false, relegationActive: false,
    bosman: false, playedInRow: 0, missedInRow: 0, grievances: 0, clubGrievances: 0 });
  const st = back.staff, o = 1 * 110;
  assert.equal(st.dv.getInt32(o + 0x4e, true), 55000, 'the staff row\'s copy of the wage');
  assert.deepEqual(readDate(st.b, o + 0x46), { year: 2007, month: 6, day: 30 }, 'and of the contract end');
  const c = back.file.read('contract.dat'), q = 4 + 21 + 4 + 80;
  assert.equal(c.at(q + 0x3a) << 24 >> 24, -9, 'the squad number keeps the sign the game gave it');
  assert.equal(c[q + 0x4f], (1 << 4) | 3, 'the squad status in the high nibble, the low nibble kept');
  assert.equal(new DataView(c.buffer, c.byteOffset).getInt32(q + 0x14, true), -1, 'a bonus left at 0 stays none (-1)');
  assert.equal(back.players().find((x) => x.row === 1).nation, 'France', 'the list follows the new nation');
  assert.equal(new SaveGame(await fakeSaveGame()).read(0).more.contract, null, 'no contract.dat: no contract');
});

test('a manager as the GK editor shows him: reputations, the hidden style and chairman bytes, the formation; only changes written', async () => {
  const { managerAttributes, writeManagerAttributes } = await import('../savedit.js');
  const g = new SaveGame(await fakeSaveGame(undefined, { managers: [
    { first: 'Klaus', second: 'Kastelmann', np: { 0x08: 0, 0x0e: 14, 0x0f: 6, 0x13: 9, 0x1d: 18, 0x43: 3 } }] }));
  const np = g.file.read('nonplayer.dat'), q = 0;
  new DataView(np.buffer, np.byteOffset).setInt16(q + 0x08, 8752, true); new DataView(np.buffer, np.byteOffset).setInt16(q + 0x0a, 7576, true);
  new DataView(np.buffer, np.byteOffset).setInt16(q + 0x0c, 8491, true);
  const m = managerAttributes(g, 3);
  assert.deepEqual([m.homeRep, m.currentRep, m.worldRep, m.formation], [8752, 7576, 8491, 3]);
  const h = Object.fromEntries(m.hidden.map((a) => [a.name, a.value]));
  assert.deepEqual([h.Attacking, h.Business, h.Directness, h.Patience, h.Pressing], [14, 6, 9, 18, 0]);
  assert.deepEqual([...new Set(m.hidden.map((a) => a.group))], ['Style', 'Chairman']);
  const values = Object.fromEntries(m.attrs.map((a) => [a.name, a.value]));
  writeManagerAttributes(g, 3, { ca: m.ca, pa: m.pa, values, hidden: { ...h, Attacking: 20, Resources: 25 }, homeRep: 9000, worldRep: 12000, formation: 6 });
  const b = managerAttributes(g, 3), bh = Object.fromEntries(b.hidden.map((a) => [a.name, a.value]));
  assert.deepEqual([bh.Attacking, bh.Resources, bh.Pressing, b.homeRep, b.currentRep, b.worldRep, b.formation], [20, 20, 0, 9000, 7576, 10000, 6],
    'the changes, cut to 1..20 and 0..10000; Pressing left at 0 as it was');
  assert.equal(np[q + 0x14], 0, 'an attribute not changed keeps its byte, even one out of range');
  assert.throws(() => writeManagerAttributes(g, 3, { ca: m.ca, pa: m.pa, values, formation: 12 }), /formation/);
});

test('a player as GK\'s other tabs show him: condition, retirement, Bosman, clauses active, in a row, grievances, loan', async () => {
  const g = new SaveGame(await fakeSaveGame(undefined, { contracts: true }));
  const a = g.read(0).more, b = g.read(1).more;
  assert.deepEqual(a.condition, { percent: 90, fitness: 10000, match: 9000, fatigue: 1300, state: 'exhausted' }, 'injury.dat: 10000 x 9000 / 10000 is 90 %');
  assert.equal(b.condition.state, 'normal');
  assert.equal(a.retiring, 0);
  assert.deepEqual([a.contract.nonPromotion, a.contract.nonPromotionActive, a.contract.playedInRow, a.contract.missedInRow, a.contract.bosman],
    [true, true, 3, 0, false]);
  assert.deepEqual([a.contract.grievances, a.contract.clubGrievances], [0x12, 0x10]);
  assert.equal(a.loan, null);
  assert.deepEqual(b.loan, { club: 'Italy', wage: 10500, start: { year: 2001, month: 8, day: 1 }, end: { year: 2002, month: 5, day: 30 }, cup: true,
    againstParent: false, status: 3 });
  assert.equal(b.contract.wage, 21000, 'his main contract is the staff state\'s, not the loan');
  const f = g.read(0);
  Object.assign(f.more.condition, { percent: 100, state: 'normal' });
  Object.assign(f.more.contract, { bosman: true, nonPromotionActive: false, playedInRow: 5, grievances: 0x2, clubGrievances: 0x80000010 });
  g.write(0, f);
  const f1 = g.read(1);
  Object.assign(f1.more.loan, { wage: 20000, againstParent: true, end: { year: 2002, month: 6, day: 30 } });
  g.write(1, f1);
  const back = new SaveGame(await g.toBytes()), x = back.read(0).more, y = back.read(1).more;
  assert.deepEqual(x.condition, { percent: 100, fitness: 10000, match: 10000, fatigue: 0, state: 'normal' });
  assert.deepEqual([x.contract.bosman, x.contract.nonPromotion, x.contract.nonPromotionActive, x.contract.playedInRow, x.contract.grievances, x.contract.clubGrievances],
    [true, true, false, 5, 0x2, 0x80000010]);
  assert.deepEqual([y.loan.wage, y.loan.againstParent, y.loan.end.month, y.contract.wage], [20000, true, 6, 21000], 'the loan changed, the main contract not');
  assert.equal(back.readMore(2).retiring, 1, 'the coach is retiring at the end of the season (general.dat state, any staff)');
});

test('a save from a Blob: the details members are read only by loadMore, then the details are there', async () => {
  const g = await SaveGame.open(new Blob([await fakeSaveGame(undefined, { contracts: true, prefs: true })]));
  const before = g.read(1).more;
  assert.deepEqual([before.contract, before.loan, before.prefs, before.condition, before.retiring], [null, null, null, null, undefined], 'not read yet');
  await g.loadMore();
  const after = g.read(1).more;
  assert.deepEqual([after.contract.wage, after.loan.wage, after.prefs.favClubs[0], after.condition.percent, after.retiring], [21000, 10500, 0, 90, 0]);
});

test('a player\'s preferences (preferences.dat, staff +0x65): favourite and disliked clubs and staff, written back', async () => {
  const g = new SaveGame(await fakeSaveGame(undefined, { prefs: true }));
  assert.deepEqual(g.read(0).more.prefs, { favClubs: [0, -1, -1], dislikedClubs: [1, -1, -1], favStaff: [1, -1, -1], dislikedStaff: [-1, -1, -1] });
  const f = g.read(0);
  f.more.prefs = { ...f.more.prefs, favClubs: [-1, 0, -1], dislikedStaff: [1, -1, -1] };
  g.write(0, f);
  assert.deepEqual(new SaveGame(await g.toBytes()).read(0).more.prefs,
    { favClubs: [-1, 0, -1], dislikedClubs: [1, -1, -1], favStaff: [1, -1, -1], dislikedStaff: [1, -1, -1] });
  f.more.prefs = { ...f.more.prefs, favStaff: [999, -1, -1] };
  assert.throws(() => g.write(0, f), /no such person/);
  assert.equal(new SaveGame(await fakeSaveGame()).read(0).more.prefs, null, 'no record: none');
});

test('non-players: the staff with a non-player record, by name and club; edits written as the game rates them', async () => {
  const { nonPlayers, managerAttributes, writeManagerAttributes } = await import('../savedit.js');
  const g = new SaveGame(await fakeSaveGame(undefined, { managers: [
    { first: 'Klaus', second: 'Kastelmann', adaptability: 13, determination: 8, np: { 0x10: -11, 0x14: 5 } },
    { first: 'Mike', second: 'Penzin', ca: 150, job: 9 }] }));
  assert.deepEqual(nonPlayers(g).map((p) => [p.id, p.name, p.job, p.ca]), [[3, 'Klaus Kastelmann', 5, 200], [4, 'Mike Penzin', 9, 150]],
    'with the job (staff +0x3d) and the current ability (nonplayer.dat +0x04)');
  const { STAFF_JOBS } = await import('../savedit.js');
  assert.deepEqual([STAFF_JOBS[1], STAFF_JOBS[5], STAFF_JOBS[9], STAFF_JOBS[14]], ['Chairman', 'Manager', 'Scout', undefined]);
  const before = managerAttributes(g, 3);
  const values = Object.fromEntries(before.attrs.map((a) => [a.name, a.value]));
  writeManagerAttributes(g, 3, { ca: 120, pa: 150, values: { ...values, Motivating: 7, Adaptability: 19, 'Level of Discipline': 16 } });
  const after = managerAttributes(g, 3), by = Object.fromEntries(after.attrs.map((a) => [a.name, a.value]));
  assert.deepEqual([after.ca, after.pa], [120, 150]);
  assert.deepEqual([by.Motivating, by.Adaptability, by['Level of Discipline']], [7, 19, 16], 'the new values');
  assert.equal(by['Coaching Outfield Players'], values['Coaching Outfield Players'], 'a relative one keeps its number at the new ability');
  assert.equal(by.Determination, 8);
  assert.equal(g.file.member('nonplayer.dat').changed && g.file.member('staff.dat').changed, true);
  const again = new SaveGame(g.file.toBytes());
  await again.file.load?.(['nonplayer.dat']);
  assert.equal(managerAttributes(again, 3).attrs.find((a) => a.name === 'Motivating').value, 7, 'saved and read again');
});

// A human manager's name (8 December 2026): his own first and second name rows, the last ones of the name tables
// (load_database 0x528540, 0x52a9d3: staff row count - i names first count - i and second count - i), written in place
// as "Enter Name" (0x820f50) writes them; 25 letters each (the entry's size, 0x1a at 0x8210b7 and 0x8211b2).
test('a human manager\'s name: his own name rows written in place; nothing else in the save changes', async () => {
  const { humanManagers, managerName, writeManagerName } = await import('../savedit.js');
  const bytes = await fakeSaveGame(undefined, { managers: [{ first: 'Klaus', second: 'Kastelmann' }, { first: 'Anna', second: 'Example' }] });
  const g = new SaveGame(bytes);
  assert.deepEqual(humanManagers(g), [3, 4], 'the human managers: the last places with a manager in them');
  assert.deepEqual(managerName(g, 3), { first: 'Klaus', second: 'Kastelmann' });
  const firstAt = g.staff.dv.getInt32(3 * 110 + 4, true), secondAt = g.staff.dv.getInt32(3 * 110 + 8, true);
  writeManagerName(g, 3, { first: '  Jürgen ', second: "O'Néill-Smith" });
  assert.deepEqual(managerName(g, 3), { first: 'Jürgen', second: "O'Néill-Smith" }, 'trimmed, Latin-1 kept');
  assert.deepEqual(managerName(g, 4), { first: 'Anna', second: 'Example' }, 'the other manager as he was');
  const out = g.toBytes(), h = new SaveGame(out);
  assert.deepEqual(managerName(h, 3), { first: 'Jürgen', second: "O'Néill-Smith" }, 'in the saved bytes');
  assert.equal(h.firstNames.at(firstAt), 'Jürgen');
  // Only the two name tables change, and in them only the manager's two rows, and only their text.
  const before = new SaveFile(bytes), after = new SaveFile(out);
  const differ = before.members.map((m) => m.name).filter((n) => !Buffer.from(before.read(n)).equals(Buffer.from(after.read(n))));
  assert.deepEqual(differ.sort(), ['first_names.dat', 'general.dat', 'second_names.dat']);
  // The save summary (0x591f80, general.dat +4): his place (staff row 3 of 6: place 2) gets the new full name, as the
  // game writes it at its next save; nothing else in general.dat changes.
  const place = 4 + 0x7e4 + 2 * 0x78, ga = Buffer.from(before.read('general.dat')), gb = Buffer.from(after.read('general.dat'));
  assert.equal(gb.subarray(place, place + 0x3c).toString('latin1').replace(/\0+$/, ''), "Jürgen O'Néill-Smith");
  for (let i = 0; i < ga.length; i++) if (ga[i] !== gb[i]) assert.ok(i >= place && i < place + 0x3c, `general.dat: byte ${i} is outside his summary name`);
  assert.equal(gb.subarray(place + 0x3c, place + 0x42).toString('latin1'), 'A Club', 'his club in the summary as it was');
  for (const [file, row] of [['first_names.dat', firstAt], ['second_names.dat', secondAt]]) {
    const a = Buffer.from(before.read(file)), b = Buffer.from(after.read(file));
    assert.equal(a.length, b.length, `${file}: no row added`);
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) assert.ok(i >= row * 60 && i < row * 60 + 51, `${file}: byte ${i} is outside the row's text`);
    assert.equal(b[row * 60 + 50], 0, 'the text keeps its end');
    assert.ok(b.subarray(row * 60 + Buffer.byteLength(row === firstAt && file === 'first_names.dat' ? 'Jürgen' : "O'Néill-Smith", 'latin1'), row * 60 + 51).every((x) => x === 0), 'zero after the text');
  }
  // A shorter name leaves nothing of the longer one.
  writeManagerName(g, 3, { first: 'Al', second: 'Bo' });
  assert.ok(Buffer.from(g.file.read('first_names.dat')).subarray(firstAt * 60 + 2, firstAt * 60 + 51).every((x) => x === 0));
});

test('a save of three managers, names with accents and "&": every name is the one the file holds, whichever is read or renamed first', async () => {
  const { humanManagers, managerName, nonPlayers, writeManagerName } = await import('../savedit.js');
  const who = [{ first: 'José', second: 'Muñoz' }, { first: 'Zoë', second: 'Søn&Çelik' }, { first: 'Anna', second: "O'Neill" }];
  const bytes = await fakeSaveGame([
    { first: 'Raúl', second: 'González Ñíguez', common: 'Raúl', ca: 170, pa: 180, gk: 1, born: [1977, 6, 27], club: 0, fill: 15 },
    { first: 'Zoë', second: 'Brown & Son', ca: 120, pa: 130, gk: 20, born: [1980, 2, 3], club: 1, fill: 12 },
  ], { managers: who });
  // The names straight from the file: 60 bytes a row, the text in the first 51.
  const held = (b) => { const f = new SaveFile(b); return ['first_names.dat', 'second_names.dat', 'common_names.dat'].map((n) => { const t = Buffer.from(f.read(n));
    return Array.from({ length: t.length / 60 }, (_, i) => t.subarray(i * 60, i * 60 + 51).toString('latin1').replace(/\0[\s\S]*$/, '')); }); };
  const all = (g) => [g.firstNames, g.secondNames, g.commonNames].map((t) => Array.from({ length: t.length }, (_, i) => t.at(i)));
  const names = (g) => humanManagers(g).map((r) => managerName(g, r));
  const g = new SaveGame(bytes), rows = humanManagers(g);
  assert.equal(rows.length, 3);
  assert.deepEqual(names(g), who);
  assert.deepEqual(all(g), held(bytes));
  assert.deepEqual(g.players().map((p) => p.name).sort(), ['Raúl', 'Zoë Brown & Son']);
  assert.deepEqual(g.search('niguez').map((p) => p.name), ['Raúl'], 'found by a name the list does not show');
  // Each renamed first, in a save where no other name was read yet, and with every name read before: the same file.
  const to = { first: 'Çelia', second: "D'Órs & Núñez" };
  for (const [k, row] of rows.entries()) {
    const fresh = new SaveGame(bytes), read = new SaveGame(bytes);
    all(read); nonPlayers(read);
    for (const x of [fresh, read]) {
      writeManagerName(x, row, to);
      const want = who.map((w, i) => (i === k ? to : w)), out = x.toBytes();
      assert.deepEqual(names(x), want, 'the others keep their names');
      assert.deepEqual(names(new SaveGame(out)), want, 'and in the file');
      assert.deepEqual(all(x), held(out), 'what the page shows is what the file holds');
      assert.ok(nonPlayers(x).some((p) => p.id === row && p.name === "Çelia D'Órs & Núñez"));
    }
    assert.deepEqual(fresh.toBytes(), read.toBytes());
    writeManagerName(fresh, row, who[k]);
    assert.deepEqual(fresh.toBytes(), bytes, 'his old name again: the file as it was');
  }
});

test('a human manager\'s name: refused, and nothing written, for a blank or long name, other letters, or not a human manager', async () => {
  const { managerName, writeManagerName } = await import('../savedit.js');
  const bytes = await fakeSaveGame(undefined, { managers: [{ first: 'Klaus', second: 'Kastelmann' }] });
  const g = new SaveGame(bytes);
  for (const [who, name, key] of [
    [3, { first: '', second: 'Kastelmann' }, 'a manager needs a first name and a surname'],
    [3, { first: 'Klaus', second: '   ' }, 'a manager needs a first name and a surname'],
    [3, { first: 'K'.repeat(26), second: 'Kastelmann' }, 'a name may have 25 letters at most'],
    [3, { first: 'Klaus', second: 'Kastelłmann' }, 'a name may have only the letters the game can show'],
    [3, { first: 'Kla\nus', second: 'Kastelmann' }, 'a name may have only the letters the game can show'],
    [0, { first: 'A', second: 'B' }, 'only a human manager\'s name can be changed here'],
    [2, { first: 'A', second: 'B' }, 'only a human manager\'s name can be changed here'],
    [4, { first: 'A', second: 'B' }, 'only a human manager\'s name can be changed here'],      // the empty place
    [99, { first: 'A', second: 'B' }, 'only a human manager\'s name can be changed here'],
  ]) assert.throws(() => writeManagerName(g, who, name), (e) => e.key === key, `${who} ${JSON.stringify(name)}`);
  assert.equal('K'.repeat(25).length, 25);
  writeManagerName(g, 3, { first: 'K'.repeat(25), second: 'Kastelmann' });
  writeManagerName(g, 3, { first: 'Klaus', second: 'Kastelmann' });
  assert.deepEqual(g.toBytes(), bytes, 'back to the same name: the same bytes');
  // A manager whose name rows are not his own (another person's, as an edited data set could leave them): refused.
  const s = g.staff.dv;
  s.setInt32(3 * 110 + 4, 1, true);                                         // the first player's first name
  assert.throws(() => writeManagerName(g, 3, { first: 'A', second: 'B' }), (e) => e.key === 'this manager\'s name rows are not his own in this save: his name was not changed');
  assert.equal(g.firstNames.at(1), 'Alessandro', 'the player\'s name as it was');
  assert.equal(managerName(g, 3).first, 'Alessandro');
});

test('a human manager\'s name: a summary place that does not hold his old name is left as it is', async () => {
  const { writeManagerName } = await import('../savedit.js');
  const bytes = await fakeSaveGame(undefined, { managers: [{ first: 'Klaus', second: 'Kastelmann' }] });
  const g0 = Buffer.from(new SaveFile(bytes).read('general.dat'));
  const place = 4 + 0x7e4 + 1 * 0x78;                                        // staff row 3 of 5
  assert.equal(g0.subarray(place, place + 16).toString('latin1'), 'Klaus Kastelmann');
  const g = new SaveGame(bytes), gen = g.file.read('general.dat');
  gen.fill(0, place, place + 0x3c); Buffer.from('Someone Else', 'latin1').copy(gen, place); g.file.changed('general.dat');
  const was = Buffer.from(gen);
  writeManagerName(g, 3, { first: 'Jamie', second: 'Example' });
  assert.ok(Buffer.from(g.file.read('general.dat')).equals(was), 'general.dat untouched');
});

test('a human manager\'s name: the staff list and its search follow a rename at once (no new read of the save)', async () => {
  const { nonPlayers, writeManagerName } = await import('../savedit.js');
  const g = new SaveGame(await fakeSaveGame(undefined, { managers: [{ first: 'Klaus', second: 'Kastelmann' }, { first: 'Anna', second: 'Example', job: 9 }] }));
  const find = (word) => nonPlayers(g).filter((p) => p.key.includes(word)).map((p) => [p.id, p.name]);
  assert.deepEqual(find('kastelmann'), [[3, 'Klaus Kastelmann']], 'read once, before the rename');
  const other = JSON.stringify(nonPlayers(g).find((p) => p.id === 4));
  writeManagerName(g, 3, { first: 'Jürgen', second: 'Neumann' });
  assert.deepEqual(find('neumann'), [[3, 'Jürgen Neumann']], 'the new name is found');
  assert.deepEqual(find('jurgen'), [[3, 'Jürgen Neumann']], 'folded, as the search folds');
  assert.deepEqual(find('kastelmann'), [], 'the old name is not');
  assert.equal(JSON.stringify(nonPlayers(g).find((p) => p.id === 4)), other, 'the other member of staff as he was');
  writeManagerName(g, 3, { first: 'Klaus', second: 'Kastelmann' });
  assert.deepEqual(find('kastelmann'), [[3, 'Klaus Kastelmann']], 'renamed back');
  assert.deepEqual(find('neumann'), []);
});
