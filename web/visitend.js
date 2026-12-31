// How a visit ended, told by the next one (web/README.md, "How visits end"; the owner's yes of 26 December 2026, with the words of
// privacy.html). While the game loads or runs, the page keeps a note of itself in this browser: a tab or the installed app; of the save in play its
// size, its number of leagues, its season and its data set; the memory that the game's files take in the tab. When the player comes back, the page sends how that
// visit ended with these numbers, in ranges and with no id, only where the statistics are allowed; the server counts them for the day (stats.mjs ended).
// No name of a save, of a file or of a data set that a player made leaves the browser.
const KEY = 'cm0102-visit-facts', SETS = 'cm0102-save-sets', KEEP_SETS = 200;
export const ENDS = ['closed', 'background', 'screen'];
// The ranges: from this number up to the next.
export const RANGES = { mb: [0, 25, 50, 100, 200], leagues: [1, 4, 8, 16], work: [0, 50, 100, 200], cache: [0, 10, 30] };
export const inRange = (kind, n) => (Number.isFinite(n) && n >= RANGES[kind][0] ? RANGES[kind].findLast((from) => n >= from) : null);
export const rangeText = (kind, from) => { const list = RANGES[kind], next = list[list.indexOf(from) + 1]; return next === undefined ? `${from} or more` : kind === 'leagues' ? `${from} to ${next - 1}` : from ? `${from} to ${next}` : `under ${next}`; };

const json = (storage, key) => { try { return JSON.parse(storage?.getItem(key) ?? 'null'); } catch { return null; } };
const keep = (storage, key, v) => { try { storage?.setItem(key, JSON.stringify(v)); } catch { /* not kept */ } };

// The running visit's note. on(): the statistics are allowed now; without them nothing is kept. facts(): { app, mb, leagues, season, set, work, cache }.
export function createVisitEnd({ storage = null, on = () => false, facts = () => ({}) } = {}) {
  let running = false, last = {}, taken = null;
  const write = (how = null) => { if (on()) keep(storage, KEY, { ...last, ...(how ? { how } : {}) }); else forget([KEY]); };
  const forget = (keys) => { try { for (const k of keys) storage?.removeItem(k); } catch { /* none */ } };
  return {
    // The last visit's note, taken off. Before this visit begins its own.
    take() { const f = json(storage, KEY); try { storage?.removeItem(KEY); } catch { /* none */ } taken = f && typeof f === 'object' ? f : null; return taken; },
    // What take() gave, to be sent; null after a clear().
    taken: () => taken,
    // The player said No to the statistics: nothing of the visits stays, here or on its way. A visit that runs goes on, and is noted anew after a Yes.
    clear() { last = {}; taken = null; forget([KEY, SETS]); },
    begin() { running = true; last = {}; this.note(); },
    note() { if (!running) return; if (on()) try { last = { ...facts() }; } catch { /* the ones before */ } write(); },
    // how: 'closed' at the page's end, 'screen' at an error box. The visit is over; resume: the page came back (the back button).
    end(how) { if (running) { running = false; write(how); } },
    // Nothing to tell of this visit: the game did not start.
    drop() { running = false; forget([KEY]); },
    resume() { if (!running) { running = true; write(); } },
  };
}

// How it ended: closed, background, screen (gone or an error box while on the screen), or null when that is not known. stop: takeLastStop's
// (lastvisit.js), or null; last: the last note's { how }; tookOff: that visit had taken its mark off, which only a page that ends does. A browser
// that closes can keep that and not the "closed" written a moment later (3 of 345 closes on a busy machine, 31 December 2026).
export function endOf(facts, stop, last, tookOff = false) {
  if (!facts) return null;
  if (ENDS.includes(facts.how)) return facts.how;
  if (stop) return stop.closed ? 'closed' : stop.away ? 'background' : 'screen';
  if (tookOff && last?.how !== 'told') return 'closed';
  return last?.how === 'closed' ? 'closed' : last?.how === 'away' ? 'background' : null;
}

// What goes to the server.
export function endBody(how, f = {}) {
  const n = (v) => (Number.isFinite(v) && v >= 0 ? Math.round(v) : undefined);
  return { how, app: f.app === true, mb: n(f.mb), leagues: n(f.leagues), season: n(f.season), work: n(f.work), cache: n(f.cache), ...(f.set ? { set: String(f.set).slice(0, 80) } : {}) };
}

// ---- What the page reads of the game ----

