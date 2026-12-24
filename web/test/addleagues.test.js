// Tests of the tool that adds leagues to a career (addleagues.js), on a small invented saved game with its database.
// The proof with the real game is in docs/research/2026-12-23-add-leagues-tool.md.
// Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SaveFile, encodeRuns, tablesOf } from '../savedit.js';
import { dateAgainst, careerAgainst, monthAgainst, AWARD_SLOTS, CUPS, NATIONS, RULE_BODIES, addLeagues, freshAwards, nationsOf, nationsToAdd, openMonth, pastWinners, readAwards, readBodies, selection } from '../addleagues.js';
import { addTo, careerIn } from '../leaguesadd.js';
import { createLeagues, fits, newName } from '../leaguespart.js';

// The end of discipline.dat (0x555dd0): the last body, which no nation has, then three counted lists of 20, 8 and 10 bytes a row.
const TAIL = Buffer.concat([Buffer.alloc(6), Buffer.from([1, 0]), Buffer.alloc(20, 7), Buffer.from([2, 0]), Buffer.alloc(16, 8), Buffer.from([0, 0])]);
const text = (b, o, s) => b.write(s, o, 'latin1');
const CONTINENTS = ['Europe', 'Asia'];
const NATION = { England: [0, 0], Holland: [1, 0], 'South Korea': [2, 1], Denmark: [3, 0], Wales: [4, 0], Belgium: [5, 0], 'United States': [6, 3] };   // [id, continent]
const COMPS = { 7: 'England', 8: 'England', 9: 'England', 10: 'England', 22: 'Holland', 23: 'Holland', 229: 'South Korea', 230: 'South Korea', 4: 'Denmark', 5: 'Denmark', 6: 'Denmark', 186: 'Wales', 0: 'Belgium', 1: 'Belgium', 2: 'Belgium', 3: 'Belgium', 107: 'Belgium', 31: 'United States' };

function clubRow(id, name, nation, division, last, place) {
  const b = Buffer.alloc(581); b.writeInt32LE(id, 0); text(b, 4, name);
  b.writeInt32LE(nation, 0x53); b.writeInt32LE(division, 0x57); b.writeInt32LE(last, 0x5b); b[0x5f] = place;
  return b;
}
const historyRow = (comp, year, winner, second = -1) => {
  const b = Buffer.alloc(26, 0xff); b.writeInt32LE(0, 0); b.writeInt32LE(comp, 4); b.writeUInt16LE(year, 8); b.writeInt32LE(winner, 10); b.writeInt32LE(second, 14);
  return b;
};
const rows = (b, n) => Array.from({ length: b.length / n }, (_, i) => Buffer.from(b.subarray(i * n, (i + 1) * n)));

