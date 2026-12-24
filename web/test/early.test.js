// Tests of early.mjs (early access: Club Legends get a new feature until its day) and of its routes.
// Run: cd web && npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { addDays, createEarly, isEarly, todayUTC, validDay } from '../early.mjs';
import { createCloud } from '../cloud.mjs';
import { badgeHtml, earlyDate, earlyState, entryState, lockedHtml } from '../early.js';
import { createS3 } from '../s3.mjs';
import { createStats } from '../stats.mjs';
import { createApp, manifestWithout } from '../server.mjs';
import { FEATURES, NO_DAY, RELEASED_BEFORE, needsOf } from '../features.js';
import { fakeGoogle, fakeS3 } from './fakes.mjs';

const ADMIN = 'an-admin-token-of-16-chars';
const NOV23 = Date.parse('2026-11-23T15:23:00Z');
let s3fake, s3, google, tmp;
before(async () => {
  s3fake = await fakeS3();
  google = await fakeGoogle();
  s3 = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-early-test-'));
  mkdirSync(join(tmp, 'game'));
  writeFileSync(join(tmp, 'manifest.tsv'), '');
});
after(() => { s3fake.close(); google.close(); rmSync(tmp, { recursive: true, force: true }); });

test('a day opens at 00:00 UTC', () => {
  assert.equal(todayUTC(NOV23), '2026-11-23');
  assert.equal(addDays('2026-11-23', 14), '2026-12-07');
  assert.equal(addDays('2026-12-25', 10), '2027-01-04');
  assert.equal(isEarly('2026-12-07', Date.parse('2026-12-06T23:59:59Z')), true);
  assert.equal(isEarly('2026-12-07', Date.parse('2026-12-07T00:00:00Z')), false);
  assert.equal(isEarly(null), false);
  assert.equal(validDay('2026-12-07'), true);
  for (const bad of ['7 Dec', '2026-13-01', '2026-02-30', '', null, 20261207]) assert.equal(validDay(bad), false, String(bad));
});

// The store in memory, with the versions (ETags) the conditional writes need. broken: it does not answer; before(key): called
// before each write (another server in between).
const memStore = (files = {}) => {
  const m = new Map(Object.entries(files).map(([k, v], i) => [k, { body: Buffer.from(JSON.stringify(v)), etag: `e${i}` }]));
  let n = 100;
  return { puts: [], broken: false, before: null, file: (k) => JSON.parse(m.get(k)?.body.toString() ?? 'null'),
    days() { return this.file('early/features.json'); }, release() { return this.file('early/release.json'); },
    write(k, v) { m.set(k, { body: Buffer.from(JSON.stringify(v)), etag: `e${n++}` }); },
    async getWithEtag(k) { if (this.broken) throw new Error('store down'); return m.get(k) ?? null; },
    async put(k, body, { ifMatch = null, ifAbsent = false } = {}) {
      if (this.broken) throw new Error('store down');
      this.before?.(k);
      if ((ifAbsent && m.has(k)) || (ifMatch && m.get(k)?.etag !== ifMatch)) return null;
      this.puts.push(k);
      m.set(k, { body, etag: `e${n++}` });
      return m.get(k).etag;
    } };
};
const at = (day, time = '10:00:00') => () => Date.parse(`${day}T${time}Z`);
const LIST = [{ key: 'old', name: 'Old', line: 'It is old.' }, { key: 'gone', name: 'Gone' }, { key: 'diary', name: 'Diary' }, { key: 'book', name: 'Book', needs: ['diary'] },
  { key: 'gift', name: 'Gift', everyone: true }, { key: 'party', name: 'Party', everyone: true }, { key: 'club', name: 'Club', legends: true }, { key: 'den', name: 'Den', legends: true }];
