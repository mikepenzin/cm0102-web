// The sweep of membership records (cloud.mjs sweepMembers) against a renewal that lands while it runs (the owner, 7
// December 2026): the sweep read a record that was over, then deleted the key unconditionally; a Buy Me a Coffee
// renewal written between the read and the delete was erased with it, and the supporter lost the level paid for.
// The sweep now deletes only the version it read (If-Match on its ETag). Run: cd web && npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { memberKey } from '../billing.mjs';
import { createCloud } from '../cloud.mjs';
import { levelsFromEnv } from '../levels.mjs';
import { createS3 } from '../s3.mjs';
import { createApp } from '../server.mjs';
import { coffeeEvent, fakeGoogle, fakeS3, signCoffee } from './fakes.mjs';

const SECRET = 'bmc_signing_secret_test';
let tmp, s3fake, google, base, server, cloudApi, raw;
let beforeDelete = null;                     // runs once just before the sweep's delete of a members/ key
before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-membersweep-'));
  mkdirSync(join(tmp, 'game'));
  writeFileSync(join(tmp, 'manifest.tsv'), '');
  s3fake = await fakeS3();
  google = await fakeGoogle();
  raw = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  // The store as the server sees it, with a moment between the sweep's read and its delete.
  const s3 = Object.create(raw);
  s3.delete = async (key, opts) => {
    if (key.startsWith('members/') && beforeDelete) { const f = beforeDelete; beforeDelete = null; await f(); }
    return raw.delete(key, opts);
  };
  const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 's'.repeat(40), google: google.google,
    log: () => {}, coffee: { secret: SECRET, url: 'https://buymeacoffee.com/someone/membership', levels: levelsFromEnv({}) } });
  cloudApi = cloud;
  server = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'), cloud });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); s3fake.close(); google.close(); rmSync(tmp, { recursive: true, force: true }); });

const hook = (event) => { const body = JSON.stringify(event); return fetch(`${base}/api/coffee/webhook`, { method: 'POST', body, headers: { 'x-signature-sha256': signCoffee(body, SECRET) } }); };
const t = () => Math.floor(Date.now() / 1000);

test('a renewal written between the sweep\'s read and its delete survives, in the store and for the account', async () => {
  const key = memberKey('renewing@example.com');
  // A membership that is over (cancelled, its period ended), with no account: the sweep's to delete.
  await hook(coffeeEvent('membership.cancelled', { email: 'renewing@example.com', id: 901, status: 'canceled', atPeriodEnd: true, end: t() - 60, created: t() - 30 }));
  assert.ok(s3fake.objects.has(key));
  // The supporter renews while the sweep runs: the webhook writes the record after the read, before the delete.
  beforeDelete = async () => {
    const r = await hook(coffeeEvent('membership.started', { email: 'renewing@example.com', id: 902, created: t() }));
    assert.equal(r.status, 200);
  };
  await cloudApi.sweepMembers();
  assert.equal(beforeDelete, null, 'the renewal came in the middle of the sweep');
  assert.ok(s3fake.objects.has(key), 'the renewed record is still in the store');
  assert.equal(JSON.parse(s3fake.objects.get(key).body.toString()).on, true, 'and it is the renewal, running');
  // The account of that email, signing in now: the paid level (the cache was not dropped either).
  google.user = { sub: '9000001', email: 'renewing@example.com', email_verified: true, name: 'Renewing' };
  const start = await fetch(`${base}/auth/google/start`, { redirect: 'manual' });
  const oauth = start.headers.getSetCookie()[0].split(';')[0];
  const atGoogle = await fetch(start.headers.get('location'), { redirect: 'manual' });
  const back = await fetch(atGoogle.headers.get('location'), { redirect: 'manual', headers: { cookie: oauth } });
  const cookie = back.headers.getSetCookie().filter((c) => c.startsWith('cm_session=')).map((c) => c.split(';')[0]).join('; ');
  assert.equal((await (await fetch(`${base}/api/me`, { headers: { cookie } })).json()).user.level, 'squad');
});

test('with nothing in between, the sweep still deletes a record that is over and has no account', async () => {
  const key = memberKey('over@example.com');
  await hook(coffeeEvent('membership.cancelled', { email: 'over@example.com', id: 903, status: 'canceled', atPeriodEnd: true, end: t() - 60, created: t() }));
  assert.ok(s3fake.objects.has(key));
  await cloudApi.sweepMembers();
  assert.ok(!s3fake.objects.has(key));
});