// The database: the clubs of the leagues, and one old Korean club (id 900) that no career holds. The career: England is
// selected, the clubs of the others lost last season (a new game does that), club ids run from 0 in another order.
function career({ squads = 11, active = ['England'], missing = [900], version = 4, today = [194, 2001], first = [194, 2001], season = null, managers = [0], nationalTeam = -1 } = {}) {
  const db = [];
  for (const [nation, { leagues }] of Object.entries(NATIONS)) {
    if (!NATION[nation]) continue;
    for (const [comp, count] of leagues) for (let k = 0; k < count; k++) db.push([db.length, `${nation} ${comp} ${k}`, NATION[nation][0], comp, comp, k + 1]);
  }
  for (const comp of [2, 3]) for (let k = 0; k < 16; k++) db.push([db.length, `Belgium ${comp} ${k}`, NATION.Belgium[0], comp, comp, k + 1]);
  db.push([900, 'Old Korean Club', 2, -2, -2, 0]);
  const comps = Buffer.concat(Object.entries(COMPS).map(([id, nation]) => { const b = Buffer.alloc(107); b.writeInt32LE(+id, 0); b.writeInt32LE(NATION[nation][0], 0x5d); return b; }));
  const korean = db.filter((c) => c[3] === 229).map((c) => c[0]);
  const database = {
    'club.dat': Buffer.concat(db.map((c) => clubRow(...c))),
    'club_comp.dat': comps,
    'club_comp_history.dat': Buffer.concat([historyRow(7, 2000, 0, 1), historyRow(229, 2000, korean[3], korean[4]), historyRow(229, 1999, korean[5], 900), historyRow(229, 1998, 900, korean[1]), historyRow(229, 2002, korean[2])]),
  };
  const here = db.filter((c) => !missing.includes(c[0])).reverse(), on = (n) => active.includes(n);
  const names = Object.keys(NATION);
  const club = Buffer.concat(here.map(([, name, nation, division, last, place], i) => (on(names[nation]) ? clubRow(i, name, nation, division, last, place) : clubRow(i, name, nation, division, -1, 0))));
  // The people, and last the 16 rows of the human managers: managers holds the club of each (-1: without one), the last row first.
  const staff = Buffer.alloc((here.length * squads + 16) * 110, 0xff);
  for (let k = 0; k < 16; k++) { const o = staff.length - 110 * (k + 1); staff[o + 0x5f] = k < managers.length ? 1 : 0; staff.writeInt32LE(managers[k] ?? -1, o + 0x39); staff.writeInt32LE(k ? -1 : nationalTeam, o + 0x24); }
  here.forEach((_, i) => { for (let k = 0; k < squads; k++) { const o = (i * squads + k) * 110; staff.writeInt32LE(i * squads + k, o); staff.writeInt32LE(i, o + 0x39); staff.writeInt32LE(1, o + 0x61); } });
  const nation = Buffer.concat(names.map((n) => { const b = Buffer.alloc(290); b.writeInt32LE(NATION[n][0], 0); text(b, 4, n); b.writeInt32LE(NATION[n][1], 0x71); b[0x11c] = on(n) ? 2 : 0; return b; }));
  const continent = Buffer.concat(CONTINENTS.map((n, i) => { const b = Buffer.alloc(198); b.writeInt32LE(i, 0); text(b, 4, n); return b; }));
  const free = Buffer.alloc(26, 0xff);
  const own = here.findIndex((c) => c[3] === 7);
  const history = Buffer.concat([historyRow(7, 2000, own), free, free]);
  const europe = active.some((n) => NATION[n][1] === 0);
  const activeSlot = (n) => n === 'world' || n === 'continent' || (n === 'Europe' && europe) || on(n);
  const activeBody = (n) => ['world', 'continent', 'other'].includes(n) || on(n);
  // Awards: each object with bytes of its own (0x40 + slot in the ids of its first yearly award), and the two lists of ratings.
  const award = (slot) => {
    const [name, kinds] = AWARD_SLOTS[slot];
    if (name === 'world' || name === 'continent' || name === 'Europe') {
      const parts = [...kinds].map((k) => { if (k === 'S') { const b = Buffer.alloc(8 + 4 + 14 * 2 + 40, 0x40 + slot); b.writeInt16LE(2, 8); return b; } return Buffer.alloc(k === 'Y' ? 8 : 534, 0x40 + slot); });
      return Buffer.concat([...parts, Buffer.alloc(4)]);
    }
    return Buffer.from(freshAwards(slot, 2001));
  };
  const ratings = Buffer.alloc(4 + 21 + 4); ratings.writeInt32LE(1, 0); ratings.fill(9, 4, 25);
  const awards = Buffer.concat([...AWARD_SLOTS.map(([n], slot) => (activeSlot(n) ? award(slot) : Buffer.alloc(0))), ratings]);
  // Discipline: the staff rows, a body for each active entry with one row of each kind, and the tail.
  const body = (k) => { const b = Buffer.alloc(4 + 14 + 2 + 0x70, 0x20 + k); b.writeInt32LE(1, 0); b.writeUInt16LE(1, 18); return b; };
  const discipline = Buffer.concat([Buffer.alloc(staff.length / 110 * 29, 5), ...RULE_BODIES.map((n, k) => (activeBody(n) ? body(k) : Buffer.alloc(0))), TAIL]);
  const nationals = 2 * names.length, count = here.length + nationals;
  const index = Buffer.alloc(8 + 22 * 0x43 + 1 + 0x1cc + 4 * (count + 2));
  [['club.dat', 0, here.length], ['nat_club.dat', 1, nationals], ['nation.dat', 4, names.length], ['staff.dat', 6, staff.length / 110], ['continent.dat', 3, CONTINENTS.length], ['club_comp_history.dat', 19, history.length / 26]].forEach(([n, id, c], k) => {
    const o = 8 + k * 0x43; text(index, o, n); index.writeInt32LE(id, o + 0x33); index.writeInt32LE(c, o + 0x37);
  });
  for (let k = 6; k < 22; k++) index.writeInt32LE(100 + k, 8 + k * 0x43 + 0x33);
  const map = 8 + 22 * 0x43 + 1 + 0x1cc;
  index.writeInt32LE(count, map); here.forEach((c, i) => index.writeInt32LE(c[0], map + 4 + 4 * i));
  const people = staff.length / 110, general = Buffer.alloc(4007 + 79 * people + 10 * count); general.writeInt32LE(people, 4003); general.writeInt16LE(today[0], 3944); general.writeInt16LE(today[1], 3946); general.writeInt16LE(first[0], 3965); general.writeInt16LE(first[1], 3967);
  const bosman = Buffer.alloc(16); if (season) { bosman.writeInt32LE(1, 0); bosman.writeInt32LE(16, 4); bosman.writeInt32LE(season[0], 8); bosman.writeInt32LE(season[1], 12); }
  const members = { ...(season && { 'bosman_season.dat': bosman }), 'general.dat': general, 'club.dat': club, 'continent.dat': continent, 'nation.dat': nation, 'staff.dat': staff, 'club_comp_history.dat': history, 'index.dat': index,
    'awards.dat': awards, 'discipline.dat': discipline, 'finance.dat': Buffer.from('money stays as it is') };
  return { bytes: pack(members, version), database, here };
}

function pack(members, version) {
  const HEADER = 0x416ec, header = Buffer.alloc(HEADER), body = [], list = Object.entries(members);
  header.writeInt32LE(version, 0); header.writeInt32LE(list.length, 8);
  let at = HEADER;
  list.forEach(([name, data], k) => {
    const raw = version === 4 ? Buffer.from(encodeRuns(data)) : data;
    header.writeUInt32LE(at, 12 + k * 0x10c); header.writeUInt32LE(data.length, 16 + k * 0x10c); text(header, 20 + k * 0x10c, name);
    body.push(raw); at += raw.length;
  });
  return new Uint8Array(Buffer.concat([header, ...body]));
}
const add = (c, names) => {
  const file = new SaveFile(c.bytes), result = addLeagues(file, names, c.database);
  return { file, result, after: new SaveFile(file.toBytes()) };
};
// A saved game with some parts in another state: { name: (bytes) => bytes }.
const damaged = (c, parts) => {
  const f = new SaveFile(c.bytes);
  return { ...c, bytes: pack(Object.fromEntries(f.members.map((m) => [m.name, Buffer.from(parts[m.name] ? parts[m.name](f.read(m.name)) : f.read(m.name))])), 4) };
};
const has = (list) => (n) => ['world', 'continent', 'other', 'Europe'].includes(n) || list.includes(n);

