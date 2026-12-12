// The admin page's lists of the store (cloud.mjs snapshot, plansOf; server.mjs /api/admin/stats): every account's level
// for a handful of store requests instead of some seven an account, as fresh as a read of each record, and the
// statistics' answer with its version (ETag, 304) and packed (docs/research/admin-memory.md). Run: cd web && npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import http from 'node:http';
import { memberKey } from '../billing.mjs';
import { createCloud } from '../cloud.mjs';
import { levelsFromEnv } from '../levels.mjs';
import { createS3 } from '../s3.mjs';
import { createStats } from '../stats.mjs';
import { createApp } from '../server.mjs';
import { fakeGoogle, fakeS3 } from './fakes.mjs';

const ADMIN = 'an-admin-token-of-16-chars';
let tmp, s3fake, google, s3, base, server, cloudApi, stats;
const newCloud = () => createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 's'.repeat(40), google: google.google,
  log: () => {}, coffee: { secret: 'bmc_signing_secret_test', url: 'https://buymeacoffee.com/someone/membership', levels: levelsFromEnv({}) } });
const putJson = (key, v) => s3.put(key, Buffer.from(JSON.stringify(v)), { type: 'application/json' });
const soon = () => new Date(Date.now() + 20 * 86400000).toISOString(), ago = (days) => new Date(Date.now() - days * 86400000).toISOString();
const hashOf = (email) => createHash('sha256').update(email).digest('hex');
const member = (email, level, on = true) => ({ email, on, until: soon(), cancelAt: null, id: 1, status: on ? 'active' : 'canceled', level, levelId: 1, event: 'membership.started', at: ago(3) });
// The accounts: free, a gift of each level, a paid membership by the account's email, a linked one, a prize, a gift
// of the first version (kept in the record), a membership that is over.
const SUBS = ['5000001', '5000002', '5000003', '5000004', '5000005', '5000006', '5000007', '5000008'];
before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-adminlists-'));
  mkdirSync(join(tmp, 'game'));
  writeFileSync(join(tmp, 'manifest.tsv'), '');
  s3fake = await fakeS3();
  google = await fakeGoogle();
  s3 = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  for (const [i, sub] of SUBS.entries()) {
    await putJson(`accounts/${sub}.json`, { sub, email: `p${i}@example.com`, name: `P ${i}`, created: ago(40), seen: ago(1),
      ...(i === 6 ? { given: { by: 'owner', at: ago(30) } } : {}) });
  }
  await putJson('grants/5000002.json', { sub: '5000002', email: 'p1@example.com', by: 'owner', at: ago(5), level: 'squad' });
  await putJson('grants/5000003.json', { sub: '5000003', email: 'p2@example.com', by: 'owner', at: ago(5), level: 'legend' });
  await putJson(memberKey('p3@example.com'), member('p3@example.com', 'Squad Player'));
  await putJson(memberKey('pays@example.org'), member('pays@example.org', 'Club Legend'));
  await putJson('links/5000005.json', { sub: '5000005', member: hashOf('pays@example.org'), by: 'the admin page', at: ago(2) });
  await putJson('prizes/5000006.json', { sub: '5000006', month: '2026-11', from: ago(2), until: soon() });
  await putJson(memberKey('p7@example.com'), member('p7@example.com', 'Club Legend', false));
  cloudApi = newCloud();
  stats = createStats();
  server = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'), cloud: cloudApi, stats, adminToken: ADMIN });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); s3fake.close(); google.close(); rmSync(tmp, { recursive: true, force: true }); });
// The store's requests of a step: [the lists, the reads of a record].
const counted = async (step) => {
  const from = s3fake.requests.length;
  const out = await step();
  const made = s3fake.requests.slice(from);
  return { out, lists: made.filter((r) => /list-type/.test(r)).length, reads: made.filter((r) => /^GET /.test(r) && !/list-type/.test(r)), all: made.length };
};

test('plansOf: each account\'s level is what a fresh read of its records gives (planOfSub), and an account with no record has none', async () => {
  const plans = await cloudApi.plansOf([...SUBS, '5999999']);
  const other = newCloud();                              // another server: nothing in its memory
  for (const sub of SUBS) assert.deepEqual(plans.get(sub), await other.planOfSub(sub), sub);
  assert.equal(plans.get('5999999'), null);
  assert.deepEqual(SUBS.map((sub) => plans.get(sub).level), ['free', 'squad', 'legend', 'squad', 'legend', 'legend', 'squad', 'free']);
  assert.equal(plans.get('5000004').paidLevel, 'squad', 'a paid membership by the account\'s email');
  assert.equal(plans.get('5000005').paidLevel, 'legend', 'a membership an admin linked');
  assert.ok(plans.get('5000006').prizeUntil, 'a prize of the draw');
  assert.equal(plans.get('5000007').given, true, 'a gift of the first version, in the record');
});

