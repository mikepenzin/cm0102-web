// Tests of web/career.js: a small saved game with a career of two seasons at Juventus, in the save's layouts
// (docs/research/2026-12-03-season-review-in-save.md). The numbers of a real save (the Leeds save of 25 November 2026)
// are in that doc; this save holds every case in a few records. Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openSeasons } from '../career.js';
import { builtSave, CUP, FINISHES, JUVE, LEAGUE, MANAGER, OTHER, RIVAL, careerSave } from './career-fake.mjs';
import { Career, partsOf, seasonOf, seasonText } from '../career.js';
import { SaveGame } from '../savedit.js';

async function career(opts) { return new Career(new SaveGame(await careerSave(opts))); }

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
  const m = c.managers().find((x) => x.name === 'Anna Testa');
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

test('career: play-off goals are the players\' league goals too: no doubt when the club\'s matches have them all (C263)', async () => {
  // Del Piero has 20 league goals. Every one of the table's 34 matches is in the save, and the play-offs after them.
  const unsure = async (league, playoffs, gf = league) => {
    const games = Array.from({ length: 34 }, (_, i) => [LEAGUE, JUVE, i % 2 ? OTHER : RIVAL, i < league ? 1 : 0, 0, i < 17 ? 2001 : 2002, i < 17 ? 200 + i * 9 : 5 + (i - 17) * 7]);
    playoffs.forEach((gf, i) => games.push([LEAGUE, JUVE, OTHER, gf, 0, 2002, 130 + i]));
    const r = (await career({ gf, games })).review(MANAGER, 2001);
    assert.equal(r.full, true);
    return r.unsure;
  };
  assert.equal(await unsure(17, [2, 1]), null, '17 in the table, 3 in the play-offs');
  assert.equal(await unsure(17, []), null, 'three more than any match has: a player who is gone can only make it fewer');
  assert.deepEqual(await unsure(18, [4, 3]), { found: 20, total: 25, scorer: false }, 'five gone, hidden before by the table\'s 18');
  assert.deepEqual(await unsure(34, [6]), { found: 20, total: 40, scorer: true });
  assert.deepEqual(await unsure(20, [], 26), { found: 20, total: 26, scorer: false }, 'the table counts more than the matches (Japan\'s extra time): its number');
});

test('career: the next season: the cup final lost, the sale, no player with ten games but the one', async () => {
  const c = await career();
  const r = c.review(MANAGER, 2002);
  assert.deepEqual(r.trophies, [{ comp: CUP, compName: 'Coppa Italia', won: false }]);
  assert.deepEqual(r.sale, { name: 'Gianluigi Buffon', fee: 7000000, to: '' });
  assert.equal(r.signing, null);
  assert.equal(r.record.p, 2, '3-0 away in April 2003 and the cup final of May 2003');
});

test('career: the facts about players are certain only when the players found have the season\'s league goals', async () => {
  // Del Piero has 20 of the goals; the table says how many the club scored. Retired players are gone from the save.
  const unsure = async (gf) => (await career({ gf })).review(MANAGER, 2001).unsure;
  assert.equal(await unsure(20), null, 'all found');
  assert.equal(await unsure(23), null, 'three more: own goals');
  assert.deepEqual(await unsure(24), { found: 20, total: 24, scorer: false }, 'more than own goals: a player is missing, but none of them can have more goals');
  assert.deepEqual(await unsure(39), { found: 20, total: 39, scorer: false }, '19 missing: one player could have them all, still fewer than 20');
  assert.deepEqual(await unsure(40), { found: 20, total: 40, scorer: true }, 'a player with 20 could be gone');
  assert.deepEqual(await unsure(19), { found: 20, total: 19, scorer: true }, 'more goals than the table: other matches are among them');
  const r = (await career({ gf: 70 })).review(MANAGER, 2001);
  assert.deepEqual([r.topScorer.goals, r.unsure.scorer], [20, true], 'the name stays, marked');
  assert.equal((await career({ finishes: [[140, 2005, 1, JUVE, LEAGUE]] })).review(MANAGER, 2004).unsure, null, 'no row in the table: nothing to compare');
});