test('the store: a DELETE with If-Match removes only that version (412 for another); without it, as before', async () => {
  const etag = await raw.put('scratch/one', Buffer.from('a'));
  await raw.put('scratch/one', Buffer.from('b'));
  assert.equal(await raw.delete('scratch/one', { ifMatch: etag }), false, 'a newer version: refused, kept');
  assert.ok(s3fake.objects.has('scratch/one'));
  const now = (await raw.head('scratch/one')).etag;
  assert.equal(await raw.delete('scratch/one', { ifMatch: now }), true);
  assert.ok(!s3fake.objects.has('scratch/one'));
  await raw.put('scratch/two', Buffer.from('c'));
  await raw.delete('scratch/two');
  assert.ok(!s3fake.objects.has('scratch/two'));
});

test('a store that ignores If-Match on DELETE: found out at the start; the sweep blanks the record with a conditional write instead, and a renewal still survives', async () => {
  const fake = await fakeS3({ deleteIfMatch: false });
  const logs = [];
  try {
    const plain = createS3({ endpoint: fake.endpoint, bucket: fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
    let between = null;
    const s3 = Object.create(plain);
    const hit = async (key) => { if (key.startsWith('members/') && between) { const f = between; between = null; await f(); } };
    s3.delete = async (key, opts) => { await hit(key); return plain.delete(key, opts); };
    s3.put = async (key, body, opts) => { if (opts?.ifMatch) await hit(key); return plain.put(key, body, opts); };
    const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 's'.repeat(40), google: google.google,
      log: (l) => logs.push(l), coffee: { secret: SECRET, url: 'https://buymeacoffee.com/someone/membership', levels: levelsFromEnv({}) } });
    assert.equal(await cloud.deleteHonoursIfMatch(), false, 'the probe on a scratch key');
    assert.ok(logs.some((l) => /does not honour If-Match on DELETE/.test(l)), logs.join(' | '));
    assert.ok(![...fake.objects.keys()].some((k) => k.startsWith('meta/probe')), 'the probe leaves nothing behind');
    const key = memberKey('quiet@example.com');
    const over = (id, created) => ({ email: 'quiet@example.com', on: false, until: null, cancelAt: null, id, status: 'canceled', level: 'Squad Player', levelId: 2, eventAt: created, event: 'membership.cancelled', at: new Date().toISOString() });
    await plain.put(key, Buffer.from(JSON.stringify(over(904, t() - 30))), { type: 'application/json' });
    // A renewal between the read and the sweep's write: the conditional write is refused, the renewal stays.
    const renewal = { ...over(905, t()), on: true, until: new Date(Date.now() + 30 * 86400e3).toISOString(), status: 'active', event: 'membership.started' };
    between = async () => { await plain.put(key, Buffer.from(JSON.stringify(renewal)), { type: 'application/json' }); };
    await cloud.sweepMembers();
    assert.equal(between, null);
    assert.equal(JSON.parse(fake.objects.get(key).body.toString()).on, true, 'the renewal survives');
    // With nothing in between: the record is blanked (no email, no membership data), not deleted.
    await plain.put(key, Buffer.from(JSON.stringify(over(906, t()))), { type: 'application/json' });
    await cloud.sweepMembers();
    const left = JSON.parse(fake.objects.get(key).body.toString());
    assert.deepEqual(Object.keys(left).sort(), ['on', 'swept'], 'nothing of the member left');
    assert.ok(!JSON.stringify(left).includes('quiet@'), 'no email');
    assert.ok(!(await cloud.memberships()).members.some((m) => m.email === null), 'the admin page lists no blank record');
    const n = logs.length;
    await cloud.sweepMembers();
    assert.equal(logs.slice(n).filter((l) => /removed|not swept/.test(l)).length, 0, 'a blank record is left alone');
  } finally { fake.close(); }
});

test('C56: only a 412 proves the store honours If-Match on DELETE; a 409 does not, and the next sweep asks again', async () => {
  const fake = await fakeS3();                                       // a store that honours it, but answers one 409 first
  const logs = [];
  try {
    const s3 = createS3({ endpoint: fake.endpoint, bucket: fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
    // The store layer: a 409 on a conditional DELETE is no "refused because another version"; it is an error.
    const etag = await s3.put('scratch/c56', Buffer.from('x'));
    fake.conflictDeletes(1);
    await assert.rejects(s3.delete('scratch/c56', { ifMatch: etag }), (err) => err.status === 409);
    assert.ok(fake.objects.has('scratch/c56'));
    const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 's'.repeat(40), google: google.google,
      log: (l) => logs.push(l), coffee: { secret: SECRET, url: 'https://buymeacoffee.com/someone/membership', levels: levelsFromEnv({}) } });
    fake.conflictDeletes(1);
    assert.equal(await cloud.deleteHonoursIfMatch(), false, 'a 409 proves nothing: the safe way');
    assert.equal(await cloud.deleteHonoursIfMatch(), true, 'asked again, and the 412 proves it');
    assert.ok(![...fake.objects.keys()].some((k) => k.startsWith('meta/probe')), 'no probe key left');
  } finally { fake.close(); }
});