const OUT = ['old', 'gone', 'gift', 'club'];           // what the live site had
const make = (s3, day = '2026-12-25', o = {}) => createEarly({ s3, features: LIST, before: OUT, now: typeof day === 'function' ? day : at(day), ...o });
const DAYS = { old: '2026-12-30', gone: '2026-12-01', other: '2027-02-02' };

test('the first run on the main site: what was out keeps its day, every new key waits for the owner', async () => {
  const store = memStore({ 'early/features.json': DAYS }), e = make(store);
  assert.deepEqual(await e.hidden(), ['diary', 'book', 'party', 'den']);
  assert.deepEqual(await e.early(), { old: '2026-12-30' });
  assert.deepEqual(await e.opened(), { gone: '2026-12-01' });
  assert.deepEqual(store.days(), DAYS, 'the file of the live server stays as it is');
  assert.deepEqual(store.release(), { old: '2026-12-16', gone: '2026-11-17', diary: null, book: null, gift: '2026-12-25', party: null, club: '2026-12-25', den: null });
  assert.deepEqual(store.puts, ['early/release.json']);
  // Weeks later, and a build with one more key: still nothing by itself.
  const later = createEarly({ s3: store, features: [...LIST, { key: 'newer', name: 'Newer' }], before: OUT, now: at('2027-03-01') });
  assert.deepEqual(await later.hidden(), ['diary', 'book', 'party', 'den', 'newer']);
  assert.deepEqual(store.days(), DAYS);
});

test('a key with a day in the store already is released, also one the live site did not have', async () => {
  const store = memStore({ 'early/features.json': { ...DAYS, diary: '2027-01-16' } }), e = make(store);
  assert.deepEqual(await e.early(), { old: '2026-12-30', diary: '2027-01-16' });
});

test('two servers start at once: one list of releases, and the change of the owner stays', async () => {
  const store = memStore({ 'early/features.json': DAYS });
  store.before = (k) => { if (k === 'early/release.json') { store.before = null; store.write(k, { ...Object.fromEntries(LIST.map((f) => [f.key, '2026-12-01'])) }); } };
  assert.deepEqual(await make(store).hidden(), [], 'the one written meanwhile counts');
});

test('a feature through its three states, each day from 00:00 UTC', async () => {
  const store = memStore({ 'early/features.json': DAYS });
  let day = '2026-12-25', time = '10:00:00';
  const e = make(store, () => Date.parse(`${day}T${time}Z`));
  const state = async () => (await e.plan()).find((f) => f.key === 'diary').state;
  const who = async (o) => { const p = await e.page(o); return [p.hidden.includes('diary'), Boolean(p.unreleased?.includes('diary')), p.features.diary ?? null, p.opened.diary ?? null, p.released?.diary ?? null]; };
  const may = async (o) => e.allows('diary', o);
  const everybody = [{}, { level: 'squad' }, { level: 'legend' }, { level: 'legend', admin: true }];
  assert.deepEqual([await state(), await Promise.all(everybody.map(may))], ['hidden', [false, false, false, true]]);
  assert.deepEqual(await Promise.all(everybody.map(who)), [[true, false, null, null, null], [true, false, null, null, null], [true, false, null, null, null], [false, true, null, null, null]]);
  await e.change([{ key: 'diary', legends: '2027-01-02', everyone: '2027-01-16' }]);
  day = '2027-01-01'; time = '23:59:59';
  assert.deepEqual([await state(), await may({ level: 'legend' })], ['hidden', false], 'planned is not released');
  assert.equal((await e.page({ level: 'legend' })).features.diary, undefined, 'and nobody is told');
  day = '2027-01-02'; time = '00:00:00';
  assert.deepEqual([await state(), await Promise.all(everybody.map(may))], ['legends', [false, false, true, true]]);
  assert.deepEqual(await Promise.all(everybody.map(who)), [[false, false, '2027-01-16', null, null], [false, false, '2027-01-16', null, null],
    [false, false, '2027-01-16', null, '2027-01-02'], [false, false, '2027-01-16', null, '2027-01-02']]);
  day = '2027-01-16';
  assert.deepEqual([await state(), await may({}), await who({})], ['open', true, [false, false, null, '2027-01-16', null]]);
});

