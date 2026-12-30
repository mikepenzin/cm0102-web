// Early access (web/README.md, "Levels and early access"): a feature of the page (features.js) is released by the owner in
// two steps, to Club Legends and then to everyone; a new database of the library (library.mjs) has its one day.
//
// A day is a calendar day, YYYY-MM-DD, and opens at its 00:00 UTC. The store has two files:
//   early/release.json    the record: { features: { <key>: { legends: day | null, everyone: day | null } } }
//                         legends null: not released; everyone null: no day yet. Every decision is made from it, and one change, of
//                         one feature or of a wave, is one write of it, over the version it was compared with.
//   early/features.json   { <key>: day }, the day for everyone: a copy for a build of before 25 December 2026, which reads only it
//                         (web/deploy/README.md, --back), so its form stays. Written after the record; one that is behind (the write
//                         failed) is written again at the next read. COPY_MARK in it keeps what this build wrote, so what a build of
//                         before changed there is seen, and taken over once (takeOver).
// On the main site a new key is not released (hidden: admins only) until the owner says so; nothing is released by itself.
// The first run writes the record once: a key with a day, or of RELEASED_BEFORE (features.js), was out
// already and is released, its day as it stands; every other key is not. One of RELEASED_BEFORE with no day (a new store)
// gets today + 14 days for everyone, as before.
// NO_DAY stands for "no day yet" inside this file and the page only: it is in no file and no answer. An answer to a page has the
// key in noday, and beside it a day 14 days on in features, for a page of before in an open tab: without a day it would show the
// feature as open.
// The preview (starts: false) shares the store and hides nothing: its admin page shows the main site's days, each feature as it stands THERE
// (plan). With no features in the record's file the main site has not run a build with releases yet: the page shows what its first run will
// write, and marks what is not on it (away: every key that is not of RELEASED_BEFORE). For those alone the preview's admin page may PLAN days:
//   early/release.json    { planned: { <key>: { legends, everyone } } }, until the main site's first run, which puts them into the record it
//                         writes (withPlans), whatever day they have, also "none". The build of before reads only the copy, so it shows nothing of
//                         a plan and its writes cannot touch one; the preview never writes the copy. A build that knows features only finds none here
//                         and takes the file for unread. What the preview's own players get does not come from a plan (cache is without it).
// A store that does not answer: the last answer read, however old; with none, the features of RELEASED_BEFORE count as open
// (as before) and every other one as not released.
// The record's came, { <key>: { legends, everyone } }, beside its features: when a feature first opened to each, where its day does not
// say it: released with "now" in the middle of a day ("2027-01-05T15:04:05Z"), or its day moved or taken back after it had opened. What's
// new asks by it what a player has seen (page's since). Beside features, so an older build's change of a feature keeps it.
// everyone: true (features.js): one day, for every player at once. legends: true: one day, for Club Legends, and never for
// everyone. Both have only the day for Club Legends in the record, and are not in the copy.
import { FEATURES, NO_DAY, RELEASED_BEFORE, needsOf } from './features.js';

export const EARLY_DAYS = 14;
export const OPENED_DAYS = 90;           // /api/me's early.opened: the features opened in these last days
const COPY = 'early/features.json', RECORD = 'early/release.json';
export const COPY_MARK = 'written by the site';        // no key of a feature: those have no spaces
const FRESH = 60000, RETRY = 10000;      // how long an answer of the store holds; how soon it is asked again after a failure

