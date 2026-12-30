// The story of one manager's career, for the timeline (web/app/src/timeline/, in Season review and in Careers) and for its PDF and
// picture (storyfile.js): docs/superpowers/specs/2026-12-25-career-timeline-design.md. Facts only, from what career.js read in
// a save (fromCareer) or the Career diary kept (fromDiary); the main events of a season by one written rule (eventsOf). What is
// not certain is left out, and a player's own note is never read here. No page in it: storydraw.js and the screen draw it.
// A feature in early access (features.js 'career-timeline').
import { moveOf } from './leaguelevels.js';
import { language, t, tn } from './i18n.js';
import { feeText, finishText, matchText, monthOf } from './review.js';
import { seasonName } from './seasonrules.js';

export const FILLERS = ['scorer', 'player', 'bought'];      // an event where there is room, no more
export const MOST = 3;                   // events of a season, at most
const ENOUGH = 4;                        // seasons in one league before a best and a worst place of it say something

// The game writes its names in the Windows code page and the readers give each byte as a letter: 0x80 to 0x9f are Š, Ž, œ and others.
const WINDOWS = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
export const letters = (name) => String(name ?? '').replace(/[\u0080-\u009f]/g, (c) => WINDOWS[c.charCodeAt(0) - 0x80]);
const named = (id, name) => ({ id, name: letters(name) });
const person = (x, more) => (x?.name ? { name: letters(x.name), ...more } : null);

// What the screen gets of the page (web/app/src/page.ts): the files are made by a module of its own, fetched when one is asked for.
export const storyPart = () => ({ files: () => import('./storyfile.js') });

// ---- A season, as both sources give it ----
// { ref: what the source's own screen opens it with, key, year, called, half, endYear, endDay, club, comp, pos, champion,
//   won: [{ id, name, league }] the league first, lost: [{ id, name }] finals (a second place in the league is none),
//   known: every cup and final of it is known,
//   scorer: { name, goals } or null, most: nobody scored more than this (Infinity: not known), player: { name, rating } or null,
//   signing, sale: { name, fee } or null, moves: they are certain (null is then: there was none),
//   win: the biggest one or null, matches: all the season's matches were seen,
//   whole: its players' facts are of this season alone (not of two halves, nor of two leagues) }

export const keyOf = (s) => [s.year, s.club, s.half ?? 0, s.n ?? 1].join('|');
const winOf = (g) => (g ? { us: g.us, them: g.them, home: g.home, opponent: letters(g.opponent) } : null);

// The seasons of a manager in an opened save, the first one first. facts: what readFacts found (none yet: places and trophies only).
export function fromCareer(career, manager, facts = new Map()) {
  return career.seasons(manager).filter((s) => !s.running).map((s) => {
    const r = facts.get(keyOf(s)), cups = career.trophies(s.club, s), own = !s.half && !r?.shared, away = r?.unsure;
    const won = cups.filter((x) => x.won).map((x) => ({ ...named(x.comp, x.compName), league: x.comp === s.comp })).sort((a, b) => b.league - a.league);
    const top = r?.topScorer, missing = away ? (away.total < away.found ? Infinity : away.total - away.found) : 0;
    return { ref: s, key: keyOf(s), year: s.year, called: s.called, half: s.half ?? null, endYear: s.endYear, endDay: s.endDay ?? 0,
      club: named(s.club, s.clubName), comp: named(s.comp, s.compName), pos: s.pos, champion: won.some((x) => x.league),
      won, lost: cups.filter((x) => !x.won && x.comp !== s.comp).map((x) => named(x.comp, x.compName)), known: Boolean(r) && !r.unplaced?.length,
      scorer: away?.scorer ? null : person(top, { goals: top?.goals }), most: !r || r.shared || s.half === 1 ? Infinity : Math.max(top?.goals ?? 0, missing),
      player: away ? null : person(r?.playerOfSeason, { rating: r?.playerOfSeason?.rating }),
      signing: away ? null : person(r?.signing, { fee: r?.signing?.fee }), sale: away ? null : person(r?.sale, { fee: r?.sale?.fee }), moves: Boolean(r) && !away,
      win: r?.full ? winOf(r.biggestWin) : null, matches: Boolean(r?.full), whole: own };
  }).reverse();
}