test('one wave is one change; no day for everyone; the features of one day', async () => {
  const store = memStore({ 'early/features.json': DAYS }), e = make(store);
  await e.hidden();
  store.puts.length = 0;
  const got = await e.change([{ key: 'diary', legends: '2026-12-25', everyone: null }, { key: 'book', legends: '2026-12-25', everyone: '2027-01-08' },
    { key: 'party', legends: '2026-12-25' }, { key: 'den', legends: '2026-12-25' }]);
  assert.deepEqual(store.puts, ['early/features.json', 'early/release.json'], 'the day for everyone first: a write that fails gives nobody more');
  assert.deepEqual(Object.fromEntries(got.map((f) => [f.key, [f.state, f.legends, f.everyone]])), { old: ['legends', '2026-12-16', '2026-12-30'], gone: ['open', '2026-11-17', '2026-12-01'],
    diary: ['legends', '2026-12-25', null], book: ['legends', '2026-12-25', '2027-01-08'], gift: ['open', '2026-12-25', '2026-12-25'], party: ['open', '2026-12-25', '2026-12-25'],
    club: ['legends', '2026-12-25', null], den: ['legends', '2026-12-25', null] });
  assert.deepEqual(store.days(), { ...DAYS, book: '2027-01-08' }, 'other keys stay; no day yet: nothing in the older file');
  const p = await e.page({});
  assert.deepEqual([p.features, p.noday], [{ old: '2026-12-30', diary: '2027-01-08', book: '2027-01-08' }, ['diary']], 'an older page, which does not know noday, reads a day 14 days on');
  assert.deepEqual(got.find((f) => f.key === 'book').needs, ['diary']);
  assert.deepEqual([got[0].line, got.find((f) => f.key === 'gift').only, got.find((f) => f.key === 'club').only], ['It is old.', 'everyone', 'legends']);
});

test('taken back: hidden at once for every player, whatever it was', async () => {
  const store = memStore({ 'early/features.json': DAYS }), e = make(store);
  await e.change(OUT.map((key) => ({ key, legends: null, everyone: null })));
  const p = await e.page({ level: 'legend' });
  assert.deepEqual([OUT.every((k) => p.hidden.includes(k)), p.features, p.opened, p.released], [true, {}, {}, {}]);
  assert.equal(await e.allows('gone', { level: 'legend' }), false);
  assert.deepEqual(await make(store).hidden(true), LIST.map((f) => f.key), 'a restarted server keeps it so');
});

test('what is refused, with nothing written', async () => {
  const store = memStore({ 'early/features.json': DAYS }), e = make(store);
  await e.hidden();
  store.puts.length = 0;
  const no = (list, want) => assert.rejects(e.change(list), want);
  await no([{ key: 'diary', legends: '2027-01-10', everyone: '2027-01-09' }], /cannot have it before Club Legends/);
  await no([{ key: 'diary', legends: null, everyone: '2027-01-09' }], /a day for Club Legends first/);
  await no([{ key: 'diary', legends: 'soon' }], /a day YYYY-MM-DD/);
  await no([{ key: 'diary', legends: '2027-01-10', everyone: '2027-02-30' }], /a day YYYY-MM-DD/);
  await no([{ key: 'nope', legends: '2027-01-10' }], /no such feature/);
  await no([{ key: 'den', legends: '2027-01-10', everyone: '2027-01-20' }], /for good/);
  await no([{ key: 'party', legends: '2027-01-10', everyone: '2027-01-20' }], /one day/);
  await no([{ key: 'diary', legends: '2027-01-10' }, { key: 'diary', legends: null }], /twice/);
  await no([{ key: 'book', legends: '2027-01-10' }, { key: 'diary', legends: 'x' }], /a day/);
  await no([], /changes/);
  await no(undefined, /changes/);
  assert.deepEqual(store.puts, []);
});

