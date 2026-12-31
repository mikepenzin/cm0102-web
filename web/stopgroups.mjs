// The sudden stops and crashes in Admin, in three groups in place of one number (web/README.md, "Sudden stops in three groups").
// A sudden stop is a visit that ended without its close handler, not a crash (docs/research/2026-12-25-sudden-stops-causes.md):
// what is known of each says the group. Pure: from the rows of stats.mjs errorsList, no store and no clock.
//
//   crash    error    the game's own error box, or the engine stopped with an error
//            memory   the same, for memory
//            page     an error of the page ended a game that ran
//            chrome   a sudden stop with a crash report of the browser near its time (stats.mjs crashOfStops: a match, not a link)
//   unclear  away     ended in the background while a cloud save was coming (lastvisit.js isSuddenStop); the others there
//                     are not reported
//            silent   gone on screen, in a browser that sends no crash reports
//            noword   gone on screen, in one that sends them, and none came near that time
//            unread   from a page with the last note that could not read it, as its report says (unread, stats.mjs): normal closes may
//                     be among them, as in old
//            old      from a page that counts normal closes too: one without the last note (lastvisit.js createLastNote). It
//                     is known by a report with neither the page's version nor its word of the last note (noted, stats.mjs; review C581). The version is that of the page that reports: a close on such a page that a
//                     newer one finds (each player's first visit after an update) is silent or noword (review C375)
//   start             the game did not start: the connection, a file, or a browser that cannot run it. No stop of a game (review C374)
// Normal closes are in none: the page sends nothing of them.
export const STOP_ROWS = { error: 'crash', memory: 'crash', page: 'crash', chrome: 'crash', noword: 'unclear', silent: 'unclear', away: 'unclear', unread: 'unclear', old: 'unclear', start: 'start' };
const MANY = 5;                                      // a player with so many stops of a row is named beside the number ("2 players had 54")
const BY_KIND = { box: 'error', crash: 'error', badcall: 'error', memory: 'memory', device: 'start' };
const RAN = /^(?:The game stopped|A game file could not be read)\b/;      // loader.js fail(): the titles of a page error once a game runs
// Every browser of an iPhone or iPad is Safari inside.
const silent = (browser) => /· (?:iPhone|iPad)$|^(?:Safari|Firefox|other) /.test(browser ?? 'other ');

// The row of a report, or null: a report that the player sent: the page sent its own of that error.
export function stopOf(r) {
  if (r.sent) return null;
  if (r.cause?.kind === 'page') return RAN.test(r.message ?? '') ? 'page' : 'start';
  if (r.cause?.kind !== 'stop') return BY_KIND[r.cause?.kind] ?? null;
  if (r.chrome) return 'chrome';
  if (/\(in the background\)$/.test(r.message ?? '')) return 'away';
  if (r.unread) return 'unread';
  if (!r.release && !r.noted) return 'old';
  return silent(r.browser) ? 'silent' : 'noword';
}

// rows: errorsList's, all of them; root(id): the person behind an id. → { since, of (the reports looked at), groups: { crash: { n, people } … },
// rows: [{ key, group, n, people, many?: { people, n }, reasons?: { oom: n } }] }: numbers only, no id.
export function stopGroups(rows, root) {
  const own = rows.filter((r) => !r.sent), by = new Map(), size = (list) => ({ n: list.length, people: new Set(list.map((r) => root(r.id))).size });
  for (const r of own) { const key = stopOf(r); if (key) by.set(key, [...(by.get(key) ?? []), r]); }
  const groups = Object.fromEntries(['crash', 'unclear'].map((g) => [g, size([...by].filter(([k]) => STOP_ROWS[k] === g).flatMap(([, list]) => list))]));
  return {
    since: own.reduce((a, r) => (a === null || r.at < a ? r.at : a), null), of: own.length, groups,
    rows: Object.entries(STOP_ROWS).filter(([k]) => by.has(k)).map(([key, group]) => {
      const list = by.get(key), all = size(list), each = new Map(), reasons = {};
      for (const r of list) { each.set(root(r.id), (each.get(root(r.id)) ?? 0) + 1); if (key === 'chrome') reasons[r.chrome] = (reasons[r.chrome] ?? 0) + 1; }
      const most = [...each.values()].filter((n) => n >= MANY);
      return { key, group, ...all, ...(most.length && most.length < all.people ? { many: { people: most.length, n: most.reduce((a, n) => a + n, 0) } } : {}), ...(key === 'chrome' ? { reasons } : {}) };
    }),
  };
}
