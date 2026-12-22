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
