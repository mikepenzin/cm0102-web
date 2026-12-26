// The Career diary on the page (docs/superpowers/specs/2026-12-22-career-diary-design.md; diary.js is the record,
// savepieces.js the reader, diarystore.js where it is kept here, careers.mjs the account's side). It looks at the saves a
// while after the start and after each save, keeps what it finds in this browser, and with Cloud Saves merges it with the
// account's copy, one small file a career. The screens (section 9, "The interface") ask it for facts and keys, never for
// a sentence.
//
// Rules that hold everywhere below:
// - One way to change a career (C233): change(), a transaction that reads what is kept, changes it and writes it. rev
//   goes up with each change of facts; sent is the rev the account has. What is above sent still goes up.
// - Whose it is: every read and write names who (an account's id, or guest). A change of account starts a new epoch, and
//   what was on its way under the one before is dropped when it comes back.
// - A save is read beside the game only in small parts, from the browser's stored copy, in turn with the year ledger's
//   looks, and never while the game saves (C229). A read that never answers is ended, so the ledger's turn comes.
// - A career of a newer page is kept as it came (newer), beside what this page knows (rec), and is never sent (C246).
import { addLook, addPeople, bringBack, careerId, careerView, cleanCareer, cleanNote, findCareer, isNewer, isRemoved, keyOf, MAX_CAREERS,
  mergeCareers, nameOf, pathTo, removeCareer, sameCareer, sameFacts, setNote, settled, settleNote, VERSION, versionsOf } from './diary.js';
import { createDiaryStore } from './diarystore.js';
import { lookQueue } from './lookqueue.js';
import { listSaves, readSave as readBlobOf, storedBlob as storedBlobOf } from './saves.js';
import { readerOf } from './savepieces.js';
import { SEASON_DAY, seasonName } from './seasonrules.js';

// Whether an iPhone or iPad reads the matches and cups by itself too. Only when a measurement on a real one says so
// (docs/research/): a full-size save, the game running, the memory of the whole tab.
const PHONE_READS_RESULTS = false;
export const LOOK_AFTER_MS = 45000;       // after the start and after a save
const BETWEEN_MS = 5000;                  // between two saves
const SEASONS_AT_ONCE = 10;               // of a career's players: the memory is the same for one or ten (docs/research/)
const KEEP_LIMIT_MS = 20000;              // how long Delete of a save waits for its career to be read
const DRAFT_LENGTH = 20000;               // of a note being written; the box takes no more (note.ts)
const ASK_SAVING_MS = 250, WAITS = 150, READ_LIMIT_MS = 5 * 60000, SEND_AFTER_MS = 3000, TIMEOUT_MS = 30000, GETS = 6;

const dayOf = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const no = (why, more = {}) => Object.assign(new Error(`career diary: ${why}`), { why, ...more });
const isFull = (e) => e?.name === 'QuotaExceededError';         // the browser has no room left for this site
const sigOf = (f) => `${f.size}:${+f.mtime}`;

// ---- What is kept of a career: { rec, etag, rev, sent, newer } ----

// As this page can use it: a record of a newer page apart (newer); one kept so by an older page than this, joined again.
function usable(e) {
  if (!e) return null;
  let x = e;
  if (x.rec && isNewer(x.rec)) x = { ...x, newer: x.newer ?? x.rec, rec: null };
  if (x.newer && !(x.newer.v > VERSION)) {
    const theirs = cleanCareer(x.newer), { newer, ...rest } = x;
    x = { ...rest, rec: x.rec ? mergeCareers(x.rec, theirs) : theirs, rev: Math.max(x.rev, x.sent) + 1 };
  }
  return x;
}
const shown = (e) => (e.newer ? cleanCareer(e.newer) : e.rec);
const waiting = (e) => Boolean(e.rec) && !e.newer && e.rev > e.sent;
// The entry with the record changed on this device: something to send, unless only file times differ.
const changed = (e, rec) => ({ etag: null, sent: 0, ...e, rec, rev: (e?.rev ?? 0) + (e?.rec && sameFacts(e.rec, rec) ? 0 : 1) });