test('a nation is added: its byte, its award object and its rule body in their places', () => {
  const c = career(), before = new SaveFile(c.bytes), { after, result } = add(c, ['South Korea']);
  assert.deepEqual(result.nations, ['South Korea']);
  assert.deepEqual([...nationsOf(after)].map(([n, x]) => [n, x.byte]), [['England', 2], ['Holland', 0], ['South Korea', 2], ['Denmark', 0], ['Wales', 0], ['Belgium', 0], ['United States', 0]]);
  const had = readAwards(before.read('awards.dat'), has(['England'])), now = readAwards(after.read('awards.dat'), has(['England', 'South Korea']));
  assert.deepEqual(now.objects.map((o) => AWARD_SLOTS[o.slot][0]), ['world', 'continent', 'Europe', 'England', 'South Korea']);
  const bytes = (file, o) => [...file.read('awards.dat').subarray(o.from, o.to)];
  had.objects.forEach((o) => assert.deepEqual(bytes(after, now.objects.find((x) => x.slot === o.slot)), bytes(before, o), 'the objects of the career stay as they were'));
  assert.deepEqual([...after.read('awards.dat').subarray(now.end)], [...before.read('awards.dat').subarray(had.end)], 'and so do the ratings after them');
  const staff = before.read('staff.dat').length / 110;
  const old = readBodies(before.read('discipline.dat'), staff, has(['England'])), bodies = readBodies(after.read('discipline.dat'), staff, has(['England', 'South Korea']));
  assert.equal(bodies.length, old.length + 1);
  const korea = bodies.find((b) => RULE_BODIES[b.body] === 'South Korea');
  assert.deepEqual([...after.read('discipline.dat').subarray(korea.from, korea.to)], [0, 0, 0, 0, 0, 0], 'a body with no bans');
  assert.deepEqual(Buffer.from(after.read('discipline.dat').subarray(korea.to)), TAIL);
});

test('its clubs get the division and place of last season back, the clubs of the others stay as they were', () => {
  const c = career(), { file, after } = add(c, ['South Korea']), was = rows(new SaveFile(c.bytes).read('club.dat'), 581);
  assert.ok(file.member('club.dat').changed);
  let korean = 0;
  rows(after.read('club.dat'), 581).forEach((r, i) => {
    const [, , nation, , last, place] = c.here[i];
    if (nation !== 2) return assert.deepEqual(r, was[i]);
    korean++;
    assert.equal(r.readInt32LE(0x5b), last); assert.equal(r[0x5f], place);
    r.writeInt32LE(-1, 0x5b); r[0x5f] = 0;
    assert.deepEqual(r, was[i], 'and nothing else of the club');
  });
  assert.equal(korean, 10);
});

test('the last past winners of a second game stand in its other file (C443)', () => {
  const parts = { 'club_comp_history.dat': historyRow(7, 2000, 0, 1), 'nation_comp_history.dat': Buffer.concat([historyRow(8, 1999, 1, 0), historyRow(400, 1998, 3, 4)]) };
  const list = pastWinners({ read: (n) => new Uint8Array(parts[n]) });
  assert.deepEqual(rows(Buffer.from(list), 26).map((r) => [r.readInt32LE(4), r.readUInt16LE(8)]), [[7, 2000], [8, 1999], [400, 1998]]);
});

test('the history: rows up to the year, clubs in the ids of the career, the count in the index, the free rows at the end', () => {
  const c = career(), { after, result } = add(c, ['South Korea']), at = (id) => c.here.findIndex((x) => x[0] === id);
  const korean = c.database['club_comp_history.dat'];
  const list = rows(after.read('club_comp_history.dat'), 26).map((r) => [r.readInt32LE(4), r.readUInt16LE(8), r.readInt32LE(10), r.readInt32LE(14)]);
  assert.equal(list.length, 5);
  assert.equal(list[0][0], 7, "the career's own row");
  assert.deepEqual(list[1], [229, 2000, at(korean.readInt32LE(26 + 10)), at(korean.readInt32LE(26 + 14))]);
  assert.deepEqual([list[2][1], list[2][3]], [1999, -1], 'a runner-up that the career does not hold is left empty');
  assert.deepEqual(list.slice(3).map((r) => r[0]), [-1, -1], 'the free rows');
  assert.deepEqual([result.history, result.left], [2, 1], 'the row of 1998 has a winner that the career does not hold');
  assert.equal(tablesOf(after.read('index.dat'))[19].count, 5);
});

test('several nations at once are the same as one after another', () => {
  const c = career(), both = add(c, ['South Korea', 'Holland', 'Wales']).after;
  let one = c.bytes;
  for (const n of ['Wales', 'South Korea', 'Holland']) { const f = new SaveFile(one); addLeagues(f, [n], c.database); one = f.toBytes(); }
  for (const m of both.members) assert.deepEqual(both.read(m.name), new SaveFile(one).read(m.name), m.name);
});

