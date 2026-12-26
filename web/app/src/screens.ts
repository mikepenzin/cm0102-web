// The page's Angular screens: one line each, by the name appscreens.js opens it with. import() gives each screen files
// of its own, fetched when it is opened. The checks' build has a sample screen besides (extra.check.ts).
import type { Type } from '@angular/core';
import { EXTRA } from './extra';

export type Screens = Record<string, () => Promise<Type<unknown>>>;

export const SCREENS: Screens = {
  careers: () => import('./careers/careers').then((m) => m.Careers),
  'hub-clubs': () => import('./hub/hub-clubs').then((m) => m.HubClubs),
  'hub-home': () => import('./hub/hub-home').then((m) => m.HubHome),
  'hub-ownclub': () => import('./hub/hub-ownclub').then((m) => m.HubOwnClub),
  'hub-ownplayer': () => import('./hub/hub-ownplayer').then((m) => m.HubOwnPlayer),
  'hub-planner-tab': () => import('./hub/hub-planner-tab').then((m) => m.HubPlannerTab),
  'hub-player': () => import('./hub/hub-player').then((m) => m.HubPlayer),
  'hub-players': () => import('./hub/hub-players').then((m) => m.HubPlayers),
  'hub-scout': () => import('./hub/hub-scout').then((m) => m.HubScout),
  'hub-staff': () => import('./hub/hub-staff').then((m) => m.HubStaff),
  install: () => import('./install/install').then((m) => m.Install),
  poll: () => import('./poll/poll').then((m) => m.PollScreen),
  review: () => import('./review/review').then((m) => m.Review),
  'hub-progress': () => import('./hub/hub-progress').then((m) => m.HubProgress),
  leagues: () => import('./leagues/leagues').then((m) => m.Leagues),
  ...EXTRA,
};
