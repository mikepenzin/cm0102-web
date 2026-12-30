// A host's reload is a pause (reloadpause.js; features.js online-reload-pause).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createReloadPause, ONLINE_SAVE_EVERY_MS, RESUME_MS, RESUME_STORE, KEY } from '../reloadpause.js';

function fakeOnline() {
  const o = { info: { state: 2, code: 'ABCDEFGH' }, game: { name: 'Sunday', database: '3.9.68' }, asks: 0, stops: [] };
  return Object.assign(o, {
    hostInfo: () => o.info,
    hostGame: () => o.game,
    askOnlineSave: () => { o.asks++; },
    stop: (opts) => { o.stops.push(opts ?? {}); },
  });
}
const memStore = () => { const m = new Map(); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

test('the key and the times: 5 minutes for the online save and the hold', () => {
  assert.equal(KEY, 'online-reload-pause');
  assert.equal(ONLINE_SAVE_EVERY_MS, 300000);
  assert.equal(RESUME_MS, 300000);
});

test('the online save is asked at once when the game is open, then every 5 minutes, only with the feature', () => {
  let t = 1000;
  const online = fakeOnline();
  let allowed = false;
  const rp = createReloadPause({ online, allowed: () => allowed, storage: memStore(), now: () => t });
  rp.tick();
  assert.equal(online.asks, 0);                       // not for this player
  allowed = true;
  rp.tick();
  assert.equal(online.asks, 1);
  t += ONLINE_SAVE_EVERY_MS - 1; rp.tick();
  assert.equal(online.asks, 1);
  t += 1; rp.tick();
  assert.equal(online.asks, 2);
  online.info = { state: 6, code: '' };               // the game closed
  rp.tick();
  online.info = { state: 2, code: 'ABCDEFGH' };
  rp.tick();
  assert.equal(online.asks, 3);                       // a new hosting asks at once
});

test('pagehide with the feature and an online save: the note, and the game waits (stop with reload)', () => {
  let t = 5000;
  const online = fakeOnline(), store = memStore();
  const rp = createReloadPause({ online, allowed: () => true, storage: store, now: () => t });
  rp.tick();
  rp.saved(true, { online: 'Sunday (online)', career: 'Sunday' });
  assert.equal(rp.pageHide(), true);
  assert.deepEqual(online.stops, [{ reload: true }]);
  assert.deepEqual(JSON.parse(store.m.get(RESUME_STORE)), { career: 'Sunday', game: 'Sunday', database: '3.9.68', code: 'ABCDEFGH', left: 5000 });
  // The next page: the note while it is younger than the hold.
  const next = createReloadPause({ online: fakeOnline(), allowed: () => true, storage: store, now: () => t + RESUME_MS - 1 });
  assert.equal(next.pending().career, 'Sunday');
  const late = createReloadPause({ online: fakeOnline(), allowed: () => true, storage: store, now: () => t + RESUME_MS });
  assert.equal(late.pending(), null);
  assert.equal(store.m.has(RESUME_STORE), false);     // an old note goes
});

test('pagehide without the feature, or with no online save yet: the game ends as before (C145)', () => {
  const online = fakeOnline(), store = memStore();
  const off = createReloadPause({ online, allowed: () => false, storage: store });
  off.saved(true, { online: 'Sunday (online)', career: 'Sunday' });
  assert.equal(off.pageHide(), false);
  const none = createReloadPause({ online, allowed: () => true, storage: store });
  assert.equal(none.pageHide(), false);
  assert.deepEqual(online.stops, [{}, {}]);
  assert.equal(store.m.has(RESUME_STORE), false);
});

test('a career this page restored, still at Manager Status (no online save can come there): a reload is a pause too', () => {
  const online = fakeOnline(), store = memStore();
  const page = () => createReloadPause({ online, allowed: () => true, storage: store, now: () => 7000 });
  const rp = page();
  online.info = { state: 0, code: '' };
  rp.restored?.({ career: 'Sunday', game: 'Sunday' });
  rp.tick();                                          // the walk's seconds, before the game is open
  online.info = { state: 2, code: 'ABCDEFGH' };
  rp.tick();
  assert.equal(rp.pageHide(), true);
  assert.deepEqual(online.stops.at(-1), { reload: true });
  assert.equal(rp.pending().career, 'Sunday');
  rp.clear();
  // Another game hosted, or that hosting closed and one of the same name opened: not that career.
  const other = page();
  other.restored({ career: 'Sunday', game: 'Another' });
  assert.equal(other.pageHide(), false);
  const closed = page();
  closed.restored({ career: 'Sunday', game: 'Sunday' });
  closed.tick();
  online.info = { state: 6, code: '' };
  closed.tick();
  online.info = { state: 2, code: 'JKLMNPQR' };
  closed.tick();
  assert.equal(closed.pageHide(), false);
  assert.equal(store.m.has(RESUME_STORE), false);
});

test('C171: storage that throws: no note, no throw, and the game ends as a normal leave (no hold)', () => {
  const bad = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); }, removeItem: () => { throw new Error('denied'); } };
  const online = fakeOnline();
  const rp = createReloadPause({ online, allowed: () => true, storage: bad });
  rp.saved(true, { online: 'Sunday (online)', career: 'Sunday' });
  assert.equal(rp.pageHide(), false);
  assert.deepEqual(online.stops, [{}]);               // stop() with no reload: friends see the host left at once
  assert.equal(rp.pending(), null);
  const nul = fakeOnline();
  const rn = createReloadPause({ online: nul, allowed: () => true, storage: null });
  rn.saved(true, { online: 'Sunday (online)', career: 'Sunday' });
  assert.equal(rn.pageHide(), false);                 // storage denied: no note can be kept
  assert.deepEqual(nul.stops, [{}]);
  assert.equal(createReloadPause({ online, allowed: () => { throw new Error('no account'); }, storage: null }).pageHide(), false);
});

