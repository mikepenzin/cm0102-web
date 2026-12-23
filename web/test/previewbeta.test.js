// The preview as the owner's beta (web/deploy/README.md, "Preview"): a preview of the main site's own release is for
// admins only, unless the deploy says --legends; a Bosman update (a newer release) is for Club Legends and admins, as
// before. The main site offers a link to Club Legends only for a Legends preview. Run: cd web && npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCloud } from '../cloud.mjs';
import { createS3 } from '../s3.mjs';
import { createApp } from '../server.mjs';
import { createPreview } from '../preview.mjs';
import { fakeGoogle, fakeS3 } from './fakes.mjs';

const mem = () => {
  const objects = new Map();
  return { objects, getBuffer: async (k) => objects.get(k) ?? null, put: async (k, b) => { objects.set(k, b); } };
};

test('who a preview is for: admins when it runs the main site\'s release, Club Legends and admins when newer; the deploy may say otherwise', async () => {
  const s3 = mem();
  await createPreview({ s3, game: '0.8.1' }).mainRuns();
  const at = (game, audienceFor = null) => createPreview({ s3, channel: 'preview', url: 'https://preview.cm0102.app', game, audienceFor, cacheMs: 0 });
  assert.equal(await at('0.8.1').audience(), 'admins', 'a beta of the main site\'s release');
  assert.equal(await at('0.8.2').audience(), 'legends', 'a Bosman update');
  assert.equal(await at('0.8.1', 'legends').audience(), 'admins', '--legends on the main site\'s release: refused, admins only (review d)');
  assert.equal(await at('0.8.2', 'admins').audience(), 'admins', '--admins');
  assert.equal(await createPreview({ s3: mem(), channel: 'preview', url: 'https://p', game: '0.8.2', cacheMs: 0 }).audience(), 'admins',
    'the main site\'s release not known: admins only, the safe side');
});

test('the main site offers the preview to Club Legends only when it is for them', async () => {
  const s3 = mem();
  const main = createPreview({ s3, game: '0.8.1', cacheMs: 0 });
  await main.mainRuns();
  await createPreview({ s3, channel: 'preview', url: 'https://preview.cm0102.app', game: '0.8.1', cacheMs: 0 }).announce();
  assert.equal(await main.current(), null, 'a beta (admins only): no link');
  await createPreview({ s3, channel: 'preview', url: 'https://preview.cm0102.app', game: '0.8.2', audienceFor: 'admins', cacheMs: 0 }).announce();
  assert.equal(await main.current(), null, 'a Bosman update deployed --admins: no link');
  await createPreview({ s3, channel: 'preview', url: 'https://preview.cm0102.app', game: '0.8.1', audienceFor: 'legends', cacheMs: 0 }).announce();
  assert.equal(await main.current(), null, 'a beta deployed --legends: refused, so not offered (review d)');
  await createPreview({ s3, channel: 'preview', url: 'https://preview.cm0102.app', game: '0.8.2', cacheMs: 0 }).announce();
  assert.equal((await main.current())?.game, '0.8.2', 'a Bosman update: offered, as before');
  // After the promote the main site runs 0.8.2: the same preview is offered no more.
  const promoted = createPreview({ s3, game: '0.8.2', cacheMs: 0 });
  await promoted.mainRuns();
  assert.equal(await promoted.current(), null);
});

test('a beta of the main site\'s release: its saves are the main site\'s, never held, and it cannot be withdrawn', async () => {
  const s3 = mem();
  const main = createPreview({ s3, game: '0.8.1', cacheMs: 0 });
  await main.mainRuns();
  const beta = createPreview({ s3, channel: 'preview', url: 'https://preview.cm0102.app', game: '0.8.1', cacheMs: 0 });
  assert.equal(await beta.withdraw(), null, 'C29: the main site runs that release');
  assert.equal(await main.held('0.8.1'), false, 'a save the beta made comes to the main site as any other');
  assert.equal(await createPreview({ s3, game: '0.8.2', cacheMs: 0 }).held('0.8.1'), false, 'and after the next promote too');
});