// What the timeline needs of every season besides, read a piece at a time so that the page (and the game) go on: a Map by keyOf.
// null: left (gone()) before the end.
export async function readFacts(career, manager, { pause, gone = () => false }) {
  const list = career.seasons(manager).filter((s) => !s.running), facts = new Map(), stop = new Error('left');
  const rest = async () => { await pause(); if (gone()) throw stop; };
  try {
    await career.readPeople(list.map((s) => [s.club, s.year]), rest);
    for (const s of list) {
      await rest();
      const { topScorer, playerOfSeason, signing, sale, unsure, biggestWin, full, shared } = career.reviewOf(s);      // not the tables: forty of them are kept for nothing
      facts.set(keyOf(s), { topScorer, playerOfSeason, signing, sale, unsure, unplaced: career.unplaced(s.club, s, { cups: true }), biggestWin, full, shared });
    }
    return facts;
  } catch (err) { if (err === stop) return null; throw err; }
}

// The same of a career of the diary (diarybook.js career()).
export function fromDiary(career) {
  const value = (f) => (f && 'value' in f ? f.value : null), sure = (f) => f === null || 'value' in f;
  return career.seasons.filter((s) => !s.gap).map((s) => {
    const r = value(s.results), known = Boolean(r) && r.over && !s.results.again, f = s.topScorer, second = s.half === 2;
    const top = value(f);
    return { ref: s, key: s.key, year: s.year, called: s.label, half: s.half, endYear: s.fin[0], endDay: s.fin[1], club: named(s.club.id, s.club.name), comp: named(s.comp.id, s.comp.name),
      pos: s.pos, champion: s.champions, won: [...(s.champions ? [{ ...named(s.comp.id, s.comp.name), league: true }] : []), ...(r?.cups ?? []).map((x) => ({ ...named(x.id, x.name), league: false }))],
      lost: (r?.lost ?? []).filter((x) => x.id !== s.comp.id).map((x) => named(x.id, x.name)), known,
      scorer: person(top, { goals: top?.goals }),
      most: s.half === 1 || (f && 'unread' in f) || (f && 'unsure' in f && (f.of === null || f.of < f.found)) ? Infinity : top ? top.goals : f ? Math.max(f.found, f.of - f.found) : 0,
      player: person(value(s.playerOfSeason), { rating: value(s.playerOfSeason)?.rating }),
      signing: person(value(s.signing), { fee: value(s.signing)?.fee }), sale: person(value(s.sale), { fee: value(s.sale)?.fee }), moves: s.half !== 1 && sure(s.signing) && sure(s.sale),
      win: known ? winOf(r.biggestWin) : null, matches: known, whole: !s.half && !second };
  }).reverse();
}

// ---- The main events ----