test('the parts that it does not name keep their bytes, and so does the original file', () => {
  const c = career(), copy = c.bytes.slice(), data = Object.fromEntries(Object.entries(c.database).map(([n, b]) => [n, Buffer.from(b)]));
  const { after } = add(c, ['Holland', 'South Korea']);
  assert.deepEqual(c.bytes, copy);
  assert.deepEqual(c.database, data, 'nor does the database change');
  const before = new SaveFile(c.bytes);
  for (const n of ['finance.dat', 'staff.dat', 'continent.dat']) assert.deepEqual(after.read(n), before.read(n));
});

test('what cannot be added, with the reason, and then the saved game is not changed', () => {
  const refuses = (c, names, key) => {
    const file = new SaveFile(c.bytes);
    assert.throws(() => addLeagues(file, names, c.database), (e) => e.key === key);
    assert.ok(file.members.every((m) => !m.changed));
  };
  refuses(career(), ['England'], 'the leagues of {nation} are in this career already');
  refuses(career(), ['Italy'], 'the saved game has no leagues of {nation}');
  refuses(career({ squads: 3 }), ['Holland'], 'this career has no players for the leagues of {nation}');
  // 44 Danish clubs where the Danish Cup asks for 92, and a Welsh league that is one club short.
  refuses(career(), ['Holland', 'Denmark'], 'this career does not hold all the clubs that the leagues of {nation} need');
  const c = career(), wales = c.here.find((x) => x[3] === 186)[0];
  refuses(career({ missing: [900, wales] }), ['Wales'], 'this career does not hold all the clubs that the leagues of {nation} need');
  const list = nationsToAdd(new SaveFile(c.bytes), c.database);
  assert.deepEqual([...list].filter(([, r]) => !r).map(([n]) => n), ['Belgium', 'Holland', 'South Korea', 'Wales']);
  assert.equal(list.get('Denmark').message, 'this career does not hold all the clubs that the leagues of Denmark need');
});

test('a saved game whose awards or map of clubs do not read as the game writes them is refused, unchanged', () => {
  const c = career(), file = new SaveFile(c.bytes);
  const awards = file.read('awards.dat'); file.member('awards.dat').data = awards.slice(0, awards.length - 1);
  assert.throws(() => addLeagues(file, ['Holland'], c.database), /awards/);
  assert.equal(file.member('nation.dat').changed, false);
  const other = new SaveFile(c.bytes), index = other.read('index.dat');
  new DataView(index.buffer, index.byteOffset).setInt32(8 + 22 * 0x43 + 1 + 0x1cc, -1, true);
  assert.throws(() => addLeagues(other, ['Holland'], c.database), /which clubs of its database/);
});

test('the tables: every nation of the game has an award object and a rule body, and the cups name nations', () => {
  const slots = AWARD_SLOTS.map(([n]) => n);
  assert.equal(slots.length, 30); assert.equal(RULE_BODIES.length, 42);
  for (const n of Object.keys(NATIONS)) { assert.ok(slots.includes(n), n); assert.ok(RULE_BODIES.includes(n), n); }
  assert.equal(Object.keys(NATIONS).length, 27);
  for (const n of Object.keys(CUPS)) assert.ok(NATIONS[n], n);
  AWARD_SLOTS.forEach(([n], slot) => { if (NATIONS[n]) assert.ok(freshAwards(slot, 2001).length > 0); });
});

// Belgium's constructor joins the two third divisions in a season of 2001 only (0x4224ec); later it looks for clubs that
// are in the joined division already, and stops the load without them.
test('from 2002 on the tool joins the divisions that the game joined in 2001; in 2001 it leaves them to the game', () => {
  const divisions = (today) => {
    const club = add(career({ today }), ['Belgium']).after.read('club.dat'), dv = new DataView(club.buffer, club.byteOffset, club.length), n = {};
    for (let at = 0; at < club.length; at += 581) {
      if (dv.getInt32(at + 0x53, true) !== NATION.Belgium[0]) continue;
      const key = `${dv.getInt32(at + 0x57, true)} from ${dv.getInt32(at + 0x60, true)}`; n[key] = (n[key] ?? 0) + 1;
    }
    return n;
  };
  assert.deepEqual(divisions([344, 2001]), { '0 from 0': 18, '1 from 0': 18, '2 from 0': 16, '3 from 0': 16 });
  assert.deepEqual(divisions([1, 2002]), { '0 from 0': 18, '1 from 0': 18, '107 from 2': 16, '107 from 3': 16 });
});