let tmp, s3fake, google, app, base;
const ADMIN = 'admin@example.com', LEGEND = 'legend@example.com';
before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-beta-'));
  mkdirSync(join(tmp, 'game'));
  mkdirSync(join(tmp, 'build'));
  writeFileSync(join(tmp, 'build', 'game.txt'), '0.8.1\n');
  writeFileSync(join(tmp, 'manifest.tsv'), '');
  s3fake = await fakeS3();
  google = await fakeGoogle();
  const s3 = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 'x'.repeat(40),
    cloudUsers: [ADMIN, LEGEND], google: google.google, log: () => {}, isAdmin: (e) => e === ADMIN, game: '0.8.1' });
  // A Club Legend who is no admin: a gift of the admin page.
  await s3.put('grants/6000002.json', Buffer.from(JSON.stringify({ sub: '6000002', email: LEGEND, by: ADMIN, at: new Date().toISOString(), level: 'legend' })), { type: 'application/json' });
  app = createApp({ channel: 'preview', previewAudience: async () => 'admins', admins: [ADMIN], gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'),
    manifestPath: join(tmp, 'manifest.tsv'), cloud });
  await new Promise((r) => app.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${app.address().port}`;
});
after(() => { app.close(); s3fake.close(); google.close(); rmSync(tmp, { recursive: true, force: true }); });

async function signedIn(user) {
  google.user = user;
  const jar = [];
  const start = await fetch(`${base}/auth/google/start?mode=page`, { redirect: 'manual' });
  jar.push(...start.headers.getSetCookie().map((c) => c.split(';')[0]));
  const atGoogle = await fetch(start.headers.get('location'), { redirect: 'manual' });
  const back = await fetch(atGoogle.headers.get('location'), { redirect: 'manual', headers: { cookie: jar.join('; ') } });
  jar.push(...back.headers.getSetCookie().map((c) => c.split(';')[0]));
  return (path) => fetch(`${base}${path}`, { headers: { cookie: jar.join('; ') } });
}

test('an admins-only preview: a Club Legend is refused (and told it is for admins), an admin gets in', async () => {
  const legend = await signedIn({ sub: '6000002', email: LEGEND, email_verified: true, name: 'Legend' });
  assert.equal((await (await legend('/api/me')).json()).user.level, 'legend', 'a Club Legend indeed');
  let r = await legend('/files.json');
  assert.equal(r.status, 403);
  assert.deepEqual(await r.json(), { error: 'the preview is for admins and its testers now', preview: true, for: 'admins', signedIn: true, main: 'https://cm0102.app' });
  r = await fetch(`${base}/files.json`);
  assert.equal((await r.json()).for, 'admins', 'signed out: the same');
  const admin = await signedIn({ sub: '6000001', email: ADMIN, email_verified: true, name: 'Admin' });
  r = await admin('/files.json');
  assert.equal(r.status, 200, 'the admin');
});

test('C42: a Bosman update announced while the main site\'s release was unreadable is still offered to Club Legends', async () => {
  const s3 = mem();
  // The preview starts first: preview/main.json is not there, so it says admins.
  const state = await createPreview({ s3, channel: 'preview', url: 'https://preview.cm0102.app', game: '0.8.2', cacheMs: 0 }).announce();
  assert.equal(state.for, 'admins');
  const main = createPreview({ s3, game: '0.8.1', cacheMs: 0 });
  await main.mainRuns();
  assert.equal((await main.current())?.game, '0.8.2', 'the main site decides from its own release: newer, so offered');
  // And the preview's gate follows within a minute, as main.json is there now.
  assert.equal(await createPreview({ s3, channel: 'preview', url: 'https://preview.cm0102.app', game: '0.8.2', cacheMs: 0 }).audience(), 'legends');
});
