// A preview tester (web/deploy/README.md, "Preview"): one account an admin lets in to the preview while it is for admins
// only. The gate, the admin's route, what a tester still cannot do, the store failing, taken back, deleted.
// Made-up accounts only. Run: cd web && npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCloud } from '../cloud.mjs';
import { createS3 } from '../s3.mjs';
import { createApp, deletionSteps, forgetAccount } from '../server.mjs';
import { createStats } from '../stats.mjs';
import { createBackgrounds } from '../backgrounds.mjs';
import { fakeGoogle, fakeS3 } from './fakes.mjs';

const ADMIN = { sub: '7000001', email: 'admin@example.com' }, TESTER = { sub: '7000002', email: 'tester@example.com' },
  STRANGER = { sub: '7000003', email: 'stranger@example.com' }, LEGEND = { sub: '7000004', email: 'legend@example.com' };
const KEY = `testers/${TESTER.sub}.json`, TOKEN = 'a made up admin token', SUPPORT = 'a made up support token';
let tmp, s3fake, google, s3, main, prev, audience = 'admins', logged = [];

// The two sites on one bucket, as they run: each its own server, memory and session secret.
async function site(channel) {
  const isAdmin = (e) => e === ADMIN.email;
  const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: `${channel}`.padEnd(40, 'x'), google: google.google,
    log: (t) => logged.push(t), isAdmin, game: '0.8.1', pretendOn: channel === 'preview',
    onAccountDeleted: (sub) => forgetAccount(sub, deletionSteps({ cloud, s3 }), { s3, log: () => {}, waits: [] }) });
  const backgrounds = createBackgrounds({ s3, log: () => {}, userOf: (req) => cloud.liveUserOf(req), levelOf: async (u) => (await cloud.planOf(u)).level,
    isAdmin: (req) => isAdmin(cloud.userOf(req)?.email) });
  const app = createApp({ channel, previewAudience: async () => audience, admins: [ADMIN.email], adminToken: TOKEN, supportToken: SUPPORT, stats: createStats({ log: () => {} }), backgrounds,
    gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'), cloud, log: () => {} });
  await new Promise((r) => app.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.address().port}`;
  const signIn = async (who) => {
    google.user = { ...who, email_verified: true, name: 'Made Up' };
    const jar = [], hop = async (url) => { const r = await fetch(url, { redirect: 'manual', headers: { cookie: jar.join('; ') } }); jar.push(...r.headers.getSetCookie().map((c) => c.split(';')[0])); return r; };
    const back = (await fetch((await hop(`${base}/auth/google/start?mode=page`)).headers.get('location'), { redirect: 'manual' })).headers.get('location');
    await hop(back);
    return (path, o = {}) => fetch(`${base}${path}`, { redirect: 'manual', ...o, headers: { cookie: jar.join('; '), ...o.headers },
      ...(o.body ? { body: JSON.stringify(o.body) } : {}) });
  };
  return { cloud, app, base, signIn, out: (path, o) => fetch(`${base}${path}`, o) };
}
const post = (body, headers = { 'x-cm': '1' }) => ({ method: 'POST', body, headers: { 'content-type': 'application/json', ...headers } });
const letIn = (on, who = TESTER) => post({ id: `g:${who.sub}`, on });
const GAME = ['/files.json', '/engine/cm0102_recomp.wasm', '/game/Data/a.dat'];
const codes = async (as) => Promise.all(GAME.map(async (p) => (await as(p)).status));
const IN = [200, 200, 200], SHUT = [403, 403, 403];

before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-tester-'));
  mkdirSync(join(tmp, 'game', 'Data'), { recursive: true });
  mkdirSync(join(tmp, 'build'));
  writeFileSync(join(tmp, 'game', 'Data', 'a.dat'), 'x');
  writeFileSync(join(tmp, 'manifest.tsv'), `${'0'.repeat(64)}\t1\tData/a.dat\n`);
  for (const f of ['cm0102_recomp.js', 'cm0102_recomp.wasm']) writeFileSync(join(tmp, 'build', f), 'x');
  s3fake = await fakeS3();
  google = await fakeGoogle();
  s3 = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  prev = await site('preview');
  main = await site(null);
  await s3.put(`grants/${LEGEND.sub}.json`, Buffer.from(JSON.stringify({ sub: LEGEND.sub, by: 'test', at: '2026-12-01T00:00:00Z', level: 'legend' })), { type: 'application/json' });
});
after(() => { prev.app.close(); main.app.close(); s3fake.close(); google.close(); rmSync(tmp, { recursive: true, force: true }); });

test('let in: the preview\'s game opens to the tester at the next load, and to nobody else; taken back: shut at the next load', async () => {
  const admin = await prev.signIn(ADMIN), tester = await prev.signIn(TESTER), stranger = await prev.signIn(STRANGER), legend = await prev.signIn(LEGEND);
  assert.deepEqual([await codes(admin), await codes(tester), await codes(stranger), await codes(legend), await codes(prev.out)], [IN, SHUT, SHUT, SHUT, SHUT]);
  logged = [];
  const r = await admin('/api/admin/preview-tester', letIn(true));
  assert.equal(r.status, 200);
  const file = JSON.parse(s3fake.objects.get(KEY).body);
  assert.deepEqual(Object.keys(file).sort(), ['at', 'by', 'sub'], 'who, by whom and when; no email of the player');
  assert.deepEqual([file.sub, file.by, (await r.json()).tester], [TESTER.sub, ADMIN.email, file.at]);
  assert.deepEqual(logged, [`cloud: account ${TESTER.sub}: let in as a preview tester by an admin`], 'as the gift\'s line');
  assert.equal(JSON.parse(s3fake.objects.get(`accounts/${TESTER.sub}.json`).body).tester, undefined, 'never in the account record');
  assert.deepEqual([await codes(tester), await codes(stranger), await codes(legend), await codes(prev.out)], [IN, SHUT, SHUT, SHUT]);
  assert.equal((await (await tester('/files.json')).json()).tester, true, 'the page shows its notice');
  assert.equal((await (await admin('/files.json')).json()).tester, undefined, 'an admin gets none');
  const no = await (await stranger('/files.json')).json();
  assert.deepEqual([no.for, no.signedIn, no.preview], ['admins', true, true]);
  // Taken back, on the main site's admin page: another server, so only the store tells the preview.
  assert.equal((await (await main.signIn(ADMIN))('/api/admin/preview-tester', letIn(false))).status, 200);
  assert.equal(s3fake.objects.has(KEY), false);
  assert.equal((await tester('/files.json')).status, 403, 'the page\'s next load asks the store, not the memory');
  assert.deepEqual(await codes(tester), SHUT, 'and what it answered holds for the files');
});

test('a tester is no admin anywhere, and gets no level', async () => {
  const admin = await prev.signIn(ADMIN), tester = await prev.signIn(TESTER);
  await admin('/api/admin/preview-tester', letIn(true));
  for (const path of ['stats', 'errors', 'members', 'draw', 'early', 'library', 'backgrounds', `backups?sub=${TESTER.sub}`, 'online-running'])
    assert.equal((await tester(`/api/admin/${path}`)).status, 403, path);
  assert.equal((await tester('/api/admin/preview-tester', letIn(true, STRANGER))).status, 403, 'lets nobody in');
  assert.equal((await tester('/api/admin/cloud', post({ id: `g:${TESTER.sub}`, level: 'legend' }))).status, 403, 'gives itself no level');
  assert.equal((await tester('/api/admin/pretend', post({ day: '2026-12-25' }))).status, 403, 'Help\'s Pretend the date');
  const { user, early } = await (await tester('/api/me')).json();
  assert.deepEqual([user.admin, user.level, user.cloud, early.legend], [false, 'free', false, false]);
  assert.equal(s3fake.objects.has(`testers/${STRANGER.sub}.json`), false);
});

test('only an admin lets in, from the admin page: the gift route\'s checks', async () => {
  const admin = await prev.signIn(ADMIN), stranger = await prev.signIn(STRANGER);
  const say = async (as, o) => (await as('/api/admin/preview-tester', o)).status;
  assert.equal(await say(stranger, letIn(true, STRANGER)), 403, 'a player');
  assert.equal(await say(prev.out, { ...letIn(true), body: JSON.stringify(letIn(true).body) }), 401, 'signed out');
  assert.equal(await say(prev.out, { method: 'POST', headers: { 'x-cm': '1', authorization: `Bearer ${SUPPORT}` }, body: '{}' }), 403, 'the support token');
  assert.equal(await say(admin, post(letIn(true).body, {})), 403, 'no x-cm');
  assert.equal(await say(admin, post(letIn(true).body, { 'x-cm': '1', origin: 'https://elsewhere.example' })), 403, 'another site');
  assert.equal(await say(admin, post({ id: `g:${TESTER.sub}` })), 400, 'on: true or false');
  assert.equal(await say(admin, post({ id: '../accounts/1', on: true })), 400);
  assert.equal(await say(admin, letIn(true, { sub: '7999999' })), 404, 'an account that never signed in');
  assert.equal((await admin('/api/admin/preview-tester')).status, 404, 'no other method');
  assert.equal(s3fake.objects.has(`testers/${STRANGER.sub}.json`), false);
});

test('the admin page\'s list says who is a tester', async () => {
  const admin = await prev.signIn(ADMIN);
  await prev.signIn(TESTER); await prev.signIn(STRANGER);
  await admin('/api/admin/preview-tester', letIn(true));
  const people = (await (await admin('/api/admin/stats')).json()).people, of = (w) => people.find((p) => p.id === `g:${w.sub}`);
  assert.equal(of(TESTER).tester, JSON.parse(s3fake.objects.get(KEY).body).at);
  assert.equal(of(STRANGER).tester, undefined);
});

test('the store not answering lets no tester in; an admin stays in', async () => {
  const admin = await prev.signIn(ADMIN), tester = await prev.signIn(TESTER);
  await admin('/api/admin/preview-tester', letIn(true));
  assert.equal((await tester('/files.json')).status, 200);
  Object.assign(s3fake.faults, { failGets: 200, failGetMatch: /^testers\// });
  try { assert.equal((await tester('/files.json')).status, 403); } finally { Object.assign(s3fake.faults, { failGets: 0, failGetMatch: null }); }
  Object.assign(s3fake.faults, { failGets: 200, failGetMatch: /^accounts\// });
  try { assert.equal((await tester('/files.json')).status, 403); assert.equal((await admin('/files.json')).status, 200); }
  finally { Object.assign(s3fake.faults, { failGets: 0, failGetMatch: null }); }
  assert.equal((await tester('/files.json')).status, 200);
});

test('a preview for Club Legends, and the main site: being a tester does nothing', async () => {
  const admin = await prev.signIn(ADMIN), tester = await prev.signIn(TESTER);
  await admin('/api/admin/preview-tester', letIn(true));
  audience = 'legends';
  try {
    const r = await tester('/files.json');
    assert.deepEqual([r.status, (await r.json()).for], [403, 'legends']);
  } finally { audience = 'admins'; }
  const there = await main.signIn(TESTER), other = await main.signIn(STRANGER);
  const [mine, theirs] = await Promise.all([there, other].map(async (as) => (await as('/files.json')).json()));
  assert.deepEqual(mine, theirs, 'the same answer as any player\'s');
  const { user } = await (await there('/api/me')).json();
  assert.deepEqual([user.admin, user.level], [false, 'free']);
  assert.equal((await there('/api/admin/stats')).status, 403);
});

test('Delete account removes it; an account made again is no tester, also with a file that stayed', async () => {
  const admin = await prev.signIn(ADMIN);
  let tester = await prev.signIn(TESTER);
  await admin('/api/admin/preview-tester', letIn(true));
  const file = s3fake.objects.get(KEY);
  assert.equal((await tester('/api/account', { method: 'DELETE', headers: { 'x-cm': '1' } })).status, 204);
  assert.deepEqual([...s3fake.objects.keys()].filter((k) => k.includes(TESTER.sub)), []);
  assert.equal((await tester('/files.json')).status, 403, 'its old session too');
  // Deleted on a server that does not know the file yet (the main site's release of before): it stays, and opens nothing.
  s3fake.objects.set(KEY, file);
  await new Promise((ok) => setTimeout(ok, 5));
  tester = await prev.signIn(TESTER);
  assert.equal((await tester('/files.json')).status, 403);
  const people = (await (await admin('/api/admin/stats')).json()).people;
  assert.equal(people.find((p) => p.id === `g:${TESTER.sub}`).tester, undefined);
  s3fake.objects.delete(KEY);
});
