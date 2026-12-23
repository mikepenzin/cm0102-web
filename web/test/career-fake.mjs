// A small saved game with a career of two seasons at Juventus, in the save's layouts
// (docs/research/2026-12-03-season-review-in-save.md): career.test.js and review-check.mjs read it.
import { fakeSaveGame } from './fakes.mjs';

export const JUVE = 0, OTHER = 5, RIVAL = 9, LEAGUE = 0, CUP = 351, RESERVES = 900, MANAGER = 3;

// The competitions (club_comp.dat, in place of fakes.mjs's): Serie A keeps its id 0 there, Juventus's division.
function comps() {
  const b = Buffer.alloc(3 * 0x6b);
  [[LEAGUE, 'Serie A'], [CUP, 'Coppa Italia'], [RESERVES, 'Campionato Primavera Reserve']].forEach(([id, name], k) => {
    b.writeInt32LE(id, k * 0x6b); b.write(name, k * 0x6b + 4, 'latin1');
  });
  return b;
}

// Staff history: two league finishes of the manager (kind 10), May 2002 (season 2001, 1st) and May 2003 (2002, 3rd).
// finishes: others in their place, [[day, year, pos, club, comp]].
export const FINISHES = [[139, 2002, 1, JUVE, LEAGUE], [140, 2003, 3, JUVE, LEAGUE]];
function staffHistory(finishes) {
  const b = Buffer.alloc(finishes.length * 0x39);
  finishes.forEach(([day, year, pos, club = JUVE, comp = LEAGUE], k) => {
    const o = k * 0x39;
    b.writeInt16LE(day, o); b.writeInt16LE(year, o + 2); b.writeInt32LE(club, o + 8); b[o + 0x0c] = 10;
    b.writeInt32LE(comp, o + 0x0d); b.writeInt32LE(pos, o + 0x15); b.writeInt32LE(k + 1 < finishes.length ? (k + 1) * 0x39 : -1, o + 0x35);
  });
  return b;
}

function staffRecords(staffCount, nonPlayers, finishes) {
  const at = (nonPlayers + 16) * 0xd2, b = Buffer.alloc(at + staffCount * 8 + 2 * 8 + 4, 0xff);
  b.writeInt32LE(0, at + MANAGER * 8); b.writeInt32LE((finishes.length - 1) * 0x39, at + MANAGER * 8 + 4);
  return b;
}

// Juventus's league rows: 2001/02 1st, 2002/03 3rd.
// gf: another number of league goals of 2001/02 in the table.
function clubHistory(gf1) {
  const idx = Buffer.alloc(4 + 2 * 16, 0xff); idx.writeInt32LE(2, 0);
  idx.writeInt32LE(0, 4); idx.writeInt32LE(0x19, 8);
  const nodes = Buffer.alloc(2 * 0x19);
  [[2001, 0, 34, 24, 6, 4, gf1, 25, 78], [2002, 2, 34, 18, 8, 8, 55, 35, 62]].forEach(([y, pos, p, w, d, l, gf, ga, pts], k) => {
    const o = k * 0x19;
    nodes.writeInt32LE(LEAGUE, o); nodes.writeInt16LE(y, o + 4); nodes.writeInt8(pos, o + 6);
    nodes[o + 0x0b] = p; nodes[o + 0x0c] = w; nodes[o + 0x0d] = d; nodes[o + 0x0e] = l;
    nodes.writeInt16LE(gf, o + 0x0f); nodes.writeInt16LE(ga, o + 0x11); nodes.writeInt16LE(pts, o + 0x13);
    nodes.writeInt32LE(k === 0 ? 0x19 : -1, o + 0x15);
  });
  return { idx, nodes };
}

// The league won in 2002 (May 2002: season 2001); the cup final lost in 2003 (May 2003: season 2002). winners: others in
// their place, [[comp, year, winner, runner-up]].
const WINNERS = [[LEAGUE, 2002, JUVE, OTHER], [CUP, 2003, RIVAL, JUVE]];
function compHistory(winners) {
  const b = Buffer.alloc(winners.length * 0x1a);
  winners.forEach(([comp, year, first, second], k) => {
    const o = k * 0x1a;
    b.writeInt32LE(k, o); b.writeInt32LE(comp, o + 4); b.writeUInt16LE(year, o + 8); b.writeInt32LE(first, o + 0x0a); b.writeInt32LE(second, o + 0x0e);
  });
  return b;
}

