// A small invented saved game with its database, for the tests of "add leagues to a career" (addleagues.test.js, addleagues-check.mjs).
import { encodeRuns } from '../savedit.js';
import { AWARD_SLOTS, NATIONS, RULE_BODIES, freshAwards } from '../addleagues.js';

// The end of discipline.dat (0x555dd0): the last body, which no nation has, then three counted lists of 20, 8 and 10 bytes a row.
export const TAIL = Buffer.concat([Buffer.alloc(6), Buffer.from([1, 0]), Buffer.alloc(20, 7), Buffer.from([2, 0]), Buffer.alloc(16, 8), Buffer.from([0, 0])]);
export const text = (b, o, s) => b.write(s, o, 'latin1');
export const CONTINENTS = ['Europe', 'Asia'];
export const NATION = { England: [0, 0], Holland: [1, 0], 'South Korea': [2, 1], Denmark: [3, 0], Wales: [4, 0], Belgium: [5, 0], 'United States': [6, 3] };   // [id, continent]
export const COMPS = { 7: 'England', 8: 'England', 9: 'England', 10: 'England', 22: 'Holland', 23: 'Holland', 229: 'South Korea', 230: 'South Korea', 4: 'Denmark', 5: 'Denmark', 6: 'Denmark', 186: 'Wales', 0: 'Belgium', 1: 'Belgium', 2: 'Belgium', 3: 'Belgium', 107: 'Belgium', 31: 'United States' };

export function clubRow(id, name, nation, division, last, place) {
  const b = Buffer.alloc(581); b.writeInt32LE(id, 0); text(b, 4, name);
  b.writeInt32LE(nation, 0x53); b.writeInt32LE(division, 0x57); b.writeInt32LE(last, 0x5b); b[0x5f] = place;
  return b;
}
export const historyRow = (comp, year, winner, second = -1) => {
  const b = Buffer.alloc(26, 0xff); b.writeInt32LE(0, 0); b.writeInt32LE(comp, 4); b.writeUInt16LE(year, 8); b.writeInt32LE(winner, 10); b.writeInt32LE(second, 14);
  return b;
};
export const rows = (b, n) => Array.from({ length: b.length / n }, (_, i) => Buffer.from(b.subarray(i * n, (i + 1) * n)));

// A language file of the game (season_lng.c: eight counts, then a row for each record of the database): the clubs and the nations by row, nothing of the rest.
export function languageFile(clubs, nations) {
  const b = Buffer.alloc(32 + 0x4f * clubs.length + 0x6d * nations.length); b.writeInt32LE(clubs.length, 0); b.writeInt32LE(nations.length, 12);
  clubs.forEach((n, i) => text(b, 32 + 0x4f * i, n)); nations.forEach((n, i) => text(b, 32 + 0x4f * clubs.length + 0x6d * i, n));
  return b;
}

// The database: the clubs of the leagues, and one old Korean club (id 900) that no career holds. The career: England is
// selected, the clubs of the others lost last season (a new game does that), club ids run from 0 in another order.
export function career({ squads = 11, active = ['England'], missing = [900], version = 4, today = [194, 2001], first = [194, 2001], season = null, managers = [0], nationalTeam = -1, rules = null, language = null } = {}) {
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
  // The language files, and with language ('ger') the names of that one in the records, as a game in it saves them: a name that its file leaves empty stays English. The Norwegian file
  // leaves most empty, and the Danish one has the English name there: so it is in the game's own files.
  const english = Array.from({ length: 901 }, () => ''); for (const c of db) english[c[0]] = c[1];
  const empty = { nor: (i) => i % 7 > 2 }, said = (code, n, i) => (code === 'eng' || code === 'dan' ? n : (empty[code]?.(i) ?? i % 7 === 3) || !n ? '' : `${code} ${n}`), files = Object.fromEntries(['eng', 'fra', 'ger', 'dan', 'nor'].map((code) => [`${code}.lng`, languageFile(english.map((n, i) => said(code, n, i)), names.map((n, i) => said(code, n, i)))]));
  if (language) {
    const write = (b, o, n) => { if (n) { b.fill(0, o, o + 51); text(b, o, n); } };
    here.forEach((c, i) => write(club, 581 * i + 4, said(language, c[1], c[0]))); names.forEach((n, i) => write(nation, 290 * i + 4, said(language, n, i)));
  }
  const members = { ...(language && files), ...(season && { 'bosman_season.dat': bosman }), ...(rules && { 'bosman_rules.dat': Buffer.from(Array.from({ length: 136 }, (_, k) => rules[k - 8] ?? 0)) }), 'general.dat': general, 'club.dat': club, 'continent.dat': continent, 'nation.dat': nation, 'staff.dat': staff, 'club_comp_history.dat': history, 'index.dat': index,
    'awards.dat': awards, 'discipline.dat': discipline, 'finance.dat': Buffer.from('money stays as it is') };
  return { bytes: pack(members, version), database, here };
}

export function pack(members, version) {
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