test('career: the players of several seasons read in one go are the same as season by season, and it gives way', async () => {
  const list = [[JUVE, 2001], [JUVE, 2002], [OTHER, 2002], [RIVAL, 2001], [JUVE, 1999]];
  const one = await career(), all = await career();
  let gave = 0;
  await all.readPeople(list, async () => { gave++; }, { slice: 0, step: 1 });
  const read = all.game.file.read;
  all.game.file.read = (n) => { if (/^player stats/.test(n)) throw new Error('read again'); return read.call(all.game.file, n); };
  for (const [club, year] of list) assert.deepEqual(all.people(club, year), one.people(club, year), `${club} ${year}`);
  assert.ok(all.people(JUVE, 2001).players.length === 2 && gave >= 1, `gave way ${gave} times`);
});

test('career: the mark tells two careers of one manager name and first club apart, and stays the same later on', async () => {
  const mark = async (opts, light = false) => { const c = light ? await openSeasons(new Blob([await careerSave(opts)]), { marks: true }) : await career(opts); return c.mark(MANAGER); };
  const mine = await mark();
  assert.match(mine, /^[0-9a-f]{8}$/);
  assert.equal(await mark({}, true), mine, 'the light read gives the same');
  assert.equal(await mark({ finishes: finishes(4) }), mine, 'two seasons later too');
  assert.notEqual(await mark({ gf: 71 }), mine, 'another first season: another career');
  assert.equal(await mark({ finishes: [] }), null, 'no finished season: none');
  assert.equal(await mark({ finishes: [[140, 2005, 1, JUVE, LEAGUE]] }), null, 'the first season not in the final tables: none');
  assert.equal((await openSeasons(new Blob([await careerSave()]))).mark(MANAGER), null, 'read without the tables: none');
});

test('career: a review says whether every league match of the season is in the save, and the season\'s matches are counted without one', async () => {
  const c = await career(), [y2002, y2001] = c.seasons(MANAGER).filter((s) => !s.running);
  assert.deepEqual([c.review(MANAGER, 2001).full, c.gamesOf(y2001), c.gamesOf(y2002)], [false, c.review(MANAGER, 2001).games, c.review(MANAGER, 2002).games], '3 of 34 league matches');
  const games = Array.from({ length: 34 }, (_, k) => [LEAGUE, k % 2 ? JUVE : OTHER, k % 2 ? OTHER : JUVE, 1, 0, 2001, 200 + k]);
  assert.equal((await career({ games })).review(MANAGER, 2001).full, true);
});

test('career: a season the save does not hold is refused with a key', async () => {
  const c = await career();
  assert.throws(() => c.review(MANAGER, 1999), (e) => e.key === 'no finished season {season} in this saved game');
});

test('career: two leagues finished in one season at two clubs: both are there, each with its own review', async () => {
  // November 2002 at club 5 (a calendar-year league), then hired by Juventus, whose league ends in May 2003: both are
  // season 2002, as the game counts it.
  const c = await career({ finishes: [FINISHES[0], [310, 2002, 2, OTHER, CUP], FINISHES[1]] });
  const seasons = c.seasons(MANAGER);
  assert.deepEqual(seasons.map((s) => [s.year, s.club, s.pos]), [[2002, JUVE, 3], [2002, OTHER, 2], [2001, JUVE, 1]]);
  assert.deepEqual([c.review(MANAGER, 2002, JUVE), c.review(MANAGER, 2002, OTHER)].map((r) => [r.club, r.pos, r.record.p]), [[JUVE, 3, 2], [OTHER, 2, 1]]);
  assert.equal(c.review(MANAGER, 2002).club, OTHER, 'no club named: the first one finished, as before');
});

