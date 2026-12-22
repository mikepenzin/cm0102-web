// Error reports by cause on the server (stats.mjs, server.mjs): made-up reports only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStats, mergeStats } from '../stats.mjs';
import { createApp } from '../server.mjs';
import { versionedStore } from './memstore.mjs';

const A = '12345678-1234-4234-8234-123456789abc', B = '22345678-1234-4234-8234-123456789abc';
const T = Date.parse('2026-12-01T12:00:00Z'), H = 3600e3;
const eng = (h) => (T + h * H).toString(36);
const version = (n, h) => ({ release: String(n).repeat(12), game: '0.8.1', engines: { jspi: eng(h) } });
const frame = (a) => `page: at cm0102_recomp.wasm.f_${a} (https://site.example/x.wasm:wasm-function[1]:0x1)`;
const crash = (a = '0051cb90', h = 0, anon = A) => ({ anon, message: 'The game stopped: RuntimeError: unreachable', log: ['x', frame(a)], where: 'fail', engine: `jspi ${eng(h)}` });
// A server at time clock.t (hours after T) that runs version v.
function site(store = versionedStore(), clock = { h: 0 }, v = version(1, 0), more = {}) {
  const s = createStats({ store, now: () => T + clock.h * H, version: v, log: () => {}, settleMs: 0, ...more });
  return { s, store, clock };
}
const byCause = async (s) => (await s.causes()).map((c) => [c.label.split(' in ')[1] ?? c.label, c.n, c.state]);

test('reports of one fault are one cause; a state for it goes to every report of it, and to later ones', async () => {
  const { s, clock } = site();
  const one = await s.report(crash(), null), other = await s.report(crash('007163f0'), null);
  await s.report(crash('0051cb90', 0, B), null);
  const [c] = await s.causes();
  assert.deepEqual([c.n, c.people, c.state, c.known], [2, 2, 'open', true]);
  clock.h = 1;
  assert.deepEqual(await s.setCause(c.id, 'claude', 'boss'), { cause: c.id, state: 'claude', reports: 2 });
  clock.h = 2;
  await s.report(crash(), null);
  assert.deepEqual((await s.errorsList()).map((r) => r.state), ['claude', 'claude', 'open', 'claude']);
  // One report set on its own afterwards keeps its own state, also Open.
  clock.h = 3;
  await s.setState(one.key, 'open', 'boss');
  assert.equal((await s.errorsList()).find((r) => r.key === one.key).state, 'open');
  assert.equal((await s.causes()).find((x) => x.id === c.id).state, null, 'its reports are in two states');
  assert.equal((await s.errorsList()).find((r) => r.key === other.key).state, 'open');
});

test('fixed in a version: an old tab does not open it, a version with the fix does, at once and for good', async () => {
  const store = versionedStore(), clock = { h: 0 };
  const old = site(store, clock).s;
  await old.noteVersion();
  await old.report(crash(), null);
  const [c] = await old.causes();
  await old.flush();                                            // as a server that stops does
  clock.h = 1;
  const next = site(store, clock, version(2, 1)).s;             // a deploy
  await next.noteVersion();
  clock.h = 2;
  assert.equal((await next.setCause(c.id, 'fixed', 'boss', 'live')).state, 'fixed');
  clock.h = 3;
  await next.report(crash('0051cb90', 0, B), null);             // an old tab
  assert.deepEqual(await byCause(next), [['0x51cb90', 2, 'fixed']]);
  clock.h = 4;
  const { key } = await next.report(crash('0051cb90', 1, B), null);
  let now = (await next.causes())[0];
  assert.deepEqual([now.state, now.back], ['open', true]);
  assert.deepEqual(now.history.map((h) => [h.state, h.auto ?? false]), [['fixed', false], ['open', true]]);
  assert.equal(now.history[1].engine, `jspi ${eng(1)}`);
  assert.equal((await next.errorsList()).find((r) => r.key === key).back, true);
  assert.equal((await next.errorsList()).filter((r) => r.state === 'fixed').length, 2, 'those covered before stay fixed');
  await next.flush();
  now = (await site(store, clock, version(2, 1)).s.causes())[0];
  assert.equal(now.back, true, 'on the other machine too');
  clock.h = 5;
  await next.setCause(c.id, 'fixed', 'boss', 'next');
  now = (await next.causes())[0];
  assert.deepEqual([now.state, now.back], ['fixed', undefined]);
});

