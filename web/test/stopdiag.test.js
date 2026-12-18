// Tests of the sudden-stop diagnostics of 18 December 2026 (docs/research/2026-12-18-sudden-stops.md): one write a
// heartbeat (batch), the tail kept when the log did not change, what the page and the player did last (activityLines),
// the game's day from the progress lines (gameDayOf), the load's memory line after "Processing, Please Wait ..."
// (loadDoneStep), and the tab's memory where the browser measures it (tabMemory). Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mountVisitMark } from '../lastvisit.js';
import { activityLines, gameDayOf, loadDoneStep, tabMemory, tabMemoryHow, cleanCrumb, crumbLines, createCrumbTracker } from '../breadcrumb.js';

const store = () => {
  const m = new Map(); let writes = 0;
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { writes++; m.set(k, String(v)); }, removeItem: (k) => m.delete(k), m, get writes() { return writes; } };
};

test('loadDoneStep: the end of a save\'s load as the engine writes it, "Processing, Please Wait ..." included', () => {
  assert.equal(loadDoneStep('Loading game data took 2.0 s'), 'Loading game data');
  assert.equal(loadDoneStep('Processing, Please Wait ... took 4.4 s'), 'Processing, Please Wait');
  assert.equal(loadDoneStep('Processing, Please Wait took 4.4 s'), 'Processing, Please Wait');
  assert.equal(loadDoneStep('Processing, Please Wait ...'), null, 'its start');
  assert.equal(loadDoneStep('Saturday 4th March 2006 (Afternoon) took 4.0 s'), null);
});

test('gameDayOf: the game\'s day from a progress line, nothing else', () => {
  assert.equal(gameDayOf('Saturday 4th March 2006 (Afternoon) took 4.0 s'), 'Saturday 4th March 2006 (Afternoon)');
  assert.equal(gameDayOf('Sunday 26th February 2006 (Afternoon)'), 'Sunday 26th February 2006 (Afternoon)');
  assert.equal(gameDayOf('Friday 21st August 2026 (Evening) took 2.5 s'), 'Friday 21st August 2026 (Evening)');
  assert.equal(gameDayOf('Processing, Please Wait ... took 4.4 s'), null);
  assert.equal(gameDayOf('Saving game data took 3.7 s'), null);
  assert.equal(gameDayOf('Loading /user/My Leeds 2006.sav took 1 s'), null, 'no path, no name');
});

test('batch: the breadcrumb and the heartbeat in one write; outside a batch each writes as before', () => {
  const s = store();
  let t = 0;
  const v = mountVisitMark({ storage: s, now: () => t });
  v.begin({ step: 'in the game' });
  const before = s.writes;
  v.batch(() => { v.crumb({ wasm: 896 * 1048576, phase: 'in game', at: t }); v.alive(['a', 'b'], { ran: 1 }); });
  assert.equal(s.writes, before + 1, 'one write for both');
  const m = JSON.parse(s.m.get('cm0102-visit'));
  assert.deepEqual(m.tail, ['a', 'b']);
  assert.equal(m.crumb.wasm, 896 * 1048576);
  v.alive(['c'], {});
  assert.equal(s.writes, before + 2);
  v.batch(() => v.batch(() => v.alive(['d'], {})));
  assert.equal(s.writes, before + 3, 'nested: one write at the end');
  v.batch(() => {});
  assert.equal(s.writes, before + 3, 'nothing to write: no write');
  v.end();
  v.batch(() => v.alive(['e'], {}));
  assert.equal(s.m.has('cm0102-visit'), false, 'ended: nothing written');
});

