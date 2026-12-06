// Whether the last visit stopped without the page closing (web/README.md, "The page around the game"). iOS closes a
// tab that uses too much memory and then says "A problem repeatedly occurred on …" (an iPhone, 17 November 2026); the
// page itself sees nothing of it, and the next visit started as if nothing had happened. So while the game loads and
// runs, the page keeps a mark in localStorage with its last step ("downloading the game files", "Loading game data", "in
// the game"), and takes it off when it closes (pagehide) or stops on its own (an error box, another tab). A mark that
// the next visit finds is a sudden stop: the system closed the tab.

const KEY = 'cm0102-visit';
const DAY = 86400e3;
const TAIL = 30;                                       // log lines kept with the mark

// The last n lines of the log for the mark, each cut to 300 characters, a line repeated in a row once with its count:
// a menu built again and again logged the same line 26 times in 30 (an Android report, 5 December 2026), which left
// nothing of what the page did before it.
function foldTail(lines, n) {
  const out = [];
  for (let i = lines.length - 1; i >= 0 && out.length < n;) {
    const line = String(lines[i]);
    let j = i;
    while (j > 0 && String(lines[j - 1]) === line) j--;
    const times = i - j + 1;
    out.push(times > 1 ? `${line.slice(0, 300)} (${times} times in a row)` : line.slice(0, 300));
    i = j - 1;
  }
  return out.reverse();
}

// storage: localStorage, or a stand-in; it may be missing or throw (a private window), and then nothing is marked.
// The storage is the site's, shared by its tabs: each mark names its tab (id), a tab takes off only its own, and a
// visit reads the last one (takeLastStop) only when no other tab plays (loader.js asks the game's Web Lock first).
// When a mark was last known alive: the newer of its step (at) and its heartbeat (seenAt). A long step ("in the game"
// for hours) keeps its first at; only seenAt moves.
const lastSeen = (m) => Math.max(Number(m.at) || 0, Number(m.seenAt) || 0);

export function mountVisitMark({ storage = null, now = () => Date.now(), id = Math.random().toString(36).slice(2) } = {}) {
  const read = () => { try { return JSON.parse(storage?.getItem(KEY) ?? 'null'); } catch { return null; } };
  let mark = null, base = {}, away = false, seen = null;
  const write = () => { try { if (mark) storage?.setItem(KEY, JSON.stringify({ ...mark, ...seen, ...(away ? { away: true } : {}), id })); } catch { /* not kept */ } };
  const takeOff = () => { try { if (read()?.id === id) storage?.removeItem(KEY); } catch { /* nothing to take off */ } };
  return {
    // The last visit's mark when it stopped suddenly within a day: { step, at, device, engine }, else null. It is
    // taken off, so it is told once.
    takeLastStop() {
      const found = read();
      if (!found || found.id === id) return null;
      try { storage?.removeItem(KEY); } catch { /* told once anyway */ }
      if (typeof found.step !== 'string' || !(now() - lastSeen(found) < DAY)) return null;
      const { id: _, ...last } = found;
      return last;
    },
    // The game starts loading: from now on a sudden stop is found by the next visit.
    begin(info = {}) { base = { ...info }; delete base.step; seen = null; mark = { ...base, step: info.step ?? 'starting', at: now() }; write(); },
    // What it does now (only once begun); extra: what goes with this step only ({ cloudFile }: the cloud save coming).
    step(step, extra = {}) { if (!mark || mark.hidden) return; mark = { ...base, ...extra, step: String(step).slice(0, 120), at: now() }; write(); },
    // The page closes (pagehide) or stops on its own: no sudden stop. hide: a page that may come back (the browser's
    // back-forward cache) keeps its mark in memory, and resume() writes it again.
    end({ hide = false } = {}) { const kept = mark; mark = null; takeOff(); if (hide && kept) mark = { ...kept, hidden: true }; },
    resume() { if (mark?.hidden) { const { hidden, ...m } = mark; mark = { ...m, at: now() }; write(); } },
    // The page went to the background (another app, another tab) or came back. iOS closes a tab in the background to
    // free memory without a pagehide: a mark that says away is that, not a stop the player saw.
    away(isAway) { away = Boolean(isAway); if (mark && !mark.hidden) write(); },
    // The page is alive (every few seconds while marked): the last lines of its log and what goes with them ({ ran,
    // memory }) go with the mark, so the report of a sudden stop says what the page did last (reports of 4 December
    // 2026: three stops in the game with an empty log). seenAt: when it was last alive.
    alive(lines = [], extra = {}) {
      if (!mark || mark.hidden) return;
      seen = { ...extra, seenAt: now(), tail: foldTail(Array.from(lines), TAIL) };
      write();
    },
    get active() { return Boolean(mark) && !mark.hidden; },
  };
}
