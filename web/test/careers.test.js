// Tests of the Career diary in the account (careers.mjs and its route in cloud.mjs) against the stand-ins of Google and
// the store: the switch off and on, who may, one record a career written only over the version it was made from, records
// of a newer page, the limits, an account deleted during a write or made anew. Run: cd web && npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCloud } from '../cloud.mjs';
import { createCareers } from '../careers.mjs';
import { createEarly } from '../early.mjs';
import { createS3 } from '../s3.mjs';
import { createApp } from '../server.mjs';
import { careerView, cleanCareer, MAX_ACCOUNT, removeCareer, sameCareer, setNote } from '../diary.js';
import { fakeEarly, fakeGoogle, fakeS3 } from './fakes.mjs';
import { careerOf, look, season } from './diary-fake.mjs';
import { createDiary } from '../diarybook.js';
import { createDiaryStore } from '../diarystore.js';
import { fakeIdb } from './idb-fake.mjs';
import { memFS } from './memfs.mjs';

let tmp, s3fake, google, s3;
const sites = {}, servers = [], logs = [];
before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-careers-test-'));
  mkdirSync(join(tmp, 'game'));
  writeFileSync(join(tmp, 'manifest.tsv'), '');
  s3fake = await fakeS3();
  google = await fakeGoogle();
  s3 = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  const early = createEarly({ s3, features: [] });
  for (const [name, diarySync] of [['on', true], ['off', undefined]]) {
    const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 'x'.repeat(40), google: google.google,
      cloudUsers: ['member@example.com'], log: (t) => logs.push(t), early, ...(diarySync ? { diarySync } : {}) });
    const server = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'), cloud, early });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    servers.push(server);
    sites[name] = { cloud, base: `http://127.0.0.1:${server.address().port}` };
  }
});
after(() => { for (const s of servers) s.close(); s3fake.close(); google.close(); rmSync(tmp, { recursive: true, force: true }); });

function browser(site = 'on') {
  const jar = new Map(), { base } = sites[site];
  const keep = (r) => {
    for (const c of r.headers.getSetCookie()) {
      const [pair, ...attrs] = c.split('; ');
      const [k, v] = [pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1)];
      if (attrs.includes('Max-Age=0') || v === '') jar.delete(k); else jar.set(k, v);
    }
    return r;
  };
  const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
  return {
    get: (path, headers = {}) => fetch(path.startsWith('http') ? path : `${base}${path}`, { redirect: 'manual', headers: { cookie: cookie(), ...headers } }).then(keep),
    send: (method, path, body, headers = {}) => fetch(`${base}${path}`, { method, body, redirect: 'manual', headers: { cookie: cookie(), 'x-cm': '1', ...headers } }).then(keep),
    async signIn(sub, email) {
      google.user = { sub, email, email_verified: true, name: 'A Player' };
      const start = await this.get('/auth/google/start?mode=page');
      await this.get((await fetch(start.headers.get('location'), { redirect: 'manual' })).headers.get('location'));
      this.me = (await (await this.get('/api/me')).json()).user;
      return this;
    },
    put(rec, base, headers = {}) { return this.send('PUT', `/api/careers/${rec.id}`, typeof rec.body === 'string' ? rec.body : JSON.stringify(rec), { 'x-cm-account': this.me.id, ...(base ? { 'x-base-etag': base } : {}), ...headers }); },
  };
}
// A Club Legend (a gift), and a member with Cloud Saves below it.
const legend = async (sub, site) => {
  await s3.put(`grants/${sub}.json`, Buffer.from(JSON.stringify({ sub, email: `${sub}@example.com`, by: 'test', level: 'legend', at: '2026-12-01T00:00:00Z' })));
  return browser(site).signIn(sub, `${sub}@example.com`);
};
const json = (r) => r.json();

test('the switch is off unless set: every call says so, nothing is written, and the export still works', async () => {
  const b = await legend('501', 'off'), rec = careerOf(1, 3);
  for (const r of [await b.get('/api/careers'), await b.get(`/api/careers/${rec.id}`), await b.put(rec, 'none')]) {
    assert.equal(r.status, 404);
    assert.equal((await json(r)).off, true);
  }
  assert.deepEqual((await s3.list('careers/501/')).length, 0);
  assert.deepEqual(await json(await b.get('/api/careers?file=1')), { careers: [] });
});