test('two admins at once: the second is told when the same feature moved, and another feature is never lost', async () => {
  const store = memStore({ 'early/features.json': DAYS }), a = make(store), b = make(store);
  const was = { legends: null, everyone: null };
  await b.hidden();                                   // b has the old answer in its cache
  await a.change([{ key: 'diary', legends: '2026-12-25', everyone: '2027-01-08', was }]);
  await assert.rejects(b.change([{ key: 'diary', legends: '2027-02-01', everyone: null, was }]), (err) => err.status === 409 && /changed meanwhile/.test(err.message));
  // b's write meets a's between its read and its write.
  store.before = (k) => { if (k === 'early/release.json') { store.before = null; store.write(k, { ...store.release(), party: '2026-12-25' }); } };
  await b.change([{ key: 'book', legends: '2026-12-25', everyone: null, was }]);
  assert.deepEqual([store.release().party, store.release().book, store.release().diary], ['2026-12-25', '2026-12-25', '2026-12-25']);
});

test('the store does not answer: what is not released stays hidden, what is open stays open', async () => {
  const store = memStore({ 'early/features.json': DAYS });
  let day = '2026-12-25', time = '10:00:00';
  const e = make(store, () => Date.parse(`${day}T${time}Z`));
  await e.change([{ key: 'diary', legends: '2026-12-25', everyone: '2026-12-26' }]);
  store.broken = true;
  day = '2026-12-28';
  assert.deepEqual([await e.hidden(), await e.opened()], [['book', 'party', 'den'], { gone: '2026-12-01', diary: '2026-12-26' }], 'the last answer holds, and its days go on');
  await assert.rejects(e.change([{ key: 'book', legends: '2026-12-28' }]), (err) => err.status === 503);
  await assert.rejects(e.plan(), (err) => err.status === 503, 'the admin page is not shown an old plan');
  // A server that never had an answer.
  const cold = make(store), p = await cold.page({ level: 'legend' });
  assert.deepEqual([p.hidden, p.features, p.unknown], [['diary', 'book', 'party', 'den'], {}, true]);
  assert.deepEqual([await cold.allows('old', {}), await cold.allows('diary', { level: 'legend' }), await cold.allows('diary', { admin: true })], [true, false, true]);
  store.broken = false;
  assert.deepEqual(store.release().diary, '2026-12-25', 'and nothing was written');
});

test('a file that is not a list of days is never written over', async () => {
  const store = memStore({ 'early/features.json': DAYS, 'early/release.json': ['x'] }), e = make(store);
  assert.deepEqual(await e.hidden(), ['diary', 'book', 'party', 'den']);
  assert.deepEqual([store.puts, store.release()], [[], ['x']]);
});

test('an answer holds for a minute, a failure for ten seconds', async () => {
  const store = memStore({ 'early/features.json': DAYS });
  let now = Date.parse('2026-12-25T10:00:00Z');
  const e = make(store, () => now), other = make(store, () => now);
  assert.equal((await e.hidden()).length, 4);
  await other.change([{ key: 'diary', legends: '2026-12-25', everyone: null }]);
  now += 59e3;
  assert.equal((await e.hidden()).length, 4);
  now += 2e3;
  assert.equal((await e.hidden()).length, 3);
});

test('a new store gives what was out before its 14 days, as ever', async () => {
  const store = memStore(), e = make(store);
  assert.deepEqual(await e.early(), { old: '2027-01-08', gone: '2027-01-08' });
  assert.deepEqual(await e.hidden(), ['diary', 'book', 'party', 'den']);
});