test('a full storage (QuotaExceededError on setItem): the game ends as a normal leave', () => {
  const full = { getItem: () => null, setItem: () => { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; }, removeItem: () => {} };
  const online = fakeOnline();
  const rp = createReloadPause({ online, allowed: () => true, storage: full });
  rp.saved(true, { online: 'Sunday (online)', career: 'Sunday' });
  assert.equal(rp.pageHide(), false);
  assert.deepEqual(online.stops, [{}]);
});

test('a write that does not persist (getItem returns something else): the game ends as a normal leave', () => {
  const m = new Map();
  const lying = { getItem: () => null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  const online = fakeOnline();
  const rp = createReloadPause({ online, allowed: () => true, storage: lying });
  rp.saved(true, { online: 'Sunday (online)', career: 'Sunday' });
  assert.equal(rp.pageHide(), false);
  assert.deepEqual(online.stops, [{}]);
  const other = { getItem: () => '{"career":"X"}', setItem: () => {}, removeItem: () => {} };   // an older note stays: not ours
  const o2 = fakeOnline();
  const r2 = createReloadPause({ online: o2, allowed: () => true, storage: other });
  r2.saved(true, { online: 'Sunday (online)', career: 'Sunday' });
  assert.equal(r2.pageHide(), false);
  assert.deepEqual(o2.stops, [{}]);
});

test('restoreNetworkGame: the shared entry point asks the engine, and its end comes back once', async () => {
  const { restoreNetworkGame } = await import('../reloadpause.js');
  assert.equal(restoreNetworkGame({ module: {}, career: 'Sunday', game: 'Sunday' }), -2);   // an engine without the walk
  const calls = [], ends = [];
  const M = { _rt_web_play_network: () => {}, ccall: (name, ret, types, args) => { calls.push([name, ...args]); return -1; } };
  assert.equal(restoreNetworkGame({ module: M, career: 'Sunday', game: 'Sunday League', onEnd: (c) => ends.push(c) }), -1);
  assert.deepEqual(calls, [['rt_web_play_network', 'Sunday', 'Sunday League']]);
  M.rtResume(0);
  assert.deepEqual(ends, [0]);
  assert.equal(M.rtResume, null);
  const refused = { _rt_web_play_network: () => {}, ccall: () => 8 };
  assert.equal(restoreNetworkGame({ module: refused, career: 'Sunday', game: 'Sunday' }), 8);
  assert.equal(refused.rtResume, null);
});

test('the log says how long each online save took from its ask, whether one was still waiting, and that one failed', () => {
  let t = 1000;
  const online = fakeOnline(), lines = [];
  const rp = createReloadPause({ online, allowed: () => true, storage: memStore(), now: () => t, log: (l) => lines.push(l), visible: () => 'hidden' });
  rp.tick();
  t += 2300;
  rp.saved(true, { online: 'Sunday (online)', career: 'Sunday' });
  assert.match(lines.at(-1), /the online save ended \(Sunday \(online\)\.sav\), 2300 ms after its ask, page hidden/);
  t = 1000 + ONLINE_SAVE_EVERY_MS; rp.tick();
  t += ONLINE_SAVE_EVERY_MS; rp.tick();               // no human turn meanwhile: the ask before it was not taken
  assert.match(lines.at(-1), /is asked .*the ask of 300000 ms ago was not taken yet/);
  t += 40;
  rp.saved(false, null);
  assert.match(lines.at(-1), /the online save failed or could not run, 40 ms after its ask, page hidden/);
  // A failed save changes nothing of the resume: the last good one still names the career.
  assert.equal(rp.state.files.career, 'Sunday');
  t = 1000 + 3 * ONLINE_SAVE_EVERY_MS; rp.tick();
  assert.doesNotMatch(lines.at(-1), /not taken/);
});
