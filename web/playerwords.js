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

// A rating's band, for its colour: the game's 1-20 scale; 0 (random in a data set) none.
export function band(v) {
  const n = Number(v);
  return !(n > 0) ? 'none' : n <= 5 ? 'low' : n <= 10 ? 'mid' : n <= 15 ? 'good' : 'high';
}
