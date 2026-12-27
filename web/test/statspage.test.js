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
    const { startStats, setStatsAllowed, setAccountStats, accountSaidYes, statsCounted } = await import('../stats.js');
    const told = []; setStatsAllowed(true); setAccountStats('on', 'A');
    const s = startStats({ info: { stats: { mode: 'optin' } }, state: () => null, onElsewhere: () => told.push(statsCounted('optin')) });
    const event = (key, newValue) => { for (const f of heard.storage ?? []) f({ key, newValue }); };
    assert.equal(statsCounted('optin'), true);
    event('another', 'off'); assert.equal(statsCounted('optin'), true);
    store.set('cm0102-stats', 'off'); event('cm0102-stats', null); event('cm0102-stats', 'off');
    assert.equal(statsCounted('optin'), false, 'the account\'s Yes that this tab knows is older');
    setAccountStats('on', 'A'); assert.equal(statsCounted('optin'), false, 'an account read before it does not turn them on');
    accountSaidYes('A'); assert.equal(statsCounted('optin'), true, 'a Yes in this tab does');
    // The other tab's account said No: its note names the account.
    event('cm0102-stats-no', '["B"]'); assert.equal(statsCounted('optin'), true, 'another account');
    event('cm0102-stats-no', '["A"]'); assert.equal(statsCounted('optin'), false);
    event('cm0102-stats-no', null); assert.equal(statsCounted('optin'), false, 'the server has it now: still a No here');
    accountSaidYes('A'); assert.equal(statsCounted('optin'), true);
    assert.deepEqual(told.filter((on) => !on), [false, false]);
    // A No is always an event for the other tabs, also when the browser's answer was No before.
    const ops = [], { removeItem, setItem } = localStorage;
    store.set('cm0102-stats', 'off'); localStorage.removeItem = (k) => { ops.push(['gone', k]); removeItem(k); }; localStorage.setItem = (k, v) => { ops.push([v, k]); setItem(k, v); };
    setStatsAllowed(false); Object.assign(localStorage, { removeItem, setItem });
    assert.deepEqual(ops.filter(([, k]) => k === 'cm0102-stats').map(([v]) => v), ['gone', 'off']);
  } finally { globalThis.addEventListener = before; mock.timers.reset(); }
});

