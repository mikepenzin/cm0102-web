// A person's reports of the last 90 days, looked for in the report files themselves, for a signed-in admin (stats.mjs
// personReports, POST /api/admin/person-reports): also those that left the list of the last 200. Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStats, statsStore } from '../stats.mjs';
import { createApp } from '../server.mjs';
import { createS3 } from '../s3.mjs';
import { fakeS3 } from './fakes.mjs';

const A = '11111111-2222-4333-8444-555555555555', B = '99999999-2222-4333-8444-555555555555';
const NOW = Date.parse('2026-12-23T12:00:00Z'), DAY = 86400e3;
// A store in memory that counts what is asked of it, and how many at once.
function memoryStore() {
  const m = new Map(), seen = { lists: [], starts: 0, whole: [], bytes: 0, now: 0, most: 0 };
  const one = async (f) => { seen.now++; seen.most = Math.max(seen.most, seen.now); await new Promise((r) => setImmediate(r)); seen.now--; return f(); };
  return { m, seen, put: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); },
    get: (k) => one(() => { const v = m.get(k) ?? null; if (/^reports\/\d/.test(k)) { seen.whole.push(k); seen.bytes += v?.length ?? 0; } return v; }),
    getStart: (k, n) => one(() => { seen.starts++; const v = m.get(k)?.subarray(0, n) ?? null; seen.bytes += v?.length ?? 0; return v; }),
    list: async (p) => { seen.lists.push(p); return [...m.keys()].filter((k) => k.startsWith(p)).sort().map((key) => ({ key, size: m.get(key).length })); } };
}
// A report file as the server wrote them before their names had a mark of the person.
const old = (store, t, id, more = {}) => {
  const at = new Date(t).toISOString(), key = `reports/${at.slice(0, 10)}/${t}-${Math.random().toString(36).slice(2, 8)}.json`;
  store.m.set(key, Buffer.from(JSON.stringify({ at, id, message: 'The game stopped', engine: 'jspi', browser: 'Chrome, Windows', where: 'x', log: ['a line'], ...more }, null, 1)));
  return key;
};
// Every step of the search, as the page asks for them.
async function all(s, id) {
  const found = [], steps = [];
  for (let before = ''; before !== null;) {
    const r = await s.personReports(id, { before });
    assert.ok(!r.error, r.error);
    found.push(...r.reports); steps.push(r); before = r.before;
    assert.ok(steps.length < 500);
  }
  return { found, steps };
}