const fixtureFile = (list) => {
  const b = Buffer.alloc(4 + list.length * 0x4f); b.writeInt32LE(list.length, 0);
  list.forEach(([comp, home, away, hg, ag, year, day], k) => {
    const o = 4 + k * 0x4f;
    b.writeInt32LE(comp, o); b.writeInt32LE(home, o + 0x0c); b.writeInt32LE(away, o + 0x10);
    b.writeInt16LE(year, o + 0x28); b.writeInt16LE(day, o + 0x2a); b.writeInt8(hg, o + 0x43); b.writeInt8(ag, o + 0x44);
  });
  return b;
};

// Three calendar years of fixtures, as one merged part (save_parts.c): b"BEPARTS1", the count, then name and bytes.
// games: others in their place, [[comp, home, away, home goals, away goals, year, day]].
const GAMES = [[LEAGUE, JUVE, OTHER, 4, 0, 2001, 250], [LEAGUE, RIVAL, JUVE, 2, 1, 2001, 300], [RESERVES, JUVE, OTHER, 9, 0, 2001, 260],
  [LEAGUE, JUVE, RIVAL, -1, -1, 2001, 360], [LEAGUE, JUVE, OTHER, 1, 1, 2002, 130], [LEAGUE, OTHER, JUVE, 0, 3, 2003, 100], [CUP, RIVAL, JUVE, 2, 1, 2003, 135]];
function fixtures(games) {
  const files = [...new Set(games.map((g) => g[5]))].sort().map((y) => [`fixtures_${y}.tmp`, fixtureFile(games.filter((g) => g[5] === y))]);
  const head = Buffer.alloc(12); head.write('BEPARTS1', 0, 'latin1'); head.writeUInt32LE(files.length, 8);
  return Buffer.concat([head, ...files.flatMap(([n, b]) => {
    const h = Buffer.alloc(8 + n.length); h.writeUInt32LE(n.length, 0); h.write(n, 4, 'latin1'); h.writeUInt32LE(b.length, 4 + n.length);
    return [h, b];
  })]);
}

// Player stats: Del Piero (player 0) a season at Juventus; Buffon (player 1) bought from the rival in 2001 for 5m, a
// season at Juventus, sold to club 5 in 2002 for 7m.
function playerStats() {
  const node = (year, club, cat, rec, fee, next) => {
    const b = Buffer.alloc(0x2f);
    b.writeInt16LE(year, 0); b.writeInt32LE(club, 2);
    if (rec) { b[6] = rec.apps; b[8] = rec.goals; b[6 + 0x0d] = rec.mom; b.writeInt16LE(rec.ratingSum, 6 + 0x0e); }
    b.writeInt32LE(fee, 0x26); b[0x2a] = cat * 8; b.writeInt32LE(next, 0x2b);
    return b;
  };
  const N = 0x2f, hist = Buffer.concat([
    node(2001, JUVE, 2, { apps: 30, goals: 20, mom: 5, ratingSum: 240 }, -1, -1),                   // 0: Del Piero
    node(2001, RIVAL, 2, { apps: 3, goals: 0, mom: 0, ratingSum: 20 }, 5000000, 2 * N),               // 1: Buffon at the rival, sold
    node(2001, JUVE, 2, { apps: 12, goals: 0, mom: 2, ratingSum: 102 }, -1, 3 * N),                   // 2: his season at Juventus
    node(2002, JUVE, 2, { apps: 20, goals: 0, mom: 1, ratingSum: 140 }, 7000000, 4 * N),              // 3: 2002, sold
    node(2002, OTHER, 2, { apps: 5, goals: 0, mom: 0, ratingSum: 35 }, -1, -1),                       // 4: at club 5
  ]);
  const ps = Buffer.alloc(8 + 2 * 0x20 + 4 + 2 * 0x27, 0xff);
  ps.writeInt32LE(0, 0); ps.writeInt32LE(2, 4); ps.writeInt32LE(2, 8 + 2 * 0x20);
  const e = 12 + 2 * 0x20;
  ps.writeInt32LE(0, e + 0x18); ps.writeInt32LE(0, e + 0x1c);
  ps.writeInt32LE(N, e + 0x27 + 0x18); ps.writeInt32LE(4 * N, e + 0x27 + 0x1c);
  return { ps, hist };
}

