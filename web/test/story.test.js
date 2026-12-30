// The story of a career (story.js): its seasons from a save and from the diary, and the rule of the main events
// (docs/superpowers/specs/2026-12-25-career-timeline-design.md, "The main events").
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openCareer } from '../career.js';
import { careerView } from '../diary.js';
import { chapterYears, cupsText, eventText, eventsOf, fromCareer, fromDiary, letters, MOST, readFacts, storyOf, totalsOf, yearsText, praiseOf } from '../story.js';
import * as art from '../trophyart.js';
import { wonOf } from '../storyblocks.js';
import { careerSave, CUP, JUVE, LEAGUE, MANAGER, OTHER, RIVAL } from './career-fake.mjs';
import { career as diaryOf, HARTLEY, long } from './diarybook-fake.mjs';
import { ALMENDRAL, BARE, CL, EIGHT, FA, FIRST, LIGA, NORBRIDGE, PREM, many, seasonOf } from './story-fake.mjs';

const kinds = (seasons, a = art) => eventsOf(seasons, a).map((list) => list.map((e) => e.kind));
const at = (year, pos, more = {}) => seasonOf(year, NORBRIDGE, PREM, pos, more);

test('the main events of a career of eight seasons, the most important first', () => {
  assert.deepEqual(kinds(EIGHT), [['scorer'], ['up', 'scorer'], ['worst', 'sale', 'scorer'], ['cup', 'final', 'win'], ['title', 'signing', 'goals'], ['haul', 'streak', 'abroad'], ['scorer'], ['final', 'scorer']]);
  assert.deepEqual(eventsOf(EIGHT, art)[5].map(eventText), ['3 trophies in one season', '2 league titles in a row', 'First continental trophy']);
  assert.equal(eventText(eventsOf(EIGHT, art)[1][0]), 'Promoted to the English Premier Division');
  assert.deepEqual([eventText(eventsOf(EIGHT, art)[2][1]), eventText(eventsOf(EIGHT, art)[4][1])], ['Record sale: Paul Renshaw, £12.5m', 'Record signing: Luis Amaro, £19.5m']);
  for (const list of kinds(many(40))) assert.ok(list.length <= MOST);
});

test('titles: the first, then those one after another in the same league; a year between starts again', () => {
  const none = { matches: false, moves: false, most: Infinity };
  assert.deepEqual(kinds([1, 1, 2, 1].map((p, i) => at(2001 + i, p, none)), null).map((l) => l.filter((k) => ['title', 'streak'].includes(k))), [['title'], ['streak'], [], []]);
  const away = [at(2001, 1, none), seasonOf(2002, ALMENDRAL, LIGA, 1, none), seasonOf(2003, ALMENDRAL, LIGA, 1, none)];
  assert.deepEqual(kinds(away, null), [['title'], [], ['streak']]);
  assert.equal(eventsOf(away)[2][0].n, 2);
});

test('a first cup is said only while the cups of every season before are known', () => {
  const won = (more = {}) => [at(2001, 5, more), at(2002, 5, { won: [FA] }), at(2003, 5, { won: [CL] })];
  assert.deepEqual(kinds(won()).slice(1).map((l) => l[0]), ['cup', 'abroad']);
  assert.ok(!kinds(won({ known: false })).flat().some((k) => ['cup', 'abroad'].includes(k)));
  assert.ok(!kinds(won(), null).flat().includes('abroad'), 'without the drawings no one knows which cup is a continent’s');
});

test('up and down: only the same club, the next year, and leagues whose levels are known', () => {
  const two = (a, b, club = NORBRIDGE, year = 2002) => kinds([seasonOf(2001, NORBRIDGE, a, 5), seasonOf(year, club, b, 5)])[0];
  assert.deepEqual([two(FIRST, PREM), two(PREM, FIRST)], [['up'], ['down']]);
  assert.deepEqual([two(FIRST, PREM, ALMENDRAL), two(FIRST, PREM, NORBRIDGE, 2003), two(PREM, LIGA), two({ id: 990, name: 'Somewhere League' }, PREM)], [[], [], [], []]);
  assert.deepEqual([CL, FA, PREM, { id: 0, name: 'Spanish Super Cup' }].map((x) => art.isAbroad(x)), [true, false, false, false]);
});

test('the best and the worst place need four seasons in one league, and the worst one must be the only one', () => {
  const of = (...places) => kinds(places.map((p, i) => at(2001 + i, p)), null).map((l) => l.filter((k) => ['best', 'worst'].includes(k)).join());
  assert.deepEqual(of(5, 9, 3), ['', '', '']);
  assert.deepEqual(of(5, 19, 3, 6, 3), ['', 'worst', 'best', '', '']);
  assert.deepEqual(of(1, 1, 2, 1), ['', '', '', ''], 'a second place is no worst place to speak of');
  assert.deepEqual([of(1, 5, 6, 12)[3], of(1, 5, 6, 13)[3]], ['', 'worst'], '12th is the upper half of 24');
  assert.deepEqual(of(9, 9, 3, 6), ['', '', 'best', '']);
  assert.deepEqual(of(4, 4, 4, 4), ['', '', '', '']);
  assert.deepEqual(of(1, 5, 6, 17), ['', '', '', 'worst'], 'the best is a title: that is said already');
});

