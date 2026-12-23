// The year ledger on the page (yearledger.js says what it holds; web/README.md, "The year ledger"). It looks at the
// saves at the start (once the user folder is read), after the game saves and when the year card opens, and records
// each finished season the first time it sees it, with the day. Cheap: a save not changed since its last look is
// skipped; a changed one is read light (its managers and seasons, a piece at a time in a worker, openLight), and only
// a save with a season the ledger has not seen is opened whole and only those seasons are reviewed (career.js review).
// One look at a time (in turn with the Career diary's, lookqueue.js), never during a save: the page calls soon() after a
// save, which waits a while first.
//
// Where it is kept: in this browser (localStorage, as the page's other small records: it survives reloads; clearing
// the browser's data for the site starts it again from that day), and for an account with Cloud Saves in the cloud too
// (/api/yearledger, cloud.mjs: one record per account), merged both ways, per season the earliest day winning, so every
// device of the account tells the same year.
import { LightCareer } from './career.js';
import { lookQueue } from './lookqueue.js';
import { readerOf } from './savepieces.js';
import { listSaves } from './saves.js';
import { yearSummary } from './yearcard.js';
import { careersOfYear, claim, cleanLedger, dayOf, emptyLedger, fill as fillFacts, FIRST_YEAR, identityOf, isOthers, keyIn, mergeLedgers, partOf, record, sameLedger, seasonKeyOf, takeOldDays, unseen, wantsRead } from './yearledger.js';

export const LEDGER_KEY = 'cm0102-year-ledger';
const TIMEOUT_MS = 30000, AFTER_SAVE_MS = 30000, WAITS = 150;

// A year's figures, in yearSummary's shape, over the seasons first seen finished in that year (for 2026, every season
// seen before 2027).
export const summaryOf = (ledger, year) => yearSummary(careersOfYear(ledger, year));

// The only way the page sets the ledger's account (review C99): it refuses an account that is not the one signed in now
// (current()), so a call made with an account read before a long wait (the cloud's start, while saves come down)
// cannot put the ledger back on that account after a sign-out or a switch. apply(id, cloud): the ledger's setAccount.
// Returns whether it applied.
export function accountGate({ current, apply }) {
  return (id, cloud = false) => {
    id = id ?? null;
    if (id !== (current() ?? null)) return false;
    apply(id, Boolean(cloud));
    return true;
  };
}

// The managers and seasons of a save, read a piece at a time in the diary's worker (savepieces.js light): a Career with no more
// than that. Not in career.js: the build of the Angular screens follows its imports, and a worker there.
// A reader that breaks off, gives no answer in limit ms, or is of another version than the page (its answer lacks something that
// LightCareer uses) fails with { broke: true }: no word on the save.
const LIGHT = ['kinds', 'years', 'tables', 'lands', 'clubs', 'comps', 'managers'];
export async function openLight(blob, { limit = 5 * 60000, ...how } = {}) {
  const reader = readerOf(blob, how);
  let timer = null;
  try {
    const late = new Promise((_, no) => { timer = setTimeout(() => no(Object.assign(new Error('the reader gave no answer'), { broke: true })), limit); });
    const read = await Promise.race([reader.light(), late]);
    if (!LIGHT.every((k) => read?.[k])) throw Object.assign(new Error('the reader is of another version'), { broke: true });
    return new LightCareer(read);
  } finally { clearTimeout(timer); reader.end(); }
}

// The careers of a light Career (openLight): [{ id, manager, first, mark, pos, seasons }], as careersOf
// (yearcard.js) keys them.
function careersIn(career) {
  const out = [];
  for (const m of career.managers()) {
    const seasons = career.seasons(m.id);
    if (!seasons.length) continue;
    const first = seasons.at(-1);
    out.push({ id: m.id, manager: m.name, ...identityOf(career, m.id, seasons), pos: first.running ? 0 : first.pos,
      wasPos: first.wasPos ?? 0, row: first.running ? null : career.leagueRowOf?.(first) ?? null, seasons });
  }
  return out;
}