// What the server of before the causes does with the store (stats.mjs of 21 December 2026): it writes states.json without a
// look whether it changed (two steps here, so that another write can come between), a line whole, and none for Open.
function before(store, t) {
  const STATES = 'reports/states.json';
  let all;
  const s = { read: async () => { all = JSON.parse((await store.get(STATES)) ?? '{}'); return all; },
    write: async (key, state) => { if (state === 'open') delete all[key]; else all[key] = { state, by: 'old', at: new Date(t()).toISOString() }; await store.put(STATES, Buffer.from(JSON.stringify(all))); },
    set: async (key, state) => { await s.read(); await s.write(key, state); } };
  return s;
}

test('a server of before the causes on the same store: each reads what the other set, and nothing set is lost', async () => {
  const store = versionedStore(), clock = { h: 0 }, { s } = site(store, clock), old = before(store, () => T + clock.h * H);
  const keys = [];
  for (const x of ['00500000', '00500000', '00500001']) keys.push((await s.report(crash(x), null)).key);
  const [one, two, three] = keys, at = () => { clock.h++; };
  // The list may show a copy of 10 seconds ago: each step here is an hour later.
  const stateOf = async (key) => (await s.errorsList()).find((r) => r.key === key);
  const cause = (await stateOf(one)).cause.id;
  at(); await s.setCause(cause, 'notneeded', 'new');
  assert.deepEqual(Object.values(await old.read()), Array(2).fill({ state: 'notneeded', by: 'new', at: new Date(T + H).toISOString() }), 'a cause\'s state is in its reports\' lines, as the old server writes them');
  at(); await old.set(one, 'claude');
  at(); assert.deepEqual([(await stateOf(one)).state, (await stateOf(two)).state], ['claude', 'notneeded']);
  at(); await old.set(two, 'open');
  at(); assert.equal((await stateOf(two)).state, 'open', 'set back to Open there');
  at(); await s.setState(two, 'fixed', 'new');
  at(); await old.set(three, 'nofix');
  at(); assert.deepEqual((await stateOf(two)).past.map((p) => [p.state, p.noTime ?? false]), [['notneeded', false], ['open', true]], 'the history outlives the old server\'s writes');
  at(); await s.setState(three, 'open', 'new');
  assert.equal(three in await old.read(), false);
  at(); assert.deepEqual((await stateOf(three)).past.map((p) => p.state), ['nofix']);
  // The cause again: newer than what either set for one report.
  at(); await s.setCause(cause, 'fixed', 'new', 'next');
  at(); assert.deepEqual([(await stateOf(one)).state, (await stateOf(two)).state, (await old.read())[one].state], ['fixed', 'fixed', 'fixed']);
});

test('an old server\'s write that comes over a new state: the state is set again a moment later', async () => {
  const store = versionedStore(), clock = { h: 0 }, { s } = site(store, clock, undefined, { settleMs: 20 }), old = before(store, () => T + clock.h * H);
  const a = (await s.report(crash('00500000'), null)).key, b = (await s.report(crash('00500001'), null)).key;
  await old.read();
  clock.h = 1; await s.setState(a, 'claude', 'new');
  await old.write(b, 'nofix');                                  // read before, written after: a's line is gone
  assert.equal(a in JSON.parse(store.m.get('reports/states.json')), false);
  await new Promise((r) => setTimeout(r, 80));
  const all = JSON.parse(store.m.get('reports/states.json'));
  assert.deepEqual([all[a].state, all[b].state], ['claude', 'nofix']);
  clock.h = 2;
  assert.deepEqual((await s.errorsList()).map((r) => r.state).sort(), ['claude', 'nofix']);
});

