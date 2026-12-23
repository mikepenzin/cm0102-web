// Early access (web/README.md, "Levels and early access"): a new feature of the page (features.js) or a new database of
// the library (library.mjs) is for Club Legends only until its day, then for everyone under its usual rules.
//
// A day is a calendar day, YYYY-MM-DD, and opens at its 00:00 UTC. The store holds the features' days:
//   early/features.json   { <key>: 'YYYY-MM-DD' }
// A key seen for the first time gets today + 14 days, written at once, so no feature waits for someone to remember it;
// not when the store could not be read (then the feature counts as open until a read works).
// The preview shares the store with the main site, and the 14 days are the main site's (review C232): there (starts:
// false) such a key shows as early, with the day it would have from today, and nothing is written. Its days start when
// the main site first runs a build with it. A day already written is the same on both.
// A feature with legends: true (features.js) is the Club Legends' for good (the preview): it has no day, is never in
// early(), and set() refuses it; the page gates it with early.js legendState. A feature with everyone: true is every
// player's from the start: no day either, never early, and set() refuses it.
import { FEATURES } from './features.js';

export const EARLY_DAYS = 14;
export const OPENED_DAYS = 90;           // /api/me's early.opened: the features opened in these last days
const KEY = 'early/features.json';

export const todayUTC = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
export const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400e3).toISOString().slice(0, 10);
export const validDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`))
  && new Date(Date.parse(`${s}T00:00:00Z`)).toISOString().slice(0, 10) === s;
// Whether a thing with this day is still early: its day has not begun (UTC).
export const isEarly = (day, now = Date.now()) => Boolean(day) && day > todayUTC(now);

// now(): the clock (tests). dates(): every feature's day; early(): those still early; set(key, day | null): a new
// day, or null to open it today; waiting(): the keys whose days have not started (on the preview only).
export function createEarly({ s3, features = FEATURES, starts = true, now = () => Date.now(), log = () => {} }) {
  let cache = null, cachedAt = 0;
  const unseenIn = (stored) => features.filter((f) => !f.legends && !f.everyone && !validDay(stored[f.key]));
  async function read(fresh) {
    if (!fresh && cache && now() - cachedAt < 60000) return cache;
    let stored;
    try {
      const buf = await s3.getBuffer(KEY);
      stored = buf ? JSON.parse(buf.toString()) : {};
    } catch (err) { log(`early access: the days not read (${err.message}): every feature counts as open`); return null; }
    const unseen = unseenIn(stored);
    if (unseen.length && starts) {
      for (const f of unseen) stored[f.key] = addDays(todayUTC(now()), EARLY_DAYS);
      await s3.put(KEY, Buffer.from(JSON.stringify(stored)), { type: 'application/json' });
      log(`early access: ${unseen.map((f) => f.key).join(', ')} for Club Legends until ${addDays(todayUTC(now()), EARLY_DAYS)}`);
    }
    cache = stored;
    cachedAt = now();
    return stored;
  }
  // Each feature's day: the stored one, or (starts: false) for one with none the day it would have from today.
  const known = (stored) => {
    const days = stored && !starts ? { ...stored, ...Object.fromEntries(unseenIn(stored).map((f) => [f.key, addDays(todayUTC(now()), EARLY_DAYS)])) } : stored;
    return Object.fromEntries(features.filter((f) => !f.legends && !f.everyone && days?.[f.key]).map((f) => [f.key, days[f.key]]));
  };
  return {
    features,
    async dates(fresh = false) { return known(await read(fresh)); },
    async waiting(fresh = false) { const stored = starts ? null : await read(fresh); return stored ? unseenIn(stored).map((f) => f.key) : []; },
    async early(fresh = false) { return Object.fromEntries(Object.entries(known(await read(fresh))).filter(([, d]) => isEarly(d, now()))); },
    // Those open to everyone since a day of the last `days` (What's new, whatsnew.js: new for a player since a release).
    async opened(days = OPENED_DAYS, fresh = false) {
      const from = addDays(todayUTC(now()), -days);
      return Object.fromEntries(Object.entries(known(await read(fresh))).filter(([, d]) => !isEarly(d, now()) && d >= from));
    },
    async set(key, day) {
      if (!features.some((f) => f.key === key)) throw Object.assign(new Error('no such feature'), { status: 404 });
      if (features.some((f) => f.key === key && f.legends)) throw Object.assign(new Error('this feature is the Club Legends\' for good: it has no day'), { status: 400 });
      if (features.some((f) => f.key === key && f.everyone)) throw Object.assign(new Error('this feature is every player\'s from the start: it has no day'), { status: 400 });
      if (day !== null && !validDay(day)) throw Object.assign(new Error('day: a day YYYY-MM-DD, or null to open it now'), { status: 400 });
      const stored = await read(true);
      if (!stored) throw Object.assign(new Error('the store did not answer'), { status: 503 });
      stored[key] = day ?? todayUTC(now());
      await s3.put(KEY, Buffer.from(JSON.stringify(stored)), { type: 'application/json' });
      cache = stored;
      cachedAt = now();
      log(`early access: ${key} ${day ? `for Club Legends until ${day}` : 'open to everyone now'}`);
      return known(stored);
    },
  };
}