// The constructor of a calendar-year nation takes the season of the career's first day (0xdd6eca), so in a later year
// its leagues would run years behind; and the clubs and league sizes of later seasons are made at a new game only.
test('the dates and careers whose leagues would be of the wrong season are refused, with the reason', () => {
  const reason = (options, name) => { const c = career(options), e = nationsToAdd(new SaveFile(c.bytes), c.database).get(name); return e && [e.key, e.vars]; };
  const late = 'the leagues of {nation} can be added only before 1 August of the first year of a career';
  assert.equal(reason({ today: [205, 2001] }, 'South Korea'), null);
  assert.deepEqual(reason({ today: [344, 2001] }, 'South Korea'), [late, { nation: 'South Korea' }]);
  assert.deepEqual(reason({ today: [1, 2002] }, 'South Korea'), [late, { nation: 'South Korea' }]);
  assert.equal(reason({ today: [1, 2002] }, 'Holland'), null);
  const start = 'leagues can be added only to a career that starts in 2001, and this one starts in {year}';
  assert.deepEqual(reason({ season: [2005, 0] }, 'Holland'), [start, { nation: 'Holland', year: 2005 }]);
  const rules = 'leagues can be added to a career with changing rules only in its first season';
  assert.equal(reason({ season: [2001, 1], today: [150, 2002] }, 'Holland'), null);
  assert.deepEqual(reason({ season: [2001, 1], today: [181, 2002] }, 'Holland'), [rules, { nation: 'Holland' }]);
  assert.equal(reason({ season: [2001, 0], today: [181, 2004] }, 'Holland'), null, 'without changing rules every season is the same');
});

// The matches of test saves, loaded with the leagues added (tools/research/merge_leagues/check_fixtures.py): on 25 July 2001
// Norway, Russia, South Korea and Sweden get a right season and the United States 10 matches of a club in a week; on 11
// December, and in a later year, all of them 24 and more. Argentina and France: right on 20 October, two matches of a club
// on one day on 17 and 19 November and in December. Ireland, September 2003: the same.
test('a date that leaves too few days for the matches of a nation is refused, whichever way the clubs come', () => {
  const late = 'the leagues of {nation} can be added only before 1 August of the first year of a career';
  const on = (name, day, year, first = 2001) => dateAgainst(name, { day, year }, { day: 194, year: first });
  for (const name of ['Brazil', 'Finland', 'Japan', 'Norway', 'Russia', 'South Korea', 'Sweden']) {
    assert.equal(on(name, 205, 2001), null, name);
    for (const [day, year] of [[212, 2001], [344, 2001], [69, 2004], [252, 2003]]) assert.equal(on(name, day, year), late, `${name} ${day} ${year}`);
  }
  for (const day of [194, 205, 344]) assert.equal(on('United States', day, 2001), 'the leagues of {nation} cannot be added to a career');
  const winter = 'the leagues of {nation} cannot be added in November and December';
  for (const name of ['Argentina', 'France']) {
    assert.deepEqual([[292, 2003], [303, 2003], [304, 2003], [364, 2005], [0, 2004], [69, 2004]].map(([d, y]) => on(name, d, y)), [null, null, winter, winter, null, null]);
  }
  assert.equal(on('Republic of Ireland', 344, 2002), null);
  assert.equal(on('Republic of Ireland', 0, 2003), 'the leagues of {nation} can be added only before 2003');
  for (const name of ['Holland', 'Spain', 'England', 'Italy', 'Turkey', 'Scotland']) assert.equal(on(name, 352, 2003), null, name);
});

// Turkey's third tier plays its groups from August to December only in 2005/06 to 2009/10 and in the original's own form
// (src/recomp_rt/win/season_tur_b_plan.c). Added on 19 October 2005 or 18 October 2008 a club played twice on a day, on 16
// November 2005 12 matches in a week; 11 September 2005 and 8 September 2008 were right. In 2003 its groups play to April.
test('Turkey is refused from October to December in the seasons whose third tier ends in the winter', () => {
  const on = (day, year, rules = true) => dateAgainst('Turkey', { day, year }, { day: 194, year: 2001 }, rules), autumn = 'the leagues of {nation} cannot be added from October to December of this season';
  for (const [day, year] of [[291, 2005], [319, 2005], [291, 2008], [273, 2009], [300, 2006], [300, 2001]]) assert.equal(on(day, year), autumn, `${day} ${year}`);
  for (const [day, year] of [[253, 2005], [251, 2008], [20, 2006], [294, 2003], [354, 2003], [320, 2004], [300, 2012]]) assert.equal(on(day, year), null, `${day} ${year}`);
  assert.equal(on(300, 2003, false), autumn, 'without changing rules every season has the original form');
});

test('a second game as the source of the clubs does not open the dates', () => {
  const c = career({ today: [252, 2003], season: [2001, 1] });
  assert.throws(() => addLeagues(new SaveFile(c.bytes), ['South Korea'], c.database, { source: { year: 2003, sizes: new Map() } }), (e) => /1 August/.test(e.key));
});

// Denmark's third tier in 2008/09: 7 of its 17 clubs have no squad in the donor (a new game of that season) either.
test('with a second game as the source, a league needs the squads that it has there', () => {
  const c = career({ squads: 3, today: [262, 2001], season: [2001, 1] }), sizes = new Map(NATIONS.Holland.leagues);
  const add = (full) => addLeagues(new SaveFile(c.bytes), ['Holland'], c.database, { source: { year: 2001, sizes, full: new Map(NATIONS.Holland.leagues.map(([id]) => [id, full])) } });
  assert.deepEqual(add(0).nations, ['Holland'], 'no squads there either');
  assert.throws(() => add(4), (e) => /no players for the leagues/.test(e.key));
  // Croatia's second division is one league in 2008/09: a division that no club of the donor plays in.
  assert.deepEqual(addLeagues(new SaveFile(c.bytes), ['Holland'], c.database, { source: { year: 2001, sizes: new Map(), full: new Map() } }).nations, ['Holland']);
});

