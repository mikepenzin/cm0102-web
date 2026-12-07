// A paid membership and Delete account (7 December 2026: a player paid on Buy Me a Coffee, then used Delete account
// twice, signing in again each time; the new accounts were free and the owner restored the level by hand). The
// membership is Buy Me a Coffee's, kept by email (members/<sha256>.json): the deletion keeps it while it runs, so the
// next sign-in has the level again, without a second welcome. Run: cd web && npm test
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
let tmp, s3fake, google, base, server, cloudApi, s3;
const logs = [], starts = [], created = [];
before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-memberdelete-'));
  mkdirSync(join(tmp, 'game'));
  writeFileSync(join(tmp, 'manifest.tsv'), '');
  s3fake = await fakeS3();
  google = await fakeGoogle();
  s3 = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 's'.repeat(40), google: google.google,
    log: (t) => logs.push(t), onMemberStarts: (m) => { starts.push(m); }, onAccountCreated: (a) => { created.push(a); },
    coffee: { secret: SECRET, url: 'https://buymeacoffee.com/someone/membership', levels: levelsFromEnv({}) } });
  cloudApi = cloud;
  server = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'), cloud });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); s3fake.close(); google.close(); rmSync(tmp, { recursive: true, force: true }); });

const hook = (event) => { const raw = JSON.stringify(event); return fetch(`${base}/api/coffee/webhook`, { method: 'POST', body: raw, headers: { 'x-signature-sha256': signCoffee(raw, SECRET) } }); };
async function signIn(user) {
  google.user = user;
  const start = await fetch(`${base}/auth/google/start`, { redirect: 'manual' });
  const oauth = start.headers.getSetCookie()[0].split(';')[0];
  const atGoogle = await fetch(start.headers.get('location'), { redirect: 'manual' });
  const back = await fetch(atGoogle.headers.get('location'), { redirect: 'manual', headers: { cookie: oauth } });
  const cookie = back.headers.getSetCookie().filter((c) => c.startsWith('cm_session=')).map((c) => c.split(';')[0]).join('; ');
  return {
    me: async () => (await fetch(`${base}/api/me`, { headers: { cookie } })).json(),
    del: () => fetch(`${base}/api/account`, { method: 'DELETE', headers: { cookie, 'x-cm': '1' } }),
  };
}
const t = () => Math.floor(Date.now() / 1000);

test('a membership that runs (cancelled at its period end, still paid) survives Delete account and comes back at the next sign-in, without a second welcome', async () => {
  const user = { sub: '8000001', email: 'Paid@Example.com', email_verified: true, name: 'Paid' };
  await hook(coffeeEvent('membership.started', { email: 'paid@example.com', id: 801, created: t() - 10 }));
  assert.equal(starts.length, 1, 'the welcome of the membership, once');
  let a = await signIn(user);
  assert.equal((await a.me()).user.level, 'squad');
  // Cancelled on Buy Me a Coffee, paid until the period's end: the account may go (it is not charged again).
  await hook(coffeeEvent('membership.cancelled', { email: 'paid@example.com', id: 801, status: 'canceled', atPeriodEnd: true, created: t() }));
  assert.equal((await a.del()).status, 204);
  assert.ok(s3fake.objects.has(memberKey('paid@example.com')), 'the membership record stays with its email');
  // The same Google account signs in again: a new account, with its level at once.
  const madeBefore = created.length;
  a = await signIn(user);
  assert.equal(created.length, madeBefore + 1, 'a new account');
  assert.equal((await a.me()).user.level, 'squad', 'the paid level back');
  assert.equal(starts.length, 1, 'no second "Thank you for becoming…"');
  const line = logs.find((l) => l.includes('membership restored'));
  assert.equal(line, 'cloud: account 8000001: membership restored (squad)');
  assert.ok(!logs.some((l) => /paid@example\.com/i.test(l)), 'no email in the log');
});

test('a membership over (cancelled, its period ended) goes with the account, and the next account is free', async () => {
  const user = { sub: '8000002', email: 'gone@example.com', email_verified: true, name: 'Gone' };
  await hook(coffeeEvent('membership.started', { email: 'gone@example.com', id: 802, created: t() - 100 }));
  let a = await signIn(user);
  assert.equal((await a.me()).user.level, 'squad');
  await hook(coffeeEvent('membership.cancelled', { email: 'gone@example.com', id: 802, status: 'canceled', atPeriodEnd: true, end: t() - 60, created: t() }));
  assert.equal((await a.del()).status, 204);
  assert.ok(!s3fake.objects.has(memberKey('gone@example.com')), 'its record goes');
  const restored = () => logs.filter((l) => l === 'cloud: account 8000002: membership restored (squad)').length;
  const before = restored();                          // 1: its first sign-in found the membership that ran then
  a = await signIn(user);
  assert.equal((await a.me()).user.level, 'free');
  assert.equal(restored(), before, 'nothing restored this time');
});

test('an account that is there and free gets the level of a membership of its email that runs', async () => {
  const a = await signIn({ sub: '8000003', email: 'later@example.com', email_verified: true, name: 'Later' });
  assert.equal((await a.me()).user.level, 'free');
  await hook(coffeeEvent('membership.started', { email: 'LATER@example.com', id: 803, created: t() }));
  assert.equal((await a.me()).user.level, 'squad', 'by email, whatever its case');
});

test('a membership that runs and renews still stops Delete account until it is cancelled (as before)', async () => {
  const a = await signIn({ sub: '8000004', email: 'renews@example.com', email_verified: true, name: 'Renews' });
  await hook(coffeeEvent('membership.started', { email: 'renews@example.com', id: 804, created: t() }));
  assert.equal((await a.del()).status, 409);
});

test('C52: a membership record kept at a deletion is removed once its period is over and no account has that email', async () => {
  const user = { sub: '8000005', email: 'kept@example.com', email_verified: true, name: 'Kept' };
  await hook(coffeeEvent('membership.started', { email: 'kept@example.com', id: 805, created: t() - 10 }));
  const a = await signIn(user);
  await hook(coffeeEvent('membership.cancelled', { email: 'kept@example.com', id: 805, status: 'canceled', atPeriodEnd: true, created: t() }));
  assert.equal((await a.del()).status, 204);
  const key = memberKey('kept@example.com');
  assert.ok(s3fake.objects.has(key), 'kept while the paid period runs');
  await cloudApi.sweepMembers();
  assert.ok(s3fake.objects.has(key), 'the sweep leaves a membership that runs');
  // The period is over (as the record says once that day has passed).
  const rec = JSON.parse((await s3.getBuffer(key)).toString());
  await s3.put(key, Buffer.from(JSON.stringify({ ...rec, until: new Date(Date.now() - 86400e3).toISOString() })), { type: 'application/json' });
  // Another membership that is over, but its email has an account: it stays with the account.
  await hook(coffeeEvent('membership.started', { email: 'stays@example.com', id: 806, created: t() - 100 }));
  await signIn({ sub: '8000006', email: 'stays@example.com', email_verified: true, name: 'Stays' });
  await hook(coffeeEvent('membership.cancelled', { email: 'stays@example.com', id: 806, status: 'canceled', created: t() }));
  await cloudApi.sweepMembers();
  assert.ok(!s3fake.objects.has(key), 'over, and no account has the email: deleted');
  assert.ok(s3fake.objects.has(memberKey('stays@example.com')), 'over, but the account is there: kept');
  assert.ok(s3fake.objects.has(memberKey('renews@example.com')), 'one that runs: kept');
  assert.ok(!logs.some((l) => /kept@example\.com/i.test(l)), 'no email in the log');
});
