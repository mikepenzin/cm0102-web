// Delete account against a renewal that lands while it runs (the owner, 7 December 2026): the deletion read the
// membership, then removed its record unconditionally, so a Buy Me a Coffee renewal written in between was erased; and
// a renewal that made the membership renew again did not stop the deletion. Now it removes only the version it read,
// and a record that changed is read again and checked again (409: cancel it first) before anything of the account
// goes. Run: cd web && npm test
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
let tmp, s3fake, google, base, server;
let afterRead = null, beforeRemove = null;        // each runs once: after a read of a members/ record, before its removal
let failReads = 0, failRemoves = 0, everyRemove = null;   // C57: the next n reads / removals of a members/ record fail; a hook before each removal
before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-deleteetag-'));
  mkdirSync(join(tmp, 'game'));
  writeFileSync(join(tmp, 'manifest.tsv'), '');
  s3fake = await fakeS3();
  google = await fakeGoogle();
  const raw = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  const once = async (which) => { const f = which === 'read' ? afterRead : beforeRemove; if (which === 'read') afterRead = null; else beforeRemove = null; if (f) await f(); };
  const s3 = Object.create(raw);
  for (const name of ['getWithEtag', 'getBuffer']) {
    s3[name] = async (key, ...rest) => {
      if (name === 'getWithEtag' && key.startsWith('members/') && failReads > 0) { failReads--; throw new Error('S3 GET: the store failed (500)'); }
      const r = await raw[name](key, ...rest); if (key.startsWith('members/')) await once('read'); return r;
    };
  }
  const removing = async (key) => {
    if (!key.startsWith('members/')) return;
    await once('remove');
    if (everyRemove) await everyRemove();
    if (failRemoves > 0) { failRemoves--; throw new Error('S3 DELETE: the store failed (500)'); }
  };
  s3.delete = async (key, opts) => { if (opts?.ifMatch) await removing(key); return raw.delete(key, opts); };
  s3.put = async (key, body, opts) => { if (opts?.ifMatch) await removing(key); return raw.put(key, body, opts); };
  const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 's'.repeat(40), google: google.google,
    log: () => {}, coffee: { secret: SECRET, url: 'https://buymeacoffee.com/someone/membership', levels: levelsFromEnv({}) } });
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
  return {
    me: async () => (await fetch(`${base}/api/me`, { headers: { cookie } })).json(),
    del: () => fetch(`${base}/api/account`, { method: 'DELETE', headers: { cookie, 'x-cm': '1' } }),
  };
}
const accountThere = (sub) => s3fake.objects.has(`accounts/${sub}.json`);

test('a membership that is over, renewed between the read and the removal: the renewal stays, and the deletion stops with 409', async () => {
  const email = 'over-renews@example.com', sub = '9100001';
  await hook(coffeeEvent('membership.started', { email, id: 911, created: t() - 100 }));
  const a = await signIn({ sub, email, email_verified: true, name: 'A' });
  await hook(coffeeEvent('membership.cancelled', { email, id: 911, status: 'canceled', created: t() - 50 }));     // over now
  beforeRemove = async () => { assert.equal((await hook(coffeeEvent('membership.started', { email, id: 912, created: t() }))).status, 200); };
  const r = await a.del();
  assert.equal(beforeRemove, null, 'the renewal came between the read and the removal');
  assert.equal(r.status, 409);
  assert.match((await r.json()).error, /Cancel your Buy Me a Coffee membership first/);
  assert.equal(JSON.parse(s3fake.objects.get(memberKey(email)).body.toString()).id, 912, 'the renewal is in the store');
  assert.ok(accountThere(sub), 'nothing of the account deleted');
  assert.equal((await a.me()).user.level, 'squad');
});

test('a membership cancelled for its period\'s end, renewed right after the read: the deletion stops with 409 too', async () => {
  const email = 'running-renews@example.com', sub = '9100002';
  await hook(coffeeEvent('membership.started', { email, id: 921, created: t() - 100 }));
  const a = await signIn({ sub, email, email_verified: true, name: 'B' });
  await hook(coffeeEvent('membership.cancelled', { email, id: 921, status: 'canceled', atPeriodEnd: true, created: t() - 50 }));   // runs, cancelling
  afterRead = async () => { assert.equal((await hook(coffeeEvent('membership.started', { email, id: 922, created: t() }))).status, 200); };
  const r = await a.del();
  assert.equal(afterRead, null, 'the renewal came right after the read');
  assert.equal(r.status, 409);
  assert.ok(accountThere(sub), 'nothing of the account deleted');
  assert.equal(JSON.parse(s3fake.objects.get(memberKey(email)).body.toString()).id, 922);
});

