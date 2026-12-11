// "Your 2026 in CM" (yearcard.js): the summary of the saves' careers over the year, only what they tell, a career in two
// saves once; the manager type's rules; the story's slides, their order and what skips one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIG_SPENDER_FEE, careersOf, managerType, slideView, storySlides, yearSummary } from '../yearcard.js';
import { RICH } from './year-story-fake.mjs';

// A stand-in of career.js's Career: one manager, seasons newest first, reviews by year.
const career = (name, seasons, reviews) => ({
  managers: () => [{ id: 1, name }],
  seasons: () => seasons,
  review: (id, year) => { if (!reviews[year]) throw new Error('no review'); return { year, ...reviews[year] }; },
});
const rec = (p, w, d, l, gf, ga) => ({ p, w, d, l, gf, ga });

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
  assert.deepEqual(yearSummary([]), { careers: 0, seasons: 0, running: 0, clubs: [], trophies: [], signing: null, sale: null, scorer: null, pots: null,
    biggestWin: null, worstDefeat: null, record: rec(0, 0, 0, 0, 0, 0), type: null });
  const s = yearSummary(careersOf(career('New', [{ year: 2001, clubName: 'Leeds', running: true }], {})));
  assert.deepEqual([s.careers, s.seasons, s.trophies.length, s.signing, s.scorer, s.clubs, s.type], [1, 0, 0, null, null, ['Leeds'], null]);
  assert.equal(careersOf({ managers: () => [{ id: 1, name: 'No one' }], seasons: () => [] }).length, 0, 'a manager with no season: none');
});

test('the year over every career: the record summed, the biggest win and worst defeat by the margin, the player of a season, the sale', () => {
  const a = career('A', [{ year: 2002, clubName: 'Leeds' }, { year: 2001, clubName: 'Leeds' }], {
    2002: { clubName: 'Leeds', record: rec(40, 20, 10, 10, 60, 40), biggestWin: { us: 5, them: 1, opponent: 'Hull' }, worstDefeat: { us: 0, them: 4, opponent: 'Spurs' },
      playerOfSeason: { name: 'Viduka', apps: 30, rating: 7.6 }, sale: { name: 'Ferdinand', fee: 30000000, to: 'Man Utd' } },
    2001: { clubName: 'Leeds', record: rec(38, 18, 10, 10, 55, 35), biggestWin: { us: 4, them: 0, opponent: 'Derby' }, worstDefeat: { us: 1, them: 5, opponent: 'Chelsea' },
      playerOfSeason: { name: 'Kewell', apps: 34, rating: 7.9 } },
  });
  const b = career('B', [{ year: 2001, clubName: 'Ajax' }], {
    2001: { clubName: 'Ajax', record: rec(10, 9, 1, 0, 30, 5), biggestWin: { us: 6, them: 2, opponent: 'PSV' }, worstDefeat: null },
  });
  const s = yearSummary([...careersOf(a), ...careersOf(b)]);
  assert.deepEqual(s.record, rec(88, 47, 21, 20, 145, 80));
  assert.deepEqual([s.biggestWin.us, s.biggestWin.them, s.biggestWin.opponent, s.biggestWin.year], [6, 2, 'PSV', 2001], 'by the margin, then the goals (6-2 over 5-1 and 4-0)');
  assert.deepEqual([s.worstDefeat.us, s.worstDefeat.them, s.worstDefeat.opponent, s.worstDefeat.clubName], [1, 5, 'Chelsea', 'Leeds'], '0-4 and 1-5: the same margin, then the more goals against: 1-5');
  assert.deepEqual([s.pots.name, s.pots.year], ['Kewell', 2001]);
  assert.deepEqual([s.sale.name, s.sale.to, s.sale.clubName], ['Ferdinand', 'Man Utd', 'Leeds']);
});

test('the manager type: the first rule that holds, in order; none without a finished season', () => {
  const base = { seasons: 4, trophies: [], signing: null, record: rec(100, 50, 25, 25, 150, 90) };
  const cups = (n) => Array.from({ length: n }, () => ({ compName: 'Cup' }));
  assert.equal(managerType({ ...base, seasons: 0 }), null);
  assert.equal(managerType({ ...base, trophies: cups(4) }), 'winner', '4 trophies in 4 seasons');
  assert.equal(managerType({ ...base, seasons: 2, trophies: cups(3) }), 'winner', '3 is the least');
  assert.equal(managerType({ ...base, seasons: 1, trophies: cups(2) }), 'builder', '2 trophies: not yet');
  assert.equal(managerType({ ...base, trophies: cups(3) }), 'builder', 'fewer trophies than seasons');
  assert.equal(managerType({ ...base, trophies: cups(4), signing: { fee: 50e6 } }), 'winner', 'the winner before the spender');
  assert.equal(managerType({ ...base, signing: { fee: BIG_SPENDER_FEE } }), 'spender', '£15m exactly');
  assert.equal(managerType({ ...base, signing: { fee: BIG_SPENDER_FEE - 1 } }), 'builder');
  assert.equal(managerType({ ...base, signing: { fee: 20e6 }, record: rec(20, 15, 3, 2, 60, 10) }), 'spender', 'the spender before the attacker');
  assert.equal(managerType({ ...base, record: rec(10, 8, 1, 1, 20, 5) }), 'attacker', '2 goals a match over 10');
  assert.equal(managerType({ ...base, record: rec(9, 8, 1, 0, 30, 5) }), 'builder', 'fewer than 10 matches: not enough');
  assert.equal(managerType({ ...base, record: rec(10, 8, 1, 1, 19, 5) }), 'builder');
});