test('the old server\'s copy of the object takes nothing of the causes with it', async () => {
  const store = versionedStore(), { s } = site(store);
  await s.report(crash(), null); await s.flush();
  const read = JSON.parse(store.m.get('stats/stats.json'));     // as an old server that starts now has it
  await s.report(crash('0051cb90', 0, B), null); await s.flush();
  const theirs = JSON.parse(store.m.get('stats/stats.json')), mine = structuredClone(read);
  mine.reports.unshift({ at: new Date(T + 1).toISOString(), id: `a:${B}`, message: 'x', key: 'reports/2026-12-01/9-x.json', engine: '', browser: 'other' });
  const out = mergeStats(read, mine, theirs);
  assert.deepEqual(Object.values(out.causes).map((c) => c.days), [{ '2026-12-01': 2 }]);
  assert.equal(out.reports.filter((r) => r.cause).length, 2);
});

const notices = () => { const sent = []; return { sent, on: true, notice: async (t) => { sent.push(t); } }; };
test('a fixed cause that comes back: one notice, of two servers, for a cause and version, with nothing a sender wrote', async () => {
  const store = versionedStore(), clock = { h: 0 }, n1 = notices(), n2 = notices(), silent = { on: false, notice: async () => assert.fail('off') };
  const first = site(store, clock).s;
  await first.noteVersion();
  await first.report(crash(), null);
  await first.report({ anon: A, message: 'Mum\'s phone 0123 broke', log: ['x'], where: 'x' }, null);
  await first.flush();
  clock.h = 1;
  const a = site(store, clock, version(2, 1), { notifyBack: n1, site: 'https://site.example/' }).s, b = site(store, clock, version(2, 1), { notifyBack: n2 }).s, c = site(store, clock, version(2, 1), { notifyBack: silent }).s;
  await a.noteVersion();
  for (const x of await a.causes()) await a.setCause(x.id, 'fixed', 'boss', 'live');
  await b.causes();
  clock.h = 2;
  const again = { ...crash('0051cb90', 1, B), release: '2'.repeat(12) };
  await c.report(again, null);
  assert.equal(n1.sent.length + n2.sent.length, 0, 'the server that took it has no webhook');
  await Promise.all([a.report(again, null), b.report(again, null), a.tick(), b.tick()]);
  assert.equal(n1.sent.length + n2.sent.length, 1, 'one');
  assert.match([...n1.sent, ...n2.sent][0], /a fixed error came back: Crash, unreachable, in 0x51cb90\. On the site, in version 222222222222\./);
  for (let i = 0; i < 3; i++) { clock.h++; await a.report(again, null); await b.tick(); }
  assert.equal(n1.sent.length + n2.sent.length, 1, 'more reports: no more notices');
  // Said to be fixed once more, and back in the same version: told already. In a later one: a new notice.
  const id = (await a.causes()).find((x) => x.kind === 'crash').id;
  clock.h++; await a.setCause(id, 'fixed', 'boss', 'live');
  clock.h++; await a.report(again, null);
  assert.equal(n1.sent.length + n2.sent.length, 1);
  clock.h++; await a.setCause(id, 'fixed', 'boss', 'next');
  clock.h++; const d = site(store, clock, version(3, 9), { notifyBack: n1 }).s; await d.noteVersion();
  clock.h++; await d.report({ ...again, release: '3'.repeat(12) }, null);
  assert.equal(n1.sent.length + n2.sent.length, 2);
  // A page error's words are the sender's.
  clock.h++; await a.report({ anon: B, message: 'Mum\'s phone 0123 broke', log: ['x'], where: 'x', release: '2'.repeat(12) }, null);
  const all = [...n1.sent, ...n2.sent];
  assert.equal(all.length, 3);
  assert.match(all.find((t) => /page/.test(t)), /came back: an error of the page\./);
  assert.doesNotMatch(all.join(' '), /Mum|12345678|22345678/);
});

