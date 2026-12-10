// "Your 2026 in CM" (yearcard.js): the summary of the saves' careers, only what they tell, a career in two saves once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { careersOf, yearSummary } from '../yearcard.js';

// A stand-in of career.js's Career: one manager, seasons newest first, reviews by year.
const career = (name, seasons, reviews) => ({
  managers: () => [{ id: 1, name }],
  seasons: () => seasons,
  review: (id, year) => { if (!reviews[year]) throw new Error('no review'); return { year, ...reviews[year] }; },
});

test('a career\'s seasons, trophies, biggest signing and best scorer; a copy of the same career counts once', () => {
  const a = career('Mike P', [{ year: 2003, clubName: 'Arsenal', running: true }, { year: 2002, clubName: 'Arsenal' }, { year: 2001, clubName: 'Watford' }], {
    2002: { clubName: 'Arsenal', trophies: [{ compName: 'FA Cup', won: true }, { compName: 'League Cup', won: false }],
      signing: { name: 'Henry', fee: 9000000 }, topScorer: { name: 'Henry', goals: 31 } },
    2001: { clubName: 'Watford', trophies: [{ compName: 'Division One', won: true }], signing: { name: 'Smith', fee: 500000 }, topScorer: { name: 'Smith', goals: 18 } },
  });
  const copy = career('Mike P', [{ year: 2001, clubName: 'Watford' }], { 2001: { clubName: 'Watford', trophies: [] } });
  const s = yearSummary([...careersOf(a), ...careersOf(copy)]);
  assert.equal(s.careers, 1, 'the copy of the same career counts once');
  assert.equal(s.seasons, 2, 'finished seasons only');
  assert.equal(s.running, 1);
  assert.deepEqual(s.trophies.map((x) => x.compName), ['FA Cup', 'Division One'], 'won only');
  assert.deepEqual(s.clubs, ['Arsenal', 'Watford']);
  assert.deepEqual([s.signing.name, s.signing.fee, s.signing.clubName], ['Henry', 9000000, 'Arsenal']);
  assert.deepEqual([s.scorer.name, s.scorer.goals, s.scorer.year], ['Henry', 31, 2002]);
});

test('nothing the saves cannot tell: no career, or a first season still running', () => {
  assert.deepEqual(yearSummary([]), { careers: 0, seasons: 0, running: 0, clubs: [], trophies: [], signing: null, scorer: null });
  const s = yearSummary(careersOf(career('New', [{ year: 2001, clubName: 'Leeds', running: true }], {})));
  assert.deepEqual([s.careers, s.seasons, s.trophies.length, s.signing, s.scorer, s.clubs], [1, 0, 0, null, null, ['Leeds']]);
  assert.equal(careersOf({ managers: () => [{ id: 1, name: 'No one' }], seasons: () => [] }).length, 0, 'a manager with no season: none');
});
