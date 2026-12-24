// The words of Staff: the jobs, and a member of staff's attributes and their groups (web/savedit.js has them in English).
import { t } from '../texts';

// The names as the game's 0x543b10 gives them, each a text of its own (the tables find them here).
export const jobNames = (): string[] => [t('Unemployed'), t('Chairman'), t('Managing Director'), t('General Manager'), t('Director of Football'), t('Manager'),
  t('Assistant Manager'), t('Reserve Manager'), t('Coach'), t('Scout'), t('Physio'), t('Player'), t('Player/Manager'), t('Player/Assistant Manager'),
  '', t('Player/Coach'), t('Retired Player'), t('Media Pundit')];
export const staffAttributes = (): Record<string, string> => ({ Adaptability: t('Adaptability'), 'Coaching Goalkeepers': t('Coaching Goalkeepers'),
  'Coaching Outfield Players': t('Coaching Outfield Players'), Determination: t('Determination'),
  'Judging Player Ability': t('Judging Player Ability'), 'Judging Player Potential': t('Judging Player Potential'),
  'Level of Discipline': t('Level of Discipline'), 'Man Management': t('Man Management'), Motivating: t('Motivating'),
  Physiotherapy: t('Physiotherapy'), 'Tactical Knowledge': t('Tactical Knowledge'), 'Working With Youngsters': t('Working With Youngsters'),
  Attacking: t('Attacking'), Directness: t('Directness'), 'Free Roles': t('Free Roles'), Marking: t('Marking'), Offsides: t('Offsides'),
  Pressing: t('Pressing'), 'Coaching Technique': t('Coaching Technique'), Business: t('Business'), Interference: t('Interference'),
  Patience: t('Patience'), Resources: t('Resources') });
