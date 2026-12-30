// The sentences of the Careers screen, each made from the diary's facts at every drawing, so that they follow the
// language. What is not certain says so here and nowhere else.
import { feeText, ordinal } from '/review.js';
import { seasonText } from '/career.js';
import { language, t, tn } from '../texts';
import type { Box, Club, Fact, Half, Milestone, Named, Row, Season, Status, Totals, Trophy, Unsure, Version, Why } from './types';

const locale = (): string => (language() === 'en' ? 'en-GB' : language());
export const number = (n: number): string => new Intl.NumberFormat(locale()).format(n);
export const rating = (n: number): string => n.toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dayText = (ms: number): string => new Date(ms).toLocaleDateString(locale(), { day: 'numeric', month: 'long' });
const season = (year: number): string => seasonText(year);
// A season's name, a half's too: an Argentine league has a table for August to December and one for February to May.
export const label = (s: { label: string; half: Half }): string => (s.half === 1 ? t('{season}, first half', { season: s.label }) : s.half === 2 ? t('{season}, second half', { season: s.label }) : s.label);
// 2001/02, 2004/05 – 2009/10: seasons one after another in one piece, so that sixty of them stay a line.
// strip: the career's boxes, which have the seasons' names (2002 and 2002/03 can both be of the year 2002: two clubs, one of a league of a calendar year).
export function years(all: number[], strip: Box[]): string {
  const names = (y: number): string[] => { const l = [...new Set(strip.filter((b) => b.year === y).map((b) => b.label))]; return l.length ? l : [season(y)]; };
  const runs: [number, number][] = [];
  for (const y of [...new Set(all)].sort((a, b) => a - b)) { const last = runs.at(-1); if (last && y === last[1] + 1) last[1] = y; else runs.push([y, y]); }
  return runs.flatMap(([a, b]) => (b <= a + 1 ? [...names(a), ...(a === b ? [] : names(b))] : [`${names(a)[0]} – ${names(b).at(-1)}`])).join(', ');
}
const at = (pos: number): string => (language(), ordinal(pos));

const SHOWN_CLUBS = 3;
const NARROW = '\u2060';                 // keeps 2001–2007 in one piece at the end of a line
const clubText = (c: Club): string => `${c.name} ${c.from}${NARROW}–${NARROW}${c.to}`;
export function clubs(all: Club[]): string {
  const last = all.slice(-SHOWN_CLUBS).map(clubText).join(', ');
  return all.length > SHOWN_CLUBS ? t('{clubs} and {n} more', { clubs: last, n: number(all.length - SHOWN_CLUBS) }) : last;
}

export const seasons = (n: number): string => tn(n, { one: '{n} season', other: '{n} seasons' });
const titles = (n: number): string => tn(n, { one: '{n} title', other: '{n} titles' });
const cups = (n: number): string => tn(n, { one: '{n} cup', other: '{n} cups' });
// '' without any: "no trophies yet" is said only when no season's results are missing.
export const trophies = (c: Totals): string => [c.titles && titles(c.titles), c.cups && cups(c.cups)].filter(Boolean).join(' · ');
export const noTrophies = (c: Totals): string => (c.known === c.seasons ? t('no trophies yet') : '');

export interface Total { n: string; label: string; gold: boolean }
export function totals(c: Totals): { career: Total[]; matches: Total[] } {
  const one = (n: number, label: string, gold = false): Total => ({ n: number(n), label, gold });
  return {
    career: [one(c.seasons, tn(c.seasons, { one: 'season', other: 'seasons' })),
      ...(c.titles ? [one(c.titles, tn(c.titles, { one: 'title', other: 'titles' }), true)] : []),
      ...(c.cups ? [one(c.cups, tn(c.cups, { one: 'cup', other: 'cups' }), true)] : [])],
    matches: c.known ? [one(c.wins, tn(c.wins, { one: 'win', other: 'wins' })), one(c.draws, tn(c.draws, { one: 'draw', other: 'draws' })),
      one(c.losses, tn(c.losses, { one: 'defeat', other: 'defeats' }))] : [],
  };
}
// What the totals leave out.
export function totalsNote(c: Totals): string {
  if (!c.known || c.sure) return '';
  if (c.known < c.seasons) return tn(c.known, { one: 'Cups and matches: in the {n} season whose results are known', other: 'Cups and matches: in the {n} seasons whose results are known' });
  return t('Cups and matches may have changed since the diary read them');
}

export const box = (b: Box): string => (b.gap || !b.pos ? '–' : String(b.pos));
// A box in words: 2005/06: FA Premier League, 1st.
export const place = (b: Box, league = true): string => (b.gap ? t('{season}: no season finished at a club', { season: b.label })
  : `${label(b)}: ${league ? `${b.comp.name}, ` : ''}${b.pos ? at(b.pos) : '–'}`);
export function strip(boxes: Box[]): string {
  return t('League places by season: {places}', { places: boxes.map((b) => place(b, !b.gap && b.champions)).join(', ') });
}