test('career: a league the save lists twice for one club and season is one season, the first', async () => {
  const c = await career({ finishes: [...FINISHES, [150, 2003, 5, JUVE, CUP]] });
  assert.deepEqual(c.seasons(MANAGER).map((s) => [s.year, s.pos]), [[2002, 3], [2001, 1]]);
});

test('career: the first season (the career\'s key) stays the first one finished when that season has two', async () => {
  const c = await career({ finishes: [[310, 2001, 4, OTHER, CUP], FINISHES[0]] });
  assert.equal(c.seasons(MANAGER).at(-1).club, OTHER);
});

// Which season a trophy belongs to (review C230): a row of the history names a calendar year, and two editions of a
// competition can end for a club in one year.
const finishes = (n) => [[139, 2002, 1, JUVE, LEAGUE], [140, 2003, 3, JUVE, LEAGUE], [141, 2004, 2, JUVE, LEAGUE], [140, 2005, 2, JUVE, LEAGUE]].slice(0, n);
async function trophiesOf(opts) {
  const c = await career(opts);
  return Object.fromEntries(c.seasons(MANAGER).filter((s) => !s.running).map((s) => [s.year, c.trophies(s.club, s).map((x) => `${x.compName} ${x.won ? 'won' : 'lost'}`)]));
}

test('career: a cup won in March stays in its season when the club leaves the next edition in November of that year (C230)', async () => {
  const winners = [[CUP, 2003, JUVE, RIVAL]];
  const games = [[CUP, JUVE, OTHER, 2, 0, 2003, 20], [CUP, RIVAL, JUVE, 0, 1, 2003, 60]], next = [[CUP, OTHER, JUVE, 2, 1, 2003, 310]];
  assert.deepEqual(await trophiesOf({ finishes: finishes(2), winners, games }), { 2002: ['Coppa Italia won'], 2001: [] }, 'read in the summer of 2003');
  for (const n of [3, 4]) {
    const got = await trophiesOf({ finishes: finishes(n), winners, games: [...games, ...next] });
    assert.deepEqual([got[2002], got[2003]], [['Coppa Italia won'], []], `read ${n - 2} season(s) later`);
  }
});

test('career: a league title stays in its season with a winter break of more than 60 days; two in a row are two (C230)', async () => {
  // The autumn of 2002 and 2003 are runs of their own, ended in the years of the titles of 2002 and 2003.
  const winners = [[LEAGUE, 2002, JUVE, RIVAL], [LEAGUE, 2003, JUVE, OTHER]];
  const games = [[LEAGUE, JUVE, OTHER, 1, 0, 2002, 130], [LEAGUE, JUVE, OTHER, 1, 0, 2002, 300], [LEAGUE, JUVE, RIVAL, 1, 0, 2003, 40], [LEAGUE, JUVE, RIVAL, 2, 0, 2003, 135],
    [LEAGUE, JUVE, OTHER, 1, 2, 2003, 310], [LEAGUE, JUVE, RIVAL, 1, 2, 2004, 130]];
  for (const n of [3, 4]) {
    const got = await trophiesOf({ finishes: finishes(n), winners, games });
    assert.deepEqual([got[2001], got[2002], got[2003]], [['Serie A won'], ['Serie A won'], []], `${n} finished seasons`);
  }
});

test('career: the last match against the other finalist in both editions of a year: the one the row can be (C230)', async () => {
  // Out to the same club in November: the row says won, and that match was lost.
  const won = await trophiesOf({ finishes: finishes(3), winners: [[CUP, 2003, JUVE, RIVAL]], games: [[CUP, RIVAL, JUVE, 0, 1, 2003, 60], [CUP, RIVAL, JUVE, 3, 1, 2003, 310]] });
  assert.deepEqual([won[2002], won[2003]], [['Coppa Italia won'], []]);
  // A final of two matches won although the second was lost, and out to the same club in November: still the first.
  const legs = await trophiesOf({ finishes: finishes(3), winners: [[CUP, 2003, JUVE, RIVAL]],
    games: [[CUP, JUVE, RIVAL, 3, 0, 2003, 53], [CUP, RIVAL, JUVE, 1, 0, 2003, 60], [CUP, RIVAL, JUVE, 3, 1, 2003, 310]] });
  assert.deepEqual([legs[2002], legs[2003]], [['Coppa Italia won'], []]);
});