// A signed-in player's No holds at once, whatever becomes of the request; the note of one not sent stays for the next visit.
test('an account\'s No: at once, through a late account, a failed request and a reload; a Yes ends it; another account is not touched', async () => {
  mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'] });
  const heard = {}, before = globalThis.addEventListener; globalThis.addEventListener = (type, fn) => { (heard[type] ??= []).push(fn); };
  try {
    store.clear();
    const load = (n) => import(`../stats.js?visit=${n}`), flush = async () => { for (let i = 0; i < 20; i++) await null; await new Promise((r) => setImmediate(r)); };
    const start = (m) => m.startStats({ info: { stats: { mode: 'optout' } }, state: () => null });
    const click = (id) => { for (const f of heard.click) f({ target: { id } }); };
    const { FEATURE_OF_ID } = await import('../usage.js'), feature = Object.keys(FEATURE_OF_ID)[0];
    let m = await load(1), s = start(m), asked = [], answers = [], id = 'A', nos = 0;
    const teller = (mod) => mod.createAccountTeller({ id: () => id, send: (on, who) => { asked.push(on); assert.equal(who, id, 'with the account that is meant'); return new Promise((r) => answers.push(r)); }, onNo: () => { nos++; } });
    let t = teller(m);
    m.setAccountStats('on', 'A'); assert.equal(m.statsCounted('optout'), true);
    mock.timers.tick(10000); click(feature); await flush();
    // The request is held back.
    const no = t.answer(false), n = sent.length;
    assert.equal(m.statsCounted('optout'), false, 'at once'); assert.equal(nos, 1); assert.equal(m.accountSaidNo(), true);
    click(feature); mock.timers.tick(200000); await flush(); s.report('boom', []);
    assert.equal(sent.length, n, 'no beat, no use, no report');
    m.setAccountStats('on', 'A'); assert.equal(m.statsCounted('optout'), false, 'an account that comes late with the old Yes');
    m.setAccountStats('on', 'B'); assert.equal(m.statsCounted('optout'), true, 'another account has its own answer');
    m.setAccountStats('on', 'A');
    assert.deepEqual(asked, [false]);
    answers.pop()(false); assert.equal(await no, 'failed');
    assert.equal(m.statsCounted('optout'), false, 'failed: still off here'); assert.equal(store.get('cm0102-stats-no'), '["A"]');
    // A new visit: the account still says Yes.
    m = await load(2); s = start(m); t = teller(m); asked = [];
    id = 'B'; m.setAccountStats('on', 'B'); assert.equal(m.statsCounted('optout'), true); t.retry(); await flush(); assert.deepEqual(asked, [], 'not sent for another account'); id = 'A';
    m.setAccountStats('on', 'A'); assert.equal(m.statsCounted('optout'), false, 'after a reload');
    t.retry(); t.retry(); await flush(); assert.deepEqual(asked, [false], 'sent again, once');
    answers.pop()(true); await flush(); assert.equal(store.has('cm0102-stats-no'), false, 'the server has it');
    assert.equal(m.statsCounted('optout'), false); t.retry(); await flush(); assert.deepEqual(asked, [false]);
    // A Yes that fails changes nothing; one that is taken does.
    let yes = t.answer(true); await flush(); assert.equal(m.statsCounted('optout'), false); answers.pop()(false); assert.equal(await yes, 'failed'); assert.equal(m.statsCounted('optout'), false);
    yes = t.answer(true); await flush(); answers.pop()(true); assert.equal(await yes, 'ok'); assert.equal(m.statsCounted('optout'), true);
    // No, then Yes, then No, while the first is on its way: one after the other, only the last of those that wait, and the last holds.
    asked = []; const a = t.answer(false); await flush(); const b = t.answer(true), c = t.answer(false); await flush();
    assert.deepEqual(asked, [false]); answers.pop()(true); await flush(); assert.equal(m.statsCounted('optout'), false);
    assert.deepEqual(asked, [false, false]); answers.pop()(true); await flush();
    assert.deepEqual([await a, await b, await c], ['superseded', 'superseded', 'ok']); assert.equal(m.statsCounted('optout'), false);
    // A Yes on its way, then a No: the Yes that is taken does not turn them on.
    asked = []; const y = t.answer(true); await flush(); const last = t.answer(false); answers.pop()(true); await flush(); assert.equal(m.statsCounted('optout'), false); answers.pop()(false); assert.equal(await last, 'failed'); await y;
    assert.equal(m.statsCounted('optout'), false); assert.equal(store.get('cm0102-stats-no'), '["A"]');
    // Another account signed in while a request waits: nothing goes for it.
    asked = []; id = 'B'; m.setAccountStats('on', 'B'); t.retry(); await flush(); assert.deepEqual(asked, []); assert.equal(m.statsCounted('optout'), true);
    // A No before the server has said who is signed in waits for that answer, through a new visit too (review C593).
    store.clear(); m = await load(3); s = start(m); id = null; t = teller(m); asked = [];
    m.saysNoEarly(); m.setStatsAllowed(false); assert.equal(m.statsCounted('optout'), false); assert.equal(store.get('cm0102-stats-no'), '["?"]');
    m = await load(4); s = start(m); t = teller(m); assert.equal(m.statsCounted('optout'), false);
    id = 'A'; m.accountKnown('A'); m.setAccountStats('on', 'A'); assert.equal(m.statsCounted('optout'), false, 'the account that is named has it'); assert.equal(store.get('cm0102-stats-no'), '["A"]');
    t.retry(); await flush(); assert.deepEqual(asked, [false]); answers.pop()(true); await flush(); assert.equal(store.has('cm0102-stats-no'), false);
    m = await load(5); s = start(m); m.saysNoEarly(); m.accountKnown(null); assert.equal(store.has('cm0102-stats-no'), false, 'nobody is signed in: the browser\'s own answer');
    m.setAccountStats('on', 'B'); assert.equal(m.statsCounted('optout'), true, 'one who signs in later has another answer');
    m.saysNoEarly(); m.setStatsAllowed(true); assert.equal(store.has('cm0102-stats-no'), false, 'a Yes ends it');
    m = await load(1); store.set('cm0102-stats-no', '["A"]');
    // The account is deleted: nothing of it stays.
    m.forgetAccountNo('A'); assert.equal(store.has('cm0102-stats-no'), false); m.setAccountStats('on', 'A'); assert.equal(m.statsCounted('optout'), true);
  } finally { globalThis.addEventListener = before; mock.timers.reset(); store.clear(); }
});