// Of the game in play, from the engine's memory (the game's addresses are its own there, web.c rt_web_memory): the nations whose leagues run (the league byte,
// nation +0x11c: leagues_run.c) and the season of the game's date (0xae2c90: the day of the year, the year), from 1 July. {} with no game.
// memory: a global of the engine's script (var wasmMemory), for Module has no view of it (web.cmake CM0102_WEB_RUNTIME). Its buffer is asked for each time: a new one after
// it has grown; null once the engine is let go (loader.js letPageGo).
const NATIONS = 0xae23a8, NATION_COUNT = 0xae2350, NATION_SIZE = 0x122, LEAGUE_BYTE = 0x11c, TODAY = 0xae2c90, FIRST_OF_JULY = 181;
export function gameFacts(module, memory = globalThis.wasmMemory) {
  try {
    if (!module?._rt_web_in_game?.()) return {};
    const m = new Uint8Array(memory.buffer), v = new DataView(memory.buffer), table = v.getUint32(NATIONS, true), count = v.getUint32(NATION_COUNT, true);
    const day = v.getInt16(TODAY, true), year = v.getInt16(TODAY + 2, true), out = {};
    if (year >= 1990 && year < 2100 && day >= 0 && day < 366) out.season = day >= FIRST_OF_JULY ? year : year - 1;
    if (table && count > 0 && count <= 1024 && table + count * NATION_SIZE <= m.length) {
      let n = 0;
      for (let i = 0; i < count; i++) if (m[table + i * NATION_SIZE + LEAGUE_BYTE]) n++;
      if (n) out.leagues = n;
    }
    return out;
  } catch { return {}; }
}
// Whether the game in play was made in this visit: no save was loaded. The log cannot tell it, for the engine writes a step of a new game only from 2 s on.
export const madeHere = (module) => { try { return module._rt_web_in_game() === 1 && module._rt_web_save_loaded() === 0; } catch { return false; } };
// The game's own files in memory: its working files (*.tmp) and language files (*.lng) of the user folder, in MB.
export function workingMB(FS, dir = '/user') {
  try {
    let bytes = 0;
    for (const [name, node] of Object.entries(FS.lookupPath(dir).node.contents)) if (/\.(?:tmp|lng)$/i.test(name) && node.vault !== 'out' && node.vault !== 'lazy') bytes += node.contents?.length ?? 0;
    return bytes / 1048576;
  } catch { return undefined; }
}
// The data set of the next new game, from the text of settings.txt: a word of the engine's own list (options.c: 3.9.60, 3.9.65, 3.9.68), 'library:<id>' for one of the site's
// library as it came (isLibrary(folder): its id, or null), or 'own'.
const ORIGINAL = /^3\.9\.6[058]$/;
export function setOfSettings(text, isLibrary = () => null) {
  const v = /^[ \t]*database[ \t]*=[ \t]*(.*?)[ \t\r]*$/m.exec(text ?? '')?.[1] ?? '';
  if (!v) return '3.9.60';
  if (!v.startsWith('folder:')) return ORIGINAL.test(v) ? v : 'own';
  const id = isLibrary(v.slice(7));
  return id && /^[\w-]{1,60}$/.test(id) ? `library:${id}` : 'own';
}
// Which set each save of this browser was made from: a save does not say it. Known for games made here from now on.
export function saveSets({ storage = null } = {}) {
  const read = () => { const all = json(storage, SETS); return all && typeof all === 'object' && !Array.isArray(all) ? all : {}; };
  return {
    of: (name) => { const all = read(); return Object.hasOwn(all, name) ? String(all[name]) : null; },
    note(name, set) { const all = read(); if (!set || all[name] === set) return; delete all[name]; const list = Object.entries(all).slice(-KEEP_SETS + 1); keep(storage, SETS, Object.fromEntries([...list, [name, set]])); },
  };
}

// ---- The server's side ----

// The counts that one ended visit adds, as names of a day's `ends`: 'closed', 'app|closed', 'mb:50|closed' … {} for what is no such message.
// libraryName(id): the name of a set in the site's library, or null. system: of the browser (stats.mjs browserOf).
export function endCounts(body, { system = '', libraryName = () => null } = {}) {
  if (!body || !ENDS.includes(body.how)) return [];
  const out = [body.how], add = (k) => out.push(`${k}|${body.how}`);
  add(body.app === true ? 'app:app' : 'app:tab');
  if (/^[A-Za-z]{2,10}$/.test(system)) add(`system:${system}`);
  for (const k of Object.keys(RANGES)) { const from = typeof body[k] === 'number' ? inRange(k, body[k]) : null; if (from !== null) add(`${k}:${from}`); }
  if (Number.isInteger(body.season) && body.season >= 1990 && body.season < 2100) add(`season:${body.season}`);
  if (typeof body.set === 'string') {
    const id = /^library:([\w-]{1,60})$/.exec(body.set)?.[1], name = id ? libraryName(id) : ORIGINAL.test(body.set) ? body.set : null;
    add(`set:${name ? String(name).replace(/[|\n]/g, ' ').slice(0, 60) : 'own'}`);
  }
  return out;
}
