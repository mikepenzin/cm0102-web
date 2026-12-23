// The sample screens of the browser checks (web/test/app-check.mjs): only in the checks' build, never on a site.
import type { Screens } from './screens';

export const EXTRA: Screens = {
  sample: () => import('./sample/sample').then((m) => m.Sample),
  sample2: () => import('./sample/sample2').then((m) => m.Sample2),
};