test('a report the other server took, one of before the causes: it opens the cause here a little later', async () => {
  const store = versionedStore(), clock = { h: 0 }, n = notices(), { s } = site(store, clock, version(1, 0), { notifyBack: n });
  await s.noteVersion();
  await s.report(crash(), null);
  clock.h = 1; await s.setCause((await s.causes())[0].id, 'fixed', 'x', 'live');
  clock.h = 2; await s.flush();
  const key = `reports/2026-12-01/${T + 2 * H}-old.json`, at = new Date(T + 2 * H).toISOString(), body = crash('0051cb90', 0, B);
  await store.put(key, Buffer.from(JSON.stringify({ at, id: `a:${B}`, message: body.message, engine: body.engine, browser: 'x', where: 'fail', log: body.log })));
  const d = JSON.parse(store.m.get('stats/stats.json'));
  d.reports.unshift({ at, id: `a:${B}`, message: body.message, engine: body.engine, browser: 'x', key });
  await store.put('stats/stats.json', Buffer.from(JSON.stringify(d)));
  clock.h = 3; await s.report(crash('00401000'), null); await s.flush();        // the merge brings it
  clock.h = 4; await s.tick();
  const c = (await s.causes()).find((x) => /51cb90/.test(x.label));
  assert.deepEqual([c.state, c.back, n.sent.length], ['open', true, 1]);
});

test('the preview: its own version and the main site\'s, which may be of before the list; a fix in either', async () => {
  const store = versionedStore(), clock = { h: 5 };
  let main = version(1, 0);
  const p = site(store, clock, version(2, 5), { tag: { channel: 'preview', game: '0.8.1' }, mainVersion: async () => main }).s;
  await p.noteVersion();
  await p.report(crash('0051cb90', 0), null);
  const id = (await p.causes())[0].id;
  clock.h = 6;
  assert.equal((await p.setCause(id, 'fixed', 'x', 'live')).state, 'fixed');
  assert.deepEqual((await p.versionList()).map((v) => [v.release[0], v.runs]).sort(), [['1', ['live']], ['2', ['preview']]]);
  assert.equal(JSON.parse(store.m.get('reports/causes.json'))[id].history[0].fix.release, '1'.repeat(12));
  clock.h = 7; await p.setCause(id, 'fixed', 'x', 'preview');
  clock.h = 8; main = version(2, 5); await p.tick();            // promoted
  clock.h = 9;
  assert.deepEqual((await p.versionList())[0].runs, ['live', 'preview']);
  const live = site(store, clock, version(2, 5)).s;
  await live.report({ ...crash('0051cb90', 5, B), release: '2'.repeat(12) }, null);
  assert.equal((await live.causes())[0].back, true, 'the fix is live now');
  // The main site does not answer: the rest goes on.
  const down = versionedStore(), q = site(down, clock, version(2, 5), { tag: { channel: 'preview' }, mainVersion: async () => { throw new Error('504'); } }).s;
  await q.report(crash(), null);
  await q.tick();
  assert.equal(JSON.parse(down.m.get('stats/stats.json')).reports.length, 1);
  assert.equal((await q.setCause((await q.causes())[0].id, 'fixed', 'x', 'live')).status, 400);
});

test('a server that stops writes its statistics and asks nobody', async () => {
  const store = versionedStore(), { s } = site(store, { h: 0 }, version(2, 0), { tag: { channel: 'preview' }, mainVersion: () => new Promise(() => {}) });
  await s.report(crash(), null);
  await s.stop();
  assert.equal(JSON.parse(store.m.get('stats/stats.json')).reports.length, 1);
});

test('20 sent reports a person a day: an account, a browser, and without an id an address, kept in memory only', async () => {
  const store = versionedStore(), { s, clock } = site(store), other = site(store, clock).s;
  await other.ready;
  const note = (from, user = null, address = '') => from.send({ note: 'n', log: [], ...(user ? {} : address ? {} : { anon: A }) }, user, '', address);
  const all = await Promise.all(Array.from({ length: 23 }, () => note(s)));
  assert.deepEqual([all.filter((r) => r.key).length, all.filter((r) => r.status === 429 && r.limit === 20 && /20 reports today/.test(r.error)).length], [20, 3], 'at once too');
  assert.ok((await note(s, { sub: '1' })).key, 'another person');
  await s.flush(); await other.send({ note: 'x', anon: B }, null); await other.flush();
  assert.equal((await note(other)).status, 429, 'the other server knows after a flush');
  for (let i = 0; i < 20; i++) assert.ok((await note(s, null, '10.9.8.7')).key);
  assert.equal((await note(s, null, '10.9.8.7')).status, 429);
  assert.ok((await note(s, null, '10.9.8.8')).key);
  await s.flush();
  assert.equal([...store.m.values()].some((v) => String(v).includes('10.9.8')), false);
  clock.h = 12;                                                 // the next day (UTC)
  assert.ok((await note(s)).key);
});

