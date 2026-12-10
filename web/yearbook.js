// The year ledger on the page (yearledger.js says what it holds; web/README.md, "The year ledger"). It looks at the
// saves at the start (once the user folder is read), after the game saves and when the year card opens, and records
// each finished season the first time it sees it, with the day. Cheap: a save not changed since its last look is
// skipped; a changed one is read light (its managers and seasons, a few MB, as the Saved games row reads it), and only
// a save with a season the ledger has not seen is opened whole and only those seasons are reviewed (career.js review).
// One look at a time, never during a save: the page calls soon() after a save, which waits a while first.
//
// Where it is kept: in this browser (localStorage, as the page's other small records: it survives reloads; clearing
// the browser's data for the site starts it again from that day), and for an account with Cloud Saves in the cloud too
// (/api/yearledger, cloud.mjs: one record per account), merged both ways, per season the earliest day winning, so every
// device of the account tells the same year.
import { openSeasons } from './career.js';
import { listSaves } from './saves.js';
import { yearSummary } from './yearcard.js';
import { careerKey, careersOfYear, cleanLedger, dayOf, emptyLedger, fill as fillFacts, mergeLedgers, record, sameLedger, seasonKey, unseen } from './yearledger.js';

export const LEDGER_KEY = 'cm0102-year-ledger';
const TIMEOUT_MS = 30000, AFTER_SAVE_MS = 30000, WAITS = 150;

// A year's figures, in yearSummary's shape, over the seasons first seen finished in that year (for 2026, every season
// seen before 2027).
export const summaryOf = (ledger, year) => yearSummary(careersOfYear(ledger, year));

// The careers of a light Career (career.js openSeasons): [{ id, manager, first, seasons }], as careersOf (yearcard.js)
// keys them.
function careersIn(career) {
  const out = [];
  for (const m of career.managers()) {
    const seasons = career.seasons(m.id);
    if (!seasons.length) continue;
    const first = seasons.at(-1);
    out.push({ id: m.id, manager: m.name, first: `${first.year}/${first.clubName}`, seasons });
  }
  return out;
}

