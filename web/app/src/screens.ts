// The page's Angular screens: one line each, by the name appscreens.js opens it with. import() gives each screen files
// of its own, fetched when it is opened. The checks' build has a sample screen besides (extra.check.ts).
import type { Type } from '@angular/core';
import { EXTRA } from './extra';

export type Screens = Record<string, () => Promise<Type<unknown>>>;

export const SCREENS: Screens = {
  careers: () => import('./careers/careers').then((m) => m.Careers),
  'hub-unavailable': () => import('./hub/hub-unavailable').then((m) => m.HubUnavailable),
  install: () => import('./install/install').then((m) => m.Install),
  ...EXTRA,
};