test('the preview hides nothing, changes nothing, and writes nothing', async () => {
  const store = memStore({ 'early/features.json': DAYS }), preview = make(store, '2026-12-25', { starts: false });
  const p = await preview.page({});
  assert.deepEqual([p.hidden, p.features], [[], { old: '2026-12-30', diary: '2027-01-08', book: '2027-01-08' }], 'a feature not released yet: early');
  assert.deepEqual(p.noday, ['diary', 'book']);
  assert.deepEqual([await preview.allows('party', {}), await preview.allows('diary', {}), await preview.allows('diary', { level: 'legend' })], [true, false, true]);
  await assert.rejects(preview.change([{ key: 'diary', legends: '2026-12-25' }]), (err) => err.status === 409 && /main site/.test(err.message));
  await assert.rejects(preview.set('old', null), (err) => err.status === 409);
  assert.deepEqual(store.puts, []);
  // Taken back on the main site: still there on the preview.
  await make(store).change([{ key: 'gone', legends: null, everyone: null }]);
  assert.deepEqual((await make(store, '2026-12-25', { starts: false }).page({})).hidden, []);
});

test('the server of before (dfa70246) reads the file as it did, and what it writes there counts', async () => {
  const store = memStore({ 'early/features.json': DAYS }), e = make(store);
  await e.change([{ key: 'diary', legends: '2026-12-25', everyone: null }, { key: 'old', legends: '2026-12-16', everyone: '2027-01-05' }]);
  for (const v of Object.values(store.days())) assert.equal(validDay(v), true, 'only days, as strings');
  assert.equal(store.days().old, '2027-01-05');
  store.write('early/features.json', { ...store.days(), old: '2026-12-20' });      // its admin page opened it
  assert.deepEqual((await make(store).opened()).old, '2026-12-20');
});

test('no day yet: 9999 is in no file and no answer, a feature the live site had included', async () => {
  const store = memStore({ 'early/features.json': DAYS }), e = make(store);
  await e.change([{ key: 'old', legends: '2026-12-16', everyone: null }, { key: 'diary', legends: '2026-12-25', everyone: null }]);
  assert.equal('old' in store.days(), false);
  const again = make(store, '2027-03-01'), p = await again.page({});
  assert.deepEqual([p.noday, p.features.old, 'old' in store.days()], [['old', 'diary'], '2027-03-15', false], 'a restart gives it no day by itself');
  const said = JSON.stringify([store.days(), store.release(), p, await again.page({ level: 'legend' }), await again.page({ level: 'legend', admin: true }), await again.plan(),
    await again.dates(), await again.early(), await again.opened(), await make(store, '2026-12-25', { starts: false }).page({})]);
  assert.ok(!said.includes('9999'), said);
  // A build of before gives it 14 days, which players then read: that day holds.
  store.write('early/features.json', { ...store.days(), old: '2027-03-15' });
  assert.deepEqual([(await make(store, '2027-03-02').page({})).noday, (await make(store, '2027-03-16').hidden()).includes('old')], [['diary'], false]);
});

test('a store that takes every write, whatever version is named: what is there afterwards is read, and said', async () => {
  const store = memStore({ 'early/features.json': DAYS }), put = store.put;
  store.put = (k, body) => put.call(store, k, body);
  const e = make(store);
  await e.hidden();
  let n = 0;
  const get = store.getWithEtag;
  // Another admin's write lands right after this one's.
  store.put = async (k, body) => { const got = await put.call(store, k, body); if (k === 'early/release.json' && !n++) store.write(k, { ...store.release(), diary: null }); return got; };
  await assert.rejects(e.change([{ key: 'diary', legends: '2026-12-25', everyone: null }]), (err) => err.status === 409 && /Diary/.test(err.message) && /look/.test(err.message));
  assert.ok((await e.hidden()).includes('diary'), 'and this server goes by what is there');
  // Written, and then the store is silent: said too, not taken as saved.
  store.put = async (k, body) => { const got = await put.call(store, k, body); if (k === 'early/release.json') store.getWithEtag = async () => { throw new Error('store down'); }; return got; };
  await assert.rejects(e.change([{ key: 'diary', legends: '2026-12-25', everyone: null }]), (err) => err.status === 503 && /read back/.test(err.message));
  store.getWithEtag = get;
});

