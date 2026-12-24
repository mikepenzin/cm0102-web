// The words of the injuries and bans: what web/unavailable.js gives as numbers and names. The injuries are the original's
// (0x62ef30), in its order: the first two forms of one injury differ in the game only by their place in the body.
import { timeLeft } from '/unavailable.js';
import { language, t, tn } from '../../texts';
import type { Ban, Injury, Match, TimeLeft } from './types';

const INJURIES: (() => string)[] = [
  () => t('Cold'), () => t('Flu'), () => t('Virus'), () => t('Food poisoning'), () => t('Serious viral infection'),
  () => t('Twisted ankle'), () => t('Sprained ankle'), () => t('Damaged foot'), () => t('Stubbed toe'), () => t('Damaged heel'),
  () => t('Broken toe'), () => t('Strained ankle ligaments'), () => t('Damaged Achilles tendon'), () => t('Torn ankle ligaments'), () => t('Broken ankle'),
  () => t('Broken foot'), () => t('Bruised shin'), () => t('Calf strain'), () => t('Torn calf muscle'), () => t('Gashed leg'),
  () => t('Shin splints'), () => t('Broken leg'), () => t('Twisted knee'), () => t('Strained knee ligaments'), () => t('Damaged kneecap'),
  () => t('Damaged knee cartilage'), () => t('Torn knee ligaments'), () => t('Damaged cruciate ligaments'), () => t('Pulled hamstring'), () => t('Bruised thigh'),
  () => t('Thigh strain'), () => t('Torn hamstring'), () => t('Dead leg'), () => t('Gashed leg'), () => t('Broken leg'),
  () => t('Groin strain'), () => t('Torn groin muscle'), () => t('Hip injury'), () => t('Broken pelvis'), () => t('Bruised rib'),
  () => t('Chest injury'), () => t('Back strain'), () => t('Fractured ribs'), () => t('Broken ribs'), () => t('Slipped disc'),
  () => t('Damaged spine'), () => t('Stubbed finger'), () => t('Cut hand'), () => t('Broken finger'), () => t('Broken hand'),
  () => t('Sprained wrist'), () => t('Strained wrist'), () => t('Damaged elbow'), () => t('Fractured wrist'), () => t('Gashed arm'),
  () => t('Fractured arm'), () => t('Broken wrist'), () => t('Broken arm'), () => t('Damaged shoulder'), () => t('Dislocated shoulder'),
  () => t('Broken shoulder'), () => t('Strained neck'), () => t('Damaged neck'), () => t('Broken collarbone'), () => t('Bruised head'),
  () => t('Facial injury'), () => t('Gashed head'), () => t('Bruised jaw'), () => t('Concussion'), () => t('Broken nose'),
  () => t('Fractured jaw'), () => t('Dislocated jaw'), () => t('Fractured cheekbone'), () => t('Broken cheekbone'), () => t('Broken jaw'),
  () => t('Fractured skull'), () => t('Arthritis'), () => t('Faith healing'), () => t('Physiotherapy'), () => t('Surgery'),
  () => t('Radiotherapy'), () => t('On leave'),
];
const RADIOTHERAPY = 80;                       // the game names no time for it (0x875c1f)

export const injury = (x: Injury): string => (INJURIES[x.kind] ?? (() => t('Injury')))();

export function time(days: number): string {
  const x = timeLeft(days) as TimeLeft | null, n = x?.n ?? 0;
  switch (x?.unit) {
    case 'day': return t('one day');
    case 'days': return t('a few days');
    case 'week': return t('about a week');
    case 'tenDays': return t('about ten days');
    case 'weeks': return tn(n, { one: 'about {n} week', other: 'about {n} weeks' });
    case 'month': return t('about a month');
    case 'months': return tn(n, { one: 'about {n} month', other: 'about {n} months' });
    case 'year': return t('about a year');
    case 'years': return tn(n, { one: 'about {n} year', other: 'about {n} years' });
    default: return '';
  }
}
export const back = (x: Injury): string => (x.kind === RADIOTHERAPY ? t('not known') : time(x.days));

export const ban = (x: Ban): string => (x.matches === undefined ? time(x.days ?? 0) : tn(x.matches, { one: '{n} match', other: '{n} matches' }));

export function scope(x: Ban): string {
  switch (x.scope) {
    case 'all': return t('all competitions');
    case 'domestic': return t('domestic matches');
    case 'league': return t('league matches');
    case 'cup': return t('cup matches');
    case 'continental': return t('continental matches');
    case 'domesticContinental': return t('domestic and continental matches');
    default: return t('international matches');
  }
}

export function reason({ reason: why, amount: n }: Ban): string {
  switch (why) {
    case 'points': return tn(n, { one: '{n} penalty point', other: '{n} penalty points' });
    case 'yellow': return tn(n, { one: '{n} yellow card', other: '{n} yellow cards' });
    case 'successive': return tn(n, { one: '{n} yellow card in a row', other: '{n} yellow cards in a row' });
    case 'red': return tn(n, { one: '{n} red card', other: '{n} red cards' });
    case 'misconduct': return t('Misconduct');
    case 'substance': return t('Use of a banned substance');
    case 'passport': return t('Invalid passport');
    default: return t('Unprofessional behaviour');
  }
}

// at: days since 1970 (unavailable.js today()).
export const date = (at: number): string => new Intl.DateTimeFormat(language(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(at * 864e5);

export const when = (m: Match): string => (m.days === 0 ? t('today') : tn(m.days, { one: 'in {n} day', other: 'in {n} days' }));
