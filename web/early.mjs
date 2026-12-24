// Early access (web/README.md, "Levels and early access"): a feature of the page (features.js) is released by the owner in
// two steps, to Club Legends and then to everyone; a new database of the library (library.mjs) has its one day.
//
// A day is a calendar day, YYYY-MM-DD, and opens at its 00:00 UTC. The store holds the features' days in two files:
//   early/release.json    { <key>: 'YYYY-MM-DD' | null }   the day it is released to Club Legends; null: not released
//   early/features.json   { <key>: 'YYYY-MM-DD' }          the day it opens to everyone; released and not in it: no day yet
// features.json is the file of before 25 December 2026, and its form stays: the site can be put back to a build that reads
// only it (web/deploy/README.md, --back). What such a build does not know it does not show.
// On the main site a new key is not released (hidden: admins only) until the owner says so; nothing is released by itself.
// The first run with this file writes release.json once: a key with a day, or of RELEASED_BEFORE (features.js), was out
// already and is released, its day as it stands; every other key is null. One of RELEASED_BEFORE with no day (a new store)
// gets today + 14 days for everyone, as before.
// NO_DAY stands for "no day yet" inside this file and the page only: it is in no file and no answer. An answer to a page has the
// key in noday, and beside it a day 14 days on in features, for a page of before in an open tab: without a day it would show the
// feature as open. A build of before gives such a key 14 days itself; that day then holds.
// The preview (starts: false) shares the store, hides nothing and changes nothing: its admin page only shows the days.
// A store that does not answer: the last answer read, however old; with none, the features of RELEASED_BEFORE count as open
// (as before) and every other one as not released.
// everyone: true (features.js): one day, for every player at once. legends: true: one day, for Club Legends, and never for
// everyone. Both have only the day of release.json.
import { FEATURES, NO_DAY, RELEASED_BEFORE, needsOf } from './features.js';

export const EARLY_DAYS = 14;
export const OPENED_DAYS = 90;           // /api/me's early.opened: the features opened in these last days
const DAYS = 'early/features.json', RELEASE = 'early/release.json';
const FRESH = 60000, RETRY = 10000;      // how long an answer of the store holds; how soon it is asked again after a failure