// Of a career's seasons (the first one first), for each at most MOST events: { kind, ... }, the most important first. The order of
// importance, and when each one counts:
//  haul       three trophies or more in the season, when all its cups are known
//  title      the career's first league title; streak: the same league won two times or more one after another
//  abroad     the first trophy of a continent (the European Cup, the Copa Libertadores …)
//  cup        the first cup (not said beside abroad). Both only when every season before is known
//  up, down   the club's next season, a year later under the same manager, is in a higher or lower league, as the game's own data have it (leaguelevels.js)
//  final      a final lost, the most important competition first
//  best, worst  the place in the league the career has most seasons in (four at least): the first time of the best one, unless it is
//             the first place (the title says that), and the worst one when there is only one such and it is below UPPER
//  signing, sale  the highest fee of the career, when every season's moves are certain
//  goals      the most league goals of one player in a season, when nobody of another season can have as many
//  win        the biggest win of the career, when all its matches were seen
//  scorer     the season's top scorer, one that is certain, where there is room; without one the player of the season, then the biggest signing
// art: trophyart.js, or null while (or because) it is not there: without it no abroad.
const ORDER = ['haul', 'title', 'streak', 'abroad', 'cup', 'up', 'down', 'final', 'best', 'worst', 'signing', 'sale', 'goals', 'win', 'scorer', 'player', 'bought'];
// A second place is no "worst place" to speak of. How many clubs a season's league had is not known here: up to this place it is the upper half of 24.
const UPPER = 12;
export function eventsOf(seasons, art = null, limit = MOST) {
  const out = seasons.map(() => []), add = (i, kind, more = {}) => out[i].push({ kind, ...more });
  const many = seasons.length > 1;
  let known = true, titles = 0, cups = 0, abroad = 0;
  const rows = new Map();                                    // a league's titles one after another: { n, at: the last season's index }
  seasons.forEach((s, i) => {
    const cupsWon = s.won.filter((x) => !x.league), far = art ? cupsWon.filter((x) => art.isAbroad(x)) : [];
    if (s.known && s.won.length >= 3) add(i, 'haul', { n: s.won.length });
    if (s.champion) {
      const last = rows.get(s.comp.id), next = last && s.year - seasons[last.at].year <= 1 && !seasons.slice(last.at + 1, i).some((x) => x.comp.id === s.comp.id);
      const n = next ? last.n + 1 : 1;
      rows.set(s.comp.id, { n, at: i });
      if (!titles++) add(i, 'title'); else if (n > 1) add(i, 'streak', { n });
    }
    if (known && far.length && !abroad) add(i, 'abroad', { comp: far[0] });
    else if (known && cupsWon.length && !cups) add(i, 'cup', { comp: cupsWon[0] });
    cups += cupsWon.length; abroad += far.length;
    known &&= s.known;
    const next = seasons[i + 1];
    if (next && next.club.id === s.club.id && next.year === s.year + 1 && next.comp.id !== s.comp.id) {
      const way = moveOf(s.comp, next.comp);
      if (way) add(i, way, { comp: next.comp });
    }
    const lost = art ? [...s.lost].sort((a, b) => art.trophyOf(a).rank - art.trophyOf(b).rank) : s.lost;
    for (const comp of lost) add(i, 'final', { comp });
  });

  // The best and the worst place, in the league with the most seasons.
  const leagues = new Map();
  seasons.forEach((s, i) => { if (s.pos) leagues.set(s.comp.id, [...(leagues.get(s.comp.id) ?? []), i]); });
  const most = [...leagues.values()].sort((a, b) => b.length - a.length)[0] ?? [];
  if (most.length >= ENOUGH) {
    const places = most.map((i) => seasons[i].pos), best = Math.min(...places), worst = Math.max(...places);
    if (best > 1 && best < worst) add(most[places.indexOf(best)], 'best');
    if (best < worst && worst > UPPER && places.filter((p) => p === worst).length === 1) add(most[places.indexOf(worst)], 'worst');
  }
  // The records of the career: the first season that has one.
  const record = (kind, of, sure) => {
    if (!many || !seasons.every(sure)) return;
    let at = -1;
    seasons.forEach((s, i) => { if (of(s) > 0 && (at < 0 || of(s) > of(seasons[at]))) at = i; });
    if (at >= 0) add(at, kind);
  };
  record('signing', (s) => s.signing?.fee ?? 0, (s) => s.moves);
  record('sale', (s) => s.sale?.fee ?? 0, (s) => s.moves);
  record('win', (s) => (s.win ? (s.win.us - s.win.them) * 100 + s.win.us : 0), (s) => s.matches);
  const top = seasons.reduce((a, s, i) => (s.scorer && (a < 0 || s.scorer.goals > seasons[a].scorer.goals) ? i : a), -1);
  if (many && top >= 0 && seasons.every((s, i) => i === top || s.most < seasons[top].scorer.goals)) add(top, 'goals');

  return seasons.map((s, i) => {
    const list = out[i].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
    if (list.length < limit && s.whole && !list.some((e) => e.kind === 'goals')) {
      const kind = s.scorer ? 'scorer' : s.player ? 'player' : s.signing && !list.some((e) => e.kind === 'signing') ? 'bought' : null;
      if (kind) list.push({ kind });
    }
    return list.slice(0, limit).map((e) => ({ ...e, season: s }));
  });
}

// ---- The story ----

