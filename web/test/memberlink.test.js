// An admin links a Buy Me a Coffee membership to an account (cloud.mjs linkMember; the admin page, Members): a supporter
// who joined Buy Me a Coffee with another email than their Google sign-in gets the level they pay for, and its renewals
// and its end follow by themselves (a gift did not). The link is links/<google id>.json { sub, member: the membership's
// key hash, by, at }: no email in it. Run: cd web && npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { memberKey } from '../billing.mjs';
import { createCloud } from '../cloud.mjs';
import { levelsFromEnv } from '../levels.mjs';
import { createS3 } from '../s3.mjs';
import { createStats } from '../stats.mjs';
import { createApp } from '../server.mjs';
import { coffeeEvent, fakeGoogle, fakeS3, signCoffee } from './fakes.mjs';

const SECRET = 'bmc_signing_secret_test', ADMIN = 'an-admin-token-of-16-chars';
let tmp, s3fake, google, base, server, cloudApi, logs;
before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-memberlink-'));
  mkdirSync(join(tmp, 'game'));
  writeFileSync(join(tmp, 'manifest.tsv'), '');
  s3fake = await fakeS3();
  google = await fakeGoogle();
  logs = [];
  const s3 = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  cloudApi = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 's'.repeat(40), google: google.google,
    log: (t) => logs.push(t), coffee: { secret: SECRET, url: 'https://buymeacoffee.com/someone/membership', levels: levelsFromEnv({}) } });
  server = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'), cloud: cloudApi,
    stats: createStats(), adminToken: ADMIN });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); s3fake.close(); google.close(); rmSync(tmp, { recursive: true, force: true }); });

async function signIn(user) {
  google.user = { email_verified: true, name: 'Someone', ...user };
  const start = await fetch(`${base}/auth/google/start`, { redirect: 'manual' });
  const oauth = start.headers.getSetCookie()[0].split(';')[0];
  const atGoogle = await fetch(start.headers.get('location'), { redirect: 'manual' });
  const back = await fetch(atGoogle.headers.get('location'), { redirect: 'manual', headers: { cookie: oauth } });
  const cookie = back.headers.getSetCookie().filter((c) => c.startsWith('cm_session=')).map((c) => c.split(';')[0]).join('; ');
  return { me: async () => (await (await fetch(`${base}/api/me`, { headers: { cookie } })).json()).user,
    send: (method, path) => fetch(`${base}${path}`, { method, headers: { cookie, 'x-cm': '1' } }) };
}
const hook = (event) => { const raw = JSON.stringify(event); return fetch(`${base}/api/coffee/webhook`, { method: 'POST', body: raw, headers: { 'content-type': 'application/json', 'x-signature-sha256': signCoffee(raw, SECRET) } }); };
const now = () => Math.floor(Date.now() / 1000);
const hash = (email) => memberKey(email).slice('members/'.length, -'.json'.length);
const link = (id, member, headers = { authorization: `Bearer ${ADMIN}` }) => fetch(`${base}/api/admin/member-link`,
  { method: 'POST', body: JSON.stringify({ id, member }), headers: { 'content-type': 'application/json', 'x-cm': '1', ...headers } });
const members = async () => (await (await fetch(`${base}/api/admin/members`, { headers: { authorization: `Bearer ${ADMIN}` } })).json()).members;
const give = (id, level) => fetch(`${base}/api/admin/cloud`, { method: 'POST', body: JSON.stringify({ id, level }),
  headers: { 'content-type': 'application/json', 'x-cm': '1', authorization: `Bearer ${ADMIN}` } });

test('a membership of another email, linked: the account has its level; renewals and the end follow; unlinked, it goes', async () => {
  await hook(coffeeEvent('membership.started', { email: 'paying@example.com', id: 801, level: 'Club Legend', levelId: 801, created: now() }));
  const b = await signIn({ sub: '9100001', email: 'signin@example.com' });
  assert.equal((await b.me()).level, 'free', 'another email: nothing, as before');
  assert.equal((await link('g:9100001', hash('paying@example.com'), {})).status, 401, 'only an admin');
  const r = await link('g:9100001', hash('paying@example.com'));
  assert.equal(r.status, 200);
  assert.equal((await r.json()).plan.level, 'legend');
  assert.equal((await b.me()).level, 'legend', 'the paid level, at once');
  const key = 'links/9100001.json';
  assert.ok(s3fake.objects.has(key));
  assert.doesNotMatch(s3fake.objects.get(key).body.toString(), /@/, 'no email in the link');
  const row = (await members()).find((m) => m.key === hash('paying@example.com'));
  assert.deepEqual([row.linkedTo, row.account], ['g:9100001', null], 'the Members tab: linked to the account; no account of its own email');
  assert.ok(logs.every((l) => !/@/.test(l)), 'no email in the log');
  // It ends at Buy Me a Coffee: the account's level goes with it; a new start brings it back.
  await hook(coffeeEvent('membership.cancelled', { email: 'paying@example.com', id: 801, level: 'Club Legend', levelId: 801, status: 'canceled', created: now() + 5 }));
  assert.equal((await b.me()).level, 'free');
  await hook(coffeeEvent('membership.started', { email: 'paying@example.com', id: 802, level: 'Squad Player', levelId: 802, created: now() + 10 }));
  assert.equal((await b.me()).level, 'squad', 'the renewal, at its own level');
  // Unlinked: nothing any more, and the membership record stays.
  assert.equal((await link('g:9100001', null)).status, 200);
  assert.equal((await b.me()).level, 'free');
  assert.ok(!s3fake.objects.has(key));
  assert.ok(s3fake.objects.has(memberKey('paying@example.com')));
});