test('an automatic report says the page\'s release: in its file and in the list', async () => {
  const { s, store } = site();
  const { key } = await s.report({ ...crash(), release: '1'.repeat(12) }, null);
  assert.equal(JSON.parse(store.m.get(key)).release, '1'.repeat(12));
  assert.equal((await s.errorsList())[0].release, '1'.repeat(12));
  const bad = await s.report({ ...crash(), release: '<b>' }, null);
  assert.equal('release' in JSON.parse(store.m.get(bad.key)), false);
});

test('a fix names a version the server ran; a class with no cause known takes no state', async () => {
  const { s } = site();
  await s.noteVersion();
  await s.report(crash(), null);
  await s.report({ anon: A, message: 'sudden stop: the last visit stopped while in the game', log: [], where: 'sudden stop' }, null);
  const all = await s.causes(), known = all.find((c) => c.known), stop = all.find((c) => c.kind === 'stop');
  assert.equal((await s.setCause(known.id, 'fixed', 'x', '0.9.9')).status, 400);
  assert.equal((await s.setCause(known.id, 'maybe', 'x')).status, 400);
  assert.equal((await s.setCause('0'.repeat(16), 'fixed', 'x')).status, 404);
  assert.equal((await s.setCause('__proto__', 'fixed', 'x')).status, 404);
  assert.match((await s.setCause(stop.id, 'fixed', 'x')).error, /cause/);
  assert.equal((await s.setCause(known.id, 'nofix', 'x', 'live')).status, 400, 'a fix goes with Fixed only');
  assert.equal((await s.setCause(known.id, 'fixed', 'x', '1'.repeat(12))).state, 'fixed');
});

test('two servers and two admins at once lose no state', async () => {
  const store = versionedStore(), a = site(store).s;
  const keys = [];
  for (const x of ['00500000', '00500001', '00500002', '00500003']) keys.push((await a.report(crash(x), null)).key);
  await a.flush();
  const b = site(store).s;
  const ids = Object.fromEntries((await a.errorsList()).map((r) => [r.key, r.cause.id]));
  const done = await Promise.all([a.setState(keys[0], 'fixed', 'a'), b.setState(keys[1], 'nofix', 'b'), a.setCause(ids[keys[2]], 'claude', 'a'), b.setCause(ids[keys[3]], 'feature', 'b')]);
  assert.ok(done.every((r) => !r.error), JSON.stringify(done));
  const want = ['fixed', 'nofix', 'claude', 'feature'];
  for (const s of [site(store).s, site(store).s]) {
    const list = await s.errorsList();
    assert.deepEqual(keys.map((k) => list.find((r) => r.key === k).state), want);
  }
});

test('a cause the other server has not heard of yet: a report of it, from its file, shows it is one', async () => {
  const store = versionedStore(), a = site(store).s, b = site(store).s;
  await b.ready;
  const { key } = await a.report(crash(), null), [c] = await a.causes();
  assert.equal((await b.setCause(c.id, 'claude', 'x')).status, 404);
  assert.equal((await b.setCause('0'.repeat(16), 'claude', 'x', null, key)).status, 404, 'a report of another cause does not');
  assert.equal((await b.setCause(c.id, 'claude', 'x', null, key)).state, 'claude');
  await a.flush();
  assert.equal((await site(store).s.errorsList())[0].state, 'claude');
});

