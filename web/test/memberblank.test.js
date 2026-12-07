// Blank membership records (review C58). On a store that does not honour If-Match on DELETE, a membership record that
// is over is blanked ({ on: false, swept }, cloud.mjs removeMemberAt) instead of deleted; its key is still a hash of
// the email. The privacy page says "A membership that is over is deleted with the account": the sweep removes a blank
// a day after it was made, re-reading it first and removing only that same blank. Run: cd web && npm test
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
let afterRead = null;
before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-memberblank-'));
  mkdirSync(join(tmp, 'game'));
  writeFileSync(join(tmp, 'manifest.tsv'), '');
  s3fake = await fakeS3({ deleteIfMatch: false });                 // the store ignores If-Match on DELETE
  google = await fakeGoogle();
  raw = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  const s3 = Object.create(raw);
  s3.getWithEtag = async (key) => { const r = await raw.getWithEtag(key); if (key.startsWith('members/') && afterRead) { const f = afterRead; afterRead = null; await f(); } return r; };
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
async function signIn(user) {
  google.user = user;
  const start = await fetch(`${base}/auth/google/start`, { redirect: 'manual' });
  const oauth = start.headers.getSetCookie()[0].split(';')[0];
  const atGoogle = await fetch(start.headers.get('location'), { redirect: 'manual' });
  const back = await fetch(atGoogle.headers.get('location'), { redirect: 'manual', headers: { cookie: oauth } });
  const cookie = back.headers.getSetCookie().filter((c) => c.startsWith('cm_session=')).map((c) => c.split(';')[0]).join('; ');
  return { del: () => fetch(`${base}/api/account`, { method: 'DELETE', headers: { cookie, 'x-cm': '1' } }) };
}
const blankOf = (key) => { const o = s3fake.objects.get(key); return o ? JSON.parse(o.body.toString()) : null; };
const age = async (key, days) => {                                   // the blank as it would be `days` days later
  const b = blankOf(key);
  await raw.put(key, Buffer.from(JSON.stringify({ ...b, swept: new Date(Date.now() - days * 86400e3).toISOString() })), { type: 'application/json' });
};

test('C58: a deleted account\'s blank is removed by the sweep a day later; no members/ key is left', async () => {
  assert.equal(await cloudApi.deleteHonoursIfMatch(), false);
  const email = 'blank@example.com', key = memberKey(email);
  await hook(coffeeEvent('membership.started', { email, id: 951, created: t() - 100 }));
  const a = await signIn({ sub: '9300001', email, email_verified: true, name: 'Blank' });
  await hook(coffeeEvent('membership.cancelled', { email, id: 951, status: 'canceled', created: t() - 50 }));
  assert.equal((await a.del()).status, 204);
  assert.deepEqual(Object.keys(blankOf(key)).sort(), ['on', 'swept'], 'blanked at the deletion');
  await cloudApi.sweepMembers();
  assert.ok(s3fake.objects.has(key), 'less than a day old: still there');
  await age(key, 2);
  await cloudApi.sweepMembers();
  assert.ok(!s3fake.objects.has(key), 'a day later: no key left');
});

test('C58: a renewal written over the blank between the sweep\'s read and its second read stays', async () => {
  const email = 'blank-renews@example.com', key = memberKey(email);
  await hook(coffeeEvent('membership.started', { email, id: 952, created: t() - 100 }));
  const a = await signIn({ sub: '9300002', email, email_verified: true, name: 'Renews' });
  await hook(coffeeEvent('membership.cancelled', { email, id: 952, status: 'canceled', created: t() - 50 }));
  assert.equal((await a.del()).status, 204);
  await age(key, 2);
  afterRead = async () => { assert.equal((await hook(coffeeEvent('membership.started', { email, id: 953, created: t() }))).status, 200); };
  await cloudApi.sweepMembers();
  assert.equal(afterRead, null, 'the renewal came during the sweep');
  assert.equal(blankOf(key)?.id, 953, 'the renewal is there, not removed');
});