export const finish = (s: Season): string => `${s.pos ? `${at(s.pos)}, ` : ''}${s.comp.name} · ${s.club.name}`;
// European Champions Cup, 7 times.
export const times = (x: Trophy): string => tn(x.n, { one: '{name}, {n} time', other: '{name}, {n} times' }, { name: x.name });
export const won = (comp: Named, league: boolean): string => (league ? `${t('Champions')}: ${comp.name}` : comp.name);
export function milestone(m: Milestone): string {
  switch (m.kind) {
    case 'title': return t('First league title');
    case 'cup': return t('First cup');
    case 'trophies': return m.n === 10 ? t('10th trophy') : m.n === 25 ? t('25th trophy') : t('50th trophy');
    case 'wins': return m.n === 100 ? t('100th win') : m.n === 250 ? t('250th win') : m.n === 500 ? t('500th win') : t('1,000th win');
    case 'years': return m.n === 5 ? t('Five seasons in a row at {club}', { club: m.club })
      : m.n === 10 ? t('Ten seasons in a row at {club}', { club: m.club }) : t('Twenty seasons in a row at {club}', { club: m.club });
  }
}

const unread = (f: Fact<unknown>): boolean => Boolean(f && 'unread' in f);
const goalsKnown = (f: Unsure): boolean => f.of !== null && f.found < f.of;
// The grey lines of a season: matches, top scorer, biggest signing, and what is missing of them and why.
export function facts(s: Season): string[] {
  const out: string[] = [], r = s.results;
  const noResults = 'unread' in r, noPlayers = unread(s.topScorer);
  if ('value' in r) {
    const v = r.value, record = [tn(v.w, { one: '{n} won', other: '{n} won' }), tn(v.d, { one: '{n} drawn', other: '{n} drawn' }), tn(v.l, { one: '{n} lost', other: '{n} lost' })].join(', ');
    out.push(!v.over ? t('{record} (read before the season was over)', { record }) : r.again ? t('{record} (may have changed since)', { record }) : record);
  } else if ('none' in r) out.push(t('Results and cups are no longer in the save'));
  if (noResults && noPlayers) out.push(s.save ? t('Results and players not read yet') : t("The save went before the diary read this season's results and players."));
  else if (noResults) out.push(s.save ? t('Results not read yet') : t("The save went before the diary read this season's results."));
  else if (noPlayers) out.push(s.save ? t('Players not read yet') : t("The save went before the diary read this season's players."));
  const top = s.topScorer, signing = s.signing;
  // Not all players are in the save before the summer: what is missing is still to come, not gone.
  const early = s.early && [top, signing].some((f) => f && 'unsure' in f);
  // A half's players are the whole season's.
  if (s.half && [top, signing].some((f) => f && ('value' in f || ('unsure' in f && !early)))) out.push(t('Both halves of the season:'));
  if (top && 'value' in top) out.push(tn(top.value.goals, { one: 'Top scorer: {name}, {n} league goal', other: 'Top scorer: {name}, {n} league goals' }, { name: top.value.name }));
  else if (top && 'unsure' in top && !early) out.push(goalsKnown(top) ? t('Top scorer: not certain, {found} of the {of} league goals found in the save', { found: number(top.found), of: number(top.of!) }) : t('Top scorer: not certain'));
  if (signing && 'value' in signing) out.push(t('Biggest signing: {name}, {fee}', { name: signing.value.name, fee: feeText(signing.value.fee) }));
  else if (signing && 'unsure' in signing && !early) out.push(goalsKnown(signing) ? t('Biggest signing: not certain, some players of this season are no longer in the save') : t('Biggest signing: not certain'));
  if (early) out.push(s.save ? t("The game adds this season's players to the save in the summer: open the career again then.") : t("The save went before the game had added this season's players."));
  return out;
}

export const version = (v: Version): string => t('To {season} at {club}', { season: label(v), club: v.club });
export const versions = (n: number): string => tn(n, { one: 'This career has {n} version.', other: 'This career has {n} versions.' });


export function why(code: Why, save?: string | null): string {
  switch (code) {
    case 'saving': return t('The game is being saved. Try again in a moment.');
    case 'unreadable': return save ? t('{save} could not be read', { save }) : t('The save could not be read');
    case 'newer': return t('Reload the page to change this career.');
    case 'gone': return t('This career is no longer in the diary.');
    case 'noRoom': return t("Your browser's storage is full. Delete saves you no longer need, then try again.");
    case 'notKept': return t('Your browser did not keep this. Try again.');
  }
}
// The account's side, a line above the list; '' when all is well or there is nothing to say.
export function cloud(s: Status): string {
  if (s.cloud === 'behind' && s.since) return t('Your diary has not reached your account since {date}. It is safe in this browser, and the page tries again by itself.', { date: dayText(s.since) });
  if (s.cloud === 'unavailable') return t('For now this diary is only in this browser. If the browser\'s data is cleared, it goes.');
  return '';
}
export const reading = (done: number, of: number): string => t('Reading your saves… {n} of {of}', { n: number(done), of: number(of) });

// What a career in the list still needs of its save.
export function toOpen(c: Row): string {
  if (c.needsResults) return t('Open it once to keep its results and players too.');
  if (c.needsPeople) return t('Open it once to keep its players too.');
  return c.early.length ? t('{seasons}: the game adds the players to the save in the summer. Open the career again then to keep them.', { seasons: years(c.early, c.strip) }) : '';
}