test('one record a career: written over the version it was made from only, and given back as it is', async () => {
  const b = await legend('502'), rec = cleanCareer(careerOf(1, 3));
  const list = await json(await b.get('/api/careers'));
  assert.deepEqual([list.account, list.careers], [b.me.id, []]);
  assert.equal(list.since, b.me.since);
  assert.match(list.since, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/, 'the whole time, not the day');
  assert.equal((await b.get(`/api/careers/${rec.id}`)).status, 404);
  const { etag } = await json(await b.put(rec, 'none'));
  assert.deepEqual((await json(await b.get('/api/careers'))).careers.map((c) => [c.id, c.etag]), [[rec.id, etag]], 'the list\'s ETag is the write\'s');
  const one = await json(await b.get(`/api/careers/${rec.id}`));
  assert.deepEqual([one.account, one.etag], [b.me.id, etag]);
  assert.ok(sameCareer(one.career, rec));
  assert.equal((await b.put(rec, 'none')).status, 409, 'there is one');
  assert.equal((await b.put(rec, undefined)).status, 409, 'no version named');
  assert.equal((await b.put(rec, '"other"')).status, 409);
  const [x, y] = [setNote(rec, Object.keys(rec.s)[0], 'one', 1000), setNote(rec, Object.keys(rec.s)[0], 'two', 1000)];
  assert.deepEqual((await Promise.all([b.put(x, etag), b.put(y, etag)])).map((r) => r.status).sort(), [200, 409], 'of two at once one is told to merge');
  // A removal is a write: names, seasons and notes go, whatever the page sent.
  const now = (await json(await b.get(`/api/careers/${rec.id}`)));
  assert.equal((await b.put({ ...x, gone: 5000 }, now.etag)).status, 200);
  assert.deepEqual(JSON.parse((await s3.getBuffer(`careers/502/${rec.id}.json`)).toString()), removeCareer(x, 5000));
  assert.equal((await b.send('DELETE', `/api/careers/${rec.id}`)).status, 405);
});

test('what is refused: signed out, no Cloud Saves, not a Club Legend, another account, no career', async () => {
  const rec = careerOf(2, 2), path = `/api/careers/${rec.id}`;
  assert.equal((await browser().get('/api/careers')).status, 401);
  assert.equal((await (await browser().signIn('503', 'free@example.com')).get('/api/careers')).status, 403, 'no Cloud Saves');
  const member = await browser().signIn('504', 'member@example.com');
  assert.equal(member.me.cloud, true);
  assert.equal((await member.get('/api/careers')).status, 403, 'early: a Club Legend\'s');
  assert.equal((await member.put(rec, 'none')).status, 403);
  const b = await legend('505');
  assert.equal((await b.put(rec, 'none', { 'x-cm-account': member.me.id })).status, 403, 'the page means another account');
  assert.equal((await b.put(rec, 'none', { 'x-cm': '' })).status, 403, 'not from this site');
  for (const body of ['not json', '[]', JSON.stringify({ ...rec, id: 'x' }), JSON.stringify({ ...rec, id: 'f'.repeat(24) })]) {
    assert.equal((await b.send('PUT', path, body, { 'x-cm-account': b.me.id, 'x-base-etag': 'none' })).status, 400, body.slice(0, 20));
  }
  for (const id of ['..%2f..%2faccounts', 'x', `${rec.id}0`]) assert.equal((await b.get(`/api/careers/${id}`)).status, 400, id);
  assert.equal((await s3.list('careers/505/')).length, 0);
});

test('open to everyone from its day: a member with Cloud Saves below Club Legend', async () => {
  const ask = async (at) => {
    let status = 0;
    const api = createCareers({ s3, on: true, idOf: (s) => s, levelOf: async () => 'squad', now: () => Date.parse(at),
      early: fakeEarly(() => ({ 'career-diary': '2027-01-16' }), { now: () => Date.parse(at) }) });
    await api.handle({ method: 'GET', headers: {}, resume() {} }, { writeHead: (s) => { status = s; }, end() {} }, new URL('http://x/api/careers'), { sub: '1' });
    return status;
  };
  assert.deepEqual([await ask('2027-01-15T23:59:00Z'), await ask('2027-01-16T00:00:00Z')], [403, 200]);
});

