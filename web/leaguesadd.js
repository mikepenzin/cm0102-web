// Add leagues to a career, for the page: what can be added to a save now, and the work itself (features.js 'add-leagues'; the screen is
// web/app/src/leagues). The career's save is only read. The work makes a new save: the engine writes the career once more with a map, makes a
// second game with the added leagues in the career's season, the two are put together, the engine loads the result for the first time, and
// every check goes over what it writes (docs/research/2026-12-23-add-leagues-stage3.md). A save that fails one check is not given out.
import { SaveFile } from './savedit.js';
import { DATABASE_PARTS, MAX_NATIONS, NATIONS, PARTS, calendarOf, careerAgainst, dataSetAgainst, everyPlayer, nationsOf, openMonth } from './addleagues.js';
import { careerRun, donorRun, firstRun, loadRun } from './leaguesrun.js';

export { DATABASE_PARTS };
const HOME = 'England';                                  // the careers that were measured
export const LEFT_OUT = ['Argentina'];                   // measured from 2001 to 2003 only, and not offered in the first version (the orchestrator, 24 December 2026)

// Why nothing can be added to a career at all, for the player: the reason of addleagues.js by its first words, and the sentence.
const WHY = [
  ['leagues can be added only to a career with one manager', { key: 'This career has more than one manager, or none. Leagues can be added only to a career with one: choose another save.' }],
  ['leagues cannot be added while the manager of the career has a national team', { key: 'You manage a national team in this career. Leagues can be added only while you have none: come back with a save from after you have left it.' }],
  ['leagues can be added only while the manager of the career has a club', { key: 'You have no club in this career now. Take a job in the game, save, and come back.' }],
  ['this is not the database', { key: "This career was started with another database. For now, leagues can be added only to one with the game's own: choose another save." }],
  ['rules', { key: 'This career was started with Changing rules off, and that cannot be changed later. For now, leagues can be added only to one with them on: choose another save.' }],
  ['every player', { key: 'This career was started with Load every player on, and that cannot be changed later. For now, leagues can be added only to one with it off: choose another save.' }],
  ['home', { key: 'For now, leagues can be added only to a career that has the leagues of England: choose another save.' }],
  ['left out', { key: 'The leagues of this country cannot be added yet.' }],
  ['', { key: 'This save does not read as the game writes it, so no leagues can be added to it. Load it in the game, save it again, and try once more.' }],
];
const why = (reason) => { const { key } = WHY.find(([from]) => reason.startsWith(from))[1]; return Object.assign(new Error(reason), { key, vars: {} }); };
function against(file, database) {
  if (!calendarOf(file).season.rules) return why('rules');
  if (everyPlayer(file)) return why('every player');
  const no = careerAgainst(file, []) ?? dataSetAgainst(file, database);
  return no ? why(no.message) : nationsOf(file).get(HOME)?.byte ? null : why('home');
}

// What a save (a Blob) can take. { day: { day, year }, no: why nothing can be added (an Error with key and vars) or null, countries: [{ name, state, from }],
// room: how many more }. state: 'in' (in the career), 'open', 'later' (from: the first month it can be added, { month (0 January), year }), 'no'.
// database: the original's DATABASE_PARTS.
export async function careerIn(blob, database) {
  const file = await SaveFile.open(blob);
  await file.load(PARTS);
  const nations = nationsOf(file), names = Object.keys(NATIONS).filter((n) => nations.has(n)), day = calendarOf(file).today, count = [...nations.values()].filter((n) => n.byte).length;
  const countries = names.map((name) => {
    if (nations.get(name).byte) return { name, state: 'in', from: null };
    if (LEFT_OUT.includes(name)) return { name, state: 'no', from: null };
    if (!careerAgainst(file, [name])) return { name, state: 'open', from: null };
    const from = openMonth(name, day);
    return { name, state: from ? 'later' : 'no', from };
  });
  return { day, no: against(file, database), countries, room: MAX_NATIONS - count };
}

// The worker that merges and checks, as two calls.
function maker(stop) {
  const worker = new Worker(new URL('./leaguesmaker.js', import.meta.url), { type: 'module' });
  const ask = (message, transfer = []) => new Promise((ok, no) => {
    const stopped = () => no(new Error('stopped'));
    if (stop?.aborted) { stopped(); return; }
    stop?.addEventListener('abort', stopped, { once: true });
    worker.onerror = (e) => no(new Error(e.message || 'the worker did not start'));
    worker.onmessage = ({ data }) => { stop?.removeEventListener('abort', stopped); if ('answer' in data) ok(data.answer); else no(new Error(data.error)); };
    worker.postMessage(message, transfer);
  });
  return { merge: (merge) => ask({ merge }), check: (check) => ask({ check }), end: () => worker.terminate() };
}

export const STEPS = ['read', 'season', 'merge', 'load', 'check'];
// The save (a Blob) with these nations' leagues, as bytes: { bytes, made, added: { countries: [{ name, first }], cups: the names of those that wait, or null: some do } }. onStep(step): as each of STEPS begins; stop: an AbortSignal. An error of the
// engine or of a check has log: its lines, for the page's log.
export async function addTo({ blob, names, database, info, chosen, onStep = () => {}, onLog = () => {}, stop = null, runs = { careerRun, donorRun, firstRun, loadRun }, make = maker }) {
  const bytes = new Uint8Array(await blob.arrayBuffer()), file = new SaveFile(bytes), no = against(file, database) ?? (names.some((n) => LEFT_OUT.includes(n)) ? why('left out') : careerAgainst(file, names));
  if (no) throw no;
  const table = nationsOf(file), ids = names.map((n) => table.get(n).id), season = calendarOf(file).today.year, more = { stop, onLog };
  onStep('read');
  const { plain, map, raised } = await runs.careerRun(info, chosen, bytes, more);
  onStep('season');
  const { donor } = await runs.donorRun(info, chosen, { nations: ids, season, rules: true }, more);
  const work = make(stop);
  try {
    onStep('merge');
    const merged = await work.merge({ plain, map, raised, donor, names, database });
    onStep('load');
    const first = await runs.firstRun(info, chosen, merged.bytes, more);
    onStep('check');
    const { faults, told } = await work.check({ done: first.done, doneMap: first.map });
    if (faults.length) throw Object.assign(new Error(`the new save has ${faults.length} faults: ${faults[0]}`), { log: faults });
    await runs.loadRun(info, chosen, first.done, more);                                 // what no check of its bytes says: that the game loads it again
    // The engine says how many cups it did not make because their day is past (one whose clubs are not in the game is in no new game either); their names are told when that is how many the checks found.
    const waits = first.log.filter((l) => /new cups: \w+ \d+ not made, its first match is past/.test(l)).length;
    return { bytes: first.done, made: merged.made, added: { countries: names.map((name, i) => ({ name, first: told.first[i] })), cups: told.cups.length === waits ? told.cups : null } };
  } finally { work.end(); }
}
