// The engine's runs for "add leagues to a career" (docs/research/2026-12-23-add-leagues-stage2.md): each in a Worker of
// its own (leaguesworker.js), one after the other, never beside an open game. An ended Worker holds no memory.
import { engineUrl } from './engine.js';
import { stopsTheRun, wrongLines } from './enginelog.js';

const OPEN = ['wait screen:0x823950', '300 click 522 272', '600 click 662 524', 'wait setup'];
const NEW = ['200 click 277 177', 'wait leagues', '200 click 705 572'];
const LOAD = ['200 click 277 242', '600 click 445 257', '1000 click 705 573'];

// Every run starts as those that measured the months did (docs/research/2026-12-24-add-leagues-by-month.md), whatever the engine and the player choose: the Worker's
// user folder holds only this settings.txt, no game.cfg, and the size of the new game's database is named (first_database.c would give Normal).
// One run. info: files.json; chosen: the engine (engine.js pickEngine). run: { steps, env, options, save, want }.
// stop: an AbortSignal, whose abort ends the Worker at once. Answers { files, memory, seconds, started, log }.
export function engineRun(info, chosen, { steps, env = {}, options = {}, save = null, want }, { stop = null, onLog = () => {} } = {}) {
  return new Promise((ok, bad) => {
    const worker = new Worker('/leaguesworker.js'), log = [], url = (name) => new URL(engineUrl(chosen, name), location.href).href;
    let started = null, outside = 0;
    const end = (fn, v) => { worker.terminate(); stop?.removeEventListener('abort', stopped); fn(v); };
    const fail = (why) => end(bad, Object.assign(new Error(why), { log }));
    const stopped = () => fail('stopped');
    if (stop?.aborted) { fail('stopped'); return; }
    stop?.addEventListener('abort', stopped);
    worker.onerror = (e) => fail(e.message || 'the Worker did not start');
    worker.onmessage = ({ data: m }) => {
      if (m.log !== undefined) { log.push(m.log); onLog(m.log); if (stopsTheRun(m.log)) { fail(m.log); return; } }
      if (m.started) started = m.started;
      if (m.outside) { outside += m.bytes; log.push(`page: ${m.outside} read whole (${m.bytes} bytes)`); }
      if (m.error) fail(m.error);
      if (m.files) {
        const missing = want.filter((n) => !m.files[n]?.length), [wrong] = wrongLines(log);
        if (wrong) fail(wrong);
        else if (missing.length) fail(`${missing.join(', ')}: not written (code ${m.code})`);
        else end(ok, { files: m.files, memory: m.memory, seconds: m.seconds, started, outside, log });
      }
    };
    const files = info.files.map((f) => ({ path: f.path, size: f.size, url: new URL(`/game/${f.path.split('/').map(encodeURIComponent).join('/')}?v=${encodeURIComponent(f.v ?? '')}`, location.href).href }));
    const settings = Object.entries({ display: 'classic', database: '3.9.68', ...options }).map(([k, v]) => `${k} = ${v}\n`).join('');
    worker.postMessage({ engine: { js: url('cm0102_recomp.js'), wasm: url('cm0102_recomp.wasm') }, files, settings, save, want,
      env: { RECOMP_FIXED_CLOCK: '1', RECOMP_FIRST_DATABASE: 'minimum', RECOMP_SCRIPT: [...steps, '900000 quit'].join('; '), ...env } });
  });
}

// A new game of a season with these nations (their ids, the main one first) and no manager.
export const donorRun = (info, chosen, { nations, season, rules }, more) => engineRun(info, chosen, { steps: [...OPEN, ...NEW], want: ['samesave.sav'],
  options: { changing_rules: rules ? 'on' : 'off' }, env: { RECOMP_DONOR_LEAGUES: nations.join(','), RECOMP_START_SEASON: String(season) } }, more)
  .then((r) => ({ ...r, donor: r.files['samesave.sav'] }));

// The career loaded and saved as it is, with a map of which code wrote which bytes, and once more with the national teams' ids 1000
// higher.
export const careerRun = (info, chosen, bytes, more) => engineRun(info, chosen, { steps: [...OPEN, ...LOAD], want: ['samesave.sav', 'samesave.sav.map', 'raised.sav'],
  save: { name: 'a.sav', bytes }, env: { RECOMP_SAVE_AFTER_DAYS: '0', RECOMP_SAVE_RAISED: '1000', RECOMP_SAVE_MAP: '1' } }, more)
  .then((r) => ({ ...r, plain: r.files['samesave.sav'], map: r.files['samesave.sav.map'], raised: r.files['raised.sav'] }));

// The first load of the save with the added leagues, on an engine that then plays a new game's steps for the added nations (src/recomp_rt/win/
// leagues_run.c): it makes their season, and the save it writes is the player's.
export const firstRun = (info, chosen, bytes, more) => engineRun(info, chosen, { steps: [...OPEN, ...LOAD], want: ['samesave.sav', 'samesave.sav.map'],
  save: { name: 'a.sav', bytes }, env: { RECOMP_SAVE_AFTER_DAYS: '0', RECOMP_ADD_LEAGUES: '1', RECOMP_SAVE_MAP: '1' } }, more)
  .then((r) => ({ ...r, done: r.files['samesave.sav'], map: r.files['samesave.sav.map'] }));

// The new save loaded as the player will load it: the last check.
export const loadRun = (info, chosen, bytes, more) => engineRun(info, chosen, { steps: [...OPEN, ...LOAD], want: ['samesave.sav'],
  save: { name: 'a.sav', bytes }, env: { RECOMP_SAVE_AFTER_DAYS: '0' } }, more);