test('set: the day for everyone alone', async () => {
  const store = memStore({ 'early/features.json': DAYS }), e = make(store);
  assert.equal((await e.set('old', '2027-01-01')).old, '2027-01-01');
  assert.equal((await e.set('old', null)).old, '2026-12-25', 'open now: today');
  await assert.rejects(e.set('nope', null), /no such feature/);
  await assert.rejects(e.set('old', 'soon'), /a day/);
  await assert.rejects(e.set('diary', null), /not released/);
  await assert.rejects(e.set('gift', '2027-01-01'), /every player's from the start/);
  await assert.rejects(e.set('club', '2027-01-01'), /for good/);
});

test('the list of features.js: what the live site had is all there, and every need is a feature', () => {
  const keys = FEATURES.map((f) => f.key);
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(RELEASED_BEFORE.length, 41);
  assert.deepEqual(RELEASED_BEFORE.filter((k) => !keys.includes(k)), []);
  for (const f of FEATURES) assert.deepEqual(needsOf(f).filter((k) => !keys.includes(k) || k === f.key), [], f.key);
});

test('the manifest names nothing of a feature not released', () => {
  const manifest = JSON.parse(readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
  const has = (hidden) => { const m = manifestWithout(manifest, hidden); return [Boolean(m.shortcuts), Boolean(m.file_handlers), m.screenshots.length, m.name === manifest.name]; };
  assert.deepEqual([has(['install-app', 'career-diary']), has(['career-diary']), has([])], [[false, false, 2, true], [true, true, 2, true], [true, true, 4, true]]);
});

test('/api/me says what is early, signed in or not; the admin routes change a day', async () => {
  const features = [{ key: 'scout2', name: 'Scout 2' }];
  const early = createEarly({ s3, features, before: ['scout2'] });
  const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 's'.repeat(40), google: google.google,
    log: () => {}, early, isAdmin: (e) => e === 'boss@example.com' });
  const server = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'), cloud, early,
    stats: createStats(), adminToken: ADMIN, admins: ['boss@example.com'] });
  const bare = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'), early });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  await new Promise((r) => bare.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`, bareBase = `http://127.0.0.1:${bare.address().port}`;
  try {
    const day = addDays(todayUTC(), 14);
    assert.deepEqual((await (await fetch(`${base}/api/me`)).json()).early, { legend: false, features: { scout2: day }, opened: {}, hidden: [] }, 'signed out');
    assert.deepEqual(await (await fetch(`${bareBase}/api/me`)).json(), { auth: false, early: { legend: false, features: { scout2: day }, opened: {}, hidden: [] } }, 'no accounts');
    google.user = { sub: '5000001', email: 'boss@example.com', email_verified: true, name: 'Boss' };
    const start = await fetch(`${base}/auth/google/start`, { redirect: 'manual' });
    const oauth = start.headers.getSetCookie()[0].split(';')[0];
    const atGoogle = await fetch(start.headers.get('location'), { redirect: 'manual' });
    const back = await fetch(atGoogle.headers.get('location'), { redirect: 'manual', headers: { cookie: oauth } });
    const cookie = back.headers.getSetCookie().filter((c) => c.startsWith('cm_session=')).map((c) => c.split(';')[0]).join('; ');
    assert.deepEqual((await (await fetch(`${base}/api/me`, { headers: { cookie } })).json()).early, { legend: true, features: { scout2: day }, opened: {}, hidden: [], unreleased: [], released: { scout2: todayUTC() } }, 'an admin');
    // The admin routes.
    const auth = { authorization: `Bearer ${ADMIN}` };
    const put = (body, headers = { ...auth, 'x-cm': '1' }) => fetch(`${base}/api/admin/early`, { method: 'PUT', body: JSON.stringify(body), headers: { 'content-type': 'application/json', ...headers } });
    assert.equal((await fetch(`${base}/api/admin/early`)).status, 401);
    let got = await (await fetch(`${base}/api/admin/early`, { headers: auth })).json();
    assert.deepEqual(got.features, [{ key: 'scout2', name: 'Scout 2', state: 'legends', legends: todayUTC(), everyone: day }]);
    assert.equal(got.readOnly, undefined);
    assert.equal(got.today, todayUTC());
    assert.equal((await put({ key: 'scout2', day: null }, { ...auth, origin: 'https://evil.example', 'x-cm': '1' })).status, 403, 'from another site');
    assert.equal((await put({ key: 'nope', day: null })).status, 404);
    assert.equal((await put({ key: 'scout2', day: '7 Dec' })).status, 400);
    got = await (await put({ key: 'scout2', day: null })).json();
    assert.deepEqual(got.features, [{ key: 'scout2', name: 'Scout 2', state: 'open', legends: todayUTC(), everyone: todayUTC() }]);
    assert.deepEqual((await (await fetch(`${base}/api/me`)).json()).early.features, {}, 'open to all now');
    assert.deepEqual((await (await fetch(`${base}/api/me`)).json()).early.opened, { scout2: todayUTC() }, 'and opened today, for What\'s new');
    assert.deepEqual((await (await fetch(`${bareBase}/api/me`)).json()).early.opened, { scout2: todayUTC() }, 'no accounts: the same');
    // Taken back in one wave: the players are told nothing but the key, an admin has it still.
    got = await (await put({ changes: [{ key: 'scout2', legends: null, everyone: null, was: { legends: todayUTC(), everyone: todayUTC() } }] })).json();
    assert.deepEqual(got.features, [{ key: 'scout2', name: 'Scout 2', state: 'hidden', legends: null, everyone: null }]);
    assert.deepEqual((await (await fetch(`${base}/api/me`)).json()).early, { legend: false, features: {}, opened: {}, hidden: ['scout2'] });
    assert.deepEqual((await (await fetch(`${base}/api/me`, { headers: { cookie } })).json()).early, { legend: true, features: {}, opened: {}, hidden: [], unreleased: ['scout2'], released: {} });
    assert.equal((await put({ changes: [{ key: 'scout2', legends: todayUTC(), everyone: null, was: { legends: todayUTC(), everyone: null } }] })).status, 409);
  } finally {
    server.close();
    bare.close();
  }
});