// { name, sure (every season's cups are known), chapters: [{ club, from, to, stops }], stops }, the first season first. A stop is
// a season with its events and how it stands out (gold: champions; cup: another trophy; plain; quiet: nothing but its place and one line), or
// { gap, from, to, label }: years without a season finished at a club. A chapter is the seasons at one club with no other between.
/** @param {string} name @param {any[]} seasons @param {any} [art] */
export function storyOf(name, seasons, art = null) {
  const events = eventsOf(seasons, art), stops = [], chapters = [];
  const oneYear = (s) => !s.called.includes('/');
  seasons.forEach((s, i) => {
    const last = seasons[i - 1];
    if (last && s.year > last.year + 1) {
      const of = (y) => seasonName(y, oneYear(last) && oneYear(s)), from = of(last.year + 1), to = of(s.year - 1);
      const gap = { gap: true, key: `gap-${s.key}`, from, to, label: from === to ? from : `${from} – ${to}` };
      stops.push(gap); chapters.at(-1).stops.push(gap);
    }
    const stop = { ...s, events: events[i], look: s.champion ? 'gold' : s.won.length ? 'cup' : events[i].some((e) => !FILLERS.includes(e.kind)) ? 'plain' : 'quiet' };
    stops.push(stop);
    const at = chapters.at(-1);
    if (at?.club.id === s.club.id) { at.stops.push(stop); at.to = s.endYear; at.club = s.club; } else chapters.push({ club: s.club, from: s.year, to: s.endYear, stops: [stop] });
  });
  return { name: letters(name), sure: seasons.every((s) => s.known), chapters, stops };
}

// What a career has won: { seasons (two halves are one), titles, cups (null while a season's cups are not known), won: [{ id, name, league, n }],
// the most important first; without the cups while they are not known }.
export function totalsOf(story, art = null) {
  const seasons = story.stops.filter((s) => !s.gap), won = new Map();
  for (const s of seasons) for (const x of s.won) if (x.league || story.sure) { const had = won.get(`${x.id}|${x.league}`); if (had) { had.n++; had.name = x.name; } else won.set(`${x.id}|${x.league}`, { ...x, n: 1 }); }
  const rank = (x) => (art ? art.trophyOf(x, x.league).rank : x.league ? 0 : 1), all = [...won.values()].sort((a, b) => rank(a) - rank(b) || b.n - a.n);
  const count = (league) => all.reduce((n, x) => n + (x.league === league ? x.n : 0), 0);
  const halves = seasons.filter((s) => s.half === 2 && seasons.some((x) => x.half === 1 && x.year === s.year && x.club.id === s.club.id && x.comp.id === s.comp.id)).length;
  return { seasons: seasons.length - halves, titles: count(true), cups: story.sure ? count(false) : null, won: all };
}

// ---- Its words ----