test('career: a review names the cups whose finals are not all placed by a match of their own (C259)', async () => {
  const of = async (winners, games) => (await career({ finishes: finishes(3), winners, games })).review(MANAGER, 2003).unplaced;
  const cup = [CUP, 2003, JUVE, RIVAL], march = [CUP, RIVAL, JUVE, 0, 1, 2003, 60], november = [CUP, RIVAL, JUVE, 0, 2, 2003, 310];
  assert.deepEqual(await of([cup], [march]), []);
  assert.deepEqual(await of([cup], [march, [CUP, OTHER, JUVE, 2, 1, 2003, 310]]), [], 'out of the next edition');
  assert.deepEqual(await of([cup], []), ['Coppa Italia'], 'no match of it in the save');
  assert.deepEqual(await of([cup, cup], [march]), ['Coppa Italia'], 'two wins, one final');
  assert.deepEqual(await of([cup, cup], [march, november]), ['Coppa Italia'], 'two wins over one club in a year: not told apart');
  assert.deepEqual(await of([cup], [[CUP, JUVE, OTHER, 1, 0, 2003, 60]]), ['Coppa Italia'], 'no final');
});

test('career: a trophy whose last match was against another club: its only run of the year; of several, the last, as before (C230)', async () => {
  const one = await trophiesOf({ finishes: finishes(3), winners: [[CUP, 2003, JUVE, RIVAL]], games: [[CUP, JUVE, OTHER, 1, 0, 2003, 60]] });
  assert.deepEqual([one[2002], one[2003]], [['Coppa Italia won'], []], 'a competition without a final');
  const two = await trophiesOf({ finishes: finishes(3), winners: [[CUP, 2003, JUVE, RIVAL]], games: [[CUP, JUVE, OTHER, 1, 0, 2003, 60], [CUP, JUVE, OTHER, 0, 1, 2003, 310]] });
  assert.deepEqual([two[2002], two[2003]], [[], ['Coppa Italia won']], 'not known which: still shown, where it was');
});

test('career: a league with two titles a year (Argentina, Mexico): one title is not shown in two seasons (C230)', async () => {
  // The title of June 2003 and the one of December 2003, both rows of 2003; the manager finished both leagues.
  const got = await trophiesOf({ finishes: [[165, 2003, 4, JUVE, LEAGUE], [345, 2003, 1, JUVE, LEAGUE]], winners: [[LEAGUE, 2003, OTHER, RIVAL], [LEAGUE, 2003, JUVE, RIVAL]],
    games: [[LEAGUE, JUVE, OTHER, 0, 1, 2003, 160], [LEAGUE, JUVE, OTHER, 1, 0, 2003, 340]] });
  assert.deepEqual([got[2002], got[2003]], [[], ['Serie A won']]);
});

test('career: a title whose matches are no longer in the save is still the season\'s (C230)', async () => {
  const got = await trophiesOf({ finishes: finishes(3), winners: [[LEAGUE, 2002, JUVE, RIVAL]], games: [[LEAGUE, JUVE, OTHER, 1, 0, 2004, 130]] });
  assert.deepEqual([got[2001], got[2002], got[2003]], [['Serie A won'], [], []]);
});

test('career: a save without the career parts is refused, not misread', async () => {
  await assert.rejects(async () => career({ withCareer: false }), (e) => e.key === 'the saved game has no {name}');
});

