// The sentences of the Squad planner, made at each drawing so that they follow the language.
import { language, t, tn } from '../texts';
import type { Ban, Day, Gap, GroupKey, Placed } from './planner-types';

const day = ({ year, month, day: d }: Day): string =>
  new Date(Date.UTC(year, month - 1, d)).toLocaleDateString(language() === 'en' ? 'en-GB' : language(), { dateStyle: 'medium', timeZone: 'UTC' });

export function group(key: GroupKey): string {
  switch (key) {
    case 'gk': return t('Goalkeepers');
    case 'rb': return t('Right backs');
    case 'cb': return t('Centre backs');
    case 'lb': return t('Left backs');
    case 'dm': return t('Defensive midfielders');
    case 'rm': return t('Right midfielders');
    case 'cm': return t('Central midfielders');
    case 'lm': return t('Left midfielders');
    case 'am': return t('Attacking midfielders');
    case 'st': return t('Strikers');
  }
}

// A gap after its position's name: "Left backs: nobody under 30".
export function gap(g: Gap): string {
  const position = group(g.group), player = g.player ?? '', n = g.others ?? 0;
  switch (g.gap) {
    case 'none': return t('{position}: nobody', { position });
    case 'cover': return n ? tn(n, { one: '{position}: nobody first; {player} and {n} other can cover', other: '{position}: nobody first; {player} and {n} others can cover' }, { position, player })
      : t('{position}: nobody first; {player} can cover', { position, player });
    case 'one': return t('{position}: only {player}', { position, player });
    case 'leaving': return t('{position}: every contract or loan ends this season', { position });
    case 'old': return t('{position}: nobody under 30', { position });
  }
}

// The signs under a player's name: a mark and words, never a colour alone. kind is the colour's class.
export interface Sign { mark: string; text: string; kind: 'plain' | 'this' | 'next' | 'loan' | 'out' }
export function signs(p: Placed): Sign[] {
  const out: Sign[] = [];
  if (!p.loan?.in) out.push(contract(p));
  if (p.loan) {
    const { club, end } = p.loan, date = end ? day(end) : '';
    out.push(p.loan.in ? { mark: '←', kind: 'loan', text: end ? t('On loan from {club} to {date}', { club, date }) : t('On loan from {club}', { club }) }
      : { mark: '→', kind: 'loan', text: end ? t('On loan at {club} to {date}', { club, date }) : t('On loan at {club}', { club }) });
  }
  if (p.injury) out.push(p.injury === 'injured' ? { mark: '✚', kind: 'out', text: t('Injured') } : { mark: '✚', kind: 'next', text: t('Back in training') });
  if (p.ban) out.push({ mark: '■', kind: 'out', text: banned(p.ban) });
  return out;
}
function contract({ end, ends }: Placed): Sign {
  if (!end) return { mark: '', kind: 'plain', text: t('No contract') };
  const date = day(end);
  if (ends === 'this') return { mark: '▲', kind: 'this', text: t('Contract to {date}, this season', { date }) };
  if (ends === 'next') return { mark: '△', kind: 'next', text: t('Contract to {date}, next season', { date }) };
  return { mark: '', kind: 'plain', text: t('Contract to {date}', { date }) };
}
// A ban by time: that he has one. How long it still takes the game says only roughly, so no day is given here.
function banned(b: Ban): string {
  if (b.from) return t('Banned from {date}', { date: day(b.from) });
  return b.matches === undefined ? t('Banned') : tn(b.matches, { one: 'Banned: {n} match', other: 'Banned: {n} matches' });
}