// Under a thousand (a place, a count) a number looks the same in all ten languages, and the first Intl.NumberFormat of a page takes a slow phone 10 ms.
const number = (n) => (n < 1000 ? String(n) : new Intl.NumberFormat(language() === 'en' ? 'en-GB' : language()).format(n));
const rating = (r) => r.toLocaleString(language() === 'en' ? 'en-GB' : language(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function eventText({ kind, season: s, comp, n }) {
  switch (kind) {
    case 'haul': return tn(n, { one: '{n} trophy in one season', other: '{n} trophies in one season' });
    case 'title': return t('First league title');
    case 'streak': return tn(n, { one: '{n} league title in a row', other: '{n} league titles in a row' });
    case 'abroad': return t('First continental trophy');
    case 'cup': return t('First cup');
    case 'up': return t('Promoted to the {league}', { league: comp.name });
    case 'down': return t('Relegated to the {league}', { league: comp.name });
    case 'final': return t('Final lost: {comp}', { comp: comp.name });
    case 'best': return t('Best place in the {league}', { league: s.comp.name });
    case 'worst': return t('Worst place in the {league}', { league: s.comp.name });
    case 'signing': return t('Record signing: {name}, {fee}', { name: s.signing.name, fee: feeText(s.signing.fee) });
    case 'sale': return t('Record sale: {name}, {fee}', { name: s.sale.name, fee: feeText(s.sale.fee) });
    case 'goals': return tn(s.scorer.goals, { one: 'Most league goals in a season: {name}, {n}', other: 'Most league goals in a season: {name}, {n}' }, { name: s.scorer.name });
    case 'win': return t('Biggest win: {match}', { match: matchText(s.win) });
    case 'scorer': return tn(s.scorer.goals, { one: 'Top scorer: {name}, {n} league goal', other: 'Top scorer: {name}, {n} league goals' }, { name: s.scorer.name });
    case 'player': return t('Player of the season: {name}, {rating}', { name: s.player.name, rating: rating(s.player.rating) });
    case 'bought': return t('Biggest signing: {name}, {fee}', { name: s.signing.name, fee: feeText(s.signing.fee) });
    default: return '';
  }
}
export const placeText = (s) => (s.pos ? finishText({ pos: s.pos, compName: s.comp.name }) : s.comp.name);
export const halfText = (s) => (s.half ? monthOf(s) : '');                                // December 2001
export const gapText = (g) => t('{season}: no season finished at a club.', { season: g.label });
export const chapterYears = (c) => (c.from === c.to ? String(c.from) : `${c.from} – ${c.to}`);
export const seasonsText = (n) => tn(n, { one: '{n} season', other: '{n} seasons' });
export const titlesText = (n) => tn(n, { one: '{n} league title', other: '{n} league titles' });
export const cupsText = (n) => tn(n, { one: '{n} cup', other: '{n} cups' });
export const countText = number;
// What stands on top of a career that has won nothing: at most two true things of it, a promotion, the best place in the league it has most seasons
// in, a final. (With a trophy: how many.)
export function praiseOf(story) {
  const seasons = story.stops.filter((s) => !s.gap), of = (kind) => seasons.flatMap((s) => s.events).filter((e) => e.kind === kind).slice(0, 1).map(eventText);
  const count = (s) => seasons.filter((x) => x.comp.id === s.comp.id).length;
  const best = seasons.filter((s) => s.pos).sort((a, b) => count(b) - count(a) || a.pos - b.pos)[0];
  return [...of('up'), ...(best ? [placeText(best)] : []), ...of('final')].slice(0, 2).join(' · ');
}
// The best of the whole career, for the picture's foot (storypicture.js), the most important first: [{ kind, years, text }]. Of titles one after
// another the longest run, once, with its years; of the others the best one of its kind. More than a picture shows.
export function highlightsOf(story, art = null) {
  const seasons = story.stops.filter((s) => !s.gap), all = eventsOf(seasons, art, Infinity).flat(), out = [], first = (kind) => all.find((e) => e.kind === kind), rank = (e) => (art ? art.trophyOf(e.comp).rank : 0);
  const top = (kind) => all.filter((e) => e.kind === kind).sort((a, b) => b.n - a.n)[0], add = (e, years = e?.season.called) => { if (e) out.push({ kind: e.kind, years, text: eventText(e) }); };
  const run = top('streak');
  if (run) { const at = seasons.indexOf(run.season), won = seasons.slice(0, at + 1).filter((s) => s.champion && s.comp.id === run.season.comp.id).slice(-run.n); add(run, won[0].called === run.season.called ? run.season.called : `${won[0].called} – ${run.season.called}`); }
  add(top('haul'));
  for (const kind of [...(run ? [] : ['title']), 'abroad', 'goals', 'signing', 'win', 'up', 'sale', 'final', 'best']) add(kind === 'final' ? all.filter((e) => e.kind === kind).sort((a, b) => rank(a) - rank(b))[0] : first(kind));
  // The first of each of three sorts before the second of one: what was won, the players, the rest.
  const sort = { streak: 0, haul: 0, title: 0, abroad: 0, goals: 1, signing: 1, win: 2, up: 2, sale: 1, final: 2, best: 2 }, seen = [0, 0, 0];
  return out.map((x) => ({ x, turn: seen[sort[x.kind]]++ })).sort((a, b) => a.turn - b.turn).map(({ x }) => x);
}
export function yearsText(story) {
  const all = story.stops.filter((s) => !s.gap), a = all[0]?.called ?? '', b = all.at(-1)?.called ?? '';
  return a === b ? a : `${a} – ${b}`;
}
export const titleText = (story) => `${story.name}, ${yearsText(story)}`;