test('alive with same: the heartbeat keeps the tail it has (the log did not change), and still says it is alive', () => {
  const s = store();
  let t = 0;
  let scrubs = 0;
  const v = mountVisitMark({ storage: s, now: () => t, scrub: (l) => { scrubs++; return l; } });
  v.begin({ step: 'in the game' });
  v.alive(['a', 'b'], { ran: 1 });
  t = 5000;
  v.alive(['a', 'b', 'not read'], { ran: 6 }, { same: true });
  const m = JSON.parse(s.m.get('cm0102-visit'));
  assert.deepEqual(m.tail, ['a', 'b']);
  assert.equal(m.seenAt, 5000);
  assert.equal(m.ran, 6);
  assert.equal(scrubs, 1, 'the tail scrubbed once');
  v.begin({ step: 'in the game' });
  v.alive(['c'], {}, { same: true });
  assert.deepEqual(JSON.parse(s.m.get('cm0102-visit')).tail, ['c'], 'after a begin there is no tail to keep: made from the lines');
});

test('activityLines: what the engine and the player did last, and the game\'s day, as the report says it', () => {
  assert.deepEqual(activityLines({ workAgo: 1.2, inputAgo: 35, gameDay: 'Saturday 4th March 2006 (Afternoon)' }),
    ['page: at the last heartbeat the game was at work (its last work 1 s before), the player\'s last input 35 s before; the last game day in the log: Saturday 4th March 2006 (Afternoon)']);
  assert.deepEqual(activityLines({ workAgo: 40, inputAgo: 3 }),
    ['page: at the last heartbeat the game was waiting for the player (its last work 40 s before), the player\'s last input 3 s before']);
  assert.deepEqual(activityLines({ gameDay: 'Sunday 5th March 2006 (Afternoon)' }), ['page: at the last heartbeat: the last game day in the log: Sunday 5th March 2006 (Afternoon)']);
  assert.deepEqual(activityLines({}), []);
  assert.deepEqual(activityLines(null), []);
  assert.deepEqual(activityLines({ workAgo: 'x', inputAgo: -1, gameDay: '/user/a.sav' }), [], 'only numbers and a day');
});

test('tabMemory: measured only where the browser allows it (cross-origin isolated), else nothing and no wait', async () => {
  assert.equal(tabMemoryHow({ isolated: false, perf: { measureUserAgentSpecificMemory() {}, memory: {} } }), 'the JavaScript heap only (Chrome)');
  assert.equal(tabMemoryHow({ isolated: true, perf: { measureUserAgentSpecificMemory() {} } }), 'the whole tab (measureUserAgentSpecificMemory)');
  assert.equal(tabMemoryHow({ isolated: false, perf: {} }), 'none (this browser tells none)');
  assert.equal(await tabMemory({ isolated: false, perf: { measureUserAgentSpecificMemory: () => { throw new Error('never'); } } }), undefined);
  assert.equal(await tabMemory({ isolated: true, perf: { measureUserAgentSpecificMemory: async () => ({ bytes: 123456789 }) } }), 123456789);
  assert.equal(await tabMemory({ isolated: true, perf: { measureUserAgentSpecificMemory: async () => { throw new Error('SecurityError'); } } }), undefined);
});

test('the breadcrumb keeps the tab\'s memory, and the report line says it', () => {
  const c = cleanCrumb({ wasm: 896 * 1048576, tab: 1200 * 1048576, phase: 'in game', at: 1 });
  assert.equal(c.tab, 1200 * 1048576);
  assert.match(crumbLines({ crumb: c }, 2)[0], /the tab 1200 MB/);
});

test('the tracker puts the tab\'s memory into the breadcrumb when it has one', () => {
  const s = store();
  const v = mountVisitMark({ storage: s, now: () => 1 });
  v.begin({ step: 'in the game' });
  let tab;
  const tr = createCrumbTracker({ visit: v, now: () => 1, tab: () => tab });
  tr.tick();
  assert.equal(JSON.parse(s.m.get('cm0102-visit')).crumb.tab, undefined);
  tab = 700 * 1048576;
  tr.tick();
  assert.equal(JSON.parse(s.m.get('cm0102-visit')).crumb.tab, 700 * 1048576);
});