test('a record of the career is said only when every season is certain', () => {
  const list = (more = {}) => [at(2001, 5, { signing: ['A', 100], win: { us: 3, them: 0 }, scorer: ['A', 12], ...more }), at(2002, 6, { signing: ['B', 200], sale: ['C', 50], win: { us: 5, them: 1 }, scorer: ['B', 20] })];
  const all = (x) => eventsOf(x)[1].map((e) => e.kind);
  assert.deepEqual(all(list()), ['signing', 'sale', 'goals']);
  assert.deepEqual(all(list({ moves: false })), ['goals', 'win']);
  assert.deepEqual(all(list({ moves: false, matches: false })), ['goals']);
  assert.deepEqual(all(list({ moves: false, matches: false, most: 20 })), ['scorer'], 'another may have as many');
  assert.deepEqual(kinds([at(2001, 5, { signing: ['A', 100], win: { us: 3, them: 0 } })], null), [['bought']], 'one season has no record');
});

test('one line fills a season with nothing else: the scorer, else the player, else the signing; none for half a season', () => {
  const one = (more) => eventsOf([at(2001, 5, more)])[0].map(eventText);
  assert.deepEqual(one({ scorer: ['A B', 1], player: ['C', 7.5] }), ['Top scorer: A B, 1 league goal']);
  assert.deepEqual(one({ player: ['C', 7.5], signing: ['D', 4600000] }), ['Player of the season: C, 7.50']);
  assert.deepEqual(one({ signing: ['D', 4600000] }), ['Biggest signing: D, £4.6m']);
  assert.deepEqual(one({ scorer: ['A', 9], whole: false }), []);
});

test('chapters by club, the years between, and what was won in all', () => {
  const s = storyOf('Tom Hartley', EIGHT, art), all = totalsOf(s, art);
  assert.deepEqual(s.chapters.map((c) => [c.club.name, chapterYears(c), c.stops.length]), [['Norbridge Town', '2001 – 2007', 7], ['Real Almendral', '2008 – 2010', 2]]);
  assert.deepEqual(s.stops.map((x) => x.look ?? x.label), ['quiet', 'plain', 'plain', 'cup', 'gold', 'gold', '2007/08', 'quiet', 'cup']);
  assert.deepEqual([yearsText(s), all.seasons, all.titles, all.cups, all.won.map((x) => `${x.name} ${x.n}`)], ['2001/02 – 2009/10', 8, 2, 5,
    ['European Champions Cup 1', 'English Premier Division 2', 'English FA Cup 1', 'Spanish Cup 1', 'English League Cup 2']]);
  const unsure = totalsOf(storyOf('T', EIGHT.map((x, i) => (i === 2 ? { ...x, known: false } : x)), art), art);
  assert.deepEqual([unsure.titles, unsure.cups, unsure.won.map((x) => x.name)], [2, null, [PREM.name]], 'cups are not counted while some are not known');
  assert.equal(cupsText(1), '1 cup');
  const back = storyOf('T', [at(2001, 5), seasonOf(2002, ALMENDRAL, LIGA, 5), at(2003, 5)]);
  assert.equal(back.chapters.length, 3, 'a club once more is a new chapter');
});

test('a career that won nothing has a line on top too, of what is true', () => {
  assert.equal(praiseOf(storyOf('T', BARE, art)), 'Promoted to the English Premier Division · 9th in the English Premier Division');
  assert.equal(praiseOf(storyOf('T', [at(2001, 5)], art)), '5th in the English Premier Division');
  assert.equal(praiseOf(storyOf('T', [at(2001, 5, { lost: [FA] })], art)), '5th in the English Premier Division · Final lost: English FA Cup');
});

test('the number of trophies in a season is said only while all its cups are known', () => {
  const won = (known) => at(2001, 1, { won: [FA, CL], known });
  assert.deepEqual([kinds([won(true)])[0].includes('haul'), kinds([won(false)])[0].includes('haul')], [true, false]);
});

test('relegated in Spain to Primera Federación, and back', () => {
  const two = { id: 53, name: 'Segunda División' }, three = { id: 103, name: 'Primera Federación' };
  assert.deepEqual(eventsOf([seasonOf(2023, ALMENDRAL, two, 21), seasonOf(2024, ALMENDRAL, three, 1, { won: [] }), seasonOf(2025, ALMENDRAL, two, 9)]).slice(0, 2).map((l) => l.map(eventText).filter((x) => /Promoted|Relegated/.test(x))),
    [['Relegated to the Primera Federación'], ['Promoted to the Segunda División']]);
});

