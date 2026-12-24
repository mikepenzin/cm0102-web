// The sentences of Season review, each made at every drawing, so that they follow the language. Those that the shared text and
// the picture have too are web/review.js's.
import * as page from '/review.js';
import { language, t, tn } from '../texts';
import type { Match, Reviewed, Season } from './types';

// The page's function, called again when the language changes.
const drawn = <A extends unknown[], R>(fn: (...a: A) => R) => (...a: A): R => (language(), fn(...a));
export const finish = drawn(page.finishText);
export const month = drawn(page.monthOf);
export const name = (r: Season): string => `${r.clubName} ${drawn(page.seasonName)(r)}`;                 // Juventus 2001/02
export const shareText = drawn(page.shareText);
export const why = drawn(page.reasonText);
const fee = drawn(page.feeText);
const rating = drawn(page.ratingText);
const record = (r: Reviewed['record']): string => (language(), page.recordText(r));
const match = drawn(page.matchText);
const place = (n: number): string => (language(), page.ordinal(n));

// A match's competition and day (day: of the year, from 0).
const when = (m: Match): string => `${m.compName}, ${new Date(Date.UTC(m.year, 0, 1 + m.day)).toLocaleDateString(language() === 'en' ? 'en-GB' : language(), { dateStyle: 'long', timeZone: 'UTC' })}`;

export const heads = (): string[] => [t('#'), t('Club'), t('P'), t('W'), t('D'), t('L'), t('GF'), t('GA'), t('Pts')];
export const champions = (comp: string): string => `${t('Champions')}: ${comp}`;

export interface Fact { key: string; label: string; value: string; more: string; unsure?: string; raw?: 'value' | 'more' }   // raw: that part is all the save's own names and numbers
// What the save knows of the season, each on a card of its own.
export function facts(r: Reviewed): Fact[] {
  const out: Fact[] = [], top = r.topScorer, best = r.playerOfSeason;
  if (top) {
    out.push({ key: 'scorer', label: t('Top scorer'), value: tn(top.goals, { one: '{name}, {n} goal', other: '{name}, {n} goals' }, { name: top.name }),
      more: [tn(top.apps, { one: '{n} league game', other: '{n} league games' }), top.mom ? t('Man of the match: {n}', { n: top.mom }) : ''].filter(Boolean).join(' · '),
      unsure: r.unsure?.scorer ? t('Not certain: the players in the save have {found} league goals, the club scored {total}.', { found: r.unsure.found, total: r.unsure.total }) : '' });
  }
  if (best) out.push({ key: 'player', label: t('Player of the season'), value: `${best.name}, ${rating(best.rating)}`, more: r.runnerUp ? t('Next: {name}, {rating}', { name: r.runnerUp.name, rating: rating(r.runnerUp.rating) }) : '', raw: 'value' });
  if (r.signing) out.push({ key: 'signing', label: t('Biggest signing'), value: `${r.signing.name}, ${fee(r.signing.fee)}`, more: r.signing.from ? t('from {club}', { club: r.signing.from }) : '', raw: 'value' });
  if (r.sale) out.push({ key: 'sale', label: t('Biggest sale'), value: `${r.sale.name}, ${fee(r.sale.fee)}`, more: r.sale.to ? t('to {club}', { club: r.sale.to }) : '', raw: 'value' });
  if (r.biggestWin) out.push({ key: 'win', label: t('Biggest win'), value: match(r.biggestWin), more: when(r.biggestWin), raw: 'more' });
  if (r.worstDefeat) out.push({ key: 'defeat', label: t('Worst defeat'), value: match(r.worstDefeat), more: when(r.worstDefeat), raw: 'more' });
  if (r.record.p) {
    out.push({ key: 'all', label: t('All competitions'), value: t('{games}: {record}', { games: tn(r.record.p, { one: '{n} game', other: '{n} games' }), record: record(r.record) }),
      more: t('{gf} goals for, {ga} against', { gf: r.record.gf, ga: r.record.ga }) });
  }
  if (r.row) {
    const { pts } = r.row, other = r.table.find((x) => x.pos === (r.pos === 1 ? 2 : 1)), gap = other ? Math.abs(pts - other.pts) : 0;
    out.push({ key: 'league', label: t('League'), value: `${place(r.pos)}, ${tn(pts, { one: '{n} point', other: '{n} points' })}`,
      more: !other ? '' : r.pos === 1 ? tn(gap, { one: '{n} point clear of {club}', other: '{n} points clear of {club}' }, { club: other.clubName })
        : tn(gap, { one: '{n} point behind {club}', other: '{n} points behind {club}' }, { club: other.clubName }) });
  }
  return out;
}