export const todayUTC = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
export const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400e3).toISOString().slice(0, 10);
export const validDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`))
  && new Date(Date.parse(`${s}T00:00:00Z`)).toISOString().slice(0, 10) === s;
// Whether a thing with this day is still early: its day has not begun (UTC).
export const isEarly = (day, now = Date.now()) => Boolean(day) && day > todayUTC(now);

const fail = (status, message) => Object.assign(new Error(message), { status });
const oneDay = (f) => Boolean(f.everyone || f.legends);
const isMap = (x) => Boolean(x) && typeof x === 'object' && !Array.isArray(x);

export function createEarly({ s3, features = FEATURES, before = RELEASED_BEFORE, starts = true, now = () => Date.now(), log = () => {} }) {
  let cache = null, readAt = -Infinity;
  const today = () => todayUTC(now());
  const wasOut = new Set(before);

  async function load(key) {
    const got = await s3.getWithEtag(key);
    if (!got) return { value: null, etag: null };
    const value = JSON.parse(got.body.toString());
    if (!isMap(value)) throw new Error(`${key} is not a list of days`);
    return { value, etag: got.etag };
  }
  // change(value) edits the file's content, or returns false when there is nothing to write. Written only over the version
  // that was read, so what another admin or server wrote meanwhile stays.
  async function edit(key, change) {
    for (let i = 0; i < 6; i++) {
      const { value, etag } = await load(key), next = { ...value };
      if (change(next, value !== null) === false) return next;
      if (await s3.put(key, Buffer.from(JSON.stringify(next)), { type: 'application/json', ...(etag ? { ifMatch: etag } : { ifAbsent: true }) })) return next;
    }
    throw fail(503, 'the store is busy: try again');
  }
  // When a key that was out already went to Club Legends: about 14 days before its day.
  const outSince = (day) => { const d = validDay(day) && day !== NO_DAY ? addDays(day, -EARLY_DAYS) : today(); return d < today() ? d : today(); };
  const firstRelease = (days) => Object.fromEntries(features.map((f) => [f.key, wasOut.has(f.key) || validDay(days[f.key]) ? outSince(days[f.key]) : null]));

  async function read(fresh) {
    if (!fresh && now() - readAt < FRESH) return cache;
    try {
      let days = (await load(DAYS)).value ?? {}, release = (await load(RELEASE)).value;
      const dayless = release ? [] : features.filter((f) => !oneDay(f) && wasOut.has(f.key) && !validDay(days[f.key]));
      if (starts && dayless.length) {
        const day = addDays(today(), EARLY_DAYS);
        days = await edit(DAYS, (d) => { for (const f of dayless) if (!validDay(d[f.key])) d[f.key] = day; });
        log(`early access: ${dayless.map((f) => f.key).join(', ')} for Club Legends until ${day}`);
      }
      if (!release) {
        const first = firstRelease(days);
        if (starts) {
          release = await edit(RELEASE, (r, there) => (there ? false : Object.assign(r, first)));
          log(`early access: the releases written: ${Object.values(release).filter(Boolean).length} out, ${Object.values(release).filter((d) => !d).length} not released`);
        } else release = first;
      }
      cache = { days, release };
      readAt = now();
    } catch (err) {
      log(`early access: the days not read (${err.message}): ${cache ? 'the last ones hold' : 'only what was out before counts as released'}`);
      readAt = now() - FRESH + RETRY;
      if (fresh === 'must') throw fail(503, 'the store did not answer');
    }
    return cache;
  }

  // One feature as it stands: legends, everyone (days or null), state 'hidden', 'legends' or 'open'.
  function stand(f, at) {
    const day = at.days[f.key];
    let legends = f.key in at.release ? at.release[f.key] : wasOut.has(f.key) ? outSince(day) : null;
    if (!validDay(legends)) legends = null;
    let everyone = f.legends ? null : f.everyone ? legends : validDay(day) ? day : NO_DAY;
    if (!starts) return { legends, everyone, state: f.everyone ? 'open' : f.legends || isEarly(everyone, now()) ? 'legends' : 'open' };   // the preview
    if (legends && everyone && everyone < legends) everyone = legends;      // a build of before wrote the other file
    const state = !legends || isEarly(legends, now()) ? 'hidden' : f.legends || isEarly(everyone, now()) ? 'legends' : 'open';
    return { legends, everyone, state };
  }
  // Without any answer of the store.
  const unread = (f) => ({ legends: null, everyone: null, state: starts && !wasOut.has(f.key) ? 'hidden' : f.legends ? 'legends' : 'open' });
  const all = (at) => features.map((f) => [f, at ? stand(f, at) : unread(f)]);
  const map = (list, value) => Object.fromEntries(list.map(([f, s]) => [f.key, value(s)]));

  const dayOf = (s) => (s.state === 'hidden' || s.everyone === NO_DAY ? null : s.everyone);
  const openDays = (at) => map(all(at).filter(([f, s]) => !oneDay(f) && (s.everyone || s.state === 'hidden')), dayOf);

  // What the admin page shows of a feature. everyone: null is no day yet.
  const shown = ([f, s]) => ({ key: f.key, name: f.name, ...(f.line ?? f.about ? { line: f.line ?? f.about } : {}), ...(oneDay(f) ? { only: f.everyone ? 'everyone' : 'legends' } : {}),
    ...(needsOf(f).length ? { needs: needsOf(f) } : {}), state: s.state, legends: s.legends, everyone: s.everyone === NO_DAY ? null : s.everyone });

  // What the store holds after a change, read again: it may take a write whatever version was named, so another admin's or
  // server's may lie over this one.
  async function readBack(wanted) {
    let days, release;
    try { days = (await load(DAYS)).value ?? {}; release = (await load(RELEASE)).value ?? {}; } catch (err) {
      readAt = -Infinity;
      throw fail(503, `written, but it could not be read back (${err.message}): look at the days again`);
    }
    cache = { days, release };
    readAt = now();
    const other = [...wanted.values()].filter(({ f, legends, everyone }) => (release[f.key] ?? null) !== legends || (!oneDay(f) && (days[f.key] ?? null) !== everyone));
    if (other.length) throw fail(409, `${other.map(({ f }) => f.name).join(', ')}: something else is in the store now, for another change came at the same time: look at the days again`);
  }

  let turn = Promise.resolve();            // this server's changes, one after another
  const inTurn = (fn) => { const run = turn.then(fn); turn = run.catch(() => {}); return run; };

  async function change(list) {
    if (!starts) throw fail(409, 'the days are changed on the main site\'s admin page');
    if (!Array.isArray(list) || !list.length || list.length > features.length) throw fail(400, 'changes: the features to change');
    const wanted = new Map();
    for (const c of list) {
      const f = features.find((x) => x.key === c?.key);
      if (!f) throw fail(404, 'no such feature');
      if (wanted.has(f.key)) throw fail(400, `${f.name}: twice in one change`);
      const { legends = null, everyone = null } = c;
      if (legends !== null && !validDay(legends)) throw fail(400, `${f.name}: the day for Club Legends is a day YYYY-MM-DD, or null`);
      if (everyone !== null && !validDay(everyone)) throw fail(400, `${f.name}: the day for everyone is a day YYYY-MM-DD, or null`);
      if (f.legends && everyone) throw fail(400, `${f.name} is the Club Legends' for good: it has no day for everyone`);
      if (f.everyone && everyone && everyone !== legends) throw fail(400, `${f.name} opens to every player at once: it has one day`);
      if (everyone && !legends) throw fail(400, `${f.name}: a day for Club Legends first`);
      if (everyone && everyone < legends) throw fail(400, `${f.name}: everyone cannot have it before Club Legends`);
      wanted.set(f.key, { f, legends, everyone, was: c.was });
    }
    const at = await read('must');
    for (const { f, was } of wanted.values()) {
      const s = shown([f, stand(f, at)]);
      if (was && (was.legends !== s.legends || was.everyone !== s.everyone)) throw fail(409, `${f.name} was changed meanwhile: look at its days again`);
    }
    // The day for everyone first: when the second write fails, no player has more than the owner asked for.
    const dated = [...wanted.values()].filter(({ f }) => !oneDay(f));
    const days = dated.length ? await edit(DAYS, (d) => {
      let any = false;
      for (const { f, everyone } of dated) if ((d[f.key] ?? null) !== everyone) { if (everyone) d[f.key] = everyone; else delete d[f.key]; any = true; }
      return any;
    }) : at.days;
    cache = { days, release: at.release };
    await edit(RELEASE, (r) => { for (const { f, legends } of wanted.values()) r[f.key] = legends; });
    await readBack(wanted);
    log(`early access: ${[...wanted.values()].map(({ f, legends, everyone }) => `${f.key} ${legends ? `Club Legends ${legends}, everyone ${f.legends ? 'never' : f.everyone ? legends : everyone ?? 'no day'}` : 'not released'}`).join('; ')}`);
    return all(cache).map(shown);
  }

  return {
    features,
    preview: !starts,
    // The day each feature opens to everyone, null for one not released or with no day yet.
    async dates(fresh = false) { return openDays(await read(fresh)); },
    async early(fresh = false) { return map(all(await read(fresh)).filter(([f, s]) => !oneDay(f) && s.state === 'legends'), dayOf); },
    // Those open to everyone since a day of the last `days` (What's new, whatsnew.js: new for a player since a release).
    async opened(days = OPENED_DAYS, fresh = false) {
      const from = addDays(today(), -days);
      return map(all(await read(fresh)).filter(([f, s]) => !oneDay(f) && s.state === 'open' && s.everyone >= from), (s) => s.everyone);
    },
    // The keys not released: no player has anything of them.
    async hidden(fresh = false) { return all(await read(fresh)).filter(([, s]) => s.state === 'hidden').map(([f]) => f.key); },
    // Whether an account may use a feature through a route of the server. level: levels.mjs's; admin: an admin has every feature.
    async allows(key, { level = 'free', admin = false } = {}) {
      const f = features.find((x) => x.key === key);
      if (!f) return level === 'legend';
      const { state } = all(await read(false)).find(([x]) => x === f)[1];
      return admin || state === 'open' || (state === 'legends' && level === 'legend');
    },
    // /api/me's early: what this player's page draws. hidden: not released (unreleased, for an admin, who has them);
    // released: for a Club Legend, the day each came to Club Legends in the last days (What's new; not on the preview, where
    // every early feature is new); unknown: the store
    // never answered, so a page keeps what it had (early.js).
    async page({ level = 'free', admin = false } = {}) {
      const at = await read(false), list = all(at), legend = level === 'legend', from = addDays(today(), -OPENED_DAYS);
      const hidden = list.filter(([, s]) => s.state === 'hidden').map(([f]) => f.key);
      const early = await this.early(), noday = Object.keys(early).filter((k) => !early[k]), far = addDays(today(), EARLY_DAYS);
      return { legend, features: Object.fromEntries(Object.entries(early).map(([k, d]) => [k, d ?? far])), ...(noday.length ? { noday } : {}), opened: await this.opened(), ...(admin ? { hidden: [], unreleased: hidden } : { hidden }),
        ...(legend && starts ? { released: map(list.filter(([f, s]) => !oneDay(f) && s.state !== 'hidden' && s.legends >= from), (s) => s.legends) } : {}),
        ...(at ? {} : { unknown: true }) };
    },
    async plan() { return all(await read('must')).map(shown); },
    // [{ key, legends: day | null (not released), everyone: day | null (no day yet), was: { legends, everyone } }], one wave
    // in one change. was: the days the admin saw; another admin's change meanwhile is not written over.
    change: (list) => inTurn(() => change(list)),
    // The day for everyone of a released feature alone; null opens it today.
    set: (key, day) => inTurn(async () => {
      const f = features.find((x) => x.key === key);
      if (!f) throw fail(404, 'no such feature');
      if (oneDay(f)) throw fail(400, f.legends ? 'this feature is the Club Legends\' for good: it has no day' : 'this feature is every player\'s from the start: it has no day');
      if (day !== null && !validDay(day)) throw fail(400, 'day: a day YYYY-MM-DD, or null to open it now');
      if (!starts) throw fail(409, 'the days are changed on the main site\'s admin page');
      const s = stand(f, await read('must'));
      if (s.state === 'hidden') throw fail(400, `${f.name} is not released to Club Legends yet`);
      await change([{ key, legends: s.legends, everyone: day ?? today() }]);
      return openDays(cache);
    }),
  };
}