export const todayUTC = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
export const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400e3).toISOString().slice(0, 10);
export const validDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`))
  && new Date(Date.parse(`${s}T00:00:00Z`)).toISOString().slice(0, 10) === s;
// Whether a thing with this day is still early: its day has not begun (UTC).
export const isEarly = (day, now = Date.now()) => Boolean(day) && day > todayUTC(now);

const dropNull = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));
const fail = (status, message) => Object.assign(new Error(message), { status });
const oneDay = (f) => Boolean(f.everyone || f.legends);
const THERE = 'the main site has the new version: the days are changed on its admin page';
// A moment of came: a day, or a day and the time in it. Both sort as they came.
export const momentOf = (t) => `${new Date(t).toISOString().slice(0, 19)}Z`;
const isMap = (x) => Boolean(x) && typeof x === 'object' && !Array.isArray(x);

export function createEarly({ s3, features = FEATURES, before = RELEASED_BEFORE, starts = true, now = () => Date.now(), log = () => {} }) {
  let cache = null, readAt = -Infinity, noRecord = false, plans = null;           // noRecord: the main site has written none yet; plans: what is planned for it then
  const today = () => todayUTC(now());
  const wasOut = new Set(before);

  async function load(key) {
    const got = await s3.getWithEtag(key);
    if (!got) return { value: null, etag: null };
    const value = JSON.parse(got.body.toString());
    if (!isMap(value) || (key === RECORD && !isMap(value.features) && !(value.features === undefined && isMap(value.planned)))) throw new Error(`${key} is not what it should be`);
    return { value, etag: got.etag };
  }
  const write = (key, value, etag) => s3.put(key, Buffer.from(JSON.stringify(value)), { type: 'application/json', ...(etag ? { ifMatch: etag } : { ifAbsent: true }) });
  // change(record) edits what this attempt read (null: there is none yet), or returns null when there is nothing to write; it may throw.
  // Written only over the version that was read; when another write came between, the attempt starts over with what is there now.
  async function edit(change) {
    for (let i = 0; i < 8; i++) {
      const { value, etag } = await load(RECORD), next = change(value && structuredClone(value));
      if (!next) return value;
      if (await write(RECORD, next, etag)) return next;
    }
    throw fail(503, 'the store is busy: try again');
  }

  // When a key that was out already went to Club Legends: about 14 days before its day.
  const outSince = (day) => { const d = validDay(day) && day !== NO_DAY ? addDays(day, -EARLY_DAYS) : today(); return d < today() ? d : today(); };
  function firstRecord(days) {
    const entry = (f) => {
      const day = validDay(days[f.key]) && days[f.key] !== NO_DAY ? days[f.key] : null, out = wasOut.has(f.key) || Boolean(day), legends = out ? outSince(day) : null;
      return oneDay(f) ? { legends } : { legends, everyone: day ?? (out ? addDays(today(), EARLY_DAYS) : null) };
    };
    // before: the file as it was, to know a later change in it by, until this build writes the copy.
    return { features: Object.fromEntries(features.map((f) => [f.key, entry(f)])), before: days };
  }

  // A first record with the plans of the preview's admin page in it: only for what the main site does not have yet.
  function withPlans(record, planned) {
    const day = (d) => (validDay(d) ? d : null), mine = features.filter((f) => !wasOut.has(f.key) && isMap(planned?.[f.key]));
    return { ...record, features: { ...record.features, ...Object.fromEntries(mine.map((f) => { const { legends, everyone } = planned[f.key]; return [f.key, oneDay(f) ? { legends: day(legends) } : { legends: day(legends), everyone: day(legends) && day(everyone) }]; })) } };
  }

  // The features that come out with the main site's first run: they opened now, whatever day was planned for them.
  function firstCame(record) {
    const out = (day) => (day && !isEarly(day, now()) ? momentOf(now()) : null);
    const came = features.filter((f) => !wasOut.has(f.key)).map((f) => { const { legends, everyone } = record.features[f.key]; return [f.key, dropNull({ legends: out(legends), everyone: out(everyone) })]; });
    return { ...record, came: Object.fromEntries(came.filter(([, c]) => Object.keys(c).length)) };
  }
  // came after a change: before and after are the feature as it stood and stands. The first time it opened stays, also when it is taken back.
  function cameAfter(had, before, after) {
    const next = { ...had };
    if (before.state !== 'hidden') next.legends ??= before.legends;
    else if (after.state !== 'hidden') next.legends ??= momentOf(now());
    if (before.state === 'open') next.everyone ??= before.everyone;
    else if (after.state === 'open') next.everyone ??= momentOf(now());
    return dropNull(next);
  }

  // The copy: what the record says of the day for everyone, beside whatever else is in the file.
  const plain = (copy) => { const { [COPY_MARK]: _, ...days } = copy ?? {}; return days; };
  const same = (a, b) => { const k = Object.keys(a); return k.length === Object.keys(b).length && k.every((x) => a[x] === b[x]); };
  function written(record, copy) {
    try { const m = JSON.parse(copy?.[COPY_MARK] ?? 'null'); if (isMap(m?.days)) return m.days; } catch { /* no mark */ }
    return record.before ?? {};
  }
  function copyOf(record, copy) {
    const days = plain(copy);
    for (const [k, e] of Object.entries(record.features)) if ('everyone' in e) { if (e.everyone) days[k] = e.everyone; else delete days[k]; }
    return days;
  }
  // The keys whose day a build of before changed in the copy (its admin page, or its 14 days for a key without one).
  function changedThere(record, { value: copy, etag }) {
    if (!copy || record.taken === etag) return [];
    const was = written(record, copy);
    return Object.keys(record.features).filter((k) => 'everyone' in record.features[k] && validDay(copy[k]) && copy[k] !== was[k] && copy[k] !== record.features[k].everyone);
  }
  // Those days into the record: the players had them. But a feature not released stays so, and one open to everyone stays open: then
  // the day is only kept (older), for the admin page to say. taken: the version of the copy this was done for.
  function takeOver(record, copy) {
    for (const k of changedThere(record, copy)) {
      const e = record.features[k], day = copy.value[k], hidden = !e.legends || isEarly(e.legends, now()), open = !hidden && e.everyone && !isEarly(e.everyone, now());
      if (hidden || (open && isEarly(day, now()))) e.older = day;
      else { e.everyone = day < e.legends ? e.legends : day; delete e.older; }
      log(`early access: an older build gave ${k} the day ${day}: ${e.older ? 'kept to say only' : 'taken over'}`);
    }
    record.taken = copy.etag;
    return record;
  }
  async function writeCopy() {
    for (let i = 0; i < 4; i++) {
      const [{ value: record }, copy] = await Promise.all([load(RECORD), load(COPY)]);
      if (!record?.features || changedThere(record, copy).length) return;            // the next read takes that over first
      const days = copyOf(record, copy.value);
      if (same(days, plain(copy.value)) && same(days, written(record, copy.value))) return;
      if (await write(COPY, { ...days, [COPY_MARK]: JSON.stringify({ at: new Date(now()).toISOString(), days }) }, copy.etag)) return;
    }
  }
  const quietly = (what, run) => run().catch((err) => log(`early access: ${what} (${err.message}); again at the next read`));

  async function read(fresh) {
    if (!fresh && now() - readAt < FRESH) return cache;
    try {
      let { value: record } = await load(RECORD), copy = null;
      const planned = record?.features ? null : record?.planned ?? null;
      if (!record?.features) record = null;
      if (!record || starts) try { copy = await load(COPY); } catch (err) { if (!record) throw err; log(`early access: the copy not read (${err.message})`); }
      noRecord = !record;
      plans = planned;
      if (!record) {
        record = firstRecord(plain(copy.value));
        if (starts) {
          const first = record;
          record = await edit((there) => (there?.features ? null : firstCame(withPlans(first, there?.planned))));
          log(`early access: the record written: ${Object.values(record.features).filter((e) => e.legends).length} out, ${Object.values(record.features).filter((e) => !e.legends).length} not released`);
        }
      }
      if (starts && copy) {
        if (changedThere(record, copy).length) await quietly('the days of the older build not taken over', async () => { record = await edit((r) => (changedThere(r, copy).length ? takeOver(r, copy) : null)); });
        const days = copyOf(record, copy.value);
        if (!same(days, plain(copy.value)) || !same(days, written(record, copy.value))) await quietly('the copy not written', writeCopy);
      }
      cache = record;
      readAt = now();
    } catch (err) {
      log(`early access: the days not read (${err.message}): ${cache ? 'the last ones hold' : 'only what was out before counts as released'}`);
      readAt = now() - FRESH + RETRY;
      if (fresh === 'must') throw fail(503, 'the store did not answer');
    }
    return cache;
  }

  // One feature as it stands: legends, everyone (days or null), state 'hidden', 'legends' or 'open'. here: on this site; false: on the main one.
  // t: the moment it is asked for.
  function stand(f, at, here = true, t = now()) {
    const e = at.features[f.key] ?? {}, day = e.everyone, legends = validDay(e.legends) ? e.legends : null, older = e.older ?? null;
    let everyone = f.legends ? null : f.everyone ? legends : validDay(day) ? day : NO_DAY;
    if (!starts && here) return { legends, everyone, state: f.everyone ? 'open' : f.legends || isEarly(everyone, t) ? 'legends' : 'open', older };   // the preview
    if (legends && everyone && everyone < legends) everyone = legends;
    const state = !legends || isEarly(legends, t) ? 'hidden' : f.legends || isEarly(everyone, t) ? 'legends' : 'open';
    return { legends, everyone, state, older };
  }
  // Without any answer of the store.
  const unread = (f) => ({ legends: null, everyone: null, state: starts && !wasOut.has(f.key) ? 'hidden' : f.legends ? 'legends' : 'open' });
  const all = (at, t) => features.map((f) => [f, at ? stand(f, at, true, t) : unread(f)]);
  const map = (list, value) => Object.fromEntries(list.map(([f, s]) => [f.key, value(s)]));

  const dayOf = (s) => (s.state === 'hidden' || s.everyone === NO_DAY ? null : s.everyone);
  const openedOf = (list, from) => map(list.filter(([f, s]) => !oneDay(f) && s.state === 'open' && s.everyone >= from), (s) => s.everyone);
  const openDays = (at) => map(all(at).filter(([f, s]) => !oneDay(f) && (s.everyone || s.state === 'hidden')), dayOf);

  // What this player has (What's new, whatsnew.js), each with the moments it opened: { <key>: { legends, everyone } }, everyone only when it is
  // open to every player. A feature that needs another (features.js) is there once both are, from the later of the two. A moment is missing
  // on the preview alone, for what the main site has not released.
  function since(list, at, t, legend) {
    const states = new Map(list.map(([f, s]) => [f.key, { f, s }])), seen = new Map();
    const moment = (f, s, who) => { const day = f.everyone ? s.legends : s[who]; return at.came?.[f.key]?.[f.everyone ? 'legends' : who] ?? (day && day !== NO_DAY && !isEarly(day, t) ? day : null); };
    const both = (a, b) => (a && b ? (a > b ? a : b) : null);
    const of = (key) => {
      if (seen.has(key)) return seen.get(key);
      const { f, s } = states.get(key);
      let is = { early: s.state !== 'hidden', open: s.state === 'open', legends: moment(f, s, 'legends'), everyone: s.state === 'open' ? moment(f, s, 'everyone') : null };
      seen.set(key, is);
      for (const n of needsOf(f).filter((k) => states.has(k)).map(of)) is = { early: is.early && n.early, open: is.open && n.open, legends: both(is.legends, n.legends), everyone: both(is.everyone, n.everyone) };
      seen.set(key, is);
      return is;
    };
    return Object.fromEntries(list.map(([f]) => [f.key, of(f.key)]).filter(([, is]) => (legend ? is.early : is.open)).map(([k, { legends, everyone }]) => [k, dropNull({ legends, everyone })]));
  }

  // On a pretend day only what the main site has by then, not what the preview shows without a day.
  const dated = (mine) => Object.fromEntries(Object.entries(mine).filter(([, s]) => s.legends || s.everyone));

  // What the admin page shows of a feature. everyone: null is no day yet.
  const shown = ([f, s]) => ({ key: f.key, name: f.name, ...(f.line ?? f.about ? { line: f.line ?? f.about } : {}), ...(oneDay(f) ? { only: f.everyone ? 'everyone' : 'legends' } : {}),
    ...(needsOf(f).length ? { needs: needsOf(f) } : {}), state: s.state, legends: s.legends, everyone: s.everyone === NO_DAY ? null : s.everyone, ...(s.older ? { older: s.older } : {}) });

  // What the store holds after a change, read again: it may take a write whatever version was named, so another admin's or
  // server's may lie over this one.
  async function readBack(wanted) {
    let record;
    try { record = (await load(RECORD)).value; if (record && !starts) record = { features: record.features ?? record.planned }; if (!record) throw new Error('nothing there'); } catch (err) {
      readAt = -Infinity;
      throw fail(503, `written, but it could not be read back (${err.message}): look at the days again`);
    }
    if (starts) { cache = record; readAt = now(); } else readAt = -Infinity;
    const other = [...wanted.values()].filter(({ f, legends, everyone }) => (record.features[f.key]?.legends ?? null) !== legends || (!oneDay(f) && (record.features[f.key]?.everyone ?? null) !== everyone));
    if (other.length) throw fail(409, `${other.map(({ f }) => f.name).join(', ')}: something else is in the store now, for another change came at the same time: look at the days again`);
  }

  // The admin page's list: each feature as it stands on the main site, on the preview too. away: not on it yet, so nobody there has it,
  // whatever day it has (a planned one, or one saved on the preview's admin page of before).
  async function plan() {
    let at = await read('must');
    const waiting = !starts && noRecord;
    if (waiting) at = withPlans(at, plans);
    return features.map((f) => { const s = stand(f, at, false); return waiting && !wasOut.has(f.key) ? { ...shown([f, { ...s, state: 'hidden' }]), away: true } : shown([f, s]); });
  }

  let turn = Promise.resolve();            // this server's changes, one after another
  const inTurn = (fn) => { const run = turn.then(fn); turn = run.catch(() => {}); return run; };

  async function change(list) {
    if (!starts) { await read('must'); if (!noRecord) throw fail(409, THERE); }
    if (!Array.isArray(list) || !list.length || list.length > features.length) throw fail(400, 'changes: the features to change');
    const wanted = new Map();
    for (const c of list) {
      const f = features.find((x) => x.key === c?.key);
      if (!f) throw fail(404, 'no such feature');
      if (wanted.has(f.key)) throw fail(400, `${f.name}: twice in one change`);
      const { legends = null, everyone = null } = c;
      if (!isMap(c.was) || !['legends', 'everyone'].every((k) => c.was[k] === null || validDay(c.was[k]))) throw fail(400, `${f.name}: was: the days that were seen before the change are missing (an older admin page: load it again)`);
      if (legends !== null && !validDay(legends)) throw fail(400, `${f.name}: the day for Club Legends is a day YYYY-MM-DD, or null`);
      if (everyone !== null && !validDay(everyone)) throw fail(400, `${f.name}: the day for everyone is a day YYYY-MM-DD, or null`);
      if (f.legends && everyone) throw fail(400, `${f.name} is the Club Legends' for good: it has no day for everyone`);
      if (f.everyone && everyone && everyone !== legends) throw fail(400, `${f.name} opens to every player at once: it has one day`);
      if (everyone && !legends) throw fail(400, `${f.name}: a day for Club Legends first`);
      if (everyone && everyone < legends) throw fail(400, `${f.name}: everyone cannot have it before Club Legends`);
      if (!starts && wasOut.has(f.key)) throw fail(409, `${f.name} is on the main site already: change its days on the main site's admin page`);
      if (!starts && [[legends, c.was.legends], [everyone, c.was.everyone]].some(([to, from]) => to && to !== from && to < today())) throw fail(400, `${f.name}: a day that is planned is today or later`);
      wanted.set(f.key, { f, legends, everyone, was: c.was });
    }
    await read('must');                    // the record is there, and what an older build changed is in it
    // Compared in every attempt with what that attempt read, so of two changes of one feature at the same time one is refused, whole.
    await edit((there) => {
      if (!starts && there?.features) throw fail(409, THERE);
      const record = starts ? there : withPlans(cache, there?.planned);
      if (!record?.features) throw fail(503, 'the store did not answer');
      for (const { f, was } of wanted.values()) {
        const s = shown([f, stand(f, record)]);
        if (was.legends !== s.legends || was.everyone !== s.everyone) throw fail(409, `${f.name} was changed meanwhile: look at its days again`);
      }
      const days = Object.fromEntries([...wanted.values()].map(({ f, legends, everyone }) => [f.key, oneDay(f) ? { legends } : { legends, everyone }]));
      const stood = [...wanted.values()].map(({ f }) => [f, stand(f, record)]);
      if (!starts) return { planned: { ...there?.planned, ...days } };
      Object.assign(record.features, days);
      record.came = { ...record.came, ...Object.fromEntries(stood.map(([f, was]) => [f.key, cameAfter(record.came?.[f.key], was, stand(f, record))])) };
      return record;
    });
    await readBack(wanted);
    if (!starts) { log(`early access: planned for the main site: ${[...wanted.values()].map(({ f, legends, everyone }) => `${f.key} ${legends ?? 'no day'} ${everyone ?? ''}`.trim()).join('; ')}`); return plan(); }
    await quietly('the copy not written', writeCopy);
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
      return openedOf(all(await read(fresh)), addDays(today(), -days));
    },
    // The keys not released: no player has anything of them.
    async hidden(fresh = false) { return all(await read(fresh)).filter(([, s]) => s.state === 'hidden').map(([f]) => f.key); },
    // Whether an account may use a feature through a route of the server. level: levels.mjs's; admin, tester: an admin and a tester have every feature.
    async allows(key, { level = 'free', admin = false, tester = false } = {}) {
      const f = features.find((x) => x.key === key);
      if (!f) return level === 'legend';
      const { state } = all(await read(false)).find(([x]) => x === f)[1];
      return admin || tester || state === 'open' || (state === 'legends' && level === 'legend');
    },
    // /api/me's early: what this player's page draws. hidden: not released (unreleased, for an admin or a tester, who has them);
    // released: for a Club Legend, the day each came to Club Legends in the last days (What's new; not on the preview, where
    // every early feature is new); unknown: the store
    // never answered, so a page keeps what it had (early.js); since: what this player has and when it opened (above; not with unknown).
    // knows: every key this server has: a page newer than it hides what waits and is not among them (early.js withNoDays).
    // at: an admin's pretend day on the preview (cloud.mjs): the features as of that moment, with what is planned for the main site.
    async page({ level = 'free', admin = false, tester = false, at: moment = null } = {}) {
      const answer = await read(false), t = moment ?? now(), at = moment && answer && noRecord ? withPlans(answer, plans) : answer;
      const list = all(at, t), legend = level === 'legend', day = todayUTC(t), from = addDays(day, -OPENED_DAYS);
      const hidden = list.filter(([, s]) => s.state === 'hidden').map(([f]) => f.key);
      const early = map(list.filter(([f, s]) => !oneDay(f) && s.state === 'legends'), dayOf), noday = Object.keys(early).filter((k) => !early[k]), far = addDays(day, EARLY_DAYS);
      return { legend, features: Object.fromEntries(Object.entries(early).map(([k, d]) => [k, d ?? far])), ...(noday.length ? { noday } : {}), opened: openedOf(list, from), ...(admin || tester ? { hidden: [], unreleased: hidden } : { hidden }),
        knows: features.map((f) => f.key),
        ...(legend && starts ? { released: map(list.filter(([f, s]) => !oneDay(f) && s.state !== 'hidden' && s.legends >= from), (s) => s.legends) } : {}),
        ...(at ? { since: moment ? dated(since(list, at, t, legend)) : since(list, at, t, legend) } : { unknown: true }) };
    },
    // The days to come on which a feature opens to everyone, planned ones too: the preview's pretend days (cloud.mjs, for an admin).
    async days() {
      let at = await read(false);
      if (at && noRecord) at = withPlans(at, plans);
      return at ? [...new Set(features.map((f) => stand(f, at).everyone).filter((d) => d && d !== NO_DAY && isEarly(d, now())))].sort() : [];
    },
    plan,
    // [{ key, legends: day | null (not released), everyone: day | null (no day yet), was: { legends, everyone } }], one wave
    // in one change. was: the days the admin saw, always; another admin's change meanwhile is not written over.
    change: (list) => inTurn(() => change(list)),
    // The day for everyone of a released feature alone; null opens it today.
    set: (key, day, was) => inTurn(async () => {
      const f = features.find((x) => x.key === key);
      if (!f) throw fail(404, 'no such feature');
      if (oneDay(f)) throw fail(400, f.legends ? 'this feature is the Club Legends\' for good: it has no day' : 'this feature is every player\'s from the start: it has no day');
      if (day !== null && !validDay(day)) throw fail(400, 'day: a day YYYY-MM-DD, or null to open it now');
      if (!starts) throw fail(409, 'the day for everyone alone is changed on the main site\'s admin page');
      const s = stand(f, await read('must'));
      if (s.state === 'hidden') throw fail(400, `${f.name} is not released to Club Legends yet`);
      await change([{ key, legends: s.legends, everyone: day ?? today(), was }]);
      return openDays(cache);
    }),
  };
}