test('the seasons of the diary: its facts, and never a note', () => {
  const { rec } = diaryOf(HARTLEY), view = careerView(rec), list = fromDiary(view), s = storyOf('Tom Hartley', list, art);
  assert.deepEqual(list.map((x) => x.year), HARTLEY.map((x) => x.y));
  assert.deepEqual(list.map((x) => x.won.length), [0, 0, 1, 0, 2, 2, 0, 1]);
  const said = JSON.stringify(s, (k, v) => (k === 'ref' || k === 'season' ? undefined : v)) + s.stops.flatMap((x) => (x.events ?? []).map(eventText)).join();
  for (const note of HARTLEY.map((x) => x.note).filter(Boolean)) assert.ok(!said.includes(note.slice(0, 15)), note);
  assert.deepEqual([list[0].scorer?.name, list[0].most], ['Paul Renshaw', 17], 'twelve goals of 2001 are missing, fewer than his: he is certain');
  assert.equal(list[4].scorer.name, 'Mats Ekberg');
  assert.ok(storyOf('x', fromDiary(careerView(long(40).rec)), art).stops.length >= 40);
});

test('the seasons of a save: at once the places and trophies, then the players and matches, a piece at a time', async () => {
  const career = await openCareer(new Blob([await careerSave()])), id = career.managers().find((m) => career.seasons(m.id).some((s) => !s.running)).id, list = fromCareer(career, id);
  assert.ok(list.length > 1 && list.every((s, i) => !i || s.year > list[i - 1].year));
  assert.ok(list.every((s) => s.scorer === null && s.most === Infinity && !s.moves && !s.known));
  assert.ok(kinds(list).flat().every((k) => ['title', 'streak', 'cup', 'abroad', 'haul', 'up', 'down', 'final', 'best', 'worst'].includes(k)));
  let gave = 0;
  const facts = await readFacts(career, id, { pause: async () => { gave++; } });
  assert.ok(gave >= list.length);
  const full = fromCareer(career, id, facts), review = career.review(id, full.at(-1).year);
  assert.equal(full.at(-1).scorer?.name ?? null, review.unsure?.scorer ? null : review.topScorer?.name ?? null);
  assert.equal(full.at(-1).ref.year, review.year);
  assert.equal(await readFacts(career, id, { pause: async () => {}, gone: () => true }), null, 'left before the end');
});

test('names in the Windows letters of the game', () => {
  assert.equal(letters('\u008aevčenko \u009ei\u009eek'), 'Ševčenko žižek');
  assert.equal(letters('Lebrón'), 'Lebrón');
});

test('league titles and second places do not make a season’s cups unknown; a cup with no match in the save does', async () => {
  const F = [[139, 2002, 1, JUVE, LEAGUE], [140, 2003, 2, JUVE, LEAGUE], [140, 2004, 3, JUVE, LEAGUE]], titles = [[LEAGUE, 2002, JUVE, RIVAL], [LEAGUE, 2003, RIVAL, JUVE]];
  const league = [2002, 2003, 2004].flatMap((y) => [[LEAGUE, JUVE, RIVAL, 1, 0, y, 120], [LEAGUE, OTHER, JUVE, 1, 0, y, 130]]);
  const of = async (winners, games = []) => {
    const career = await openCareer(new Blob([await careerSave({ finishes: F, winners: [...titles, ...winners], games: [...league, ...games] })]));
    return fromCareer(career, MANAGER, await readFacts(career, MANAGER, { pause: async () => {} }));
  };
  const seen = (l) => l.map((s) => [s.year, s.known, s.won.map((x) => x.name).join()]);
  assert.deepEqual(seen(await of([])), [[2001, true, 'Serie A'], [2002, true, ''], [2003, true, '']]);
  assert.deepEqual(seen(await of([[CUP, 2003, JUVE, RIVAL]], [[CUP, RIVAL, JUVE, 0, 3, 2003, 100], [CUP, JUVE, RIVAL, 0, 1, 2003, 107]])), [[2001, true, 'Serie A'], [2002, true, 'Coppa Italia'], [2003, true, '']], 'a final of two matches, the second lost');
  assert.deepEqual((await of([[CUP, 2003, JUVE, RIVAL]])).map((s) => s.known), [true, false, false], 'no match of it: the year touches two seasons');
  assert.deepEqual((await of([[CUP, 2003, JUVE, RIVAL]], [[CUP, RIVAL, JUVE, 2, 0, 2003, 310]])).map((s) => s.known), [true, false, false], 'only a match lost to that club: no final won');
  assert.equal(totalsOf(storyOf('A', await of([[CUP, 2003, JUVE, RIVAL]], [[CUP, JUVE, RIVAL, 1, 0, 2003, 107]]), art), art).cups, 1);
});

test('the picture’s cabinet counts as the Careers screen does', () => {
  for (const { rec } of [diaryOf(HARTLEY), long(40)]) {
    const view = careerView(rec), names = (l) => l.map((x) => `${x.id}|${x.league}|${x.n}`).sort();
    assert.ok(view.won.length);
    assert.deepEqual(names(wonOf(storyOf('T', fromDiary(view), art), art)), names(view.won));
  }
});
