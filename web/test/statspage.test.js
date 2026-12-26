// The page's side of the statistics (stats.js), with fake timers: play time counts only while the statistics are on,
// and what was counted is dropped when they are turned off (a check, 29 November 2026, sent 20 seconds played off).
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.document = { visibilityState: 'visible' };
globalThis.addEventListener = () => {};
const sent = [];
globalThis.fetch = async (path, o) => { sent.push({ path, body: JSON.parse(o.body) }); return { ok: true }; };

test('play time counts only while the statistics are on, and turning them off drops what was counted', async () => {
  mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'] });
  try {
    const { startStats, setStatsAllowed, setAccountStats } = await import('../stats.js');
    const flush = () => new Promise((r) => setImmediate(r));
    const beats = () => sent.filter((s) => s.path === '/api/stats/beat');
    const s = startStats({ info: { stats: { mode: 'optin' } }, state: () => null, isRunning: () => true });
    mock.timers.tick(20000);                           // played 20 s with the statistics off (not answered)
    await flush();
    assert.equal(beats().length, 0, 'off: nothing sent');
    setStatsAllowed(true);
    s.allowed();
    await flush();
    assert.equal(beats().at(-1).body.seconds, 0, 'turned on: none of the time played while off goes');
    mock.timers.tick(10000);                           // 10 s with them on
    s.allowed();
    await flush();
    assert.equal(beats().at(-1).body.seconds, 10, 'on: the time played since goes');
    mock.timers.tick(10000);                           // 10 s on, counted; then off and on again at once
    setStatsAllowed(false);
    setStatsAllowed(true);
    s.allowed();
    await flush();
    assert.equal(beats().at(-1).body.seconds, 0, 'turned off: what was counted and not sent is dropped');
    setStatsAllowed(false);
    mock.timers.tick(15000);                           // 15 s off
    setStatsAllowed(true);
    s.allowed();
    await flush();
    assert.equal(beats().at(-1).body.seconds, 0, 'nothing counts while off');
    // A signed-in account turned off: the same.
    mock.timers.tick(10000);
    setAccountStats('off');
    setAccountStats('on');
    s.allowed();
    await flush();
    assert.equal(beats().at(-1).body.seconds, 0, 'the account turned off: dropped too');
  } finally {
    mock.timers.reset();
  }
});

test('an error report names the save in play (its name only), and none when no game is open', async () => {
  mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });   // its beats wait on these, not on the test's end
  const { startStats, setStatsAllowed } = await import('../stats.js');
  setStatsAllowed(true);
  let inPlay = '/user/Leeds United 2002-11-01.sav';
  let signedIn = true;
  const s = startStats({ info: { stats: { mode: 'optin' } }, state: () => null, isRunning: () => true, inPlay: () => inPlay, signedIn: () => signedIn });
  const reports = () => sent.filter((x) => x.path === '/api/report');
  s.report('memory access out of bounds', ['a'], 'fail');
  await new Promise((r) => setImmediate(r));
  assert.equal(reports().at(-1).body.play, 'Leeds United 2002-11-01.sav', 'the save\'s name, without its folder');
  inPlay = null;
  s.report('boom', ['a'], 'fail');
  await new Promise((r) => setImmediate(r));
  assert.ok(!('play' in reports().at(-1).body), 'no game open: no field');
  inPlay = '/user/John Smith Leeds.sav';
  signedIn = false;
  s.report('boom', ['a'], 'fail');
  await new Promise((r) => setImmediate(r));
  assert.ok(!('play' in reports().at(-1).body), 'not signed in (a guest): no save name (code review C40)');
  mock.timers.reset();
});

// A No in another tab of this browser (its storage event): this tab stops too, also with an account whose Yes it still knows.
test('turned off in another tab: off here, until a Yes', async () => {
  mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  const heard = {}, before = globalThis.addEventListener; globalThis.addEventListener = (type, fn) => { (heard[type] ??= []).push(fn); };
  try {
    const { startStats, setStatsAllowed, setAccountStats, allowedHere } = await import('../stats.js');
    const told = []; setStatsAllowed(true); setAccountStats('on');
    const s = startStats({ info: { stats: { mode: 'optin' } }, state: () => null, onElsewhere: (on) => told.push(on) });
    const event = (key, newValue) => { for (const f of heard.storage ?? []) f({ key, newValue }); };
    assert.equal(s.counted, true);
    event('another', 'off'); assert.equal(s.counted, true);
    store.set('cm0102-stats', 'off'); event('cm0102-stats', null); event('cm0102-stats', 'off');
    assert.equal(s.counted, false, 'the account\'s Yes that this tab knows is older');
    const n = sent.length; s.ended({ how: 'closed' }); assert.equal(sent.length, n);
    setAccountStats('on'); assert.equal(s.counted, false, 'an account read before it does not turn them on');
    allowedHere(); assert.equal(s.counted, true, 'a Yes in this tab does');
    event('cm0102-stats', 'off'); store.set('cm0102-stats', 'on'); event('cm0102-stats', 'on'); assert.equal(s.counted, true, 'and one in the other tab');
    assert.deepEqual(told, [false, false, true]);
    // A No is always an event for the other tabs, also when the browser's answer was No before.
    const ops = [], { removeItem, setItem } = localStorage;
    store.set('cm0102-stats', 'off'); localStorage.removeItem = (k) => { ops.push(['gone', k]); removeItem(k); }; localStorage.setItem = (k, v) => { ops.push([v, k]); setItem(k, v); };
    setStatsAllowed(false); Object.assign(localStorage, { removeItem, setItem });
    assert.deepEqual(ops.filter(([, k]) => k === 'cm0102-stats').map(([v]) => v), ['gone', 'off']);
  } finally { globalThis.addEventListener = before; mock.timers.reset(); }
});
