// Tests of web/career.js: a small saved game with a career of two seasons at Juventus, in the save's layouts
// (docs/research/2026-12-03-season-review-in-save.md). The numbers of a real save (the Leeds save of 25 November 2026)
// are in that doc; this save holds every case in a few records. Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeSaveGame } from './fakes.mjs';
import { Career, partsOf, seasonOf, seasonText } from '../career.js';
import { SaveGame } from '../savedit.js';

const JUVE = 0, OTHER = 5, RIVAL = 9, LEAGUE = 7, CUP = 351, RESERVES = 900, MANAGER = 3;

function comps() {
  const b = Buffer.alloc(3 * 0x6b);
  [[LEAGUE, 'Serie A'], [CUP, 'Coppa Italia'], [RESERVES, 'Campionato Primavera Reserve']].forEach(([id, name], k) => {
    b.writeInt32LE(id, k * 0x6b); b.write(name, k * 0x6b + 4, 'latin1');
  });
  return b;
}

// Staff history: two league finishes of the manager (kind 10), May 2002 (season 2001, 1st) and May 2003 (2002, 3rd).
function staffHistory() {
  const b = Buffer.alloc(3 * 0x39);
  [[139, 2002, 1], [140, 2003, 3]].forEach(([day, year, pos], k) => {
    const o = k * 0x39;
    b.writeInt16LE(day, o); b.writeInt16LE(year, o + 2); b.writeInt32LE(JUVE, o + 8); b[o + 0x0c] = 10;
    b.writeInt32LE(LEAGUE, o + 0x0d); b.writeInt32LE(pos, o + 0x15); b.writeInt32LE(k + 1 < 2 ? (k + 1) * 0x39 : -1, o + 0x35);
  });
  return b.subarray(0, 2 * 0x39);
}

function staffRecords(staffCount, nonPlayers) {
  const at = (nonPlayers + 16) * 0xd2, b = Buffer.alloc(at + staffCount * 8 + 2 * 8 + 4, 0xff);
  b.writeInt32LE(0, at + MANAGER * 8); b.writeInt32LE(0x39, at + MANAGER * 8 + 4);
  return b;
}

// Juventus's league rows: 2001/02 1st, 2002/03 3rd.
function clubHistory() {
  const idx = Buffer.alloc(4 + 2 * 16, 0xff); idx.writeInt32LE(2, 0);
  idx.writeInt32LE(0, 4); idx.writeInt32LE(0x19, 8);
  const nodes = Buffer.alloc(2 * 0x19);
  [[2001, 0, 34, 24, 6, 4, 70, 25, 78], [2002, 2, 34, 18, 8, 8, 55, 35, 62]].forEach(([y, pos, p, w, d, l, gf, ga, pts], k) => {
    const o = k * 0x19;
    nodes.writeInt32LE(LEAGUE, o); nodes.writeInt16LE(y, o + 4); nodes.writeInt8(pos, o + 6);
    nodes[o + 0x0b] = p; nodes[o + 0x0c] = w; nodes[o + 0x0d] = d; nodes[o + 0x0e] = l;
    nodes.writeInt16LE(gf, o + 0x0f); nodes.writeInt16LE(ga, o + 0x11); nodes.writeInt16LE(pts, o + 0x13);
    nodes.writeInt32LE(k === 0 ? 0x19 : -1, o + 0x15);
  });
  return { idx, nodes };
}