test('states of before stay; a report\'s last states are kept with who and when', async () => {
  const store = versionedStore(), first = site(store).s;
  const { key } = await first.report(crash(), null);
  await first.flush();
  store.m.set('reports/states.json', Buffer.from(JSON.stringify({ [key]: { state: 'fixed', by: 'boss', at: '2026-12-01T12:30:00.000Z' } })));
  const { s, clock } = site(store, { h: 2 });
  assert.equal((await s.errorsList())[0].state, 'fixed');
  await s.setState(key, 'open', 'c');
  assert.deepEqual(await s.states(), {}, 'open: no entry, as before');
  clock.h = 3;
  await s.setState(key, 'claude', 'd');
  const [r] = await s.errorsList();
  assert.deepEqual(r.past.map((p) => [p.state, p.by]), [['fixed', 'boss'], ['open', 'c']]);
  for (let i = 0; i < 30; i++) await s.setState(key, i % 2 ? 'claude' : 'fixed', 'e');
  assert.equal((await s.errorsList())[0].past.length, 9);
});

test('old entries get their cause when the list is asked for: from the message, or from the file, a few files a time, once', async () => {
  const store = versionedStore(), { s: before } = site(store);
  for (let i = 0; i < 30; i++) await before.report(crash('0051cb90', 0, i % 2 ? A : B), null);
  await before.report({ anon: A, message: 'The game ended with code 70: "v3.9.68 league..cpp 3215" (at 0x685ebe)', log: [] }, null);
  await before.flush();
  const data = JSON.parse(store.m.get('stats/stats.json'));
  for (const r of data.reports) { delete r.cause; delete r.release; }
  delete data.causes;
  store.m.set('stats/stats.json', Buffer.from(JSON.stringify(data)));
  let files = 0;
  const get = store.get;
  store.get = (k) => { if (/^reports\/\d/.test(k)) files++; return get(k); };
  const { s } = site(store);
  await s.ready;
  assert.equal(files, 0, 'nothing at the start');
  let causes = await s.causes();
  assert.equal(files, 24);
  assert.equal(causes.find((c) => c.kind === 'box').n, 1);
  causes = await s.causes();
  assert.equal(files, 30);
  assert.deepEqual(causes.filter((c) => c.kind === 'crash').map((c) => [c.n, c.known]), [[30, true]]);
  await s.causes();
  await s.flush();
  await site(store).s.causes();
  assert.equal(files, 30, 'and never again');
});

test('a merge keeps what the other machine wrote in an entry this one gave its cause', () => {
  const r = { key: 'k', at: '2026-12-01', message: 'm' }, o = (x) => ({ people: {}, days: {}, today: { day: '2026-12-01', ids: [] }, reports: [x] });
  const out = mergeStats(o(r), o({ ...r, cause: { v: 1, id: 'c' } }), o({ ...r, save: { name: 'x' } }));
  assert.deepEqual(out.reports[0], { ...r, save: { name: 'x' }, cause: { v: 1, id: 'c' } });
});

test('the counts of causes: both machines\' parts, more than the list holds', async () => {
  const store = versionedStore(), a = site(store).s, b = site(store).s;
  await a.report(crash(), null); await b.report(crash(), null); await b.report(crash(), null);
  await a.flush(); await b.flush(); await a.flush();
  assert.deepEqual(await byCause(site(store).s), [['0x51cb90', 3, 'open']]);
});