test('the preview\'s admin page only shows the days, and names the main site\'s', async () => {
  const early = make(memStore({ 'early/features.json': DAYS }), () => Date.now(), { starts: false });
  const server = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'), early, stats: createStats(), adminToken: ADMIN, mainUrl: 'https://main.example' });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/api/admin/early`, headers = { authorization: `Bearer ${ADMIN}` };
  try {
    const got = await (await fetch(url, { headers })).json();
    assert.deepEqual([got.readOnly, got.main, got.features.length], [true, 'https://main.example/admin#early', LIST.length]);
    const no = await fetch(url, { method: 'PUT', headers: { ...headers, 'x-cm': '1', 'content-type': 'application/json' }, body: JSON.stringify({ changes: [{ key: 'diary', legends: todayUTC() }] }) });
    assert.deepEqual([no.status, /main site/.test((await no.json()).error)], [409, true]);
  } finally { server.close(); }
});

test('the page helper: open, early for a Club Legend, locked for everyone else', () => {
  assert.equal(earlyState(null, 'x'), 'open');
  assert.equal(earlyState({ auth: false }, 'x'), 'open');
  assert.equal(earlyState({ early: { legend: false, features: { x: '2099-01-01' } } }, 'x'), 'locked');
  assert.equal(earlyState({ early: { legend: true, features: { x: '2099-01-01' } } }, 'x'), 'early');
  assert.equal(earlyState({ early: { legend: false, features: { x: '2099-01-01' } } }, 'y'), 'open');
  assert.equal(entryState({ locked: true, early: '2099-01-01' }), 'locked');
  assert.equal(entryState({ early: '2099-01-01' }), 'early');
  assert.equal(entryState({}), 'open');
  assert.match(earlyDate('2026-12-07'), /7/);
  const out = lockedHtml('2026-12-07', { signedIn: false, offer: { url: 'https://b/m' } });
  for (const want of ['Club Legends have it now', 'everyone from', 'Become a Club Legend', 'Sign in', 'https://b/m']) assert.ok(out.includes(want), want);
  assert.ok(!lockedHtml('2026-12-07', { signedIn: true, offer: { url: 'https://b/m' } }).includes('Sign in'), 'signed in: no Sign in');
  assert.ok(!lockedHtml('2026-12-07', { signedIn: true, offer: null }).includes('Become a Club Legend'), 'nothing to buy: no link');
  assert.match(badgeHtml(), /Early access/);
});