// The save's bytes; withCareer false: a save without the career's members.
export async function careerSave({ withCareer = true, finishes = FINISHES, winners = WINNERS, games = GAMES, gf = 70 } = {}) {
  const ch = clubHistory(gf), stats = playerStats();
  const extra = withCareer ? [['club_comp.dat', comps()], ['staff history.tmp', staffHistory(finishes)], ['staff records.dat', staffRecords(5, 1, finishes)],
    ['club history.dat', ch.idx], ['club league history.tmp', ch.nodes], ['club_comp_history.dat', compHistory(winners)],
    ['fixtures_#.tmp.parts', fixtures(games)], ['player stats.dat', stats.ps], ['player stats history.tmp', stats.hist]] : [];
  return fakeSaveGame(undefined, { managers: [{ first: 'Anna', second: 'Testa', club: JUVE }], extra });
}

// ---- Any career ----

// A save with the career, the clubs and the matches given, in the save's layouts: what savepieces.js and career.js both
// read. date: [year, day] of the game; clubs: their names, by id; comps: [[id, name, nation id]]; nations: their names; managers: [{ first, second,
// club, finishes: [[year, day, club, comp, place]], jobs: [[year, day, club, 1 taken or 2 left]] }], the last one the last staff row; tables: [[season, comp, club, place, p,
// w, d, l, gf, ga, pts]]; trophies: [[comp, year, winner, other]]; matches: [[comp, home, away, hg, ag, year, day]];
// players: [{ first, second, common, records: [[season, club, category, games, goals, rating points, man of the match,
// fee]] }]; merged: the fixtures as one part; backwards: each list's nodes in the part from the last to the first.
export async function builtSave({ date, clubs, comps: names, managers, tables, trophies = [], matches = [], players = [], merged = true, backwards = false, nations = [], more = [], without = [] }) {
  const general = Buffer.alloc(4000, 7); general.writeInt16LE(date[1], 0xf85); general.writeInt16LE(date[0], 0xf87);
  const comp = Buffer.alloc(names.length * 0x6b);
  names.forEach(([id, name, nation = -1], k) => { comp.writeInt32LE(id, k * 0x6b); comp.write(name, k * 0x6b + 4, 'latin1'); comp.writeInt32LE(nation, k * 0x6b + 0x5d); });
  const nation = Buffer.alloc(nations.length * 290);
  nations.forEach((name, k) => { nation.writeInt32LE(k, k * 290); nation.write(name, k * 290 + 4, 'latin1'); });
  const club = Buffer.alloc(clubs.length * 581);
  clubs.forEach((c, k) => { const [name, of] = [c].flat(); club.writeInt32LE(k, k * 581); club.write(name, k * 581 + 4, 'latin1'); if (of !== undefined) club.writeInt32LE(of, k * 581 + 0x53); });      // a name, or [name, its nation]

  // Lists: nodes in the order the game would add them (by season), each owner's linked, his first and last offset.
  const linked = (size, nextAt, nodes) => {
    const b = Buffer.alloc(Math.max(1, nodes.length) * size), first = new Map(), last = new Map();
    nodes.forEach(({ owner, write }, k) => {
      const o = (backwards ? nodes.length - 1 - k : k) * size;
      write(b.subarray(o, o + size)); b.writeInt32LE(-1, o + nextAt);
      if (last.has(owner)) b.writeInt32LE(o, last.get(owner) + nextAt); else first.set(owner, o);
      last.set(owner, o);
    });
    return { b: b.subarray(0, nodes.length * size), pair: (owner) => [first.get(owner) ?? -1, last.get(owner) ?? -1] };
  };
  const byDate = (list) => list.map((x, i) => ({ ...x, i })).sort((a, b) => a.when - b.when || a.i - b.i);

  // The staff rows are the players, a coach, the managers and one place left free (fakes.mjs).
  const firstManager = players.length + 1, staffCount = firstManager + managers.length + 1;
  const staff = linked(0x39, 0x35, byDate([
    ...managers.flatMap((m, k) => m.finishes.map(([year, day, c, league, pos]) => ({ owner: firstManager + k, when: year * 1000 + day, write: (n) => {
      n.writeInt16LE(day, 0); n.writeInt16LE(year, 2); n.writeInt32LE(c, 8); n[0x0c] = 10; n.writeInt32LE(league, 0x0d); n.writeInt32LE(pos, 0x15);
    } }))),
    ...managers.flatMap((m, k) => (m.jobs ?? []).map(([year, day, c, what]) => ({ owner: firstManager + k, when: year * 1000 + day, write: (n) => {
      n.writeInt16LE(day, 0); n.writeInt16LE(year, 2); n.writeInt32LE(c, 8); n[0x0c] = 150; n.writeInt32LE(what, 0x0d);
    } }))),
    ...managers.flatMap((m, k) => m.finishes.map(([year, day]) => ({ owner: firstManager + k, when: year * 1000 + day - 30, write: (n) => { n.writeInt16LE(year, 2); n[0x0c] = 23; } }))),
  ]));
  const at = (managers.length + 16) * 0xd2, records = Buffer.alloc(at + staffCount * 8 + 8, 0xff);
  for (let i = 0; i < staffCount; i++) staff.pair(i).forEach((v, k) => records.writeInt32LE(v, at + i * 8 + k * 4));

  const league = linked(0x19, 0x15, byDate(tables.map(([y, c, id, pos, p, w, d, l, gf, ga, pts]) => ({ owner: id, when: y, write: (n) => {
    n.writeInt32LE(c, 0); n.writeInt16LE(y, 4); n.writeInt8(pos - 1, 6); n[0x0b] = p; n[0x0c] = w; n[0x0d] = d; n[0x0e] = l;
    n.writeInt16LE(gf, 0x0f); n.writeInt16LE(ga, 0x11); n.writeInt16LE(pts, 0x13);
  } }))));
  const clubIndex = Buffer.alloc(4 + clubs.length * 16, 0xff); clubIndex.writeInt32LE(clubs.length, 0);
  clubs.forEach((_, k) => league.pair(k).forEach((v, n) => clubIndex.writeInt32LE(v, 4 + k * 16 + n * 4)));

  const won = Buffer.alloc(trophies.length * 0x1a);
  trophies.forEach(([c, year, first, second], k) => { const o = k * 0x1a; won.writeInt32LE(k, o); won.writeInt32LE(c, o + 4); won.writeUInt16LE(year, o + 8); won.writeInt32LE(first, o + 0x0a); won.writeInt32LE(second, o + 0x0e); });

  const years = [...new Set(matches.map((m) => m[5]))].sort((a, b) => a - b), files = years.map((y) => [`fixtures_${y}.tmp`, fixtureFile(matches.filter((m) => m[5] === y))]);
  const head = Buffer.alloc(12); head.write('BEPARTS1', 0, 'latin1'); head.writeUInt32LE(files.length, 8);
  const parts = Buffer.concat([head, ...files.flatMap(([n, b]) => { const h = Buffer.alloc(8 + n.length); h.writeUInt32LE(n.length, 0); h.write(n, 4, 'latin1'); h.writeUInt32LE(b.length, 4 + n.length); return [h, b]; })]);

  const stats = linked(0x2f, 0x2b, byDate(players.flatMap((p, k) => p.records.map(([y, c, category, apps, goals, points, mom, fee = -1]) => ({ owner: k, when: y, write: (n) => {
    n.writeInt16LE(y, 0); n.writeInt32LE(c, 2); n[6] = apps; n[8] = goals; n[0x13] = mom; n.writeInt16LE(points, 0x14); n.writeInt32LE(fee, 0x26); n[0x2a] = category * 8;
  } })))));
  const ps = Buffer.alloc(8 + 2 * 0x20 + 4 + players.length * 0x27, 0xff), e = 12 + 2 * 0x20;
  ps.writeInt32LE(0, 0); ps.writeInt32LE(2, 4); ps.writeInt32LE(players.length, 8 + 2 * 0x20);
  players.forEach((_, k) => stats.pair(k).forEach((v, n) => ps.writeInt32LE(v, e + k * 0x27 + 0x18 + n * 4)));

  return fakeSaveGame(players.map((p) => ({ ca: 100, pa: 120, gk: 1, born: [1978, 1, 28], club: 0, fill: 10, ...p })), { managers, replace: { 'general.dat': general, 'club_comp.dat': comp, 'club.dat': club }, extra: [
    ['staff history.tmp', staff.b], ['staff records.dat', records], ['club history.dat', clubIndex],
    ['club league history.tmp', league.b], ['club_comp_history.dat', won], ...(merged ? [['fixtures_#.tmp.parts', parts]] : files),
    ['player stats.dat', ps], ['player stats history.tmp', stats.b], ...(nations.length ? [['nation.dat', nation]] : []), ...more].filter(([name]) => !without.includes(name)) });
}