test('plansOf: the second time only the store\'s lists are asked; a record another server changed is read, alone, and shows at once', async () => {
  await cloudApi.plansOf(SUBS);
  const again = await counted(() => cloudApi.plansOf(SUBS));
  assert.deepEqual(again.reads, [], 'no record is read again while the store lists the same versions');
  assert.equal(again.lists, 5, 'the accounts, the gifts, the links, the prizes, the memberships');
  // Another server gives the first account a level, takes the second account's gift back, and a membership starts.
  const other = newCloud();
  await other.give('5000001', 'legend', 'someone');
  await other.give('5000002', null, 'someone');
  await putJson(memberKey('p7@example.com'), member('p7@example.com', 'Club Legend'));
  const after = await counted(() => cloudApi.plansOf(SUBS));
  assert.deepEqual(after.reads.map((r) => r.replace(/^GET \/[^/]+\//, '')).sort(), ['grants/5000001.json', `${memberKey('p7@example.com')}`].sort(), 'only what changed');
  assert.equal(after.out.get('5000001').level, 'legend');
  assert.equal(after.out.get('5000001').givenLevel, 'legend');
  assert.equal(after.out.get('5000002').level, 'free', 'a gift taken back on another server: gone here too');
  assert.equal(after.out.get('5000008').level, 'legend', 'a membership that started again');
  await other.give('5000001', null, 'someone');
  await other.give('5000002', 'squad', 'someone');
  await putJson(memberKey('p7@example.com'), member('p7@example.com', 'Club Legend', false));
});

test('plansOf: a gift given on this server shows in the next list, and one taken back too', async () => {
  await cloudApi.plansOf(SUBS);
  await cloudApi.give('5000001', 'squad', 'the admin');
  assert.equal((await cloudApi.plansOf(SUBS)).get('5000001').level, 'squad');
  await cloudApi.give('5000001', null, 'the admin');
  assert.equal((await cloudApi.plansOf(SUBS)).get('5000001').level, 'free');
});

test('the lists of the accounts and the memberships: as fresh as the store, read once; calls at the same moment share one pass', async () => {
  await cloudApi.accounts();
  const three = await counted(() => Promise.all([cloudApi.accounts(), cloudApi.accounts(), cloudApi.memberships()]));
  assert.equal(three.out[0].length, SUBS.length);
  assert.deepEqual(three.out[0].map((a) => a.sub).sort(), SUBS);
  assert.deepEqual(three.out[0], three.out[1]);
  assert.equal(three.reads.filter((r) => /accounts\//.test(r)).length, 0, 'no account record read again');
  assert.equal(three.lists, 3, 'one list of the accounts for the three calls, and the memberships\' two (the memberships, the links)');
  assert.deepEqual(three.out[2].members.map((m) => m.email).sort(), ['p3@example.com', 'p7@example.com', 'pays@example.org']);
  assert.equal(three.out[2].members.find((m) => m.email === 'pays@example.org').linkedTo, 'g:5000005');
  assert.equal(three.out[2].members.find((m) => m.email === 'p3@example.com').account, 'g:5000004');
  // A new account, and one deleted: the next list has them so.
  await putJson('accounts/5000009.json', { sub: '5000009', email: 'new@example.com', name: 'New', created: ago(0), seen: ago(0) });
  await s3.delete('accounts/5000008.json');
  const next = await counted(() => cloudApi.accounts());
  assert.deepEqual(next.out.map((a) => a.sub).sort(), [...SUBS.slice(0, 7), '5000009']);
  assert.equal(next.reads.length, 1, 'only the new record is read');
  await s3.delete('accounts/5000009.json');
  await putJson('accounts/5000008.json', { sub: '5000008', email: 'p7@example.com', name: 'P 7', created: ago(40), seen: ago(1) });
});

test('a record the store could not give is left out of that list, and asked for again the next time', async () => {
  const fresh = newCloud();
  Object.assign(s3fake.faults, { failGets: 50, failGetMatch: /^accounts\/5000003\.json/ });   // more than s3.mjs's retries
  const first = await fresh.accounts();
  s3fake.faults.failGets = 0;
  assert.equal(first.length, SUBS.length - 1);
  assert.ok(!first.some((a) => a.sub === '5000003'));
  const next = await counted(() => fresh.accounts());
  assert.equal(next.out.length, SUBS.length);
  assert.equal(next.reads.length, 1);
  // A gift that could not be read: planOf reads it itself, and says so when that fails too (readFailed), as before.
  const third = newCloud();
  Object.assign(s3fake.faults, { failGets: 200, failGetMatch: /^grants\/5000003\.json/ });
  assert.equal((await third.plansOf(['5000003'])).get('5000003').readFailed, true, 'no level is shown as sure from a record not read');
  s3fake.faults.failGets = 0;
  assert.equal((await third.plansOf(['5000003'])).get('5000003').level, 'legend');
});

// A plain request, so the headers are the ones sent (fetch asks for packed answers and unpacks them by itself).
const ask = (path, headers = {}) => new Promise((ok, bad) => {
  http.get(`${base}${path}`, { headers: { authorization: `Bearer ${ADMIN}`, ...headers } }, (res) => {
    const parts = [];
    res.on('data', (d) => parts.push(d)).on('end', () => ok({ status: res.statusCode, headers: res.headers, body: Buffer.concat(parts) }));
  }).on('error', bad);
});

test('/api/admin/stats: the accounts with their levels; packed for a browser that takes it; 304 while nothing changed', async () => {
  const plain = await ask('/api/admin/stats');
  assert.equal(plain.status, 200);
  assert.equal(plain.headers['content-encoding'], undefined, 'not packed for a client that did not ask');
  const sum = JSON.parse(plain.body.toString());
  assert.equal(sum.people.length, SUBS.length, 'every account, with or without a play record');
  assert.deepEqual(sum.people.map((p) => [p.id, p.plan.level]).sort(), SUBS.map((sub, i) => [`g:${sub}`, ['free', 'squad', 'legend', 'squad', 'legend', 'legend', 'squad', 'free'][i]]));
  const tag = plain.headers.etag;
  assert.match(tag, /^"[\w-]{20,}"$/);
  const zipped = await ask('/api/admin/stats', { 'accept-encoding': 'gzip, br' });
  assert.equal(zipped.headers['content-encoding'], 'gzip');
  assert.equal(zipped.headers.etag, tag, 'the same version, whatever the time of the answer');
  const { at: at1, ...rest1 } = sum, { at: at2, ...rest2 } = JSON.parse(gunzipSync(zipped.body).toString());
  assert.deepEqual(rest2, rest1);
  assert.ok(zipped.body.length < plain.body.length);
  const same = await ask('/api/admin/stats', { 'if-none-match': tag });
  assert.equal(same.status, 304);
  assert.equal(same.body.length, 0);
  assert.equal((await ask('/api/admin/stats', { 'if-none-match': '"another"' })).status, 200);
  assert.equal((await ask('/api/admin/stats', { 'if-none-match': `W/${tag}` })).status, 304, 'a version a proxy marked weak is the same one');
  // News: a gift. The version changes, and the answer has it.
  await cloudApi.give('5000001', 'legend', 'the admin');
  const news = await ask('/api/admin/stats', { 'if-none-match': tag });
  assert.equal(news.status, 200);
  assert.notEqual(news.headers.etag, tag);
  assert.equal(JSON.parse(news.body.toString()).people.find((p) => p.id === 'g:5000001').plan.level, 'legend');
  await cloudApi.give('5000001', null, 'the admin');
  assert.equal((await ask('/api/admin/stats', { 'if-none-match': tag })).status, 304, 'back as it was: the first version again');
  assert.equal((await ask('/api/admin/stats', { authorization: 'Bearer wrong-token-of-16-chars' })).status, 403);
});

test('/api/admin/members, errors and a report: packed when asked, the same answer', async () => {
  const plain = await ask('/api/admin/members'), zipped = await ask('/api/admin/members', { 'accept-encoding': 'gzip' });
  assert.equal(zipped.headers['content-encoding'], 'gzip');
  assert.deepEqual(JSON.parse(gunzipSync(zipped.body).toString()), JSON.parse(plain.body.toString()));
  assert.equal(JSON.parse(plain.body.toString()).members.length, 3);
  const errors = await ask('/api/admin/errors', { 'accept-encoding': 'gzip' });
  assert.equal(errors.status, 200);
  assert.deepEqual(JSON.parse((errors.headers['content-encoding'] ? gunzipSync(errors.body) : errors.body).toString()), { reports: [] }, 'a short answer goes as it is');
});