test('a person\'s automatic reports: 20 of one cause a day are stored, 60 in all, and always the first of a cause', async () => {
  const { s, store } = site();
  const files = () => [...store.m.keys()].filter((k) => /^reports\/\d/.test(k)).length;
  const mine = await s.send({ anon: B, message: '', note: 'help', log: [], where: 'Help' }, null);
  for (let i = 0; i < 23; i++) await s.report(crash(), null);
  assert.equal(files(), 21);
  assert.equal((await s.causes())[0].n, 23, 'the rest are counted');
  // C254: another fault of the same person is seen.
  assert.match((await s.report(crash('00401000'), null)).key, /^reports/);
  assert.equal((await s.causes()).length, 2);
  for (const a of ['00402000', '00403000', '00404000']) for (let i = 0; i < 20; i++) await s.report(crash(a), null);
  assert.equal(files(), 1 + 60 + 1, '60 in all, and the first of the last cause');
  assert.equal((await s.causes()).length, 5);
  assert.equal((await s.report(crash('0051cb90', 0, B), null)).key?.startsWith('reports/'), true, 'another person\'s is stored');
  for (let p = 0; p < 12; p++) for (let i = 0; i < 20; i++) await s.report(crash('0051cb90', 0, `${10000000 + p}-1234-4234-8234-123456789abc`), null);
  const list = await s.errorsList();
  assert.equal(list.filter((r) => !r.sent).length, 200);
  assert.ok(list.some((r) => r.key === mine.key), 'not pushed out by automatic ones');
  assert.ok((await s.summary()).reports.some((r) => r.key === mine.key), 'nor off the admin page');
});

test('a report that is only counted still opens a fixed cause (C254)', async () => {
  const store = versionedStore(), clock = { h: 0 }, { s } = site(store, clock);
  await s.noteVersion();
  for (let i = 0; i < 20; i++) await s.report(crash(), null);
  clock.h = 1; await s.setCause((await s.causes())[0].id, 'fixed', 'x', 'live');
  clock.h = 2;
  assert.equal((await s.report(crash(), null)).key, null);
  const c = (await s.causes())[0];
  assert.deepEqual([c.state, c.back], ['open', true]);
});

test('a cause seen to be back in the list is written down then, and stays so without the report (C255)', async () => {
  const store = versionedStore(), clock = { h: 0 }, { s } = site(store, clock);
  await s.noteVersion();
  await s.report(crash(), null);
  clock.h = 1; await s.setCause((await s.causes())[0].id, 'fixed', 'x', 'live');
  await s.flush();
  // The old server's report: no cause, no look at the fixes.
  const at = new Date(T + 2 * H).toISOString(), body = crash('0051cb90', 0, B), key = `reports/2026-12-01/${T + 2 * H}-old.json`;
  await store.put(key, Buffer.from(JSON.stringify({ at, id: `a:${B}`, message: body.message, engine: body.engine, where: 'fail', log: body.log })));
  const d = JSON.parse(store.m.get('stats/stats.json'));
  d.reports.unshift({ at, id: `a:${B}`, message: body.message, engine: body.engine, browser: 'x', key });
  await store.put('stats/stats.json', Buffer.from(JSON.stringify(d)));
  clock.h = 3;
  const n = site(store, clock).s;                                              // a server that starts, before its first round
  assert.equal((await n.errorsList()).find((r) => r.key === key).back, true);
  const [record] = Object.values(JSON.parse(store.m.get('reports/causes.json')));
  assert.equal(record.history.at(-1).auto, true);
});

test('fixed on the preview, then promoted: a live report opens the cause, however the fix was named (C251)', async () => {
  for (const name of ['preview', '2'.repeat(12), eng(5)]) {
    const store = versionedStore(), clock = { h: 0 };
    const live = site(store, clock).s; await live.noteVersion();
    await live.report(crash(), null); await live.flush();
    clock.h = 5; const pre = site(store, clock, version(2, 5), { tag: { channel: 'preview' } }).s; await pre.noteVersion();
    clock.h = 6; await pre.setCause((await pre.causes())[0].id, 'fixed', 'x', name);
    clock.h = 7; await live.report(crash('0051cb90', 0, B), null);
    assert.equal((await live.causes())[0].state, 'fixed', `${name}: before the promote, the old build`);
    clock.h = 8; const promoted = site(store, clock, version(2, 5)).s; await promoted.noteVersion();
    clock.h = 9; await promoted.report(crash('0051cb90', 5, B), null);       // no release in it: its engine tells
    const c = (await promoted.causes())[0];
    assert.deepEqual([c.state, c.back], ['open', true], name);
  }
});