// FS: the user folder, or a function that gives it (null before the game's files are there); dir: the saves' folder.
// saving(): whether the game writes a save (breadcrumb.js). phone(): an iPhone or iPad; running(): whether the game runs.
// allowed(): whether this player has the diary; while not, nothing is looked at, asked or written. now, wait, the timers,
// store, openReader, readBlob and storedBlob: the tests' stand-ins.
export function createDiary({ FS, dir, log = () => {}, saving = () => false, phone = () => false, running = () => false, allowed = () => true,
  now = () => Date.now(), wait = (ms) => new Promise((r) => { setTimeout(r, ms); }), setTimer = setTimeout, clearTimer = clearTimeout,
  every = setInterval, stopEvery = clearInterval, fetch = globalThis.fetch.bind(globalThis), queue = lookQueue, store = createDiaryStore({ log }), openReader = readerOf,
  readBlob = readBlobOf, storedBlob = storedBlobOf, channel = null, view: viewCareer = careerView } = {}) {
  let account, who = null, epoch = 0, entries = new Map(), looked = {}, drafts = new Map();
  let cloudOn = false, cloud = 'off', since = null, stuck = null, tooBig = false, reading = null, errors = [], timer = null, sendTimer = null;
  let known = () => {}, loaded = new Promise((r) => { known = r; }), looking = Promise.resolve(), syncing = null, syncAgain = false;
  const ears = new Set(), views = new WeakMap(), tried = new Set(), reads = new Map(), notWritten = new Map();
  const lost = new Map();                                        // a draft whose last write failed: 'full' (no room left) or 'failed'
  const bringing = new Map();                                    // a career being brought back, until its first season is there: its saves
  let run = null;                                                // the looks under way: { done, of }
  const missed = new Map();                                      // a save whose look failed for now: it counts as looked at until it changes
  const emit = () => { for (const fn of [...ears]) { try { fn(); } catch (e) { log(`page: career diary: a screen: ${e?.message ?? e}`); } } };
  const fs = () => (typeof FS === 'function' ? FS() : FS);
  const files = () => { const f = fs(); return f ? listSaves(f).saves : []; };
  const saves = () => looked.saves ?? {};
  const known2 = () => [...entries.values()].map(shown);

  // ---- Keeping ----

  function take(id, out) {
    if (!out) return;
    if (out.entry) entries.set(id, usable(out.entry));
    if (out.looked) looked = out.looked;
    if (out.dropDrafts) for (const k of [...drafts.keys()]) if (k.startsWith(`${id}/`)) drafts.delete(k);
  }
  // One change, in one transaction: fn({ entry, looked }) gives what to write (diarystore.js), or null.
  async function change(id, fn) {
    const mine = epoch, w = who;
    const out = await store.change(w, id, ({ entry, looked: l }) => fn({ entry: usable(entry), looked: l ?? {} }));
    if (mine === epoch && out) {
      take(id, out);
      if (out.entry || out.looked) { emit(); channel?.postMessage?.(w); }
      if (id && cloudOn && waiting(entries.get(id) ?? { rev: 0, sent: 0 })) sendSoon();
    }
    return out;
  }
  // The marks of the saves without those that hold this career: they are read again.
  const unmarked = (l, id) => ({ ...l, saves: Object.fromEntries(Object.entries(l.saves ?? {}).filter(([, m]) => !m.careers.some((c) => c.id === id))) });
  async function load(mine) {
    const l = await store.load(who);
    if (mine !== epoch) return;
    entries = new Map();
    for (const [id, e] of l.careers) { try { entries.set(id, usable(e)); } catch (err) { log(`page: career diary: one not read: ${err?.message}`); } }
    looked = l.looked ?? {};
    drafts = l.drafts;
  }
  // The account is the one this diary was kept for, or it was deleted and made anew: then what is here is of the one
  // before, and goes (C238, C245). The first since ever seen is taken as the account's.
  async function sameAccount(s, mine) {
    if (!s || !account || !allowed()) return true;
    if (!looked.since) { await change(null, ({ looked: l }) => (l.since ? null : { looked: { ...l, since: s } })); return true; }
    if (looked.since === s) return true;
    await store.clear(who);
    if (mine !== epoch) return false;
    entries = new Map(); looked = {}; drafts = new Map(); tried.clear();
    await change(null, () => ({ looked: { since: s } }));
    log('page: career diary: the account was made anew: what was kept of the one before is gone');
    soon();
    return false;
  }

  // ---- Reading a save ----

  async function notSaving() {
    for (let i = 0; i < WAITS; i++) { if (!saving()) return true; await wait(2000); }
    return !saving();
  }
  // fn(reader) over a save, ended at once when the game begins to save, the account changes or the player stops it.
  async function read(blob, mine, signal, fn) {
    const r = openReader(blob), began = now();
    let late = false;
    const watch = every(() => { late = now() - began > READ_LIMIT_MS; if (late || saving() || mine !== epoch || signal?.aborted) r.end(); }, ASK_SAVING_MS);
    try { return await fn(r); } catch (e) { throw late ? new Error('the read took too long') : e; } finally { stopEvery(watch); r.end(); }
  }
  // The save as a Blob of the browser's stored copy, and its mark; null: it waits (an iPhone's save that is in memory
  // only), or it changed meanwhile.
  async function open(name) {
    const f = files().find((x) => x.name === name);
    if (!f) return null;
    const blob = await storedBlob(fs(), f.path) ?? (phone() ? null : await readBlob(fs(), f.path));
    const same = files().find((x) => x.name === name);
    return blob && same && sigOf(same) === sigOf(f) ? { blob, sig: sigOf(f), at: +f.mtime } : null;
  }
  // What the diary has already, for the reader: 1 a season, 2 one with its results, 3 one of a removed career.
  function haves() {
    const out = {};
    for (const rec of known2()) {
      if (isRemoved(rec)) for (const k of rec.keys) out[`${rec.place}|${k}`] = 3;
      else for (const [k, s] of Object.entries(rec.s)) out[`${rec.place}|${k}`] = s.res ? 2 : 1;
    }
    return out;
  }
  // A place of a read save into its career: { id, tip }, or { full } when there is no room for it, or null.
  async function keepPlace(p, at) {
    for (const s of p.seasons) if (!s.whole && settled(s, p.g)) log(`page: career diary: a season kept with a gap in its table (league ${s.comp[0]}, ${s.y})`);
    if (!p.seasons.length) return null;
    const fresh = careerId(p.place, p.seasons[0].mark), keys = p.seasons.map((s) => keyOf(s.y, s.mark));
    for (const id of new Set([findCareer(known2(), p)?.id ?? fresh, fresh])) {
      let rec = null, full = null;
      await change(id, ({ entry }) => {
        rec = null;
        if (!entry && id !== fresh) return null;                 // another tab dropped it: the career's own id
        if (entry && isRemoved(shown(entry))) { rec = shown(entry); return null; }
        if (!entry && known2().filter((r) => !isRemoved(r)).length >= MAX_CAREERS) { full = 'careers'; return null; }
        const next = addLook(entry?.rec ?? null, p, { at, day: dayOf(now()) });
        if (next.full) full = 'career';
        rec = next.rec;
        return rec && !(entry?.rec && sameCareer(entry.rec, rec)) ? { entry: changed(entry, rec) } : null;
      });
      if (rec) return { id, tip: isRemoved(rec) ? null : keys.filter((k) => rec.s[k]).at(-1) ?? null, full };
      if (full) return { full };
    }
    return null;
  }

  // One save looked at: 'done', 'waits' (at the next look again) or 'stopped' (the game saves).
  const lookAt = (name, mine) => queue.run(async () => {
    if (!(await notSaving())) return 'stopped';
    if (mine !== epoch || !allowed()) return 'waits';
    let o, r;
    try { o = await open(name); } catch (e) { log(`page: career diary: a save not read: ${e?.message}`); return 'waits'; }
    if (!o) return 'waits';
    const mark = (m) => change(null, ({ looked: l }) => ({ looked: { ...l, saves: { ...l.saves, [name]: { sig: o.sig, ...m } } } }));
    try { r = await read(o.blob, mine, null, (rd) => rd.look({ results: !phone() || PHONE_READS_RESULTS, known: haves() })); } catch (e) {
      if (e.stopped) return 'stopped';
      if (mine !== epoch) return 'waits';
      log(`page: career diary: a save not read: ${e?.message}`);
      errors = [...errors.filter((x) => x.save !== name), { save: name, why: 'unreadable' }];
      // What the reader says of the file itself (key) stays so; a read of the storage that failed can go well next time.
      if (!e?.key) { emit(); return 'waits'; }
      await mark({ careers: [], bad: 1 });
      return 'done';
    }
    if (mine !== epoch) return 'waits';
    errors = errors.filter((x) => x.save !== name);
    for (const x of r.odd ?? []) log(`page: career diary: a trophy of no season (competition ${x.comp}, ${x.year})`);
    const found = [], waits = [];
    for (const p of r.places) {
      const c = await keepPlace(p, o.at), from = p.seasons.findIndex((s) => !settled(s, p.g));
      if (c) found.push(c);
      if (from >= 0) waits.push(...p.seasons.slice(from).map((s) => ({ id: c?.id ?? null, y: s.y, name: nameOf({ ...s, h: s.half, u: s.open }), of: finishOf(p.place, p.name, s), rk: s.over && s.res ? [s.rk] : [] })));
      if (mine !== epoch) return 'waits';
    }
    const full = found.find((c) => c.full)?.full;
    await mark({ g: r.g, careers: found.filter((c) => c.id).map((c) => ({ id: c.id, tip: c.tip })), ...(full ? { full } : {}), ...(waits.length ? { waits } : {}) });
    return 'done';
  });

  const unread = (only = null) => files().filter((f) => saves()[f.name]?.sig !== sigOf(f) && (!only || only.includes(f.name)));
  // How far the looks are, also before the first of them: while this is not null, "no careers" is not known yet.
  function lookingNow() {
    if (run) return { ...run };
    const of = account !== undefined && allowed() ? unread().filter((f) => missed.get(f.name) !== sigOf(f)).length : 0;
    return of ? { done: 0, of } : null;
  }

  // The saves that changed since their last look, the newest first. only: these names.
  async function look(only = null) {
    await loaded;
    const mine = epoch;
    if (!allowed() || !fs()) return;
    const names = new Set(files().map((f) => f.name));
    if (Object.keys(saves()).some((n) => !names.has(n))) await change(null, ({ looked: l }) => ({ looked: { ...l, saves: Object.fromEntries(Object.entries(l.saves ?? {}).filter(([n]) => names.has(n))) } }));
    const todo = unread(only);
    if (todo.length) { run = { done: 0, of: todo.length }; emit(); }
    try {
      for (const f of todo) {
        if (mine !== epoch) break;
        if (run.done) await wait(BETWEEN_MS);
        const got = await lookAt(f.name, mine);
        if (mine !== epoch) break;
        if (got === 'stopped') { soon(); return; }
        if (got === 'waits') missed.set(f.name, sigOf(f)); else missed.delete(f.name);
        if (++run.done < run.of) emit();
      }
    } finally { if (run) { run = null; emit(); } }
    if (mine === epoch && cloudOn && (cloud === 'behind' || [...entries.values()].some(waiting))) await sync();
  }
  function looks(only) {
    looking = looking.then(() => look(only)).catch((e) => log(`page: career diary: ${e?.message ?? e}`));
    return looking;
  }
  // A look a while later: each save moves it.
  function soon() {
    if (timer) clearTimer(timer);
    timer = setTimer(() => { timer = null; looks(); }, LOOK_AFTER_MS);
  }

  // ---- The players of a career ----

  // The saves here that hold a career, the newest first: [{ name, tip, g, path }].
  function savesOf(id, rec) {
    return files().map((f) => ({ f, m: saves()[f.name] })).filter(({ m }) => m).flatMap(({ f, m }) => m.careers.filter((c) => c.id === id)
      .map((c) => ({ name: f.name, tip: c.tip, g: m.g ?? 0, sig: sigOf(f), path: rec && c.tip && !isRemoved(rec) ? pathTo(rec, c.tip) : [] })));
  }
  // What a read can still find: [{ save, keys, results }], the save nearest to the version shown first.
  function toRead(id, tip) {
    const e = entries.get(id);
    if (!e?.rec || e.newer || isRemoved(e.rec)) return [];
    const view = careerView(e.rec, tip), path = pathTo(e.rec, view.tip), out = [];
    const near = savesOf(id, e.rec).map((s) => ({ ...s, near: s.path.filter((k) => path.includes(k)).length })).sort((a, b) => b.near - a.near);
    const left = new Map(view.wants.map((w) => [w.key, w]));
    for (const s of near) {
      const list = [...left.values()].filter((w) => s.path.includes(w.key) && !tried.has(`${s.name}|${s.sig}|${w.key}`)
        && (w.results || (w.people && !(w.read && w.read >= s.g)))).sort((a, b) => b.year - a.year);
      if (list.length) out.push({ save: s.name, sig: s.sig, keys: list.map((w) => w.key), results: list.some((w) => w.results) });
      for (const w of list) left.delete(w.key);
    }
    return out;
  }
  async function people(id, tip, { onProgress = () => {}, signal = null } = {}) {
    await loaded;
    const mine = epoch, place = entries.get(id)?.rec?.place;
    if (!allowed()) return { read: 0, stopped: false };
    // A save not looked at since it was written is looked at first: only then is it known what it holds.
    const stale = savesOf(id, null).filter((s) => saves()[s.name]?.sig !== s.sig).map((s) => s.name);
    if (stale.length) await looks(stale);
    let done = 0, stopped = false;
    const left = () => toRead(id, tip).reduce((n, x) => n + x.keys.length, 0);
    const of = left();
    if (!of) return { read: 0, stopped: false };
    const say = () => { reading = { id, done, of }; onProgress(Math.min(1, done / of)); emit(); };
    say();
    try {
      for (let job = toRead(id, tip)[0]; job; job = toRead(id, tip)[0]) {
        if (mine !== epoch || signal?.aborted) { stopped = true; break; }
        const keys = job.keys.slice(0, SEASONS_AT_ONCE);
        const r = await queue.run(async () => {
          if (!(await notSaving())) throw no('saving');
          const o = await open(job.save).catch((e) => { throw no('unreadable', { save: job.save, cause: e }); });
          if (!o || o.sig !== job.sig) return null;
          try { return { at: o.at, ...await read(o.blob, mine, signal, (rd) => rd.read(keys.map((key) => ({ place, key })), { results: job.results })) }; } catch (e) {
            if (e.stopped) return 'stopped';
            log(`page: career diary: the players not read: ${e?.message}`);
            throw no('unreadable', { save: job.save });
          }
        });
        if (r === 'stopped') { if (mine !== epoch || signal?.aborted) { stopped = true; break; } continue; }      // the game saved: again after it
        for (const key of keys) tried.add(`${job.save}|${job.sig}|${key}`);                                    // once a visit from the same save
        if (!r) continue;
        if (mine !== epoch) { stopped = true; break; }
        await change(id, ({ entry }) => {
          if (!entry?.rec || entry.newer || isRemoved(entry.rec)) return null;
          let { rec } = entry;
          const p = r.places.find((x) => x.place === place);
          if (!p || findCareer([rec], p)?.id !== id) return null;          // the save holds another career now
          const next = addLook(rec, p, { at: r.at, day: dayOf(now()) });
          if (next.full) tooBig = true; else rec = next.rec;
          for (const x of r.people) { const y = addPeople(rec, x.key, x.ppl); if (y.full) tooBig = true; else rec = y.rec; }
          return sameCareer(rec, entry.rec) ? null : { entry: changed(entry, rec) };
        });
        done += keys.length;
        say();
      }
    } finally { reading = null; emit(); }
    return { read: done, stopped };
  }

  // ---- The account's copy ----

  function sendSoon() {
    if (!sendTimer) sendTimer = setTimer(() => { sendTimer = null; sync(); }, SEND_AFTER_MS);
  }
  const ask = (path, opts = {}) => fetch(path, { cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS), ...opts, headers: { 'x-cm-account': account, ...opts.headers } });
  function behind(text) {
    if (cloud !== 'behind' || !since) since = now();
    cloud = 'behind';
    if (text) log(`page: career diary: the account: ${text}`);
    emit();
  }
  // One career of the account into this browser's, as it is there: joined, or kept beside it when it is a newer page's.
  async function bring(id, etag, raw) {
    let lifted = false;
    await change(id, ({ entry: e, looked: l }) => {
      lifted = false;
      const base = { rev: 0, sent: 0, rec: null, ...e, etag };
      if (raw?.v > VERSION) { if (raw.id !== id) throw new Error('another career'); return { entry: { ...base, newer: raw } }; }
      const theirs = cleanCareer(raw);
      if (theirs.id !== id) throw new Error('another career');
      const rec = base.rec ? mergeCareers(base.rec, theirs) : theirs, more = !sameFacts(rec, theirs);
      delete base.newer;
      // Something to send only where this browser has more than the account: else two devices would send for ever.
      const rev = more ? Math.max(base.rev, base.sent + 1) : base.rev;
      lifted = Boolean(e?.rec) && rec.life > e.rec.life;
      return { entry: { ...base, rec, rev, sent: more ? base.sent : rev }, ...(isRemoved(rec) ? { dropDrafts: true } : {}), ...(lifted ? { looked: unmarked(l, id) } : {}) };
    });
    if (lifted) soon();                                          // brought back elsewhere: its seasons are read again here (C235)
  }
  async function round(mine) {
    const gone = () => mine !== epoch || !cloudOn;
    // What an answer that is no success means; true: this sync is over.
    const over = async (r) => {
      if (gone()) return true;
      if (r.status === 401 || r.status === 403) { cloudOn = false; cloud = 'off'; emit(); return true; }
      return false;
    };
    const l = await ask('/api/careers');
    if (await over(l)) return false;
    // Not kept in the account (the server's switch, or a server that has no diary): not asked again this visit.
    if (l.status === 404) { cloudOn = false; cloud = 'unavailable'; emit(); return false; }
    if (!l.ok) throw new Error(`HTTP ${l.status}`);
    const there = await l.json();
    if (gone()) return false;
    if (there.account !== account) throw new Error('it answered for another account');
    if (!(await sameAccount(there.since, mine)) || gone()) return !gone();       // made anew: once more, with nothing of the one before
    const list = new Map(there.careers.map((c) => [c.id, c])), news = there.careers.filter((c) => entries.get(c.id)?.etag !== c.etag);
    let again = false;
    for (let i = 0; i < news.length; i += GETS) {
      await Promise.all(news.slice(i, i + GETS).map(async ({ id }) => {
        const r = await ask(`/api/careers/${id}`);
        if (r.status === 404) { list.delete(id); return; }
        if (await over(r)) return;
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const one = await r.json();
        if (gone() || one.account !== account) return;
        try { await bring(id, one.etag, one.career); } catch (e) { list.set(id, { bad: true }); log(`page: career diary: one of the account's not read: ${e?.message}`); }
      }));
      if (gone()) return false;
    }
    let refused = null;
    for (const [id] of [...entries]) {
      const e = entries.get(id), c = list.get(id);
      if (!e?.rec || e.newer || c?.bad || !(waiting(e) || !c)) continue;       // one that is not in the account (any more) goes up as new
      const put = await ask(`/api/careers/${id}`, { method: 'PUT', body: JSON.stringify(e.rec),
        headers: { 'content-type': 'application/json', 'x-cm': '1', 'x-base-etag': c ? e.etag : 'none' } });
      if (await over(put)) return false;
      if (put.status === 409) { again = true; continue; }                      // another device wrote it: read and joined next round
      if (put.status === 413) { refused = (await put.json().catch(() => ({}))).why ?? 'account'; continue; }
      if (put.status === 400) { log('page: career diary: the account took one for no career'); continue; }
      if (!put.ok) throw new Error(`HTTP ${put.status}`);
      const { etag } = await put.json();
      if (gone()) return false;
      await change(id, ({ entry }) => (entry ? { entry: { ...entry, etag, sent: Math.max(entry.sent, e.rev) } } : null));
      if (gone()) return false;
    }
    stuck = refused;
    return again;
  }
  // Both ways, one sync at a time; asked meanwhile, once more after it. Never throws; what fails waits for the next look,
  // change or visit, with no timer of its own.
  function sync() {
    if (syncing) { syncAgain = true; return syncing; }
    if (sendTimer) { clearTimer(sendTimer); sendTimer = null; }
    const began = epoch;                                         // another now, at the end: this account's own sync is still to come (C261)
    syncing = (async () => {
      await loaded;
      const mine = epoch;
      try {
        if (!cloudOn || !allowed()) return;
        let again = true;
        for (let i = 0; again && i < 3; i++) again = await round(mine);
        if (mine !== epoch || !cloudOn) return;
        if (again) behind('other devices kept writing'); else { cloud = 'on'; since = null; emit(); }
      } catch (e) { if (mine === epoch && cloudOn) behind(e?.message ?? String(e)); }
    })().finally(() => { syncing = null; if (syncAgain) { syncAgain = false; if (cloudOn && (cloud === 'on' || began !== epoch)) sync(); } });
    return syncing;
  }

  // ---- What the screens ask ----

  function viewOf(id, tip) {
    const e = entries.get(id), rec = e && shown(e);
    if (!rec || isRemoved(rec)) return null;
    const chosen = tip ?? looked.chosen?.[id] ?? null, kept = views.get(rec);
    if (kept?.chosen === chosen) return kept.view;
    const view = viewCareer(rec, chosen);
    views.set(rec, { chosen, view });
    return view;
  }
  const row = (id, v, here) => ({ id, name: v.name, at: v.seen, newer: v.newer, clubs: v.clubs, strip: v.strip, won: v.won, totals: v.totals,
    save: (here.find((s) => s.tip === v.tip) ?? here[0])?.name ?? null,
    // Players never read, or read before the game had put them all away (C267): a save here has more of them.
    needsPeople: v.wants.some((w) => w.people && here.some((s) => more(s, w))),
    needsResults: v.seasons.some((s) => s.results?.unread && here.some((h) => h.path.includes(s.key) && !tried.has(`${h.name}|${h.sig}|${s.key}`))),
    // The seasons whose players no save here has yet: the game puts them away in the summer.
    early: v.wants.filter((w) => w.people && here.some((s) => s.path.includes(w.key)) && !here.some((s) => more(s, w))).map((w) => w.year) });
  const more = (s, w) => s.path.includes(w.key) && (w.read ? s.g > w.read && s.g >= w.from : !tried.has(`${s.name}|${s.sig}|${w.key}`));
  const noteOf = (id, key) => entries.get(id)?.rec?.n?.[key];
  // The career this device may change, inside its transaction.
  const mineOf = (entry) => {
    if (entry?.newer) throw no('newer');
    if (!entry?.rec || isRemoved(entry.rec)) throw no('gone');
    return entry.rec;
  };

  // The drafts: one write at a time for each note, the newest text next.
  async function writeDraft(k) {
    if (notWritten.get(k)?.busy) return;
    const w = notWritten.get(k);
    w.busy = true;
    const [id, key] = k.split('/');
    while (notWritten.get(k) === w && w.next) {
      const { value, at } = w.next;
      w.next = null;
      const was = lost.get(k);
      try { await store.change(at, id, () => ({ drafts: { [key]: value } })); if (at === who) lost.delete(k); } catch (e) {
        log(`page: career diary: a note being written is not kept: ${e?.name ?? 'error'}`);
        if (at === who) lost.set(k, isFull(e) ? 'full' : 'failed');
      }
      if (lost.get(k) !== was) emit();
    }
    if (notWritten.get(k) === w) notWritten.delete(k);
  }
  function draft(id, key, value) {
    const k = `${id}/${key}`;
    if (value) drafts.set(k, value); else drafts.delete(k);
    if (!notWritten.has(k)) notWritten.set(k, { busy: false, next: null });
    notWritten.get(k).next = { value, at: who };
    writeDraft(k);
  }
  // A change of a note; the draft goes in the same transaction, and stays when it fails.
  async function note(id, key, fn) {
    await loaded;
    const k = `${id}/${key}`, was = drafts.get(k), mine = epoch;
    if (notWritten.has(k)) notWritten.get(k).next = null;         // what is typed until now goes with the note
    try {
      await change(id, ({ entry }) => {
        const rec = mineOf(entry);
        if (!rec.s[key]) throw no('gone');
        return { entry: changed(entry, fn(rec)), drafts: { [key]: null } };
      });
    } catch (e) {
      if (mine === epoch && was && drafts.get(k) === was) draft(id, key, was);
      throw e.why ? e : no(isFull(e) ? 'noRoom' : 'notKept', { cause: e });
    }
    const typed = mine === epoch ? drafts.get(k) : null;
    if (typed && typed === was) drafts.delete(k); else if (typed) draft(id, key, { ...typed, base: noteOf(id, key)?.at ?? 0 });      // typed on meanwhile
    emit();
  }

  // Back to before the first setAccount: nothing is shown, read or written until the page says whose diary it is.
  function nobodys() {
    epoch++;
    for (const t of [timer, sendTimer]) if (t) clearTimer(t);
    timer = sendTimer = null;
    account = undefined; who = null; cloudOn = false; cloud = 'off';
    entries = new Map(); looked = {}; drafts = new Map(); lost.clear(); notWritten.clear(); bringing.clear();
    loaded = new Promise((r) => { known = r; });
    emit();
  }
  // What only this save has of a career in it, by the seasons: { part: not read yet, early: whose players the game has not
  // put away yet }. Another save of the same career keeps a season's results if it has it, its players if it is no older.
  function goesWith(name, { id, tip }) {
    const rec = entries.get(id)?.rec;
    if (!rec || entries.get(id).newer || isRemoved(rec)) return { part: [], early: [] };
    const all = savesOf(id, rec), mine = all.find((s) => s.name === name && s.tip === tip), view = careerView(rec, tip);
    const only = view.wants.filter((w) => mine?.path.includes(w.key) && !all.some((s) => s.name !== name && s.path.includes(w.key) && (!w.people || s.g >= mine.g)));
    const left = new Set(toRead(id, tip).flatMap((x) => x.keys));
    return { part: only.filter((w) => left.has(w.key)), early: only.filter((w) => !left.has(w.key) && w.people) };
  }

  // The finished seasons of a save that wait for their final table (diary.js settled) and would go with it: not those that
  // another save here has too, waiting or kept, nor those of a removed career. A finish of the same day at the same club is
  // no such season when its manager, place, career (id) or results (rk, of a season that is over) are others (C280).
  const namesOf = (list) => [...new Set(list.sort(([a], [b]) => a - b).map(([, name]) => name))];
  const finishOf = (place, name, s) => [place, name, s.y, ...s.fin, s.club[0], s.comp[0], s.pos].join('|');
  function waitsWith(name) {
    const m = saves(), there = Object.keys(m).filter((n) => n !== name && files().some((f) => f.name === n)).flatMap((n) => m[n].waits ?? []);
    for (const r of known2()) if (!isRemoved(r)) for (const s of Object.values(r.s)) there.push({ id: r.id, of: finishOf(r.place, r.name, s), rk: Object.keys(s.res ?? {}) });
    const same = (w, o) => o.of === w.of && !(w.id && o.id && w.id !== o.id) && !(w.rk.length && o.rk.length && !o.rk.includes(w.rk[0]));
    const goes = (m[name]?.waits ?? []).filter((w) => !isRemoved(entries.get(w.id)?.rec ?? {}) && !there.some((o) => same(w, o)));
    return namesOf(goes.map((w) => [w.y, w.name ?? seasonName(w.y)]));
  }

  const diary = {
    // Once the page knows who is signed in and what is kept has been read.
    get ready() { return loaded; },
    // The account signed in (/api/me user.id), or null signed out; cloud: whether it has Cloud Saves; since: /api/me
    // user.since. Nothing is shown, read or kept before the first call: the page does not know yet whose it would be.
    setAccount(id, { cloud: on = false, since: made = null } = {}) {
      id = id || null;
      if (id !== account) {
        epoch++;
        account = id; who = id ?? 'guest';
        entries = new Map(); looked = {}; drafts = new Map(); errors = []; stuck = null; tooBig = false; reading = null; run = null; missed.clear(); tried.clear(); reads.clear(); notWritten.clear(); lost.clear(); bringing.clear();
        for (const t of [timer, sendTimer]) if (t) clearTimer(t);
        timer = sendTimer = null;
        const mine = epoch, begun = load(mine).catch((e) => log(`page: career diary: not read: ${e?.message ?? e}`));
        loaded = begun.then(() => (mine === epoch ? sameAccount(made, mine) : null)).then(() => {}, (e) => log(`page: career diary: ${e?.message ?? e}`));
      } else if (made) loaded = loaded.then(() => sameAccount(made, epoch)).then(() => {}, (e) => log(`page: career diary: ${e?.message ?? e}`));
      cloudOn = Boolean(on && id);
      cloud = cloudOn ? 'behind' : 'off'; since = null;
      const mine = epoch;
      loaded.then(() => { known(); if (mine === epoch) emit(); });
      return loaded.then(() => (cloudOn && mine === epoch ? sync() : null));
    },
    soon,
    // A look at once (the screen opened), and what the account has.
    refresh() { return looks().then(() => (cloudOn && cloud === 'behind' ? sync() : null)); },
    sync,
    // This account was deleted here: the diary holds, reads and writes nothing of it any more. What the browser keeps goes
    // with eraseDiary (diarystore.js), which notes what it could not erase (C318).
    forget: nobodys,

    // The careers, last played first: their ids at once; row(id): what the list shows of one, worked out when it is asked
    // for (forty at once hold a phone up). One without a season yet is being brought back, and is no career until then.
    ids() {
      return [...entries].map(([id, e]) => [id, shown(e)]).filter(([, rec]) => rec && !isRemoved(rec) && Object.keys(rec.s).length)
        .sort(([a, x], [b, y]) => y.seen - x.seen || (a < b ? -1 : 1)).map(([id]) => id);
    },
    row(id) {
      const v = viewOf(id, null), rec = shown(entries.get(id));
      return { ...row(id, v, savesOf(id, rec)), versions: versionsOf(rec).length };
    },
    list: () => diary.ids().map(diary.row),
    career(id, tip = null) {
      const v = viewOf(id, tip);
      if (!v?.strip.length) return null;                        // or without a season yet: it is being brought back
      const rec = shown(entries.get(id)), here = savesOf(id, rec);
      const versions = versionsOf(rec, tip ?? looked.chosen?.[id] ?? null).map((x) => {
        const s = rec.s[x.tip];
        const of = v.tip === x.tip ? v : careerView(rec, x.tip);
        return { tip: x.tip, label: of.seasons[0].label, half: s.h ?? null, club: s.club[1], seasons: of.totals.seasons,
          save: here.find((h) => h.tip === x.tip)?.name ?? null, shown: x.tip === v.tip };
      });
      const path = pathTo(rec, v.tip);
      const seasons = v.seasons.map((s) => {
        if (s.gap) return s;
        const save = (here.find((h) => h.tip === v.tip && h.path.includes(s.key)) ?? here.find((h) => h.path.includes(s.key)))?.name ?? null;
        const d = drafts.get(`${id}/${s.key}`);
        // Season review shows a club's first finish of a year, and both halves of a season (career.js seasons).
        // In Brazil (a finish of the spring in its own year) it shows a year's state championship and national league too (C279).
        const spring = path.some((k) => { const x = rec.s[k]; return x.y === s.year && x.club[0] === s.club.id && x.fin[0] === x.y && x.fin[1] < SEASON_DAY; });
        const first = path.find((k) => rec.s[k].y === s.year && rec.s[k].club[0] === s.club.id && (s.half !== 2 || rec.s[k].h === 2) && (!spring || rec.s[k].comp[0] === s.comp.id));
        return { ...s, save, review: save && first === s.key ? { save, place: rec.place, year: s.year, club: s.club.id, half: s.half, comp: s.comp.id } : null,
          draft: d ? { t: d.t, stale: d.base !== (rec.n[s.key]?.at ?? 0), ...(lost.has(`${id}/${s.key}`) ? { lost: lost.get(`${id}/${s.key}`) } : {}) } : null };
      });
      return { ...row(id, v, here), tip: v.tip, versions, seasons, hall: v.hall, best: v.best };
    },
    choose: (id, tip) => change(null, ({ looked: l }) => ({ looked: { ...l, chosen: { ...l.chosen, [id]: tip } } })).then(() => {}),

    mustAsk: () => Boolean(phone() && running()),
    // How many seasons a read would look for in the saves here (0: asking for one would find nothing new).
    toRead: (id, tip = null) => toRead(id, tip).reduce((n, x) => n + x.keys.length, 0),
    // One read of a career at a time: asked again meanwhile, the same.
    readPeople(id, tip = null, opts = {}) {
      const k = `${id}|${tip ?? ''}`;
      if (!reads.has(k)) { const p = people(id, tip, opts).finally(() => { if (reads.get(k) === p) reads.delete(k); }); reads.set(k, p); }
      return reads.get(k);
    },

    setDraft(id, key, text) {
      const at = noteOf(id, key), have = drafts.get(`${id}/${key}`), t = typeof text === 'string' ? text.slice(0, DRAFT_LENGTH) : null;
      const same = t === null || cleanNote(t) === (at?.t ?? '');
      if (same && !have && !notWritten.has(`${id}/${key}`)) return;
      draft(id, key, same ? null : { t, at: now(), base: have?.base ?? at?.at ?? 0 });
    },
    setNote: (id, key, text) => note(id, key, (rec) => setNote(rec, key, text, now())),
    dropAlt: (id, key, { id: other, use }) => note(id, key, (rec) => settleNote(rec, key, { id: other, use }, now())),

    async remove(id) {
      await loaded;
      await change(id, ({ entry, looked: l }) => {
        const saves2 = Object.fromEntries(Object.entries(l.saves ?? {}).filter(([, m]) => !m.full)), { [id]: _, ...chosen } = l.chosen ?? {};
        return { entry: changed(entry, removeCareer(mineOf(entry), now())), dropDrafts: true, looked: { ...l, saves: saves2, chosen } };     // room again for a save that found none
      });
      stuck = null; tooBig = false;
      emit();
    },
    // The careers removed here that a save still has, and those being brought back.
    removed() {
      return [...entries].filter(([id, e]) => !bringing.has(id) && isRemoved(shown(e)) && !e.newer).map(([id]) => ({ id, saves: savesOf(id, null).map((s) => s.name) }))
        .concat([...bringing].map(([id, names]) => ({ id, saves: names }))).filter((x) => x.saves.length).sort((a, b) => (a.id < b.id ? -1 : 1));
    },
    // Its seasons come from its save again. When that can't be read, the career stays removed (C316).
    async bringBack(id) {
      await loaded;
      const mine = epoch, names = savesOf(id, null).map((s) => s.name);
      let was = null;
      if (names.length) bringing.set(id, names);
      try {
        await change(id, ({ entry, looked: l }) => {
          if (entry?.newer) throw no('newer');
          if (!entry?.rec || !isRemoved(entry.rec)) throw no('gone');
          was = { rec: entry.rec, saves: l.saves };
          return { entry: changed(entry, bringBack(entry.rec, now())), looked: unmarked(l, id) };
        });
        await looks(names);
        if (mine !== epoch || Object.keys(entries.get(id)?.rec?.s ?? {}).length) return;
        const bad = errors.find((e) => names.includes(e.save));
        await change(id, ({ entry, looked: l }) => {
          if (!entry?.rec || entry.newer || isRemoved(entry.rec) || Object.keys(entry.rec.s).length) return null;
          const marks = Object.fromEntries(names.filter((n) => was.saves?.[n]).map((n) => [n, was.saves[n]]));
          return { entry: changed(entry, removeCareer({ ...entry.rec, keys: was.rec.keys }, now())), looked: { ...l, saves: { ...l.saves, ...marks } } };
        });
        throw bad ? no('unreadable', { save: bad.save }) : no('saving');
      } finally { bringing.delete(id); emit(); }
    },
    // Delete of a save (C314): its careers are read whole into the diary first, as opening them there does, unless a phone
    // runs the game (its memory: the player is asked in Careers). Then what would still go with the save:
    // 'none': no career of it is kept here (no finished season, removed, or not this player's to have); 'whole': all is
    // kept; 'early': all but the players of the seasons named, which the game puts away in the summer; 'part': n seasons
    // whose results or players are not read; 'unread': the save changed and was not looked at since; 'bad': it can't be
    // read; 'full': the diary has no room for all of it.
    async keepWhole(name) {
      const f = () => files().find((x) => x.name === name), mark = () => { const m = saves()[name], x = f(); return m && x && m.sig === sigOf(x) ? m : null; };
      if (!allowed() || who === null || !f()) return { state: 'none' };
      const stop = new AbortController(), mine = epoch;
      let bad = false;
      const work = (async () => {
        await loaded;
        if (!mark()) await looks([name]);
        if (diary.mustAsk()) return;
        for (const c of mark()?.careers ?? []) {
          if (stop.signal.aborted) return;
          try { await diary.readPeople(c.id, c.tip, { signal: stop.signal }); } catch (e) { bad ||= e.why === 'unreadable' && e.save === name; }
        }
      })().catch((e) => log(`page: career diary: before a delete: ${e?.message ?? e}`));
      let limit = null;
      await Promise.race([work, saving() ? null : new Promise((r) => { limit = setTimer(r, KEEP_LIMIT_MS); })]);
      clearTimer(limit);
      stop.abort();
      if (mine !== epoch) return { state: 'none' };
      const m = mark();
      if (bad || m?.bad || errors.some((e) => e.save === name)) return { state: 'bad' };
      if (!m) return { state: 'unread' };
      if (m.full) return { state: 'full' };
      const here = m.careers.filter((c) => c.tip && entries.get(c.id)?.rec && !isRemoved(entries.get(c.id).rec)), goes = here.map((c) => goesWith(name, c));
      const part = goes.reduce((n, g) => n + g.part.length, 0), years = namesOf(goes.flatMap((g) => g.early.map((w) => [w.year, w.label])));
      const waits = waitsWith(name), w = waits.length ? { waits } : {};
      return !here.length ? { state: 'none', ...w } : part ? { state: 'part', n: part, ...w } : years.length ? { state: 'early', seasons: years, ...w } : { state: 'whole', ...w };
    },
    status: () => ({ kept: store.kept, cloud, since, looking: lookingNow(), reading: reading && { ...reading }, errors: [...errors],
      full: stuck ?? (tooBig ? 'career' : null) ?? Object.values(saves()).find((m) => m.full)?.full ?? null }),
    onChange(fn) { ears.add(fn); return () => ears.delete(fn); },
    get idle() { return Promise.all([looking, syncing]).then(() => queue.idle); },
  };
  // Another tab of the page changed the same diary.
  if (channel) channel.onmessage = ({ data }) => { if (data?.gone && data.gone === who) nobodys(); else if (data === who && who) { const mine = epoch; loaded = loaded.then(() => { const typed = [...notWritten.keys()].map((k) => [k, drafts.get(k)]); return load(mine).then(() => { if (mine === epoch) for (const [k, v] of typed) if (v) drafts.set(k, v); }); }).then(emit, () => {}); } };
  return diary;
}