// The league won in 2002 (May 2002: season 2001); the cup final lost in 2003 (May 2003: season 2002).
function compHistory() {
  const b = Buffer.alloc(2 * 0x1a);
  [[LEAGUE, 2002, JUVE, OTHER], [CUP, 2003, RIVAL, JUVE]].forEach(([comp, year, first, second], k) => {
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
function fixtures() {
  const files = [
    ['fixtures_2001.tmp', fixtureFile([[LEAGUE, JUVE, OTHER, 4, 0, 2001, 250], [LEAGUE, RIVAL, JUVE, 2, 1, 2001, 300],
      [RESERVES, JUVE, OTHER, 9, 0, 2001, 260], [LEAGUE, JUVE, RIVAL, -1, -1, 2001, 360]])],
    ['fixtures_2002.tmp', fixtureFile([[LEAGUE, JUVE, OTHER, 1, 1, 2002, 130]])],
    ['fixtures_2003.tmp', fixtureFile([[LEAGUE, OTHER, JUVE, 0, 3, 2003, 100], [CUP, RIVAL, JUVE, 2, 1, 2003, 135]])],
  ];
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

async function career({ withCareer = true } = {}) {
  const ch = clubHistory(), stats = playerStats();
  const extra = withCareer ? [['club_comp.dat', comps()], ['staff history.tmp', staffHistory()], ['staff records.dat', staffRecords(5, 1)],
    ['club history.dat', ch.idx], ['club league history.tmp', ch.nodes], ['club_comp_history.dat', compHistory()],
    ['fixtures_#.tmp.parts', fixtures()], ['player stats.dat', stats.ps], ['player stats history.tmp', stats.hist]] : [];
  const bytes = await fakeSaveGame(undefined, { managers: [{ first: 'Mike', second: 'Penzin', club: JUVE }], extra });
  return new Career(new SaveGame(bytes));
}

test('career: the season of a date and its text, as the game counts it (from day 170)', () => {
  assert.equal(seasonOf(2006, 177), 2006, '27 June 2006: season 2006');
  assert.equal(seasonOf(2007, 139), 2006, 'May 2007: still season 2006');
  assert.equal(seasonText(2006), '2006/07');
  assert.equal(seasonText(1999), '1999/00');
});

test('career: a merged part gives its files', async () => {
  const c = await career();
  assert.deepEqual(partsOf(c.game.file, 'fixtures').map((p) => p.name), ['fixtures_2001.tmp', 'fixtures_2002.tmp', 'fixtures_2003.tmp']);
});

test('career: the human manager, his finished seasons newest first, and the running one', async () => {
  const c = await career();
  const m = c.managers().find((x) => x.name === 'Mike Penzin');
  assert.deepEqual({ id: m.id, club: m.club, clubName: m.clubName }, { id: MANAGER, club: JUVE, clubName: 'Juventus' });
  const seasons = c.seasons(MANAGER);
  assert.deepEqual(seasons.map((s) => [s.year, s.pos ?? 'running']), [[2002, 3], [2001, 1]],
    'the game date (14 July 2001) is season 2001, already finished here: no running season added twice');
  assert.equal(seasons[1].compName, 'Serie A');
  assert.equal(c.hasReview(), true);
});

test('career: a finished season reviewed: table, trophies, results, players, moves', async () => {
  const c = await career();
  const r = c.review(MANAGER, 2001);
  assert.deepEqual(r.row, { pos: 1, club: JUVE, clubName: 'Juventus', p: 34, w: 24, d: 6, l: 4, gf: 70, ga: 25, pts: 78 });
  assert.equal(r.table.length, 1);
  assert.deepEqual(r.trophies, [{ comp: LEAGUE, compName: 'Serie A', won: true }], 'the league won in May 2002 is season 2001; the cup final of 2003 is not');
  // Season 2001: 4-0 (Sep 2001), 1-2 (Oct 2001), 1-1 (May 2002); the reserve 9-0 and the unplayed match are not counted.
  assert.deepEqual(r.record, { p: 3, w: 1, d: 1, l: 1, gf: 6, ga: 3 });
  assert.equal(`${r.biggestWin.us}-${r.biggestWin.them}`, '4-0');
  assert.equal(`${r.worstDefeat.us}-${r.worstDefeat.them}`, '1-2');
  assert.equal(r.topScorer.name, 'Alessandro Del Piero');
  assert.equal(r.topScorer.goals, 20);
  assert.equal(r.playerOfSeason.name, 'Gianluigi Buffon', 'Buffon 8.5 in 12 games beats Del Piero 8.0');
  assert.equal(r.playerOfSeason.rating, 8.5);
  assert.deepEqual(r.signing, { name: 'Gianluigi Buffon', fee: 5000000, from: '' }, 'bought from the rival (a club with no name here)');
  assert.equal(r.sale, null);
});

test('career: the next season: the cup final lost, the sale, no player with ten games but the one', async () => {
  const c = await career();
  const r = c.review(MANAGER, 2002);
  assert.deepEqual(r.trophies, [{ comp: CUP, compName: 'Coppa Italia', won: false }]);
  assert.deepEqual(r.sale, { name: 'Gianluigi Buffon', fee: 7000000, to: '' });
  assert.equal(r.signing, null);
  assert.equal(r.record.p, 2, '3-0 away in April 2003 and the cup final of May 2003');
});

test('career: a season the save does not hold is refused with a key', async () => {
  const c = await career();
  assert.throws(() => c.review(MANAGER, 1999), (e) => e.key === 'no finished season {season} in this saved game');
});

test('career: a save without the career parts is refused, not misread', async () => {
  await assert.rejects(async () => career({ withCareer: false }), (e) => e.key === 'the saved game has no {name}');
});