test('a record of a newer page: given back whole, never written over by an older one, never cut', async () => {
  const b = await legend('506'), rec = cleanCareer(careerOf(1, 2)), newer = { ...rec, v: 2, mood: 'glad' };
  assert.deepEqual([(await b.put(newer, 'none')).status, (await s3.list('careers/506/')).length], [409, 0], 'this server knows no version 2');
  const etag = await s3.put(`careers/506/${rec.id}.json`, Buffer.from(JSON.stringify(newer)));
  assert.deepEqual((await json(await b.get(`/api/careers/${rec.id}`))).career, newer);
  const r = await b.put(rec, etag);
  assert.deepEqual([r.status, (await json(r)).error], [409, 'newer']);
  assert.equal(JSON.parse((await s3.getBuffer(`careers/506/${rec.id}.json`)).toString()).mood, 'glad');
});

test('the limits: a career, the number of careers, the account; what is kept can always shrink', async () => {
  const b = await legend('507'), rec = cleanCareer(careerOf(1, 2));
  const why = async (r) => [r.status, (await json(r)).why];
  assert.deepEqual(await why(await b.send('PUT', `/api/careers/${rec.id}`, JSON.stringify({ ...rec, pad: 'x'.repeat(600 << 10) }), { 'x-cm-account': b.me.id, 'x-base-etag': 'none' })), [413, 'career']);
  // Stand-ins for the store's list: 200 careers, some of them removed.
  const put = (n, o) => s3fake.objects.set(`careers/507/${n.toString(16).padStart(24, '0')}.json`, { body: Buffer.from(JSON.stringify(o)), etag: `"e${n}"`, meta: {}, modified: new Date().toISOString(), type: 'application/json' });
  const seen = [...s3fake.objects.values()][0];
  assert.ok('body' in seen && 'etag' in seen, 'the stand-in store keeps its objects so');
  for (let i = 0; i < 200; i++) put(i + 1, { v: 1, id: '', gone: i < 1 ? 5 : 0, life: 0 });
  const { etag } = await json(await b.put(rec, 'none'));
  assert.ok(etag, '199 and one removed: room for one');
  const other = cleanCareer(careerOf(5, 2));
  assert.deepEqual(await why(await b.put(other, 'none')), [413, 'careers']);
  assert.equal((await b.put(removeCareer(other, 9), 'none')).status, 200, 'a removal is not a career');
  // 20 MB in the account.
  for (const k of [...s3fake.objects.keys()]) if (k.startsWith('careers/507/0000')) s3fake.objects.delete(k);
  for (let i = 0; i < 4; i++) s3fake.objects.set(`careers/507/${String(i).padStart(24, '0')}.json`, { ...seen, body: Buffer.alloc(MAX_ACCOUNT / 4), etag: `"b${i}"` });
  assert.deepEqual(await why(await b.put(other, 'none')), [413, 'account']);
  assert.equal((await b.put(removeCareer(rec, 9), etag)).status, 200, 'a removal makes room');
});

test('an account deleted during a write leaves no career; one made anew has another since', async () => {
  const b = await legend('508'), rec = cleanCareer(careerOf(1, 2));
  let there = true;
  const api = createCareers({ s3, on: true, idOf: () => 'me', levelOf: async () => 'legend', hasAccount: async () => { const was = there; there = false; return was; } });
  const put = async (r) => {
    let status = 0;
    const req = { method: 'PUT', headers: { 'x-cm-account': 'me', 'x-base-etag': 'none' }, resume() {}, async* [Symbol.asyncIterator]() { yield Buffer.from(JSON.stringify(r)); } };
    await api.handle(req, { writeHead: (s) => { status = s; }, end() {} }, new URL(`http://x/api/careers/${r.id}`), { sub: '599' });
    return status;
  };
  assert.equal(await put(rec), 200);
  assert.equal(await put(careerOf(3, 2)), 401);
  assert.deepEqual((await s3.list('careers/599/')).map((o) => o.key), [`careers/599/${rec.id}.json`]);
  assert.equal((await b.put(rec, 'none')).status, 200);
  const since = b.me.since;
  assert.equal((await b.send('DELETE', '/api/account')).status, 204);
  assert.equal((await s3.list('careers/508/')).length, 0);
  await b.signIn('508', '508@example.com');
  assert.ok(b.me.since > since, 'made anew, the same day');
});