// A manager's career in a league with two tables a season (Argentina), for builtSave: Leeds's place in December 2001, May
// 2002, December 2002 … (pos), the league's titles ([[year of the row, winner, second]]); only (indexes): the finishes that
// are the manager's. Each half has four league matches of Leeds, half i (from 0) won 1 + i to 0 each.
export const YORK = 0, LEEDS = 2, BURY = 3, HALVED = 63, CUP2 = 70;
export function halves({ pos, titles = [], only = null, date = null, matches = [], trophies = [], cups = [], ...more }) {
  const DEC = 349, MAY = 131;
  const finish = (i) => (i % 2 ? [2002 + (i >> 1), MAY] : [2001 + (i >> 1), DEC]);
  const spec = { clubs: ['York', 'Italy', 'Leeds', 'Bury', 'Hull', 'Derby', 'Luton'], nations: ['England', 'Argentina'], comps: [[HALVED, 'Argentine First Division', 1], [CUP2, 'Copa Testa', 1]], tables: [], matches: [...matches], players: [],
    trophies: [[HALVED, 1999, YORK, BURY], [HALVED, 1999, BURY, YORK], ...titles.map(([y, a, b]) => [HALVED, y, a, b]), ...trophies], ...more };
  pos.forEach((p, i) => {
    const y = 2001 + (i >> 1), spring = i % 2, others = [0, 3, 4, 5, 6];
    [...others.slice(0, p - 1), LEEDS, ...others.slice(p - 1)].forEach((c, k) => spec.tables.push([y, HALVED, c, k + 1, 4, ...(c === LEEDS ? [4, 0, 0, 4 * (1 + i), 0] : [5 - k > 4 ? 4 : 5 - k, 0, k, 3, 4]), 30 - k]));
    for (let g = 0; g < 4; g++) spec.matches.push([HALVED, LEEDS, others[g], 1 + i, 0, y + spring, (spring ? 40 : 230) + g * 12]);
  });
  // A cup: a run of two matches, the last (the final) on the day given: [year, day, won, the other finalist].
  for (const [y, day, won, other = YORK] of cups) {
    spec.matches.push([CUP2, LEEDS, other === YORK ? BURY : YORK, 1, 0, y, day - 20], [CUP2, LEEDS, other, won ? 2 : 0, 1, y, day]);
    spec.trophies.push([CUP2, y, won ? LEEDS : other, won ? other : LEEDS]);
  }
  spec.managers = [{ first: 'Mike', second: 'Testa', club: LEEDS, finishes: pos.map((p, i) => [...finish(i), LEEDS, HALVED, p]).filter((_, i) => !only || only.includes(i)) }];
  const last = finish(pos.length - 1);
  spec.date = date ?? (pos.length % 2 ? [last[0] + 1, 10] : [last[0], 200]);
  return spec;
}