// Australia moves to Asia on 1 January 2006. A game with changing rules that starts by 2005/06 keeps its Oceania body all the
// same (src/recomp_rt/win/season_intl.c rt_discipline_oceania_body); without it the load stopped (ruling_body 116).
test('Australia in Asia has the rule body of Oceania in a career that began before the move, with changing rules', () => {
  const oceania = (season, adding = ['Australia'], byte = 0) => {
    const file = new SaveFile(career({ season }).bytes), nation = file.read('nation.dat');
    nation.fill(0, 2 * 290 + 4, 2 * 290 + 30); nation.set(Buffer.from('Australia'), 2 * 290 + 4); nation[2 * 290 + 0x11c] = byte;   // was South Korea, in Asia
    return selection(file, nationsOf(file), new Set(adding))('Oceania');
  };
  assert.deepEqual([oceania([2001, 1]), oceania([2005, 1]), oceania([2006, 1]), oceania([2001, 0]), oceania([2001, 1], [])], [true, true, false, false, false]);
  assert.equal(oceania([2001, 1], [], 2), true, 'a career that has Australia already');
});

// C420: a part shorter than its count in index.dat. The game refuses such a save at the load (0x767d3c for the past
// winners), and the tool wrote the smaller count, so the new save loaded with the rows gone.
test('a saved game with a part of another size than its counts say is refused with a key, unchanged', () => {
  const c = career(), half = (b) => b.subarray(0, Math.floor(b.length / 2)), none = () => new Uint8Array(0), short = (b) => b.subarray(0, b.length - 1);
  const parts = ['nation.dat', 'continent.dat', 'club.dat', 'club_comp_history.dat', 'staff.dat', 'general.dat', 'discipline.dat', 'awards.dat', 'index.dat'];
  for (const name of parts) for (const [how, cut] of Object.entries({ half, none, short, row: (b) => b.subarray(0, b.length - 26), more: (b) => Buffer.concat([b, Buffer.alloc(26)]) })) {
    if (name === 'index.dat' && how === 'more') continue;                    // the writer leaves bytes after the map
    const file = new SaveFile(damaged(c, { [name]: cut }).bytes);
    for (const act of [() => addLeagues(file, ['Holland'], c.database), () => nationsToAdd(file, c.database)]) assert.throws(act, (e) => !!e.key, `${name}, ${how}`);
    assert.ok(file.members.every((m) => !m.changed), name);
  }
  const zeros = new SaveFile(damaged(c, { 'index.dat': (b) => new Uint8Array(b.length) }).bytes);
  assert.throws(() => addLeagues(zeros, ['Holland'], c.database), (e) => !!e.key, 'an index of zeros');
});

// C421: data sets reuse the ids for other clubs. A career of the base data given October 2024 had 997 of its 7,500 clubs
// under the same name, and the save made from it stopped the game at the load (0x5dc7d4).
test('a database that is not the career\'s own is refused; clubs that the player renamed are not a reason', () => {
  const c = career(), rename = (share) => (b) => { const out = Buffer.from(b); for (let i = 0; i < Math.floor(out.length / 581 * share); i++) text(out, 581 * i + 4, 'Another '); return out; };
  const key = 'this is not the database that the career was made from', refused = (database) => assert.throws(() => addLeagues(new SaveFile(c.bytes), ['Holland'], database), (e) => e.key === key);
  refused({ ...c.database, 'club.dat': rename(0.1)(c.database['club.dat']) });
  refused({ ...c.database, 'club.dat': c.database['club.dat'].subarray(0, 581 * 60) });
  add(damaged(c, { 'club.dat': rename(0.02) }), ['Holland']);
  for (const name of Object.keys(c.database)) {
    const { [name]: gone, ...rest } = c.database;
    for (const database of [rest, { ...rest, [name]: new Uint8Array(0) }, { ...rest, [name]: gone.subarray(0, gone.length - 1) }])
      assert.throws(() => nationsToAdd(new SaveFile(c.bytes), database), (e) => e.key === 'the database has no whole {name}' && e.vars.name === name);
  }
});

// C422: a save of another program has no bosman_season.dat, and its start year is in the date of its first day.
test('the start year comes from the first day too', () => {
  const c = career({ first: [194, 2009], today: [194, 2009] }), e = nationsToAdd(new SaveFile(c.bytes), c.database).get('Holland');
  assert.deepEqual([e.key, e.vars.year], ['leagues can be added only to a career that starts in 2001, and this one starts in {year}', 2009]);
});

test('what is known to refuse a career is said before any work: the managers, the count of nations, the dates', () => {
  const key = (options, names = ['Holland']) => careerAgainst(new SaveFile(career({ season: [2001, 1], ...options }).bytes), names)?.message ?? null;
  assert.equal(key(), null);
  assert.equal(key({ managers: [0, 3] }), 'leagues can be added only to a career with one manager, and this one has 2');
  assert.equal(key({ managers: [] }), 'leagues can be added only to a career with one manager, and this one has 0');
  assert.equal(key({ managers: [-1] }), 'leagues can be added only while the manager of the career has a club');
  assert.equal(key({ nationalTeam: 2100 }), 'leagues cannot be added while the manager of the career has a national team');
  assert.match(key({}, ['England']), /in this career already/);
  assert.equal(key({ season: null }, ['Wales']), 'in a career without changing rules, only the leagues of France and Holland can be added so far');
  assert.equal(key({ season: [2005, 0], first: [194, 2005], today: [194, 2005] }), 'leagues can be added to a career without changing rules only when it starts in 2001, and this one starts in 2005');
  assert.equal(key({ season: [2005, 1], first: [194, 2005], today: [194, 2005] }, ['Holland']), null);
  assert.match(key({}, ['United States']), /cannot be added to a career/);
  assert.match(key({ first: [194, 2025], today: [194, 2025] }, ['South Korea', 'Holland']), /South Korea cannot be added in July 2025 yet/);
  assert.match(key({ today: [220, 2001] }, ['South Korea']), /before 1 August/);
  assert.match(key({}, Object.keys(NATIONS).slice(0, 15)), /15 nations at most|no leagues of/);
});

