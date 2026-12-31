// Whether the last visit stopped without the page closing (web/README.md, "The page around the game"). iOS closes a
// tab that uses too much memory and then says "A problem repeatedly occurred on …" (an iPhone, 17 November 2026); the
// page itself sees nothing of it, and the next visit started as if nothing had happened. So while the game loads and
// runs, the page keeps a mark in localStorage with its last step ("downloading the game files", "Loading game data", "in
// the game"), and takes it off when it closes (pagehide) or stops on its own (an error box, another tab). A mark that
// the next visit finds is a sudden stop: the system closed the tab.

import { cleanCrumb, cleanDownload } from './breadcrumb.js';

const KEY = 'cm0102-visit';
const DAY = 86400e3;
const MADE_AFTER = 120e3;                              // a new game alive this long after its last creation step is made
const TAIL = 30;                                       // log lines kept with the mark

// The names out, then the cut: a name cut in two would keep its beginning (review C405). WIDE: no pattern gets a longer line.
const WIDE = 2000;
// The last n lines of the log for the mark, each cut to 300 characters after scrub (mountVisitMark), a line repeated in a row once with its count:
// a menu built again and again logged the same line 26 times in 30 (an Android report, 5 December 2026), which left
// nothing of what the page did before it.
function foldTail(lines, n, scrub) {
  const out = [], times = [];
  for (let i = lines.length - 1; i >= 0 && out.length < n;) {
    const line = String(lines[i]);
    let j = i;
    while (j > 0 && String(lines[j - 1]) === line) j--;
    out.push(line.slice(0, WIDE));
    times.push(i - j + 1);
    i = j - 1;
  }
  return scrub(out).map((l, i) => l.slice(0, 300) + (times[i] > 1 ? ` (${times[i]} times in a row)` : '')).reverse();
}

// storage: localStorage, or a stand-in; it may be missing or throw (a private window), and then nothing is marked.
// The storage is the site's, shared by its tabs: each mark names its tab (id), a tab takes off only its own, and a
// visit reads the last one (takeLastStop) only when no other tab plays (loader.js asks the game's Web Lock first).
// When a mark was last known alive: the newer of its step (at) and its heartbeat (seenAt). A long step ("in the game"
// for hours) keeps its first at; only seenAt moves.
const lastSeen = (m) => Math.max(Number(m.at) || 0, Number(m.seenAt) || 0);