// The review's own pieces (review.js): the places, the table's rows, the text that goes with the picture, its shout.
test('review: ordinal places, the rows of a long table, the text to copy', async () => {
  const { ordinal, tableRows, shareText, headline } = await import('../review.js');
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22].map((n) => ordinal(n, 'en')), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd']);
  assert.equal(ordinal(1, 'fr'), '1er'); assert.equal(ordinal(2, 'fr'), '2e'); assert.equal(ordinal(3, 'de'), '3.');
  assert.equal(ordinal(2, 'sv'), '2:a'); assert.equal(ordinal(3, 'sv'), '3:e'); assert.equal(ordinal(4, 'es'), '4º');
  const table = Array.from({ length: 20 }, (_, i) => ({ pos: i + 1, club: 100 + i }));
  const pos = (rows) => rows.map((r) => (r ? r.pos : '…'));
  assert.deepEqual(pos(tableRows(table, 100)), [1, 2, 3, 4, 5, '…', 18, 19, 20]);
  assert.deepEqual(pos(tableRows(table, 110)), [1, 2, 3, 4, 5, '…', 10, 11, 12, '…', 18, 19, 20]);
  assert.deepEqual(pos(tableRows(table, 106)), [1, 2, 3, 4, 5, 6, 7, 8, '…', 18, 19, 20]);
  assert.deepEqual(pos(tableRows(table.slice(0, 6), 103)), [1, 2, 3, 4, 5, 6]);
  const leeds = { clubName: 'Leeds United', year: 2006, called: '2006/07', pos: 1, comp: 7, compName: 'Premier League', row: { pts: 86 },
    trophies: [{ comp: 7, compName: 'Premier League', won: true }, { comp: 351, compName: 'FA Cup', won: true }, { comp: 352, compName: 'League Cup', won: false }],
    topScorer: { name: 'Maxim Tsigalko', goals: 21 }, biggestWin: { us: 4, them: 0, home: true, opponent: 'Barnsley' } };
  assert.equal(shareText(leeds), ['🏆 Champions! Leeds United won the Premier League 2006/07 with 86 points.', 'And the FA Cup too!',
    '⚽ Maxim Tsigalko scored 21 goals.', 'Best night: 4–0 v Barnsley.',
    'Can you do better? Play Championship Manager 01/02 in your browser: https://cm0102.app'].join('\n'));
  assert.equal(headline(leeds), 'Champions!');
  const cup = { ...leeds, pos: 3, trophies: [{ comp: 351, compName: 'FA Cup', won: true }], topScorer: { name: 'Mark Viduka', goals: 1 }, biggestWin: null };
  assert.equal(shareText(cup).split('\n').slice(0, 2).join('|'), '🏆 Leeds United won the FA Cup in 2006/07!|⚽ Mark Viduka scored 1 goal.');
  assert.equal(headline(cup), 'Trophy winners!');
  const plain = { ...cup, pos: 5, trophies: [], topScorer: null };
  assert.equal(shareText(plain).split('\n')[0], 'Leeds United finished 5th in the Premier League 2006/07 with 86 points.');
  assert.equal(headline(plain), '');
  assert.equal(headline({ ...plain, pos: 2 }), 'Runners-up!');
});

// ---- A new game's first season (C264), and players who moved (C265) ----
const [YORK, LEEDS, BURY, DERBY] = [0, 2, 3, 4], [PREM, LC, FA, SUPER, LIGA] = [70, 71, 72, 73, 74];
async function firstSeason({ finish = [2002, 130, LEEDS, PREM, 2], ...more } = {}) {
  const tables = [YORK, LEEDS, BURY, DERBY].map((club, i) => [2001, finish[3], club, club === LEEDS ? finish[4] : i + 1, 3, 1, 1, 1, 9, 4, 4]);
  const c = new Career(new SaveGame(await builtSave({ date: [2002, 200], clubs: ['York', 'Italy', 'Leeds', 'Bury', 'Derby'],
    comps: [[PREM, 'Premier'], [LC, 'League Cup'], [FA, 'FA Cup'], [SUPER, 'Shield'], [LIGA, 'Liga']], tables,
    managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: [finish] }], ...more })));
  return c.review(c.managers().find((m) => m.name === 'Tom Hartley').id, 2001);
}
const cupsOf = (r) => r.trophies.map((x) => `${x.compName} ${x.won ? 'won' : 'lost'}`).sort();