test('a month in which no run was right for a nation is refused before any work', () => {
  const no = 'the leagues of {nation} cannot be added in {month} yet', MONTHS = { Italy: { 2005: '......+++++.', 2006: '+++++.......' } };
  const day = (month, year) => ({ day: (Date.UTC(year, month - 1, 22) - Date.UTC(year, 0, 1)) / 86400000, year });
  for (const [month, year, ok] of [[7, 2005, true], [11, 2005, true], [12, 2005, false], [6, 2005, false], [1, 2006, true], [6, 2006, false], [7, 2006, false], [7, 2040, false]])
    assert.equal(monthAgainst('Italy', day(month, year), true, MONTHS)?.key ?? null, ok ? null : no, `${month}/${year}`);
  // The first and the last day of a month, also in a year with 29 February (the game counts days of the year from 0).
  const LEAP = { Italy: { 2004: '..+.........' } }, open = (d) => monthAgainst('Italy', { day: d, year: 2004 }, true, LEAP) === null;
  assert.deepEqual([59, 60, 90, 91].map(open), [false, true, true, false]);
  assert.equal(monthAgainst('Sweden', day(9, 2005), true, MONTHS).key, no);
  assert.deepEqual(monthAgainst('Italy', day(12, 2005), true, MONTHS).vars, { nation: 'Italy', month: 'December 2005' });
  // Without changing rules: the two careers of September 2003.
  assert.deepEqual([monthAgainst('Holland', day(9, 2003), false), monthAgainst('Holland', day(10, 2003), false).key, monthAgainst('Italy', day(9, 2003), false).key], [null, no, no]);
  const e = careerAgainst(new SaveFile(career({ season: [2025, 1], first: [194, 2025], today: [262, 2025] }).bytes), ['Holland', 'Belgium']);
  assert.deepEqual([e.key, e.vars], [no, { nation: 'Belgium', month: 'September 2025' }]);
  // The runs that make the table must get past it, and past nothing else.
  const late = new SaveFile(career({ season: [2025, 1], first: [194, 2025], today: [262, 2025] }).bytes);
  assert.equal(careerAgainst(late, ['Belgium'], { measuring: true }), null);
  assert.equal(careerAgainst(late, ['England'], { measuring: true }).key, 'the leagues of {nation} are in this career already');
});

test('Turkey is found in the 2026 data too, which call it Türkiye', () => {
  const file = { read: () => { const b = Buffer.alloc(290); b.writeInt32LE(192, 0); b.write('Türkiye', 4, 'latin1'); return new Uint8Array(b); } };
  assert.deepEqual([...nationsOf(file)].map(([name, n]) => [name, n.id]), [['Turkey', 192]]);
});

// ---- For the page (leaguesadd.js, leaguespart.js) ----

const inPage = (o) => { const c = career({ season: [2001, 1], ...o }); return { ...c, blob: new Blob([c.bytes]) }; };

test('the first month in which a nation can be added, this one or a later one', () => {
  const table = { Italy: { 2005: '......+.....', 2006: '..+.........' } }, from = (month, year) => openMonth('Italy', { day: Math.round((Date.UTC(year, month, 22) - Date.UTC(year, 0, 1)) / 864e5), year }, table);
  assert.deepEqual(from(6, 2005), { month: 6, year: 2005 });
  assert.deepEqual(from(7, 2005), { month: 2, year: 2006 });
  assert.equal(from(3, 2006), null);
  assert.equal(from(0, 2003), null, 'not within two years');
  assert.equal(openMonth('Sweden', { day: 9, year: 2005 }, table), null);
});

test('what a career can take now: in it, open, later and not at all', async () => {
  const c = inPage(), r = await careerIn(c.blob, c.database), state = Object.fromEntries(r.countries.map((x) => [x.name, x.state]));
  assert.equal(r.no, null);
  assert.deepEqual(r.day, { day: 194, year: 2001 });
  assert.equal(r.room, 14);
  assert.deepEqual([state.England, state.Holland, state['United States']], ['in', 'open', 'no']);
  const later = await careerIn(inPage({ today: [120, 2002] }).blob, c.database), ar = (await careerIn(inPage({ today: [325, 2001] }).blob, c.database)).countries;
  assert.equal(later.countries.find((x) => x.name === 'Holland').state, 'open');
  assert.ok(ar.every((x) => (x.state === 'later') === !!x.from));
});