// storage: localStorage or a stand-in (it may be missing or throw: then the ledger lives in this tab only). now: the
// clock. openLight: below (a stand-in in the tests). saving(): whether the game is writing a save (breadcrumb.js
// crumbs.saving): a look waits until it is done, checking each wait() (2 s), for at most 5 minutes, then gives up
// until the next look. account: the signed-in account's id (/api/me user.id, a hash of its sub: never its email), or
// null signed out.
//
// Each account has its own ledger, here (localStorage cm0102-year-ledger:<id>) and in the cloud, and a guest (signed
// out) its own (cm0102-year-ledger). They are never merged: on a shared browser the first account to sign in may be
// someone else, and an account's ledger records the saves it sees from its first look anyway (the owner's ask of 10
// December 2026). A change of account (setAccount) starts a new epoch: whatever was on its way under the account before
// (a look, a read or a write of the cloud) is dropped when it comes back, and every request names the account the page
// means (x-cm-account), so a switch in another tab, whose cookie this tab's requests carry at once, is refused (403).
// giveWay(): lets the page draw and answer between two parts of a long fill (fillFrom).
export function createYearLedger({ FS, readBlob, dir, storage = null, log = () => {}, now = () => Date.now(), account = null,
  openLight: light = openLight, fetch = globalThis.fetch, setTimer = setTimeout, clearTimer = clearTimeout,
  saving = () => false, wait = (ms) => new Promise((r) => { setTimeout(r, ms); }), queue = lookQueue,
  giveWay = () => new Promise((r) => { setTimeout(r); }) } = {}) {
  // What is kept here, per account: { ledger, looked: { save name: "size:mtime" }, marks: { saves, cloud } } (looked and
  // marks: this device's, never sent). marks: whether this browser has, since the careers have marks (yearledger.js),
  // looked at every save once and merged once with the cloud: until then each save is read again, and a career told
  // apart from another takes the days it had in that one's entry (takeOldDays).
  const keyOf = (id) => (id ? `${LEDGER_KEY}:${id}` : LEDGER_KEY);
  const read = (key) => {
    try {
      const x = JSON.parse(storage?.getItem(key) ?? 'null');
      if (x) return { key, ledger: cleanLedger(x.ledger), looked: x.marks?.saves && x.looked && typeof x.looked === 'object' ? x.looked : {}, marks: { saves: x.marks?.saves === true, cloud: x.marks?.cloud === true } };
    } catch { /* none, or not a ledger: from today */ }
    return { key, ledger: emptyLedger(), looked: {}, marks: { saves: false, cloud: false } };
  };
  account = account || null;
  let kept = read(keyOf(account)), epoch = 0, chain = Promise.resolve(), cloudOn = false, cloudBehind = false, timer = null;
  const keep = (k = kept) => { try { storage?.setItem(k.key, JSON.stringify({ ledger: k.ledger, looked: k.looked, marks: k.marks })); } catch { /* not kept: this tab only */ } };

  // The day of what a look finds new in a save: the day the save was last written, when that is before the look (a save of
  // December looked at in January is December's). A date from before the ledger's first year is no real one.
  const seenDay = (mtime, day) => { const d = mtime >= Date.UTC(FIRST_YEAR) && mtime < now() ? dayOf(mtime) : day; return d < day ? d : day; };

  // One look at the saves. Returns the number of seasons recorded.
  async function look() {
    const fs = typeof FS === 'function' ? FS() : FS;
    if (!fs) return 0;
    const k = kept, day = dayOf(now());        // the account's record when the look began: it writes only there
    let added = 0, all = true;
    const names = new Set();
    for (const f of listSaves(fs).saves) {
      names.add(f.name);
      const sig = `${f.size}:${+f.mtime}`;
      if (k.looked[f.name] === sig) continue;
      let blob;
      try { blob = await readBlob(fs, `${dir}/${f.name}`); }
      catch (err) { log(`page: year ledger: ${f.name} not read: ${err?.message}`); all = false; continue; }   // tried again next time
      try {
        const careers = careersIn(await light(blob));
        const { finished, runs } = unseen(k.ledger, careers);
        // Light only (review C96): the season's day and what the light read has; its whole facts come with fill.
        const seasons = finished.map((s) => ({ career: s.career, key: s.key, facts: s.season, partial: true }));
        added += record(k.ledger, { seasons, runs }, seenDay(+f.mtime, day));
        if (claim(k.ledger, careers)) cloudBehind = true;          // (o on the new seasons too)
      } catch (err) {
        log(`page: year ledger: ${f.name}: no career read: ${err?.message}`);
        if (err?.broke) { all = false; continue; }     // the reader, not the save: tried again next time
      }                                                // no saved game of a career: not again
      k.looked[f.name] = sig;
    }
    for (const n of Object.keys(k.looked)) if (!names.has(n)) delete k.looked[n];
    if (!k.marks.saves) takeOldDays(k.ledger);
    if (all) k.marks.saves = true;
    keep(k);
    if (added) log(`page: year ledger: ${added} season(s) recorded`);
    return added;
  }

  // The cloud's ledger merged with this one, both ways; a 409 (another device wrote meanwhile) reads and merges again.
  // Each step checks that the account is still the one it began with (epoch), and the cloud's answer names it too.
  async function syncCloud() {
    const mine = epoch, k = kept, id = account;
    const gone = () => mine !== epoch || !cloudOn;
    for (let round = 0; round < 3; round++) {
      if (gone()) return;
      const r = await fetch('/api/yearledger', { cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS), headers: { 'x-cm-account': id } });
      if (gone()) { log('page: year ledger: the account changed: its cloud answer dropped'); return; }
      if (r.status === 401 || r.status === 403) { cloudOn = false; return; }
      if (!r.ok) throw new Error(`the cloud's year ledger: HTTP ${r.status}`);
      const there = await r.json();
      if (gone()) return;
      if (there.account !== id) { log('page: year ledger: the cloud answered for another account: nothing merged'); return; }
      let theirs;
      try { theirs = cleanLedger(there.ledger ?? emptyLedger()); } catch { theirs = emptyLedger(); }
      const merged = mergeLedgers(theirs, k.ledger), first = !k.marks.cloud;
      if (first) { takeOldDays(merged); k.marks.cloud = true; }
      if (first || !sameLedger(merged, k.ledger)) { k.ledger = merged; keep(k); }
      if (!sameLedger(merged, theirs)) {
        const put = await fetch('/api/yearledger', { method: 'PUT', body: JSON.stringify({ ledger: merged }), signal: AbortSignal.timeout(TIMEOUT_MS),
          headers: { 'content-type': 'application/json', 'x-cm': '1', 'x-base-etag': there.etag ?? 'none', 'x-cm-account': id } });
        if (gone()) return;
        if (put.status === 409) continue;
        if (put.status === 401 || put.status === 403) { cloudOn = false; return; }
        if (!put.ok) throw new Error(`year ledger up: HTTP ${put.status}`);
      }
      cloudBehind = false;
      return;
    }
    throw new Error('year ledger: other devices kept writing; the next look tries again');
  }

  // One round (a look, then the cloud when it is on and anything changed), after the ones before it; never throws.
  async function notSaving() {
    for (let i = 0; i < WAITS; i++) { if (!saving()) return true; await wait(2000); }
    return !saving();
  }
  function run({ cloud = false } = {}) {
    chain = chain.then(async () => {
      let mine = epoch;
      const added = await queue.run(async () => {
        if (!(await notSaving())) return null;
        mine = epoch;
        return look();
      }).catch((e) => { log(`page: year ledger: ${e?.message ?? e}`); return 0; });
      if (added === null) { log('page: year ledger: the game kept saving; the next look tries again'); return; }
      if (mine === epoch && cloudOn && (cloud || added || cloudBehind)) {
        await syncCloud().catch((e) => { cloudBehind = true; log(`page: year ledger: cloud: ${e?.message ?? e}`); });
      }
    });
    return chain;
  }

  // A change of the ledger by the page's own reading, after the looks before it; kept, and to the cloud when on. fn(k,
  // gone) changes k, the account's record when it began, and returns the number changed; gone(): the account is another now.
  function change(fn) {
    chain = chain.then(async () => {
      let n = 0;
      const mine = epoch, k = kept;
      try { n = await fn(k, () => mine !== epoch); } catch (e) { log(`page: year ledger: fill: ${e?.message ?? e}`); }
      if (!n) return;
      keep(k);
      log(`page: year ledger: the facts of ${n} season(s) filled`);
      if (mine === epoch && cloudOn) await syncCloud().catch((e) => { cloudBehind = true; log(`page: year ledger: cloud: ${e?.message ?? e}`); });
    });
    return chain;
  }

  return {
    refresh: () => run(),
    // After a save: a look a while later (the game has finished writing, and the save's own sync goes first).
    // A debounce (review C97): each save moves it, so it comes 30 s after the last.
    soon() { if (timer) clearTimer(timer); timer = setTimer(() => { timer = null; run(); }, AFTER_SAVE_MS); },
    // The whole facts of the seasons a player's own open read (review C96): the year card's careers (careersOf), and
    // a Season review's career (fillFrom: only its seasons without them reviewed). After the looks before it.
    fill: (careers) => change((k) => fillFacts(k.ledger, careers, dayOf(now()))),
    // A career of many seasons on a big save takes seconds: the players of all its seasons are read in one pass, in
    // slices, then one season at a time, giving way to the page between them. A change of account stops it; the seasons
    // done stay in the ledger they were read for.
    fillFrom: (career) => change(async (k, gone) => {
      const want = careersIn(career).flatMap((c) => c.seasons.filter((x) => !x.running)
        .filter((x) => { const key = keyIn(k.ledger, c), sk = seasonKeyOf(x); return wantsRead(k.ledger.careers[key]?.s?.[sk], career.gamesOf?.(x), partOf(x)) || isOthers(k.ledger, key, sk); })
        .map((x) => ({ c, x })));
      const read = [];
      if (want.length) try { await career.readPeople?.(want.map(({ x }) => [x.club, x.year]), giveWay); } catch { /* each review reads its own */ }
      for (const { c, x } of want) {
        if (gone()) break;
        try {
          const r = career.review(c.id, x.year, x.club, x.half, x.n ?? 1), was = read.find((y) => y.id === c.id);
          if (was) was.seasons.push(r); else read.push({ ...c, seasons: [r] });
        } catch { /* no facts: it stays light */ }
        await giveWay();
      }
      return fillFacts(k.ledger, read, dayOf(now()));         // together: a cup can move from one season to another
    }),
    // The account signed in (its id, or null signed out), and whether it has Cloud Saves: another account than before
    // takes its own ledger and drops what was on its way; with Cloud Saves, the ledger syncs now.
    setAccount(id, { cloud = false } = {}) {
      id = id || null;
      if (id !== account) {
        epoch++;
        account = id;
        kept = read(keyOf(id));
        cloudBehind = false;
        if (timer) { clearTimer(timer); timer = null; }
      }
      cloudOn = Boolean(cloud && id);
      if (cloudOn) { cloudBehind = true; return run({ cloud: true }); }
      return chain;
    },
    // The same account, with Cloud Saves on or off.
    setCloud(on) { return this.setAccount(account, { cloud: on }); },
    // A year's figures (yearSummary's shape) over the seasons first seen in that year.
    summaryFor: (year) => summaryOf(kept.ledger, year),
    get ledger() { return kept.ledger; },
    get idle() { return chain; },
  };
}
