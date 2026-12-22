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
  const s = createStats({ store, now: () => T + clock.h * H, version: v, log: () => {}, ...more });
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

test('a person\'s automatic reports: 20 a day are stored, the rest only counted; what people send stays listed', async () => {
  const { s, store } = site();
  const mine = await s.send({ anon: B, message: '', note: 'help', log: [], where: 'Help' }, null);
  for (let i = 0; i < 23; i++) await s.report(crash(), null);
  assert.equal([...store.m.keys()].filter((k) => /^reports\/\d/.test(k)).length, 21);
  assert.equal((await s.causes())[0].n, 23);
  assert.equal((await s.report(crash('0051cb90', 0, B), null)).key?.startsWith('reports/'), true, 'another person\'s is stored');
  for (let p = 0; p < 12; p++) for (let i = 0; i < 20; i++) await s.report(crash('0051cb90', 0, `${10000000 + p}-1234-4234-8234-123456789abc`), null);
  const list = await s.errorsList();
  assert.equal(list.filter((r) => !r.sent).length, 200);
  assert.ok(list.some((r) => r.key === mine.key), 'not pushed out by automatic ones');
  assert.ok((await s.summary()).reports.some((r) => r.key === mine.key), 'nor off the admin page');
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
    assert.equal((await ask('another-token-of-16-chars', '', { cause: causes[0].id, state: 'open' })).status, 403);
  } finally { server.close(); rmSync(tmp, { recursive: true, force: true }); }
});