const i18n = { t: (e, v) => e.replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)), tn: (n, f, v = {}) => i18n.t(n === 1 ? f.one : f.other, { n, ...v }),
  fee: (f) => `£${(f / 1e6).toFixed(1)}m` };

test('the story: every slide in the owner\'s order when the saves have it all, the card last', () => {
  const s = yearSummary([{ manager: 'M', first: '2002/Watford', seasons: RICH }]);
  assert.deepEqual(storySlides(s), ['intro', 'clubs', 'work', 'night', 'hero', 'money', 'cabinet', 'hurt', 'type', 'final']);
  assert.equal(s.type, 'winner', '7 trophies in 3 seasons');
  for (const k of storySlides(s).slice(0, -1)) assert.ok(slideView(k, s, i18n).back, k);
  const work = slideView('work', s, i18n);
  assert.deepEqual([work.big, work.bar.p, work.bar.w, work.tone], ['96', 148, 96, 'green']);
  assert.match(work.sub, /65% of everything you played/);
  assert.deepEqual(slideView('night', s, i18n).score, [8, 0]);
  assert.equal(slideView('night', s, i18n).teams, 'Liverpool v Manchester United');
  assert.equal(slideView('cabinet', s, i18n).chips[0], '🏆 English Premier Division ×2');
  assert.equal(slideView('type', s, i18n).type, 'The Serial Winner');
  assert.deepEqual(slideView('type', s, i18n).stats, [['65%', 'win rate'], ['96', 'wins'], ['289', 'goals scored']], 'the numbers that earned the title, none the line says already');
});

test('the type slide\'s numbers for each type, none for what the saves lack', () => {
  const base = { careers: 1, seasons: 2, trophies: [], signing: { fee: 20e6 }, record: rec(20, 10, 5, 5, 50, 20), clubs: ['X'] };
  const v = (type, more = {}) => slideView('type', { ...base, ...more, type }, i18n).stats.map(([, l]) => l);
  // None repeats what its line says (the winner's trophies and seasons, the spender's fee, the attacker's goals and matches).
  assert.deepEqual(v('spender'), ['win rate', 'wins', 'seasons']);
  assert.deepEqual(v('spender', { sale: { fee: 9e6 } }), ['Biggest sale', 'win rate', 'seasons']);
  assert.deepEqual(v('attacker'), ['goals a match', 'win rate', 'wins']);
  assert.deepEqual(v('winner'), ['win rate', 'wins', 'goals scored']);
  assert.deepEqual(v('builder'), ['seasons', 'wins', 'trophies']);
  assert.deepEqual(v('builder', { record: rec(0, 0, 0, 0, 0, 0) }), ['seasons', 'trophies'], 'no matches: no wins');
});

test('the story skips a slide the saves have nothing for; no career: no slides', () => {
  assert.deepEqual(storySlides(yearSummary([])), []);
  // A first season still running: the intro, the club, the card.
  const running = yearSummary(careersOf(career('New', [{ year: 2001, clubName: 'Leeds', running: true }], {})));
  assert.deepEqual(storySlides(running), ['intro', 'clubs', 'final']);
  assert.match(slideView('intro', running, i18n).sub, /first season still running/);
  // A season with matches, no trophy, no money, no defeat: no night of the cabinet, the money or the hurt.
  const plain = yearSummary(careersOf(career('P', [{ year: 2001, clubName: 'Leeds' }], {
    2001: { clubName: 'Leeds', record: rec(3, 3, 0, 0, 3, 0), trophies: [{ compName: 'Cup', won: false }], biggestWin: { us: 1, them: 0, opponent: '' } } })));
  assert.deepEqual(storySlides(plain), ['intro', 'clubs', 'work', 'night', 'type', 'final']);
  assert.equal(slideView('night', plain, i18n).teams, 'Leeds', 'no opponent\'s name: the club alone');
  // A season of a save with no matches read: no work slide.
  const quiet = yearSummary(careersOf(career('Q', [{ year: 2001, clubName: 'Leeds' }], { 2001: { clubName: 'Leeds', topScorer: { name: 'Smith', goals: 9 } } })));
  assert.deepEqual(storySlides(quiet), ['intro', 'clubs', 'hero', 'type', 'final']);
});

test('the invite before the game: on, not had yet, a save here, and the site does not say no', async () => {
  const { inviteDue, INVITE_KEY } = await import('../yearcard.js');
  assert.equal(INVITE_KEY, 'cm0102-year-invite-2026');
  assert.equal(inviteDue({ on: true, seen: false, saves: 1 }), true);
  assert.equal(inviteDue({ on: false, seen: false, saves: 3 }), false, 'outside the window');
  assert.equal(inviteDue({ on: true, seen: true, saves: 3 }), false, 'had it already');
  assert.equal(inviteDue({ on: true, seen: false, saves: 0 }), false, 'no save: no invite');
  assert.equal(inviteDue({ on: true, seen: false, saves: 2, off: true }), false, 'the site says no (the checks\' stand-in)');
});