test('career: a cup of the year before the game began, left in the autumn: not won, and no lost final (C264)', async () => {
  const trophies = [[LC, 2001, LEEDS, DERBY], [FA, 2001, DERBY, LEEDS]];
  for (const [why, matches] of [
    ['out against another club', [[LC, YORK, LEEDS, 1, 0, 2001, 300], [FA, LEEDS, YORK, 0, 1, 2001, 330]]],
    ['out against the club of that final', [[LC, DERBY, LEEDS, 0, 1, 2001, 280], [LC, DERBY, LEEDS, 0, 0, 2001, 300], [FA, LEEDS, DERBY, 0, 1, 2001, 330], [FA, YORK, BURY, 1, 0, 2001, 333], [LC, YORK, BURY, 1, 0, 2001, 330]]]]) {
    const r = await firstSeason({ trophies, matches });
    assert.deepEqual([cupsOf(r), r.unplaced], [[], []], why);
  }
});

test('career: a final played in the autumn the game begins stays, and so does a cup of the spring (C264)', async () => {
  const matches = [[SUPER, LEEDS, DERBY, 1, 0, 2001, 224], [LC, LEEDS, BURY, 2, 0, 2001, 270], [LC, YORK, DERBY, 0, 2, 2001, 277], [LC, DERBY, LEEDS, 1, 0, 2001, 300], [LC, LEEDS, DERBY, 2, 0, 2001, 307],
    [FA, LEEDS, YORK, 1, 0, 2002, 90], [FA, LEEDS, BURY, 1, 0, 2002, 130]];
  assert.deepEqual(cupsOf(await firstSeason({ matches, trophies: [[SUPER, 2001, LEEDS, DERBY], [LC, 2001, LEEDS, DERBY], [FA, 2002, LEEDS, BURY]] })), ['FA Cup won', 'League Cup won', 'Shield won']);
  assert.deepEqual(cupsOf(await firstSeason({ matches: matches.slice(5, 6), trophies: [[FA, 2002, LEEDS, BURY]] })), ['FA Cup won'], 'the next year: the only run, as before');
});

test('career: a league with a winter break: the title of the year before the game is not the first season\'s (C264)', async () => {
  const matches = [[LIGA, LEEDS, DERBY, 2, 0, 2001, 220], [LIGA, LEEDS, YORK, 1, 0, 2001, 340], [LIGA, BURY, LEEDS, 0, 1, 2002, 55], [LIGA, LEEDS, BURY, 1, 0, 2002, 128]];
  for (const [first, second] of [[LEEDS, DERBY], [DERBY, LEEDS], [LEEDS, YORK]]) {
    assert.deepEqual(cupsOf(await firstSeason({ finish: [2002, 130, LEEDS, LIGA, 3], matches, trophies: [[LIGA, 2001, first, second], [LIGA, 2002, YORK, BURY]] })), []);
  }
});

test('career: a player with two records of one season at the club (sold, or back from a loan) has both (C265)', async () => {
  const L = 2, r = await firstSeason({ players: [
    { first: 'Idris', second: 'Sold', records: [[2001, LEEDS, L, 20, 9, 160, 3, 5000000], [2001, LEEDS, L, 8, 5, 48, 1], [2001, YORK, L, 4, 1, 30, 0]] },
    { first: 'Lars', second: 'Loaned', records: [[2001, LEEDS, L, 12, 2, 84, 0], [2001, YORK, L, 5, 5, 40, 2], [2001, LEEDS, L, 0, 0, 0, 0]] },
    { first: 'Per', second: 'Stayed', records: [[2001, LEEDS, L, 30, 10, 210, 2]] }] });
  assert.deepEqual(r.topScorer, { name: 'Idris Sold', apps: 28, goals: 14, mom: 4, rating: 7.43 });
  assert.deepEqual([r.playerOfSeason.name, r.unsure.found], ['Idris Sold', 26]);
});