// The last note: where the visit was last ("here", "away" in the background, "closed"; "told": its stop was told), kept in IndexedDB beside the mark.
// Chrome keeps localStorage in the browser's own process and writes it to disk 5 s after a change, and at most 60 times an
// hour, so with a mark that changes every 5 s the last one waits up to a minute. A player who swipes Chrome away on a phone
// kills that process: the mark on disk was then one of a visit on screen, and a close was told as a sudden stop
// (docs/research/2026-12-23-android-stops.md). A transaction of IndexedDB is with the system once it is committed.
// Opened at the page's start, so that a note at pagehide has only to be put. Diagnostics: any failure is no note.
const NOTE_DB = 'cm0102-lastnote', NOTE_STORE = 's';
export function createLastNote({ idb = globalThis.indexedDB, now = () => Date.now() } = {}) {
  let db = null, opening = null, want = null;
  let why = 'too slow';                                // why last() has no note: so until the reading has ended
  const failed = (e) => { why = `failed${/^\w{1,40}$/.test(e?.name ?? '') ? ` (${e.name})` : ''}`; };
  // One opening at a time. Browsers close a page's database by themselves (WebKit in the background, Chrome on Android for
  // memory: diarystore.js, vault.js), so the next word opens it again (review C324).
  const open = () => (opening ??= new Promise((ok) => {
    try {
      const r = idb.open(NOTE_DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(NOTE_STORE);
      r.onsuccess = () => {
        const d = r.result;
        d.onversionchange = () => { d.close(); if (db === d) db = null; };
        d.onclose = () => { if (db === d) db = null; };
        db = d; ok();
      };
      r.onerror = (e) => { e?.preventDefault?.(); failed(r.error); ok(); };
    } catch (e) { failed(e); ok(); }
  }).then(() => { opening = null; }));
  // The newest word not yet written. again: the database may have closed without a word.
  const put = (again) => {
    if (!want) return;
    try {
      const t = db.transaction(NOTE_STORE, 'readwrite');
      t.onabort = t.onerror = (e) => e?.preventDefault?.();
      t.objectStore(NOTE_STORE).put(want, 'last');
      t.commit?.();                                    // at once: the page may be gone before the request's answer
      want = null;
    } catch { if (again) { if (!opening) db = null; open().then(() => put(false)); } }
  };
  const opened = open();
  // The note as this page found it, read before the page writes one of its own.
  const found = opened.then(() => new Promise((ok) => {
    if (!db) { if (why === 'too slow') failed(); ok(null); return; }      // refused, its reason kept; or closed again at once
    try {
      const r = db.transaction(NOTE_STORE).objectStore(NOTE_STORE).get('last');
      r.onsuccess = () => { why = r.result ? null : 'none there'; ok(r.result ?? null); };
      r.onerror = () => { failed(r.error); ok(null); };
    } catch (e) { failed(e); ok(null); }
  }));
  let unread = null;
  return {
    last: (ms = 1000) => Promise.race([found, new Promise((ok) => setTimeout(() => ok(null), ms))]).then((n) => { unread = n ? null : why; return n; }),
    // Why last() gave none: 'none there', 'failed (<the error's name>)' or 'too slow'; null when it gave one. Without the note a
    // browser that was closed whole can look like a sudden stop, so the report says it.
    unread: () => unread,
    say(id, how) { want = { id, how, at: now() }; put(true); },
  };
}

// note: the last note (createLastNote), or none. scrub(lines): the step and the tail as they may be kept and sent with the next visit's automatic report (redact.js: no names of saves).
export function mountVisitMark({ storage = null, now = () => Date.now(), id = Math.random().toString(36).slice(2), onNewGameMade = () => {}, scrub = (l) => l, note = null } = {}) {
  const read = () => { try { return JSON.parse(storage?.getItem(KEY) ?? 'null'); } catch { return null; } };
  let mark = null, base = {}, away = false, seen = null, doneAt = null, crumb = null, dl = null;
  let said = null;                                     // what the last note says of this visit
  let gap = null;                                      // noteGap
  let off = false;                                     // tookOff
  const say = (how) => { if (how !== said) { said = how; note?.say(id, how); } };
  // batch(fn): the writes of fn as one (the heartbeat's breadcrumb and tail every 5 s, a progress line's step and tail).
  let held = 0, pending = false;
  const write = () => { if (held) { pending = true; return; } writeNow(); };
  const writeNow = () => { try { if (mark) storage?.setItem(KEY, JSON.stringify({ ...mark, ...seen, ...(crumb ? { crumb } : {}), ...(dl ? { dl } : {}), ...(away ? { away: true } : {}), id })); } catch { /* not kept */ } };
  const takeOff = () => { try { if (read()?.id === id) storage?.removeItem(KEY); } catch { /* nothing to take off */ } };
  return {
    // The last visit's mark when it stopped suddenly within a day: { step, at, device, engine }, else null. It is
    // taken off, so it is told once. last: the last note's { id, how, at }: a page that had closed is no sudden stop (one
    // with a cloud save coming is still given, with closed: true, so that the save stays in the cloud), and one that had gone to the
    // background is away (byNote: the mark itself did not know), and one that the note too says was on screen has here: true. A mark that was alive after the note knows better: the
    // later notes were not kept (review C324). One that itself says away is told as such, whatever the note says.
    takeLastStop(last = null) {
      const found = read();
      off = !found;
      if (!found || found.id === id) return null;
      try { storage?.removeItem(KEY); } catch { /* told once anyway */ }
      // The removal reaches the disk as late as any write there: the browser killed before that, and the mark is back at the
      // next start. The note says that it was told.
      note?.say(found.id, 'told');
      // A later visit's note: the mark is an old one that the disk still had, as that visit's own had not reached it (a reload, then the
      // browser swiped away). That visit judged this mark when it began. It counts only when that visit itself was on screen.
      const judged = last?.id === found.id ? last.how === 'told' && !(lastSeen(found) > last.at) : last?.at > lastSeen(found) && last.how !== 'here';
      if (typeof found.step !== 'string' || !(now() - lastSeen(found) < DAY)) return null;
      const { id: _, ...stop } = found, how = last?.id === found.id && !found.away && !(lastSeen(found) > last.at) ? last.how : null;
      // The note was read, but the stopped visit could not write its own, or not its last word (noteGap). Not where the later visit that wrote it was on screen.
      gap = !last || found.away ? null : last.id !== found.id ? (last.at > lastSeen(found) ? null : 'of an earlier visit')
        : how === null && last.how !== 'here' ? 'not kept to the end' : null;
      if (judged || how === 'closed') return stop.cloudFile ? { ...stop, closed: true } : null;
      return how === 'away' ? { ...stop, away: true, byNote: true } : last?.id === found.id && last.how === 'here' ? { ...stop, here: true } : stop;
    },
    // Why the note that takeLastStop was given does not say how that visit ended, or null (review C393).
    noteGap: () => gap,
    // takeLastStop found no mark: the last visit's page had ended, and taken it off (visitend.js endOf).
    tookOff: () => off,
    // The game starts loading: from now on a sudden stop is found by the next visit.
    begin(info = {}) { base = { ...info }; delete base.step; seen = null; doneAt = null; crumb = null; dl = null; mark = { ...base, step: info.step ?? 'starting', at: now() }; write(); say(away ? 'away' : 'here'); },
    // What it does now (only once begun); extra: what goes with this step only ({ cloudFile }: the cloud save coming).
    step(step, extra = {}) { if (!mark || mark.hidden) return; mark = { ...base, ...extra, step: scrub([String(step).slice(0, WIDE)])[0].slice(0, 120), at: now() }; write(); },
    // A cloud save that did not fit the last time comes while the game runs (null: that is over): kept with the mark through the game's own steps (review C639).
    trying(name) { if (!mark || mark.hidden) return; if (name) base.cloudTry = mark.cloudTry = name; else { delete base.cloudTry; delete mark.cloudTry; } write(); },
    // The page closes (pagehide) or stops on its own: no sudden stop. hide: a page that may come back (the browser's
    // back-forward cache) keeps its mark in memory, and resume() writes it again.
    end({ hide = false } = {}) { const kept = mark; mark = null; takeOff(); if (kept && !kept.hidden) say('closed'); if (hide && kept) mark = { ...kept, hidden: true }; },
    resume() { if (mark?.hidden) { const { hidden, ...m } = mark; mark = { ...m, at: now() }; write(); say(away ? 'away' : 'here'); } },
    // The page went to the background (another app, another tab) or came back. iOS closes a tab in the background to
    // free memory without a pagehide: a mark that says away is that, not a stop the player saw.
    away(isAway) { away = Boolean(isAway); if (mark && !mark.hidden) { write(); say(away ? 'away' : 'here'); } },
    // The page is alive (every few seconds while marked): the last lines of its log and what goes with them ({ ran,
    // memory }) go with the mark, so the report of a sudden stop says what the page did last (reports of 4 December
    // 2026: three stops in the game with an empty log). seenAt: when it was last alive. same: the log did not change
    // since the last call, so the tail it made stays (no fold, no scrub), when there is one (a begin drops it).
    alive(lines = [], extra = {}, { same = false } = {}) {
      if (!mark || mark.hidden) return;
      const tail = same && seen?.tail ? seen.tail : foldTail(Array.from(lines), TAIL, scrub);
      seen = { ...extra, seenAt: now(), tail };
      if (doneAt !== null && now() - doneAt >= MADE_AFTER) {
        doneAt = null;
        delete base.newGame;
        delete mark.newGame;
        onNewGameMade();
      }
      write();
    },
    // The memory breadcrumb (breadcrumb.js): written at once, kept with the mark through its steps and heartbeats, and
    // only its own fields (numbers and the phase: cleanCrumb), so the next visit's report has the memory at the stop.
    crumb(c) { if (!mark || mark.hidden) return; crumb = cleanCrumb(c); write(); },
    // The download breadcrumb (breadcrumb.js cleanDownload): where the start was, written at once and kept with the mark
    // through its steps and heartbeats, until the game runs (null: taken off).
    download(d) { if (!mark || mark.hidden) return; dl = d ? cleanDownload(d) : null; write(); },
    // The game itself runs from now on: a stop of this visit is a stop of the game (game: true, stopsave.js).
    gameRuns() { if (!mark || mark.hidden) return; base.game = true; mark = { ...mark, game: true }; write(); },
    // A new game is being made (its first creation step): a stop from now on is a stop during a new game.
    newGame() { if (!mark || mark.hidden) return; base.newGame = true; mark = { ...mark, newGame: true }; write(); },
    // Its last creation step is done: still alive MADE_AFTER later (alive), the new game counts as made.
    newGameDone() { if (mark?.newGame) doneAt = now(); },
    // Every write of fn as one, at its end (none when fn wrote nothing); nested batches write once, at the outer end.
    batch(fn) {
      held++;
      try { fn(); } finally { held--; if (!held && pending) { pending = false; writeNow(); } }
    },
    get active() { return Boolean(mark) && !mark.hidden; },
    get currentStep() { return mark?.step ?? null; },
  };
}

// Whether a stop (takeLastStop) goes to the developer as a sudden stop: not a page that had closed, nor one in the
// background. With a cloud save coming, a tab that the system closed in the background does: the save may be why (an
// iPhone, 18 November 2026). Not where the whole browser went after it (byNote): most often the player closed it.
export const isSuddenStop = (stop) => Boolean(stop) && !stop.closed && (!stop.away || Boolean(stop.cloudFile && !stop.byNote));

// The cloud save that a stop leaves in the cloud on this device, or null: the one that came at the start (cloudFile), however the tab ended, or each start would close
// it again; the one tried in play (cloudTry) only at a sudden stop, not where the player closed the tab or it was in the background.
export const leaveInCloud = (stop) => stop?.cloudFile ?? (isSuddenStop(stop) ? stop.cloudTry ?? null : null);

// The sudden stops in a row while a new game was being made (the start box's iPhone line). An iPhone's tab has
// less memory than making a new game can need: players tried again and again, each time stopping at the same step
// (reports of 4 and 5 December 2026: one iPhone six times in ten minutes). After the second such stop on an iPhone,
// the start box says so once. A stop that is not during a new game neither counts nor resets; a new game that is made
// (mountVisitMark, onNewGameMade) starts the count again. storage: localStorage, or a stand-in; it may throw.
const STOPS_KEY = 'cm0102-newgame-stops';
export function newGameStops({ storage = null } = {}) {
  const read = () => { try { return Number(JSON.parse(storage?.getItem(STOPS_KEY) ?? '0')) || 0; } catch { return 0; } };
  return {
    // The last visit's stop (takeLastStop): true when the start box should give the hint.
    after(lastStop, device) {
      if (!lastStop?.newGame) return false;
      const n = read() + 1;
      try { storage?.setItem(STOPS_KEY, String(n)); } catch { /* not kept */ }
      return device === 'iPhone' && n >= 2;
    },
    made() { try { storage?.removeItem(STOPS_KEY); } catch { /* nothing kept */ } },
  };
}