test('a person\'s reports: the account\'s and its browsers\', newest first, with those that left the list, no one else\'s', async () => {
  const store = memoryStore(), t = NOW;
  const s = createStats({ store, now: () => t });
  await s.ready;
  s.data.people['g:42'] = { id: 'g:42', kind: 'account', first: t, last: t };
  s.data.people[`a:${A}`] = { id: `a:${A}`, first: t, last: t, account: 'g:42' };
  s.data.people[`a:${B}`] = { id: `a:${B}`, first: t, last: t };
  const longLog = Array.from({ length: 2000 }, () => 'l'.repeat(300));
  const sent = old(store, t - 40 * DAY, 'g:42', { sent: true, note: 'It stops after six seasons. '.repeat(20), message: 'No error box: sent from Help', token: 'secret', log: longLog,
    save: { name: 'Career.sav', size: 10, rawSize: 20, key: 'k', done: true } });
  const before = old(store, t - 60 * DAY, `a:${A}`), early = old(store, t - 90 * DAY, 'g:42');
  old(store, t - 91 * DAY, 'g:42');                                 // past the 90 days: the purge has it next
  old(store, t - 5 * DAY, `a:${B}`); old(store, t - 5 * DAY, 'g:420'); old(store, t - 5 * DAY, 'a:unknown');
  old(store, t - 5 * DAY, 'g:7', { message: '"id": "g:42"' });
  store.m.set(`${sent.slice(0, -5)}.sav.gz`, Buffer.from('a save beside it'));
  const now = await s.send({ anon: A, note: 'again', log: ['x'] }, { sub: '42' });
  await s.setState(sent, 'fixed', 'admin@example.com');
  await s.setAnswer(sent, 'Fixed in the next version.', 'admin@example.com');
  const { found } = await all(s, 'g:42');
  assert.deepEqual(found.map((r) => r.key), [now.key, sent, before, early]);
  const r = found[1];
  assert.equal(r.sent, true); assert.equal(r.state, 'fixed'); assert.equal(r.answer.text, 'Fixed in the next version.');
  assert.equal(r.note.length, 28 * 20, 'the whole note, not the list\'s 200 characters');
  assert.deepEqual(r.save, { name: 'Career.sav', size: 10, rawSize: 20 });
  assert.equal(r.engine, 'jspi'); assert.ok(r.cause?.id);
  assert.ok(!('log' in r) && !('token' in r) && !('saveUrl' in r));
  assert.ok(!s.data.reports.some((x) => x.key === sent), 'it is not in the list');
  assert.deepEqual((await all(s, `a:${A}`)).found.map((x) => x.key), found.map((x) => x.key), 'from a browser of the account: the same person');
  assert.equal((await all(s, `a:${B}`)).found.length, 1);
  for (const id of ['a:unknown', '', 'g:', 'g:../x', null]) assert.equal((await s.personReports(id)).status, 400, String(id));
  assert.equal((await s.personReports('g:42', { before: 'stats/stats.json' })).status, 400);
});

test('thousands of files: read a little at a time, a few at once, each step bounded, and only the person\'s own whole', async () => {
  const store = memoryStore(), mine = [];
  for (let d = 0; d < 3; d++) for (let i = 0; i < 1500; i++) {
    const t = NOW - d * DAY - i * 20e3;
    const k = old(store, t, i % 500 === 7 ? 'g:42' : `g:${1000 + (i % 90)}`, { log: ['l'.repeat(20000)] });
    if (i % 500 === 7) mine.push(k);
  }
  const s = createStats({ store, now: () => NOW });
  await s.ready;
  store.seen.whole.length = 0; store.seen.bytes = 0; store.seen.most = 0;
  const { found, steps } = await all(s, 'g:42');
  assert.deepEqual(found.map((r) => r.key), mine);
  assert.equal(steps.reduce((n, r) => n + r.looked, 0), 4500);
  assert.ok(steps.every((r) => r.read <= 400), 'a step reads 400 files at most');
  assert.ok(steps.length >= 12);
  assert.deepEqual([...store.seen.whole].sort(), [...mine].sort(), 'only the person\'s files are read whole');
  assert.ok(store.seen.bytes < 4500 * 300 + 9 * 25000, `${store.seen.bytes} bytes for 90 MB of files`);
  assert.ok(store.seen.most <= 6, `${store.seen.most} at once`);
  assert.equal(steps.at(-1).before, null);
  assert.equal(steps.at(-1).from, '2026-09-24');
});

test('a new report\'s name says whose it is, so the others\' are passed without a read; the name is no id', async () => {
  const store = memoryStore();
  let t = NOW - 3600e3;
  const s = createStats({ store, now: () => t });
  const mine = [];
  for (let i = 0; i < 300; i++) {
    t += 1000;
    const { key } = await s.report({ message: `stopped ${i}`, log: ['a'] }, { sub: String(i % 100) }, '', { account: true });
    if (i % 100 === 42) mine.unshift(key);
    assert.match(key, /^reports\/\d{4}-\d{2}-\d{2}\/\d+-[a-z0-9]+\.json$/, 'a server of before knows the key');
  }
  store.seen.starts = 0; store.seen.whole.length = 0;
  const { found, steps } = await all(s, 'g:42');
  assert.deepEqual(found.map((r) => r.key), mine);
  assert.equal(store.seen.starts, 0);
  assert.equal(store.seen.whole.length, 3);
  assert.equal(steps.length, 1);
  assert.ok(await s.reportFile(mine[0]));
  assert.equal((await s.setState(mine[0], 'fixed', 'x')).state, 'fixed');
});