test('with nothing in between, the deletion is as before: over goes, running stays', async () => {
  const over = 'plain-over@example.com', running = 'plain-running@example.com';
  await hook(coffeeEvent('membership.started', { email: over, id: 931, created: t() - 100 }));
  let a = await signIn({ sub: '9100003', email: over, email_verified: true, name: 'C' });
  await hook(coffeeEvent('membership.cancelled', { email: over, id: 931, status: 'canceled', created: t() - 50 }));
  assert.equal((await a.del()).status, 204);
  assert.ok(!s3fake.objects.has(memberKey(over)) && !accountThere('9100003'));
  await hook(coffeeEvent('membership.started', { email: running, id: 932, created: t() - 100 }));
  a = await signIn({ sub: '9100004', email: running, email_verified: true, name: 'D' });
  await hook(coffeeEvent('membership.cancelled', { email: running, id: 932, status: 'canceled', atPeriodEnd: true, created: t() - 50 }));
  assert.equal((await a.del()).status, 204);
  assert.ok(s3fake.objects.has(memberKey(running)) && !accountThere('9100004'), 'the running membership stays with its email');
  const r = await (await signIn({ sub: '9100005', email: 'renewing-plain@example.com', email_verified: true, name: 'E' })).del();
  assert.equal(r.status, 204, 'no membership at all: deleted');
});

// The three ways the deletion stops with 503 and deletes nothing (review C57): the record not read, its removal failed,
// and a record that keeps changing.
async function memberWithSave(sub, email, id, over = true) {
  await hook(coffeeEvent('membership.started', { email, id, created: t() - 100 }));
  const a = await signIn({ sub, email, email_verified: true, name: sub });
  await s3fake.objects.set(`saves/${sub}/${Buffer.from('Keep.sav').toString('base64url')}.gz`, { body: Buffer.from('x'), etag: '"k"', meta: {}, modified: new Date().toISOString() });
  await s3fake.objects.set(`grants/${sub}.json`, { body: Buffer.from(JSON.stringify({ sub, level: 'squad' })), etag: '"g"', meta: {}, modified: new Date().toISOString() });
  if (over) await hook(coffeeEvent('membership.cancelled', { email, id, status: 'canceled', created: t() - 50 }));
  else await hook(coffeeEvent('membership.cancelled', { email, id, status: 'canceled', atPeriodEnd: true, created: t() - 50 }));
  return a;
}
const intact = (sub) => accountThere(sub) && s3fake.objects.has(`grants/${sub}.json`)
  && s3fake.objects.has(`saves/${sub}/${Buffer.from('Keep.sav').toString('base64url')}.gz`);

test('C57: the membership not read (a store error): 503, and nothing of the account deleted', async () => {
  const a = await memberWithSave('9200001', 'unread@example.com', 941);
  failReads = 1;
  const r = await a.del();
  assert.equal(r.status, 503);
  assert.match((await r.json()).error, /not deleted: try again/);
  assert.ok(intact('9200001'));
});

test('C57: the second read of a running membership fails: 503, nothing deleted', async () => {
  const a = await memberWithSave('9200002', 'unread2@example.com', 942, false);
  afterRead = async () => { failReads = 1; };            // the first read works; the one right after it fails
  const r = await a.del();
  assert.equal(r.status, 503);
  assert.ok(intact('9200002'));
});

test('C57: the removal fails (not a 412): 503, nothing deleted', async () => {
  const a = await memberWithSave('9200003', 'noremove@example.com', 943);
  failRemoves = 1;
  const r = await a.del();
  assert.equal(r.status, 503);
  assert.ok(intact('9200003'));
  assert.ok(s3fake.objects.has(memberKey('noremove@example.com')));
});

test('C57: a record that keeps changing (over each time, a new version before each removal): 503, nothing deleted', async () => {
  const email = 'churn@example.com';
  const a = await memberWithSave('9200004', email, 944);
  let n = 0;
  everyRemove = async () => { n++; await hook(coffeeEvent('membership.cancelled', { email, id: 944, status: 'canceled', created: t() - 40 + n })); };
  try {
    const r = await a.del();
    assert.equal(r.status, 503);
    assert.ok(n >= 3, `changed ${n} times`);
    assert.ok(intact('9200004'));
  } finally { everyRemove = null; }
});
