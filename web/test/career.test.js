// Tests of web/career.js: a small saved game with a career of two seasons at Juventus, in the save's layouts
// (docs/research/2026-12-03-season-review-in-save.md). The numbers of a real save (the Leeds save of 25 November 2026)
// are in that doc; this save holds every case in a few records. Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CUP, JUVE, LEAGUE, MANAGER, OTHER, RIVAL, careerSave } from './career-fake.mjs';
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
  const leeds = { clubName: 'Leeds United', year: 2006, pos: 1, comp: 7, compName: 'Premier League', row: { pts: 86 },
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