test('a file that cannot be read is counted and passed; one search at a time; a page that left stops it', async () => {
  const store = memoryStore();
  for (let i = 0; i < 900; i++) old(store, NOW - i * 1000, 'g:7');
  const good = old(store, NOW - DAY, 'g:42'), bad = old(store, NOW - DAY - 1, 'g:42');
  store.m.set(old(store, NOW - DAY - 2, 'g:42'), Buffer.from('{ not a report'));
  const start = store.getStart;
  store.getStart = async (k, n) => { if (k === bad) throw new Error('the store has a bad moment'); return start(k, n); };
  const s = createStats({ store, now: () => NOW });
  const { found, steps } = await all(s, 'g:42');
  assert.deepEqual(found.map((r) => r.key), [good]);
  assert.equal(steps.reduce((n, r) => n + r.failed, 0), 2);
  const [one, two] = await Promise.all([s.personReports('g:42'), s.personReports('g:42')]);
  assert.ok(!one.error); assert.equal(two.status, 429);
  let asked = 0;
  const r = await s.personReports('g:42', { gone: () => ++asked > 3 });
  assert.ok(r.read < 100, String(r.read));
  assert.ok(!(await s.personReports('g:42')).error, 'and the next search may start');
});

test('a day that is slow to list: a step still gets on, and the search ends', async (t) => {
  const store = memoryStore();
  const mine = [0, 1, 2].map((i) => old(store, NOW - i * 1000, 'g:42'));
  const s = createStats({ store, now: () => NOW });
  await s.ready;
  const list = store.list, real = Date.now;
  let clock = real();
  t.after(() => { Date.now = real; });
  Date.now = () => clock;
  store.list = async (p) => { clock += 5000; return list(p); };                  // each longer than a whole step may take
  const { found, steps } = await all(s, 'g:42');
  assert.deepEqual(found.map((r) => r.key), mine);
  assert.ok(steps.length <= 92, String(steps.length));
});