test('why nothing can be added to a career is a sentence for the player', async () => {
  const c = inPage(), said = async (o, database = c.database) => (await careerIn(inPage(o).blob, database)).no?.key ?? null;
  assert.match(await said({ season: [2001, 0] }), /Changing rules off/);
  assert.match(await said({ season: null }), /Changing rules off/);
  assert.match(await said({ managers: [0, 1] }), /more than one manager/);
  assert.match(await said({ managers: [-1] }), /no club/);
  assert.match(await said({ active: ['Holland'] }), /leagues of England/);
  const other = Buffer.from(c.database['club.dat']); for (let o = 0; o < other.length; o += 581) other[o + 4] ^= 1;
  assert.match(await said({}, { ...c.database, 'club.dat': other }), /another database/);
});

// The engine and the worker, played: each call is noted with what it was given.
function played({ faults = [], stop = null, at = null } = {}) {
  const calls = [], note = (name, answer) => async (...a) => { calls.push([name, a]); if (at === name) stop.abort(); return answer; };
  return { calls, runs: { careerRun: note('career', { plain: 'plain', map: 'map', raised: 'raised' }), donorRun: note('donor', { donor: 'donor' }), firstRun: note('first', { done: 'done', map: 'doneMap' }) },
    make: () => ({ merge: note('merge', { bytes: 'merged', made: { clubs: 1 } }), check: note('check', faults), end: () => { calls.push(['end', []]); } }) };
}

test('the work goes step by step, and what the engine wrote is the new save', async () => {
  const c = inPage(), p = played(), steps = [];
  const r = await addTo({ blob: c.blob, names: ['Holland'], database: c.database, info: {}, chosen: {}, onStep: (s) => steps.push(s), ...p });
  assert.deepEqual(r, { bytes: 'done', made: { clubs: 1 } });
  assert.deepEqual(steps, ['read', 'season', 'merge', 'load', 'check']);
  assert.deepEqual(p.calls.map(([n]) => n), ['career', 'donor', 'merge', 'first', 'check', 'end']);
  assert.deepEqual(p.calls[1][1][2], { nations: [1], season: 2001, rules: true });
  assert.deepEqual(p.calls[4][1][0], { done: 'done', doneMap: 'doneMap' });
});

test('a new save with a fault is not given out, and the worker ends', async () => {
  const c = inPage(), p = played({ faults: ['clubs: two of one name'] });
  await assert.rejects(addTo({ blob: c.blob, names: ['Holland'], database: c.database, info: {}, chosen: {}, ...p }), (e) => /1 faults: clubs/.test(e.message) && !e.key && e.log.length === 1);
  assert.equal(p.calls.at(-1)[0], 'end');
});

test('a career or a month that is refused starts no engine', async () => {
  for (const [o, names] of [[{ season: [2001, 0] }, ['Holland']], [{ managers: [-1] }, ['Holland']], [{}, ['United States']]]) {
    const c = inPage(o), p = played();
    await assert.rejects(addTo({ blob: c.blob, names, database: c.database, info: {}, chosen: {}, ...p }), (e) => !!e.key);
    assert.equal(p.calls.length, 0);
  }
});

test('the new save gets a free name beside the old one', () => {
  assert.equal(newName('Arsenal.sav', []), 'Arsenal more leagues.sav');
  assert.equal(newName('Arsenal.SAV', ['arsenal More Leagues.sav', 'Arsenal more leagues 2.sav']), 'Arsenal more leagues 3.sav');
});

test('Chrome, Edge and Firefox on a computer', () => {
  const on = (userAgent, maxTouchPoints = 0) => fits({ userAgent, maxTouchPoints });
  assert.ok(on('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0'));
  assert.ok(on('Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:146.0) Gecko/20100101 Firefox/146.0'));
  assert.ok(!on('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15'));
  assert.ok(!on('Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'));
  assert.ok(!on('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143 Chrome/143 Safari/605', 5), 'an iPad that calls itself a Mac');
});

test('the page stores the new save beside the old one, or says why it did not', async () => {
  const stored = [], log = [], part = (over = {}) => createLeagues({ saves: () => ['A.sav'], read: async () => 'blob', data: async (n) => n, engine: async () => ({ info: 1, chosen: 2 }), store: async (n, b) => { stored.push([n, b]); return null; },
    playing: () => false, show() {}, said: () => '', log: (l) => log.push(l), load: async () => ({ DATABASE_PARTS: ['club.dat'], addTo: async (o) => { assert.deepEqual([o.blob, o.names, o.database, o.info, o.chosen], ['blob', ['Holland'], { 'club.dat': 'club.dat' }, 1, 2]); o.onStep('read'); return { bytes: 'new', made: { clubs: 1, people: 2 } }; } }), ...over });
  const on = () => { const stop = new AbortController(); return { stop, onStep() {} }; }, go = (p, o = on()) => p.add('A.sav', ['Holland'], { onStep: o.onStep, stop: o.stop.signal });
  assert.equal(await go(part()), 'A more leagues.sav');
  assert.deepEqual(stored, [['A more leagues.sav', 'new']]);
  await assert.rejects(go(part({ store: async () => ({ message: 'no room', key: 'no room' }) })), (e) => e.key === 'no room');
  const late = on(); late.stop.abort();
  await assert.rejects(go(part(), late), /stopped/);
  assert.equal(stored.length, 1, 'a stopped work stores nothing');
  assert.ok(log.some((l) => /not made: no room/.test(l)) && log.some((l) => /: stopped/.test(l)));
});