test('one membership, one account: a second account is refused while it is linked; an account links one at a time', async () => {
  await hook(coffeeEvent('membership.started', { email: 'shared@example.com', id: 811, created: now() }));
  await hook(coffeeEvent('membership.started', { email: 'other@example.com', id: 812, level: 'Club Legend', levelId: 812, created: now() }));
  await signIn({ sub: '9100011', email: 'first@example.com' });
  const second = await signIn({ sub: '9100012', email: 'second@example.com' });
  assert.equal((await link('g:9100011', hash('shared@example.com'))).status, 200);
  const no = await link('g:9100012', hash('shared@example.com'));
  assert.equal(no.status, 409);
  assert.match((await no.json()).error, /g:9100011/, 'says which account has it');
  assert.equal((await second.me()).level, 'free');
  // The first account linked to another membership: the link moves, the first membership is free for another.
  assert.equal((await link('g:9100011', hash('other@example.com'))).status, 200);
  assert.equal((await cloudApi.planOfSub('9100011')).level, 'legend');
  assert.equal((await link('g:9100012', hash('shared@example.com'))).status, 200);
  assert.equal((await second.me()).level, 'squad');
});

test('what cannot be linked: no such account, no such membership, a key that is not one', async () => {
  await signIn({ sub: '9100021', email: 'lone@example.com' });
  assert.equal((await link('g:9100029', hash('shared@example.com'))).status, 404, 'no account');
  assert.equal((await link('g:9100021', hash('nobody@example.com'))).status, 404, 'no membership');
  assert.equal((await link('g:9100021', 'members/../x')).status, 400);
  assert.equal((await link('9100021', hash('shared@example.com'))).status, 400);
});

test('a gift and a linked paid level: the higher counts', async () => {
  await hook(coffeeEvent('membership.started', { email: 'gifted@example.com', id: 821, level: 'Squad Player', levelId: 821, created: now() }));
  const b = await signIn({ sub: '9100031', email: 'gifted-signin@example.com' });
  await give('g:9100031', 'legend');
  assert.equal((await link('g:9100031', hash('gifted@example.com'))).status, 200);
  assert.equal((await b.me()).level, 'legend', 'the gift is higher');
  await give('g:9100031', null);
  assert.equal((await b.me()).level, 'squad', 'the gift taken back: the linked paid level');
});

test('the sweep keeps a linked record that is over; deleting the account drops the link, keeps the record', async () => {
  await hook(coffeeEvent('membership.cancelled', { email: 'over-linked@example.com', id: 831, status: 'canceled', atPeriodEnd: true, end: now() - 60, created: now() }));
  const b = await signIn({ sub: '9100041', email: 'over-signin@example.com' });
  assert.equal((await link('g:9100041', hash('over-linked@example.com'))).status, 200);
  await cloudApi.sweepMembers();
  assert.ok(s3fake.objects.has(memberKey('over-linked@example.com')), 'linked: not swept');
  assert.equal((await b.send('DELETE', '/api/account')).status, 204);
  assert.ok(!s3fake.objects.has('links/9100041.json'), 'the link goes with the account');
  assert.ok(s3fake.objects.has(memberKey('over-linked@example.com')), 'the membership record is kept, as now');
  assert.equal((await members()).find((m) => m.key === hash('over-linked@example.com')).linkedTo, null);
});

test('a linked membership that renews: the account is not deleted until it is cancelled (as its own would be)', async () => {
  await hook(coffeeEvent('membership.started', { email: 'renews-linked@example.com', id: 841, created: now() }));
  const b = await signIn({ sub: '9100051', email: 'renews-signin@example.com' });
  assert.equal((await link('g:9100051', hash('renews-linked@example.com'))).status, 200);
  assert.equal((await b.send('DELETE', '/api/account')).status, 409);
  await hook(coffeeEvent('membership.cancelled', { email: 'renews-linked@example.com', id: 841, status: 'canceled', created: now() + 5 }));
  assert.equal((await b.send('DELETE', '/api/account')).status, 204);
});

test('a membership whose own email has an account is not linked to another one (review C71): one paid account, not two', async () => {
  await hook(coffeeEvent('membership.started', { email: 'own@example.com', id: 811, level: 'Club Legend', levelId: 811, created: now() }));
  const a = await signIn({ sub: '9100071', email: 'own@example.com' });
  const b = await signIn({ sub: '9100072', email: 'nolevel71@example.com' });
  assert.equal((await a.me()).level, 'legend', 'the account of its own email has it');
  const r = await link('g:9100072', hash('own@example.com'));
  assert.equal(r.status, 409);
  assert.match((await r.json()).error, /g:9100071/, 'names the account that has it');
  assert.doesNotMatch(JSON.stringify(await (await link('g:9100072', hash('own@example.com'))).json()), /@/, 'no email in the answer');
  assert.ok(!s3fake.objects.has('links/9100072.json'));
  assert.deepEqual([(await a.me()).level, (await b.me()).level], ['legend', 'free'], 'one paid account');
  // Linking it to the account of its own email changes nothing and is no conflict.
  assert.equal((await link('g:9100071', hash('own@example.com'))).status, 200);
});
