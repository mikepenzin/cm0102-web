// The sample screen of the browser checks (web/test/app-check.mjs): only in the checks' build, never on a site.
import type { Screens } from './screens';

export const EXTRA: Screens = {
  sample: () => import('./sample/sample').then((m) => m.Sample),
};
