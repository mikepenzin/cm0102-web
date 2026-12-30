// The sentences and numbers of the Progress tab, made at every drawing, so that they follow the language.
import { attributeNames } from '/playerwords.js';
import { feeText } from '/review.js';
import { ATTRIBUTES } from '/savedit.js';
import { language, t, tn } from '../../texts';
import type { Change, Day, Diff, SaveRow } from './types';

const locale = (): string => (language() === 'en' ? 'en-GB' : language());
export const day = (d: Day | null): string => (d ? new Date(Date.UTC(d.year, d.month - 1, d.day)).toLocaleDateString(locale(), { dateStyle: 'medium', timeZone: 'UTC' }) : '');
export const save = (s: SaveRow): string => (s.date ? `${day(s.date)} · ${s.name}` : s.name);
// The game's own option (hidden_attributes) adds these of the hidden ones to its profile, besides Adaptability and Loyalty,
// which are of the person and not of the player (docs/research/2026-12-03-hidden-attributes-column.md). It never shows the ability.
const name = (k: number): string => String(ATTRIBUTES[k].name);
const OWN_COLUMN = ['Important Matches', 'Consistency', 'Corners', 'Dirtiness', 'Natural Fitness', 'Injury Proneness', 'One On Ones', 'Penalties', 'Versatility'];
export const isShown = (k: number): boolean => ATTRIBUTES[k].group !== 'Hidden';
export const isExtra = (k: number): boolean => OWN_COLUMN.includes(name(k));
export const attribute = (k: number): string => (attributeNames() as Record<string, string>)[name(k)] ?? name(k);
export const signed = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
export const money = (n: number): string => (Math.abs(n) >= 1e6 ? feeText(n)
  : new Intl.NumberFormat(locale(), { style: 'currency', currency: 'GBP', currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }).format(n));
// The attributes that changed, the largest change first.
export function moved(d: Diff, of: (k: number) => boolean): number[] {
  return d.attrs.map((_, k) => k).filter((k) => d.attrs[k] !== 0 && of(k)).sort((a, b) => Math.abs(d.attrs[b]) - Math.abs(d.attrs[a]) || a - b);
}
export function span(days: number): string {
  const months = Math.round(days / 30.44);
  return months ? tn(months, { one: '{n} month', other: '{n} months' }) : tn(days, { one: '{n} day', other: '{n} days' });
}
export function where(c: Change, clubs: Map<number, string>): string {
  const club = (id: number): string => clubs.get(id) ?? '';
  switch (c.status) {
    case 'joined': return c.now.at !== c.now.club && club(c.from) ? t('from {club}, on loan', { club: club(c.from) }) : club(c.from) ? t('from {club}', { club: club(c.from) }) : t('had no club');
    case 'left': return club(c.to) ? t('to {club}', { club: club(c.to) }) : t('has no club');
    case 'new': return t('a new player');
    case 'retired': return t('no longer plays');
    default: return '';
  }
}
export const attributesLeft = (n: number): string => tn(n, { one: '{n} other attribute did not change.', other: 'The other {n} attributes did not change.' });