test('against the store\'s own protocol: the start of a file only', async (t) => {
  const fake = await fakeS3();
  t.after(() => fake.close());
  const s3 = createS3({ endpoint: fake.endpoint, bucket: fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  await s3.put('x', Buffer.from('0123456789'));
  await s3.put('empty', Buffer.alloc(0));
  assert.equal((await s3.getStart('x', 4)).toString(), '0123');
  assert.equal((await s3.getStart('x', 40)).toString(), '0123456789');
  assert.equal((await s3.getStart('empty', 4))?.length, 0);
  assert.equal(await s3.getStart('none', 4), null);
  assert.equal(typeof statsStore(s3).getStart, 'function');
});

test('the route: a signed-in admin on the admin page only; no id in an address or the log', async (t) => {
  const tmp = mkdtempSync(join(tmpdir(), 'cm0102-person-')), store = memoryStore();
  mkdirSync(join(tmp, 'game')); writeFileSync(join(tmp, 'manifest.tsv'), '');
  const key = old(store, NOW - 80 * DAY, 'g:4242424242', { sent: true, note: 'hello' });
  const stats = createStats({ store, now: () => NOW }), lines = [];
  let user = { sub: '1', email: 'admin@example.com' };
  const cloud = { userOf: async () => user, liveUserOf: async () => user, handle: async () => false, directReady: Promise.resolve(false), planOf: async () => null };
  const server = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'), stats, cloud,
    admins: ['admin@example.com'], adminToken: 'a'.repeat(32), supportToken: 's'.repeat(32), log: (l) => lines.push(l) });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => { server.close(); rmSync(tmp, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const ask = (headers = {}, method = 'POST') => fetch(`${base}/api/admin/person-reports`, { method, headers: { 'content-type': 'application/json', ...headers }, ...(method === 'POST' ? { body: JSON.stringify({ id: 'g:4242424242' }) } : {}) });
  // The support token learns the key of a report set to Ask Claude that has left the list, and opens it.
  await stats.setState(key, 'claude', 'admin@example.com');
  const bySupport = (path) => fetch(`${base}/api/admin/${path}`, { headers: { authorization: `Bearer ${'s'.repeat(32)}` } }).then((r) => r.json());
  assert.deepEqual((await bySupport('errors?state=claude')).reports.map((r) => r.key), [key]);
  assert.equal((await bySupport(`report?key=${encodeURIComponent(key)}`)).note, 'hello');
  assert.deepEqual((await bySupport('errors')).reports, [], 'without a state, the list as before');
  const ok = await ask({ 'x-cm': '1' });
  assert.equal(ok.status, 200);
  assert.deepEqual((await ok.json()).reports.map((r) => [r.key, r.sent, r.note]), [[key, true, 'hello']]);
  assert.equal((await ask()).status, 403, 'not from the page');
  assert.equal((await ask({ 'x-cm': '1', origin: 'https://elsewhere.example' })).status, 403);
  assert.equal((await ask({ 'x-cm': '1' }, 'GET')).status, 405);
  for (const token of ['a', 's']) assert.equal((await ask({ 'x-cm': '1', authorization: `Bearer ${token.repeat(32)}` })).status, 403, token);
  user = { sub: '2', email: 'player@example.com' };
  assert.equal((await ask({ 'x-cm': '1' })).status, 403);
  user = null;
  assert.equal((await ask({ 'x-cm': '1' })).status, 401);
  assert.ok(!lines.some((l) => /4242424242|@/.test(l)), lines.join('\n'));
});

// ?state= of the error reports: those set to that state stay in it when they leave the list (the owner's search, 23 December 2026: a
// report set to Ask Claude, whose key the support token could not learn).
test('the reports of a state: also those that left the list, the newest first, at most fifty, each file read once', async () => {
  const store = memoryStore();
  let t = NOW;
  const s = createStats({ store, now: () => t });
  await s.ready;
  const listed = await s.send({ note: 'in the list', log: [] }, { sub: '42' });
  const gone = Array.from({ length: 60 }, (_, i) => old(store, NOW - (i + 1) * DAY, 'g:42', { sent: true, note: `older ${i}`, token: 'secret' }));
  const open = old(store, NOW - DAY / 2, 'g:42'), fixed = old(store, NOW - DAY / 3, 'g:42');
  await s.setStates([listed.key, ...gone], 'claude', 'admin@example.com');
  await s.setState(fixed, 'fixed', 'admin@example.com');
  store.seen.whole.length = 0;
  const rows = await s.errorsOfState('claude');
  assert.deepEqual(rows.map((r) => r.key), [listed.key, ...gone.slice(0, 50)]);
  assert.equal(rows[1].note, 'older 0'); assert.equal(rows[1].state, 'claude'); assert.equal(rows[1].older, true); assert.equal(rows[0].older, undefined);
  assert.ok(!rows.some((r) => 'log' in r || 'token' in r));
  assert.ok(store.seen.most <= 6);
  const reads = store.seen.whole.length;
  await s.errorsOfState('claude');
  assert.equal(store.seen.whole.length, reads, 'not read again');
  assert.deepEqual((await s.errorsOfState('fixed')).map((r) => r.key), [fixed]);
  assert.ok(!(await s.errorsOfState('open')).some((r) => r.key === open || r.older), 'Open has no stored state: the list only');
  // Set to another state: it leaves this one. A file that is gone is passed.
  await s.setState(gone[0], 'nofix', 'x');
  store.m.delete(gone[1]);
  t += 20000;
  const later = await s.errorsOfState('claude');
  assert.ok(!later.some((r) => r.key === gone[0]));
  assert.equal(later.length, 51);
});
