// The words for what the data calls in English (savedit.js, dataset.js): a player's attributes, their groups, and the
// positions. In the page's language, built when they are shown, so another language shows at the next drawing.
import { language, t } from './i18n.js';

// Money as the game's English shows it (£5.3k, £1.2m), the number in the page's language.
export const moneyText = (n) => new Intl.NumberFormat(language() === 'en' ? 'en-GB' : language(), { style: 'currency', currency: 'GBP', notation: 'compact',
  currencyDisplay: 'narrowSymbol', minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(n);

export const GROUPS = ['Technical', 'Mental', 'Physical', 'Goalkeeping', 'Hidden'];
export const groupNames = () => ({ Technical: t('Technical'), Mental: t('Mental'), Physical: t('Physical'), Goalkeeping: t('Goalkeeping'), Hidden: t('Hidden') });
export const positionNames = () => ({
  Goalkeeper: t('Goalkeeper'), Sweeper: t('Sweeper'), Defender: t('Defender'), 'Defensive Midfielder': t('Defensive Midfielder'),
  Midfielder: t('Midfielder'), 'Attacking Midfielder': t('Attacking Midfielder'), Attacker: t('Attacker'), 'Wing Back': t('Wing Back'),
  Right: t('Right'), Left: t('Left'), Centre: t('Centre'), 'Free Role': t('Free Role'),
});
export const attributeNames = () => ({
  Acceleration: t('Acceleration'), Aggression: t('Aggression'), Agility: t('Agility'), Anticipation: t('Anticipation'),
  Balance: t('Balance'), Bravery: t('Bravery'), Creativity: t('Creativity'), Crossing: t('Crossing'), Decisions: t('Decisions'),
  Determination: t('Determination'), Dribbling: t('Dribbling'), Finishing: t('Finishing'), Flair: t('Flair'), Handling: t('Handling'),
  Heading: t('Heading'), Influence: t('Influence'), Jumping: t('Jumping'), 'Long Shots': t('Long Shots'), Marking: t('Marking'),
  'Off The Ball': t('Off The Ball'), Pace: t('Pace'), Passing: t('Passing'), Positioning: t('Positioning'), Reflexes: t('Reflexes'),
  'Set Pieces': t('Set Pieces'), Stamina: t('Stamina'), Strength: t('Strength'), Tackling: t('Tackling'), Teamwork: t('Teamwork'),
  Technique: t('Technique'), 'Work Rate': t('Work Rate'), Consistency: t('Consistency'), Corners: t('Corners'), Dirtiness: t('Dirtiness'),
  'Important Matches': t('Important Matches'), 'Injury Proneness': t('Injury Proneness'), 'Left Foot': t('Left Foot'),
  'Natural Fitness': t('Natural Fitness'), 'One On Ones': t('One On Ones'), Penalties: t('Penalties'), 'Right Foot': t('Right Foot'),
  'Throw Ins': t('Throw Ins'), Versatility: t('Versatility'),
});

// The squad status of a contract, 0 to 7.
export const statusNames = () => [t('Undefined'), t('Key player'), t('First team'), t('Rotation'), t('Backup'), t('Hot prospect'), t('Youngster'), t('Not needed')];
export const personalityNames = () => ({ Adaptability: t('Adaptability'), Ambition: t('Ambition'), Loyalty: t('Loyalty'), Pressure: t('Pressure'),
  Professionalism: t('Professionalism'), Sportsmanship: t('Sportsmanship'), Temperament: t('Temperament') });
// The grievances of a contract (+0x45) and about the club (+0x40), bit by bit, as GK's Unhappiness tabs list them
// (docs/research/2026-11-26-condition-retirement-fields.md); a bit not listed is kept as it is.
export const grievances = () => [[0x1, t('Wants to move to a bigger club')], [0x2, t('Would like to negotiate a new contract')],
  [0x4, t('Feels he should be a first team regular')], [0x8, t('Unhappy with his manager')], [0x10, t('Wants first team football')],
  [0x20, t('Finding it hard to adjust, or feels he needs to move on')], [0x40, t('Has personal problems')],
  [0x80, t('Frustrated at not being allowed to move clubs')], [0x100, t('Wants a new challenge')], [0x200, t('Feels he has been treated unfairly')],
  [0x400, t('Unhappy at the treatment of a teammate')], [0x800, t('Dislikes a teammate')], [0x1000, t('Dislikes the club\'s assistant manager')],
  [0x2000, t('Dislikes the manager, or doubts his ability')], [0x4000, t('Feels he deserves a more important role')], [0x8000, t('Unhappy with training')],
  [0x10000, t('Wants to leave the club')], [0x20000, t('Is homesick')], [0x40000, t('Has vented his feelings publicly')],
  [0x80000, t('Feels he has no support from his manager')], [0x100000, t('Worried about his future, or jaded')],
  [0x200000, t('Unhappy about a teammate\'s remarks')], [0x400000, t('Upset by the financial upheaval')],
  [0x800000, t('Feels the manager is blocking his move')], [0x1000000, t('Feels he deserves to be paid more')],
  [0x2000000, t('Wants to play in another position')], [0x4000000, t('Unhappy at being substituted')],
  [0x8000000, t('Can no longer trust his manager')], [0x10000000, t('Not convinced the new manager can turn the club around')],
  [0x20000000, t('Unhappy at the sale of a teammate')], [0x40000000, t('Disappointed the club sold a promising youngster')]];
export const clubGrievances = () => [[0x1, t('Irritated by a disliked member of staff')], [0x2, t('Worried at the lack of managerial discipline')],
  [0x4, t('Dismayed at the lack of harmony at the club')], [0x8, t('Thinks the club\'s valuation of him is unrealistic')],
  [0x10, t('Thinks the club should be topping the table')], [0x20, t('Feels the referees are victimising him')],
  [0x40, t('Feels his best position is another')], [0x80, t('Feels the manager doesn\'t listen to his players')],
  [0x100, t('Thinks players should play in their strongest positions')], [0x200, t('Feels there is too much competition for a place')],
  [0x400, t('Believes the club needs more squad depth')], [0x800, t('Worried the club is signing a replacement')],
  [0x1000, t('Thinks the manager should accept his style of play')], [0x80000000, t('Unhappy the club signed another player for his position')]];

// A rating's band, for its colour: the game's 1-20 scale; 0 (random in a data set) none.
export function band(v) {
  const n = Number(v);
  return !(n > 0) ? 'none' : n <= 5 ? 'low' : n <= 10 ? 'mid' : n <= 15 ? 'good' : 'high';
}