// storage: localStorage or a stand-in (it may be missing or throw: then the ledger lives in this tab only). now: the
// clock. openLight: career.js's (a stand-in in the tests). saving(): whether the game is writing a save (breadcrumb.js
// crumbs.saving): a look waits until it is done, checking each wait() (2 s), for at most 5 minutes, then gives up
// until the next look.
export function createYearLedger({ FS, readBlob, dir, storage = null, log = () => {}, now = () => Date.now(),
  openLight = openSeasons, fetch = globalThis.fetch, setTimer = setTimeout, clearTimer = clearTimeout,
  saving = () => false, wait = (ms) => new Promise((r) => { setTimeout(r, ms); }) } = {}) {
  // What is kept here: { ledger, looked: { save name: "size:mtime" } } (looked: this device's, never sent).
  const read = () => {
    try {
      const x = JSON.parse(storage?.getItem(LEDGER_KEY) ?? 'null');
      if (x) return { ledger: cleanLedger(x.ledger), looked: x.looked && typeof x.looked === 'object' ? x.looked : {} };
    } catch { /* none, or not a ledger: from today */ }
    return { ledger: emptyLedger(), looked: {} };
  };
  let kept = read(), chain = Promise.resolve(), cloudOn = false, cloudBehind = false, timer = null;
  const keep = () => { try { storage?.setItem(LEDGER_KEY, JSON.stringify(kept)); } catch { /* not kept: this tab only */ } };

  // One look at the saves. Returns the number of seasons recorded.
  async function look() {
    const fs = typeof FS === 'function' ? FS() : FS;
    if (!fs) return 0;
    const day = dayOf(now());
    let added = 0;
    const names = new Set();
    for (const f of listSaves(fs).saves) {
      names.add(f.name);
      const sig = `${f.size}:${+f.mtime}`;
      if (kept.looked[f.name] === sig) continue;
      let blob;
      try { blob = await readBlob(fs, `${dir}/${f.name}`); }
      catch (err) { log(`page: year ledger: ${f.name} not read: ${err?.message}`); continue; }   // tried again next time
      try {
        const careers = careersIn(await openLight(blob));
        const { finished, runs } = unseen(kept.ledger, careers);
        // Light only (review C96): the season's day and what the light read has; its whole facts come with fill.
        const seasons = finished.map((s) => ({ career: s.career, key: s.key, facts: s.season, partial: true }));
        added += record(kept.ledger, { seasons, runs }, day);
      } catch (err) { log(`page: year ledger: ${f.name}: no career read: ${err?.message}`); }   // no saved game of a career: not again
      kept.looked[f.name] = sig;
    }
    for (const n of Object.keys(kept.looked)) if (!names.has(n)) delete kept.looked[n];
    keep();
    if (added) log(`page: year ledger: ${added} season(s) recorded`);
    return added;
  }

  // The cloud's ledger merged with this one, both ways; a 409 (another device wrote meanwhile) reads and merges again.
  async function syncCloud() {
    for (let round = 0; round < 3; round++) {
      const r = await fetch('/api/yearledger', { cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (r.status === 401 || r.status === 403) { cloudOn = false; return; }
      if (!r.ok) throw new Error(`the cloud's year ledger: HTTP ${r.status}`);
      const there = await r.json();
      let theirs;
      try { theirs = cleanLedger(there.ledger ?? emptyLedger()); } catch { theirs = emptyLedger(); }
      const merged = mergeLedgers(theirs, kept.ledger);
      if (!sameLedger(merged, kept.ledger)) { kept.ledger = merged; keep(); }
      if (!sameLedger(merged, theirs)) {
        const put = await fetch('/api/yearledger', { method: 'PUT', body: JSON.stringify({ ledger: merged }), signal: AbortSignal.timeout(TIMEOUT_MS),
          headers: { 'content-type': 'application/json', 'x-cm': '1', 'x-base-etag': there.etag ?? 'none' } });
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
      if (!(await notSaving())) { log('page: year ledger: the game kept saving; the next look tries again'); return; }
      const added = await look().catch((e) => { log(`page: year ledger: ${e?.message ?? e}`); return 0; });
      if (cloudOn && (cloud || added || cloudBehind)) {
        await syncCloud().catch((e) => { cloudBehind = true; log(`page: year ledger: cloud: ${e?.message ?? e}`); });
      }
    });
    return chain;
  }

  // A change of the ledger by the page's own reading, after the looks before it; kept, and to the cloud when on.
  function change(fn) {
    chain = chain.then(async () => {
      let n = 0;
      try { n = fn(); } catch (e) { log(`page: year ledger: fill: ${e?.message ?? e}`); }
      if (!n) return;
      keep();
      log(`page: year ledger: the facts of ${n} season(s) filled`);
      if (cloudOn) await syncCloud().catch((e) => { cloudBehind = true; log(`page: year ledger: cloud: ${e?.message ?? e}`); });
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
    fill: (careers) => change(() => fillFacts(kept.ledger, careers, dayOf(now()))),
    fillFrom: (career) => change(() => {
      const want = careersIn(career).map((c) => ({ manager: c.manager, first: c.first, seasons: c.seasons.filter((x) => !x.running)
        .filter((x) => { const e = kept.ledger.careers[careerKey(c.manager, c.first)]?.s?.[seasonKey(x.year, x.clubName)]; return !e || e.p === 1; })
        .map((x) => { try { return career.review(c.id, x.year); } catch { return null; } }).filter(Boolean) }));
      return fillFacts(kept.ledger, want, dayOf(now()));
    }),
    // The account has Cloud Saves (true) or not (false: signed out, or none): with them, the ledger syncs now.
    setCloud(on) { cloudOn = Boolean(on); if (cloudOn) { cloudBehind = true; return run({ cloud: true }); } return chain; },
    // A year's figures (yearSummary's shape) over the seasons first seen in that year.
    summaryFor: (year) => summaryOf(kept.ledger, year),
    get ledger() { return kept.ledger; },
    get idle() { return chain; },
  };
}