test('the page helper: a feature not released is locked with no line, an admin has it marked, no day yet has its own line', async () => {
  const E = await import('../early.js'), { FEATURES, NO_DAY, RELEASED_BEFORE } = await import('../features.js');
  const waits = FEATURES.map((f) => f.key).filter((k) => !RELEASED_BEFORE.includes(k)), key = waits[0], old = RELEASED_BEFORE[0];
  const player = { early: { legend: true, features: {}, hidden: [key] } }, admin = { early: { legend: true, features: {}, hidden: [], unreleased: [key] } };
  assert.deepEqual([earlyState(player, key), E.isHidden(player, key), earlyState(player, old)], ['locked', true, 'open']);
  assert.equal(lockedHtml(undefined, { signedIn: false, offer: { url: 'https://b/m' } }), '', 'no day known: no line');
  assert.deepEqual([earlyState(admin, key), E.isHidden(admin, key)], ['early', false]);
  assert.match(badgeHtml(admin, key), /Not released/);
  assert.match(badgeHtml(admin, old), /Early access/);
  const line = lockedHtml(NO_DAY, { signedIn: true });
  assert.ok(/no day for everyone yet/.test(line) && !/9999/.test(line), line);
  assert.equal(earlyState({ early: { legend: false, features: { x: NO_DAY } } }, 'x'), 'locked');
  // No answer of the server at all: what the live site had, and nothing newer.
  assert.deepEqual([E.isHidden(null, key), E.isHidden(null, old), E.hiddenKeys(null).length], [true, false, waits.length]);
});

test('the page helper: the gates name what is hidden, and "a b" stays while one of them is there', async () => {
  const { applyGates } = await import('../early.js'), { FEATURES } = await import('../features.js');
  const made = [], doc = { getElementById: (id) => made.find((x) => x.id === id) ?? null, createElement: () => ({}), head: { append: (x) => made.push(x) } };
  applyGates({ early: { features: {}, hidden: [] } }, doc);
  assert.equal(made[0].textContent, '');
  applyGates({ early: { features: {}, hidden: ['squad-planner'] } }, doc);
  assert.equal(made.length, 1, 'one rule, written again');
  assert.ok(made[0].textContent.startsWith('[data-gate]') && !made[0].textContent.includes('"squad-planner"') && made[0].textContent.includes(':not([data-gate~="injuries-bans"])'));
  assert.equal(made[0].textContent.match(/:not/g).length, FEATURES.length - 1);
});

test('the page takes noday from the answer: its own line, never the day an older page is given', async () => {
  const { withNoDays } = await import('../early.js'), { NO_DAY } = await import('../features.js');
  const me = withNoDays({ early: { legend: false, features: { x: '2027-01-08', y: '2027-01-08' }, noday: ['x'] } });
  assert.deepEqual(me.early.features, { x: NO_DAY, y: '2027-01-08' });
  assert.deepEqual([withNoDays(null), withNoDays({ auth: false })], [null, { auth: false }]);
});