test('a career in the account shows the same as before it went there; the logs hold no names', async () => {
  const b = await legend('510'), rec = cleanCareer(careerOf(1, 4));
  await b.put(rec, 'none');
  assert.deepEqual(careerView(cleanCareer((await json(await b.get(`/api/careers/${rec.id}`))).career)), careerView(rec));
  assert.ok(!logs.some((l) => l.includes(rec.name) || l.includes(rec.id)));
});

// The page's own side (diarybook.js) against this server, nothing in between but the cookie.
const pageOf = async (b, { idb = fakeIdb(), seasons = null } = {}) => {
  const FS = memFS();
  if (seasons) FS.writeFile('/user/a.sav', 'save');
  const diary = createDiary({ FS, dir: '/user', log: (t) => logs.push(t), store: createDiaryStore({ idb }), wait: async () => {}, setTimer: () => 0, clearTimer: () => {},
    storedBlob: async () => 'blob', readBlob: async () => 'blob', openReader: () => ({ look: async () => ({ g: 2010200, odd: [], places: [look(seasons)] }), end() {} }),
    fetch: async (path, { method = 'GET', headers = {}, body } = {}) => (method === 'GET' ? b.get(path, headers) : b.send(method, path, body, { 'x-cm': '', ...headers })) });
  await diary.setAccount(b.me.id, { cloud: b.me.cloud, since: b.me.since });
  await diary.refresh();
  return { diary, idb, b };
};

test('the page and the server together: two devices, a note on each, a removal, an account made anew, the switch off', async () => {
  const seasons = [season(2001), season(2002, { seed: 1 })], one = await pageOf(await legend('520'), { seasons }), two = await pageOf(await legend('520'));
  assert.deepEqual([one.diary.status().cloud, two.diary.status().cloud], ['on', 'on']);
  const { id } = two.diary.list()[0], keys = two.diary.career(id).seasons.map((s) => s.key);
  await one.diary.setNote(id, keys[0], 'from one'); await two.diary.setNote(id, keys[1], 'from two');
  for (let i = 0; i < 3; i++) { await one.diary.sync(); await two.diary.sync(); }
  for (const { diary } of [one, two]) assert.deepEqual(diary.career(id).seasons.map((s) => s.note?.text), ['from one', 'from two']);
  const etag = async () => (await s3.list(`careers/520/`))[0].etag, was = await etag();
  await one.diary.sync(); await two.diary.sync();
  assert.equal(await etag(), was, 'nothing new: nothing written');
  // Deleted, and made again by the same person: the page that knew the old one starts afresh.
  const old = one.b.me.since;
  assert.equal((await one.b.send('DELETE', '/api/account')).status, 204);
  const again = await legend('520');
  assert.notEqual(again.me.since, old);
  const back = await pageOf(again, { idb: two.idb });
  assert.deepEqual([back.diary.list(), (await s3.list('careers/520/')).length], [[], 0]);
  // Removed on one device: a tombstone in the account, gone on the other.
  const a = await pageOf(again, { seasons }), z = await pageOf(await legend('520'));
  assert.equal(z.diary.list().length, 1);
  await a.diary.remove(id); await a.diary.sync(); await z.diary.sync();
  assert.deepEqual([z.diary.list(), (await s3.getBuffer(`careers/520/${id}.json`)).toString().includes('Hartley')], [[], false]);
  const off = await pageOf(await legend('521', 'off'), { seasons });
  assert.deepEqual([off.diary.status().cloud, off.diary.list().length, (await s3.list('careers/521/')).length], ['unavailable', 1, 0]);
});
test('a diary not released: refused on the server with no word of what it is, whether its copy in the account is on or not', async () => {
  const early = { allows: async (_, { admin, tester }) => admin || tester, hidden: async () => ['career-diary'] };
  for (const on of [true, false]) {
    const ask = async (isAdmin, tester = false) => { let out; const api = createCareers({ s3: { list: async () => [] }, on, idOf: (x) => x, levelOf: async () => 'legend', isAdmin: () => isAdmin, isTester: async () => tester, early });
      await api.handle({ method: 'GET', headers: {}, resume() {} }, { writeHead(status) { out = { status }; }, end(b) { out.body = JSON.parse(b); } }, new URL('http://x/api/careers'), { sub: '1' }); return out; };
    assert.deepEqual(await ask(false), { status: 403, body: { error: 'not possible' } });
    assert.equal((await ask(true)).status, on ? 200 : 404, 'an admin');
    assert.equal((await ask(false, true)).status, on ? 200 : 404, 'a tester');
  }
});
