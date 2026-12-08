// Cloud Saves from the old address during the move (docs/specs/2026-11-29-move-to-cm0102-app-spec.md: "the old
// address works as now" until month 3, the card only until month 5). A change to the cloud comes only from this site's
// page (cloud.mjs, the x-cm header and the Origin): the site is the address the request came to when that is one of the
// move's old addresses while the move runs, else CM_PUBLIC_URL. The old address here is localhost, the new 127.0.0.1.
// Run: cd web && npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCloud } from '../cloud.mjs';
import { createS3 } from '../s3.mjs';
import { createApp } from '../server.mjs';
import { fakeGoogle, fakeS3 } from './fakes.mjs';

const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
let tmp, s3fake, google, servers = [];
before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-oldaddress-'));
  mkdirSync(join(tmp, 'game'));
  writeFileSync(join(tmp, 'manifest.tsv'), '');
  s3fake = await fakeS3();
  google = await fakeGoogle();
});
after(() => { for (const s of servers) s.close(); s3fake.close(); google.close(); rmSync(tmp, { recursive: true, force: true }); });

// A site whose new address is http://127.0.0.1:<port> and whose old one is http://localhost:<port>, the move started
// on start (YYYY-MM-DD).
async function site(start, period = {}) {
  let app = null;
  const server = http.createServer((req, res) => app.emit('request', req, res));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  servers.push(server);
  const port = server.address().port;
  const NEW = `http://127.0.0.1:${port}`, OLD = `http://localhost:${port}`;
  const s3 = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 's'.repeat(40), google: google.google,
    publicUrl: NEW, cloudFor: 'everyone', log: () => {}, move: { to: NEW, from: [OLD], start, ...period } });
  // The app without the move: after the end it would send the old address on (server.mjs) before the cloud sees it.
  app = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'), cloud });
  return { NEW, OLD };
}
async function signIn(at, sub) {
  google.user = { email_verified: true, name: 'Someone', sub, email: `p${sub}@example.com` };
  const start = await fetch(`${at}/auth/google/start`, { redirect: 'manual' });
  const oauth = start.headers.getSetCookie()[0].split(';')[0];
  const atGoogle = await fetch(start.headers.get('location'), { redirect: 'manual' });
  const callback = atGoogle.headers.get('location');
  const back = await fetch(callback, { redirect: 'manual', headers: { cookie: oauth } });
  return { callback, cookie: back.headers.getSetCookie().filter((c) => c.startsWith('cm_session=')).map((c) => c.split(';')[0]).join('; ') };
}
const change = (at, cookie, headers) => fetch(`${at}/api/account/stats`, { method: 'POST', body: JSON.stringify({ on: false }),
  headers: { cookie, 'content-type': 'application/json', ...headers } });

test('during the move the old address is its own site: its page changes the cloud, signs in and gets the list', async () => {
  const { NEW, OLD } = await site(day(-10));
  const { cookie } = await signIn(NEW, '9300001');
  // A player signed in on the old address before the move (the cookie is the browser's for that address).
  assert.equal((await change(OLD, cookie, { 'x-cm': '1', origin: OLD })).status, 200, 'its own page: taken');
  assert.equal((await change(OLD, cookie, { 'x-cm': '1' })).status, 200, 'no Origin named (as before): taken');
  assert.equal((await fetch(`${OLD}/api/saves`, { headers: { cookie } })).status, 200, 'the list');
  // Signing in there comes back there (the cookie of the sign-in is that address's).
  const there = await signIn(OLD, '9300002');
  assert.ok(there.callback.startsWith(`${OLD}/auth/google/callback`), there.callback);
  assert.ok(there.cookie, 'signed in on the old address');
  assert.equal((await change(OLD, there.cookie, { 'x-cm': '1', origin: OLD })).status, 200);
  // The new address as before.
  assert.equal((await change(NEW, cookie, { 'x-cm': '1', origin: NEW })).status, 200);
  assert.ok((await signIn(NEW, '9300003')).callback.startsWith(`${NEW}/`));
});