// A manager in Brazil (twoleagues.test.js, ledger-brazil.test.js): a state championship by May and the national league to November.
const B_LEEDS = 2, B_YORK = 4, B_DERBY = 5, STATE = 83, NATIONAL = 84, BRAZIL_CUP = 85;
const brazilTable = (y, comp, pos) => [[B_YORK, 9], [B_DERBY, 6]].reduce((t, [club, pts], i) => [...t, [y, comp, club, i + 1 < pos ? i + 1 : i + 2, 4, 1, 1, 2, 3, 4, pts]], [[y, comp, B_LEEDS, pos, 1, 1, 0, 0, 2, 0, 3]]);
// The places of the state championship and the national league, by year from 2001: [[state, national], ...]; 0: no finish.
export function brazil(places, more = {}) {
  const spec = { clubs: ['Nobody', 'Nobody', ['Leeds', 1], 'Betis', ['York', 1], ['Derby', 1]], comps: [[STATE, 'Campeonato Paulista', 1], [NATIONAL, 'Campeonato Brasileiro', 1], [BRAZIL_CUP, 'Copa do Brasil', 1]], nations: ['England', 'Brazil'], players: [], trophies: [], tables: [...brazilTable(2000, STATE, 3)], matches: [], date: [2000 + places.length, 340] };
  const finishes = [];
  places.forEach(([state, national], i) => {
    const y = 2001 + i;
    if (state) { finishes.push([y, 116, B_LEEDS, STATE, state]); if (state === 1) spec.trophies.push([STATE, y, B_LEEDS, B_YORK]); }
    if (national) { finishes.push([y, 311, B_LEEDS, NATIONAL, national]); if (national === 1) spec.trophies.push([NATIONAL, y, B_LEEDS, B_YORK]); }
    spec.tables.push(...brazilTable(y, STATE, state || 2), ...(national ? brazilTable(y, NATIONAL, national) : []));
    spec.matches.push([STATE, B_LEEDS, B_YORK, 2, 0, y, 110], ...(national ? [[NATIONAL, B_LEEDS, B_YORK, 2, 0, y, 300]] : []));
  });
  return { ...spec, managers: [{ first: 'Tom', second: 'Hartley', club: B_LEEDS, finishes }], ...more };
}
