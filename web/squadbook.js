// Progress between saves on the page (web/README.md, "Progress between saves"): which saves there are, the pair to start with,
// and the comparison of two of them. It only reads, and one save at a time: a save is open in one worker, the few numbers
// of it that count are taken, the worker ends, and then comes the next one (an iPhone has no memory for two).
// It gives facts and keys, never a sentence; the screen (web/app/src/hub/hub-progress.ts) has the words.
import { lookQueue } from './lookqueue.js';
import { changes, daysBetween, otherCareer, pairs, rowsOf } from './squadchange.js';
import { squadReaderOf } from './squadread.js';

const KEPT = 3;                    // the facts of so many saves are kept (about 0.6 MB each), so another squad reads less
const TRIES = 3;                   // of a first pair: a candidate can be of another career
const AGAIN = 5, ASK_SAVING_MS = 250, WAIT_MS = 1000, WAITS = 120;
const stopped = () => Object.assign(new Error('stopped'), { stopped: true });
const no = (why) => Object.assign(new Error(`progress: ${why}`), { why });
const sigOf = (f) => `${f.path}:${f.size}:${+f.mtime}`;

// files(): the saves and the older copies, [{ path, name, size, mtime }]; blobOf(path): the stored file, a Blob, or null
// (gone, or not stored yet). saving(): whether the game writes a save; no read runs beside it. The rest: the tests' stand-ins.
export function createSquadBook({ files, blobOf, saving = () => false, log = () => {}, openReader = squadReaderOf, queue = lookQueue,
  wait = (ms) => new Promise((r) => { setTimeout(r, ms); }), every = setInterval, stopEvery = clearInterval }) {
  const peeks = new Map(), kept = new Map();
  let ended = false, turn = 0, now = null;
  const fileOf = (path) => { const f = files().find((x) => x.path === path); if (!f) throw no('gone'); return f; };

  // fn(reader) over one save, alone, and again when the game began to save meanwhile.
  const read = (path, mine, fn) => queue.run(async () => {
    const here = () => !ended && mine === turn;
    for (let k = 0; ; k++) {
      for (let i = 0; saving() && here() && i < WAITS; i++) await wait(WAIT_MS);
      if (!here()) throw stopped();
      const blob = await blobOf(path);
      if (!blob) throw no('gone');
      if (!here()) throw stopped();
      const r = openReader(blob);
      let cut = false;
      now = r;
      const watch = every(() => { if (saving() && !cut) { cut = true; r.end(); } }, ASK_SAVING_MS);
      try { return await fn(r); } catch (e) {
        if (!here()) throw stopped();
        if (!cut || k >= AGAIN) throw e;
      } finally { stopEvery(watch); if (now === r) now = null; if (!cut) r.end(); }
    }
  });

  async function peek(f, mine) {
    const sig = sigOf(f);
    if (!peeks.has(sig)) {
      const x = await read(f.path, mine, (r) => r.peek()).catch((e) => {
        if (e.stopped) throw e;
        log(`page: progress: a save not read: ${e.message}`);
        return { date: null, managers: [], error: e };
      });
      if (x.error?.why === 'gone') return { ...f, date: null, managers: [], error: x.error };        // it may be stored by the next time
      peeks.set(sig, { date: x.date, managers: x.managers.map((m) => m.name), people: x.people, error: x.error ?? null });
    }
    return { ...f, ...peeks.get(sig) };
  }
  async function factsOf(path, mine) {
    const f = fileOf(path), sig = sigOf(f);
    let x = kept.get(sig);
    kept.delete(sig);
    x ??= await read(path, mine, (r) => r.facts());
    kept.set(sig, x);
    while (kept.size > KEPT) kept.delete(kept.keys().next().value);
    return x;
  }

  async function saves(each = () => {}, mine = turn) {
    const out = [], list = files();
    for (const f of list) { out.push(await peek(f, mine)); each(out.length, list.length); }
    return out;
  }

  return {
    // The saves with their game's date and managers; date null and error: one that could not be read.
    saves: (each) => saves(each),
    // The facts of a save: its managers, clubs and Short Lists, for the choice of whose players.
    facts: (path) => factsOf(path, turn),
    // The pair to start with for the open save: { older, newer }. null: no other save is of this career. { tried, of }: so many
    // could be (as many people, or not to be read), so many of them were looked at, and there is no pair. manager: the name of the
    // open save's manager, whose saves come first; without it, the first one.
    async start(open, manager = null) {
      const mine = turn, list = await saves(undefined, mine), at = list.find((x) => x.path === open);
      // A career keeps its number of people from its first day, and another game has another one (squadchange.js, otherCareer).
      const could = list.filter((x) => x.path !== open && (x.error || x.people === at?.people)), those = at ? [at, ...could] : [];
      const name = at?.managers.includes(manager) ? manager : at?.managers[0], seen = new Set();
      const ways = [...(name === undefined ? [] : pairs(those, open, name)), ...pairs(those, open)].filter((p) => { const k = p.older + p.newer; return !seen.has(k) && seen.add(k); });
      let tried = 0, far = null;
      for (const p of ways.slice(0, TRIES)) {
        try {
          const why = otherCareer(await factsOf(p.older, mine), await factsOf(p.newer, mine));
          if (!why) return p;
          tried++;
          if (why === 'apart') far ??= p;
        } catch (e) { if (e.stopped) throw e; }
      }
      const of = ways.length + could.filter((x) => x.error).length;
      return far ?? (tried === of ? null : { tried, of });
    },
    // Two saves, in either order: { older, newer (paths), days, why, list, clubs }. why: null, 'career' or 'apart' (squadchange.js
    // otherCareer), then list is null. scope: { club } or { list }.
    async compare(one, two, scope) {
      const mine = turn, [fa, fb] = [await factsOf(one, mine), await factsOf(two, mine)];
      const turned = daysBetween(fa.date, fb.date) < 0, [older, newer, a, b] = turned ? [two, one, fb, fa] : [one, two, fa, fb];
      const out = { older, newer, days: daysBetween(a.date, b.date), why: otherCareer(a, b), list: null, clubs: new Map([...a.clubs, ...b.clubs]) };
      if (out.why) return out;
      const rows = rowsOf(a, b, scope), was = await read(older, mine, (r) => r.people(rows)), is = await read(newer, mine, (r) => r.people(rows));
      return { ...out, list: changes(was, is, scope) };
    },
    // Ends what is being read and forgets the rest of it; the next call starts anew.
    stop() { turn++; now?.end(); },
    end() { ended = true; turn++; now?.end(); peeks.clear(); kept.clear(); },
  };
}