test('only the address the request came to: another origin, the other address, or no x-cm is refused, with the site to go to', async () => {
  const { NEW, OLD } = await site(day(-10));
  const { cookie } = await signIn(NEW, '9300011');
  for (const [at, headers, why] of [
    [OLD, { 'x-cm': '1', origin: 'https://elsewhere.example' }, 'a foreign origin on the old address'],
    [NEW, { 'x-cm': '1', origin: 'https://elsewhere.example' }, 'a foreign origin on the new address'],
    [OLD, { 'x-cm': '1', origin: NEW }, 'the new address\'s page sending to the old one'],
    [NEW, { 'x-cm': '1', origin: OLD }, 'the old address\'s page sending to the new one'],
    [OLD, { origin: OLD }, 'no x-cm on the old address'],
    [NEW, { origin: NEW }, 'no x-cm on the new address'],
  ]) {
    const r = await change(at, cookie, headers);
    assert.equal(r.status, 403, why);
    const j = await r.json();
    assert.equal(j.error, 'not from this site', why);
    assert.equal(j.site, NEW, `${why}: the site to use`);
  }
});

test('after the move ends (and before it starts) the old address is no site of its own', async () => {
  for (const start of [day(-400), day(10)]) {
    const { NEW, OLD } = await site(start);
    const { cookie } = await signIn(NEW, '9300021');
    const r = await change(OLD, cookie, { 'x-cm': '1', origin: OLD });
    assert.equal(r.status, 403, start);
    assert.equal((await r.json()).site, NEW);
    assert.ok((await signIn(OLD, '9300022')).callback.startsWith(`${NEW}/`), 'the sign-in goes to the new address');
  }
});

test('the old address stays its own site while it runs only the card (month 3 to 5), so a signed-in page can still sign out', async () => {
  const { OLD } = await site(day(-100));
  const r = await fetch(`${OLD}/auth/logout`, { method: 'POST', headers: { 'x-cm': '1', origin: OLD } });
  assert.equal(r.status, 204);
});

test('with the owner\'s period (12 months, never sent on) the old address keeps Cloud Saves past the old 5 months, and after 12', async () => {
  for (const start of [day(-200), day(-400)]) {
    const { NEW, OLD } = await site(start, { stopsMonths: 12, endsMonths: null });
    const { cookie } = await signIn(NEW, '9300031');
    assert.equal((await change(OLD, cookie, { 'x-cm': '1', origin: OLD })).status, 200, start);
    assert.equal((await change(OLD, cookie, { 'x-cm': '1', origin: 'https://elsewhere.example' })).status, 403, start);
  }
});

test('the page: a sync refused as not from this site stops, says once where Cloud Saves work, and the saves here stay', async () => {
  const { createCloudSync } = await import('../account.js');
  const { memFS } = await import('./memfs.mjs');
  const { fakeSaveBytes } = await import('./fakes.mjs');
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ error: 'not from this site', site: 'https://cm0102.app' }),
    { status: 403, headers: { 'content-type': 'application/json' } });
  try {
    const FS = memFS();
    const bytes = fakeSaveBytes(65);
    FS.writeFile('/user/Career.sav', bytes);
    const toasts = [];
    const sync = createCloudSync({ FS, sync: () => {}, log: () => {}, toast: (text) => toasts.push(text), account: 'a@example.com' });
    await sync.run({ replace: true });
    await sync.run({ replace: true });
    assert.equal(sync.stopped, true);
    assert.equal(sync.otherSite, 'https://cm0102.app');
    assert.deepEqual(toasts, ['Cloud Saves work at cm0102.app: open the game there.'], 'once');
    assert.deepEqual(FS.readFile('/user/Career.sav'), bytes);
  } finally { globalThis.fetch = realFetch; }
  // A 403 that names no site (an older server, or another refusal): as before, "sign in again".
  globalThis.fetch = async () => new Response(JSON.stringify({ error: 'not from this site' }), { status: 403, headers: { 'content-type': 'application/json' } });
  try {
    const sync = createCloudSync({ FS: memFS(), sync: () => {}, log: () => {}, toast: () => assert.fail('no toast'), account: 'a@example.com' });
    await sync.run({ replace: true });
    assert.equal(sync.stopped, true);
    assert.equal(sync.otherSite, null);
  } finally { globalThis.fetch = realFetch; }
});