test('causes go 90 days after their last report and state', async () => {
  const { s, store, clock } = site();
  await s.report(crash(), null);
  await s.setCause((await s.causes())[0].id, 'fixed', 'x');
  clock.h = 24 * 100;
  await s.report(crash('00401000'), null);
  await s.setCause((await s.causes()).find((c) => /0x401000/.test(c.label)).id, 'claude', 'x');
  await s.flush();
  assert.equal(Object.keys(JSON.parse(store.m.get('reports/causes.json'))).length, 1);
  assert.equal(Object.keys(JSON.parse(store.m.get('stats/stats.json')).causes).length, 1);
});

test('the causes by route: the list, a state with a fix, for the admin and the support token; small answers stay small', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'cm-causes-')), gameDir = join(tmp, 'game'), buildDir = join(tmp, 'build');
  mkdirSync(gameDir); mkdirSync(buildDir);
  writeFileSync(join(gameDir, 'cm0102.exe'), 'x');
  const manifestPath = join(tmp, 'm.tsv');
  writeFileSync(manifestPath, 'x\t2\tcm0102.exe\n');
  const { s } = site();
  await s.noteVersion();
  await s.report(crash(), null);
  const SUPPORT = 'support-token-of-16-chars', ADMIN = 'a-token-of-16-chars-or-more';
  const server = createApp({ gameDir, buildDir, manifestPath, stats: s, adminToken: ADMIN, supportToken: SUPPORT });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/api/admin/errors`;
  const ask = (token, q = '', body = null) => fetch(url + q, { headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, ...(body ? { method: 'PUT', body: JSON.stringify(body) } : {}) });
  try {
    assert.equal('causes' in await (await ask(SUPPORT)).json(), false);
    const { causes, versions } = await (await ask(SUPPORT, '?causes=1')).json();
    assert.equal(causes.length, 1);
    assert.equal(versions[0].release, '1'.repeat(12));
    assert.equal((await ask(SUPPORT, '', { cause: causes[0].id, state: 'fixed', fixedIn: 'x' })).status, 400);
    assert.deepEqual(await (await ask(SUPPORT, '', { cause: causes[0].id, state: 'fixed', fixedIn: 'live' })).json(), { cause: causes[0].id, state: 'fixed', reports: 1 });
    assert.equal((await (await ask(ADMIN)).json()).reports[0].state, 'fixed');
    // An administrator's address goes to the signed-in admin page only.
    await s.setCause(causes[0].id, 'nofix', 'boss@example.org');
    await s.setState((await s.errorsList())[0].key, 'claude', 'boss@example.org');
    await s.setState((await s.errorsList())[0].key, 'fixed', 'boss@example.org');
    const told = await (await ask(SUPPORT, '?causes=1')).text();
    assert.doesNotMatch(told, /boss|example\.org/);
    assert.match(told, /"by":"admin"/);
    assert.equal((await ask('another-token-of-16-chars', '', { cause: causes[0].id, state: 'open' })).status, 403);
  } finally { server.close(); rmSync(tmp, { recursive: true, force: true }); }
});

test('a sender with no id is counted without keeping the address, and only for the day', async () => {
  let t = Date.parse('2026-12-22T10:00:00Z');
  const store = versionedStore(), s = createStats({ store, now: () => t, log: () => {}, settleMs: 0 });
  for (let i = 0; i < 20; i++) { t += 1000; assert.ok(!(await s.send({ note: 'n', log: [] }, null, '', '203.0.113.7')).error); }
  assert.equal((await s.send({ note: 'n', log: [] }, null, '', '203.0.113.7')).limit, 20);
  assert.ok(!(await s.send({ note: 'n', log: [] }, null, '', '203.0.113.8')).error, 'another address');
  assert.equal(s.senders().length, 2);
  await s.flush();
  const kept = s.senders().join() + JSON.stringify(s.data) + [...store.m.values()].map(String).join();
  assert.ok(!kept.includes('203.0.113'), 'in no file and not in memory');
  for (const x of s.senders()) assert.ok(!JSON.stringify(s.data).includes(x.slice(2)));
  t += 86400e3; await s.tick();
  assert.deepEqual(s.senders(), [], 'gone when the day ends');
});
