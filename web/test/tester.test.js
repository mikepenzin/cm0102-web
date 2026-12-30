// Testers (web/README.md, "Testers"): a role an admin gives an account. It has every feature that is not released yet and everything of a
// Club Legend, and nothing of an admin's; its own level stays readable, its cloud saves are never taken for ended ones, and a store
// that does not answer neither gives the role nor takes it away. Run: cd web && npm test
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { memberKey } from '../billing.mjs';
import { createBackgrounds } from '../backgrounds.mjs';
import { createCloud } from '../cloud.mjs';
import { createCloudEnd } from '../cloudend.mjs';
import { createDraw, TESTERS_OUT } from '../draw.mjs';
import { createEarly } from '../early.mjs';
import { FEATURES, RELEASED_BEFORE } from '../features.js';
import { insights } from '../insights.mjs';
import { levelsFromEnv } from '../levels.mjs';
import { createLibrary } from '../library.mjs';
import { createOnlinePass } from '../onlinepass.mjs';
import { createPolls } from '../polls.mjs';
import { POLLS } from '../polls.js';
import { createS3 } from '../s3.mjs';
import { createShares } from '../shares.mjs';
import { createStats, statsStore } from '../stats.mjs';
import { createApp } from '../server.mjs';
import { fakeGoogle, fakeS3 } from './fakes.mjs';

const BOSS = 'boss@example.com', TOKEN = 'an-admin-token-of-16-chars', WAITS = FEATURES.map((f) => f.key).filter((k) => !RELEASED_BEFORE.includes(k));
let tmp, fake, google, s3, base, server, cloud, early, broken = null, n = 0;
const putJson = (key, v) => s3.put(key, Buffer.from(JSON.stringify(v)), { type: 'application/json' });
const kept = (key) => JSON.parse(fake.objects.get(key).body.toString());
const soon = () => new Date(Date.now() + 20 * 86400e3).toISOString();
const member = (email, level) => ({ email, on: true, until: soon(), cancelAt: null, id: 1, status: 'active', level, levelId: 1, event: 'membership.started', at: new Date().toISOString() });
const cloudOf = (more = {}) => createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 's'.repeat(40), google: google.google, log: () => {}, direct: false,
  isAdmin: (e) => e === BOSS, early, diarySync: true, coffee: { secret: 'x', url: 'https://buymeacoffee.com/someone/membership', levels: levelsFromEnv({}) }, ...more });

before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-tester-'));
  mkdirSync(join(tmp, 'game'));
  writeFileSync(join(tmp, 'manifest.tsv'), '');
  fake = await fakeS3();
  google = await fakeGoogle();
  const store = createS3({ endpoint: fake.endpoint, bucket: fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  // broken: the reads of the keys that match fail.
  const may = (key) => { if (broken?.test(key)) throw new Error(`get ${key}: HTTP 500`); };
  s3 = { ...store, getBuffer: async (key) => { may(key); return store.getBuffer(key); }, getWithEtag: async (key) => { may(key); return store.getWithEtag(key); } };
  early = createEarly({ s3 });
  cloud = cloudOf();
  const userOf = (req) => cloud.liveUserOf(req), levelOf = async (user) => (await cloud.planOf(user)).level, isAdmin = (u) => u?.email === BOSS;
  server = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'), cloud, early, stats: createStats({ store: statsStore(null), log: () => {} }),
    admins: [BOSS], adminToken: TOKEN, supportToken: 'p'.repeat(32), polls: createPolls({ store: statsStore(s3), early, log: () => {} }),
    library: createLibrary({ s3, levelOf: async (req) => { const u = cloud.userOf(req); return u ? levelOf(u) : 'free'; } }),
    backgrounds: createBackgrounds({ s3, userOf, levelOf, isAdmin: (req) => isAdmin(cloud.userOf(req)) }),
    shares: createShares({ s3, userOf, levelOf, isAdmin, isTester: cloud.isTester, early, log: () => {} }),
    onlinePass: createOnlinePass({ secret: 'o'.repeat(40), userOf, levelOf, isAdmin, isTester: cloud.isTester, early }) });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); fake.close(); google.close(); rmSync(tmp, { recursive: true, force: true }); });
beforeEach(() => { broken = null; });

// A signed-in browser of a new account.
async function signIn(email = null, sub = `81000${String(++n).padStart(2, '0')}`) {
  const jar = new Map(), mail = email ?? `p${sub}@example.com`;
  const keep = (r) => { for (const c of r.headers.getSetCookie()) { const [k, ...v] = c.split('; ')[0].split('='); jar.set(k, v.join('=')); } return r; };
  const call = (method, path, body, headers = {}) => fetch(base + path, { method, redirect: 'manual', ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
    headers: { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), 'x-cm': '1', 'content-type': 'application/json', ...headers } }).then(keep);
  google.user = { sub, email: mail, email_verified: true, name: 'A Player' };
  const start = await call('GET', '/auth/google/start?mode=page'), there = await fetch(start.headers.get('location'), { redirect: 'manual' });
  keep(await fetch(there.headers.get('location'), { redirect: 'manual', headers: { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') } }));
  return { sub, email: mail, call, me: async () => (await call('GET', '/api/me')).json(), plan: () => cloud.planOfSub(sub) };
}
const tester = (boss, sub, on = true) => boss.call('POST', '/api/admin/tester', { id: `g:${sub}`, on });

test('an admin makes a tester: every feature not released, all of a Club Legend, no end date; the record has no email', async () => {
  const boss = await signIn(BOSS), p = await signIn();
  assert.ok(WAITS.length > 0);
  let me = await p.me();
  assert.deepEqual([me.user.level, me.user.cloud, me.user.tester], ['free', false, false]);
  assert.deepEqual(WAITS.filter((k) => !me.early.hidden.includes(k)), [], 'a player has nothing of what waits');
  const r = await tester(boss, p.sub);
  assert.equal(r.status, 200);
  assert.ok(Date.parse((await r.json()).plan.tester.since));
  me = await p.me();
  assert.deepEqual([me.user.level, me.user.cloud, me.user.cloudFrom, me.user.until, me.user.tester, me.user.admin], ['legend', true, 'tester', null, true, false]);
  assert.deepEqual([me.early.hidden, me.early.legend], [[], true]);
  assert.deepEqual(WAITS.filter((k) => !me.early.unreleased.includes(k)), [], 'each marked Not released');
  assert.equal(me.pretendDays, undefined, 'no pretend days');
  const record = kept(`roles/${p.sub}.json`);
  assert.deepEqual([record.sub, record.rights.map((x) => x.right), JSON.stringify(record).includes('@')], [p.sub, ['tester'], false]);
  // A second press keeps the day it began.
  await tester(boss, p.sub);
  assert.deepEqual(kept(`roles/${p.sub}.json`), record);
  // Another server on the same store (the preview): the same.
  assert.equal((await cloudOf({ early: null }).planOfSub(p.sub)).level, 'legend');
});

test('the server\'s routes of features not released answer a tester, and nobody else', async () => {
  const boss = await signIn(BOSS), p = await signIn(), legend = await signIn();
  await tester(boss, p.sub);
  await cloud.give(legend.sub, 'legend', BOSS);
  const poll = POLLS[0], q = poll.questions[0];
  const asks = {
    'my-reports': async (x) => (await x.call('GET', '/api/report/mine')).status,
    'the diary': async (x) => (await x.call('GET', '/api/careers')).status,
    'a career\'s link': async (x) => (await x.call('POST', '/api/shares?kind=career&title=T&text=x', 'no picture', { 'content-type': 'image/jpeg' })).status,
    'the list of open games': async (x) => (await (await x.call('POST', '/api/online/host-pass')).json()).listPass !== undefined,
    'a poll': async (x) => (await x.call('POST', '/api/poll', { poll: poll.id, lang: 'en', answers: { [q.id]: q.answers[0].id } })).status,
  };
  const hidden = await early.hidden();
  const got = {};
  for (const [what, ask] of Object.entries(asks)) got[what] = [await ask(p), await ask(boss), await ask(legend)];
  assert.deepEqual([got['my-reports'][0], got['the list of open games'][0], got['a poll'][0]], [200, true, 204]);
  for (const [what, [t, admin]] of Object.entries(got)) assert.equal(t, admin, `${what}: a tester is answered as an admin is`);
  for (const [what, key] of [['my-reports', 'my-reports'], ['the diary', 'career-diary'], ['a career\'s link', 'career-diary'], ['a poll', poll.key]]) {
    assert.ok(hidden.includes(key), `${key} waits`);
    assert.notEqual(got[what][0], got[what][2], `${what}: not a Club Legend's yet (${got[what]})`);
  }
});

test('nothing of an admin\'s: each admin route, the unpublished backgrounds, and the role itself refuse a tester', async () => {
  const boss = await signIn(BOSS), p = await signIn(), other = await signIn();
  await tester(boss, p.sub);
  // Every /api/admin route the server has, from its code: one that is added is checked by itself.
  const code = readFileSync(new URL('../server.mjs', import.meta.url), 'utf8');
  const routes = [...new Set([...code.matchAll(/'(\/api\/admin\/[\w-]+)'/g)].map((m) => m[1]))].filter((r) => r !== '/api/admin/pretend');   // cloud.mjs's: below
  assert.ok(routes.length >= 14 && routes.includes('/api/admin/tester') && routes.includes('/api/admin/stats'), routes.join(' '));
  for (const path of [...routes, '/api/admin/library/x', '/api/admin/backgrounds/x'])
    for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) {
      const r = await p.call(method, path, method === 'GET' ? undefined : {});
      assert.equal(r.status, 403, `${method} ${path}`);
      assert.deepEqual(await r.json(), { error: 'not an admin' });
    }
  assert.equal((await tester(p, other.sub)).status, 403, 'a tester makes no tester');
  assert.equal((await tester(p, p.sub, false)).status, 403);
  assert.equal((await other.plan()).tester, null);
  assert.equal((await fetch(`${base}/api/admin/tester`, { method: 'POST', body: '{}' })).status, 401, 'signed out');
  assert.equal((await fetch(`${base}/api/admin/tester`, { method: 'POST', body: '{}', headers: { authorization: `Bearer ${'p'.repeat(32)}` } })).status, 403, 'the support token');
  assert.equal((await p.call('POST', '/api/admin/pretend', { day: '2027-02-01' })).status, 403, 'no pretend day');
  assert.equal((await boss.call('POST', '/api/admin/tester', { id: `g:${p.sub}`, on: false }, { 'x-cm': '' })).status, 403, 'only from the admin page');
  assert.equal((await boss.call('POST', '/api/admin/tester', { id: `g:${p.sub}`, on: 'yes' })).status, 400);
  assert.equal((await tester(boss, '8999999')).status, 404, 'no such account');
  assert.equal(fake.objects.has('roles/8999999.json'), false);
  // A set of the backgrounds that is not published.
  await putJson('backgrounds/index.json', { sets: [{ id: '00000000000000b0', name: 'Not out', published: false, added: '2026-12-01', pictures: [{ id: '00000000000000c0', w: 1, h: 1, size: 1 }] }] });
  await s3.put('backgrounds/sets/00000000000000b0/00000000000000c0.jpg', Buffer.from('x'), { type: 'image/jpeg' });
  const picture = '/api/backgrounds/sets/00000000000000b0/00000000000000c0.jpg';
  assert.equal(JSON.stringify(await (await p.call('GET', '/api/backgrounds')).json()).includes('Not out'), false);
  assert.equal((await p.call('GET', picture)).status, 404);
});

test('taken back: the account\'s own level, the features gone; another right in the record stays', async () => {
  const boss = await signIn(BOSS), free = await signIn(), paid = await signIn();
  await putJson(memberKey(paid.email), member(paid.email, 'Squad Player'));
  for (const p of [free, paid]) await tester(boss, p.sub);
  const plan = await cloud.planOfSub(paid.sub);
  assert.deepEqual([plan.level, plan.ownLevel, plan.paidLevel, plan.from, plan.cloudOwn], ['legend', 'squad', 'squad', 'membership', true], 'who pays: the membership shows as before');
  assert.equal((await cloud.planOfSub(free.sub)).ownLevel, 'free');
  let me = await paid.me();
  assert.ok(me.user.tester && me.user.paying && me.user.until, 'the membership and its day');
  await putJson(`roles/${free.sub}.json`, { ...kept(`roles/${free.sub}.json`), rights: [...kept(`roles/${free.sub}.json`).rights, { right: 'another', since: 'x', by: 'y' }] });
  for (const p of [free, paid]) assert.equal((await tester(boss, p.sub, false)).status, 200);
  me = await free.me();
  assert.deepEqual([me.user.level, me.user.cloud, me.user.tester, me.early.unreleased], ['free', false, false, undefined]);
  assert.deepEqual(WAITS.filter((k) => !me.early.hidden.includes(k)), []);
  assert.deepEqual(kept(`roles/${free.sub}.json`).rights.map((x) => x.right), ['another']);
  me = await paid.me();
  assert.deepEqual([me.user.level, me.user.tester], ['squad', false]);
  assert.deepEqual(kept(`roles/${paid.sub}.json`).rights, []);
});

test('two changes of one record at the same moment: neither is lost', async () => {
  const p = await signIn(), other = cloudOf();
  await putJson(`roles/${p.sub}.json`, { sub: p.sub, rights: [] });
  const got = s3.getWithEtag;
  let between = true;
  s3.getWithEtag = async (key) => {
    const r = await got(key);
    if (between && key === `roles/${p.sub}.json`) { between = false; await putJson(key, { sub: p.sub, rights: [{ right: 'another', since: 'x', by: 'y' }] }); }
    return r;
  };
  try { await other.setTester(p.sub, true, 'x'); } finally { s3.getWithEtag = got; }
  assert.deepEqual(kept(`roles/${p.sub}.json`).rights.map((x) => x.right), ['another', 'tester']);
});

test('a store that does not answer: nobody gets the role, nobody loses it, and no cloud save is taken for ended', async () => {
  const boss = await signIn(BOSS), p = await signIn(), free = await signIn();
  await tester(boss, p.sub);
  await s3.put(`saves/${p.sub}/a.gz`, Buffer.from('x'), {});
  broken = /^roles\//;
  const plan = await p.plan();
  assert.deepEqual([plan.tester, plan.readFailed], [null, true]);
  assert.deepEqual([(await free.plan()).tester, (await free.plan()).readFailed], [null, true]);
  assert.equal((await tester(boss, free.sub)).status, 503);
  // cloudend.mjs, hour after hour while it does not answer: no word to the tester, nothing deleted.
  let now = Date.parse('2026-12-29T00:00:00Z');
  const mails = [], end = createCloudEnd({ s3, cloud, mail: { on: true, send: async (m) => { mails.push(m); return true; } }, now: () => now, log: () => {} });
  for (let i = 0; i < 3; i++) { await end.tick(); now += 3600e3; }
  assert.equal(fake.objects.has(`cloudend/${p.sub}.json`), false);
  broken = null;
  assert.equal((await p.me()).user.level, 'legend', 'back at the next look');
  assert.equal(fake.objects.has(`roles/${free.sub}.json`), false);
  // A record that is no JSON: as one that is not read.
  await s3.put(`roles/${free.sub}.json`, Buffer.from('{'), {});
  assert.deepEqual([(await free.plan()).tester, (await free.plan()).readFailed], [null, true]);
  await s3.delete(`roles/${free.sub}.json`);
});

test('cloud saves: a tester\'s are never taken for ended ones; taken back, the email and two weeks as after a membership; a tester again keeps them', async () => {
  const boss = await signIn(BOSS), p = await signIn(), key = `saves/${p.sub}/a.gz`;
  await tester(boss, p.sub);
  await s3.put(key, Buffer.from('x'), {});
  let now = Date.parse('2026-12-29T00:00:00Z');
  const mails = [], mine = () => mails.filter((m) => m.to === p.email);
  const end = createCloudEnd({ s3, cloud, mail: { on: true, send: async (m) => { mails.push(m); return true; } }, now: () => now, log: () => {} });
  const hours = async (n) => { for (let i = 0; i < n; i++) { await end.tick(); now += 3600e3; } };
  await hours(3);
  assert.deepEqual([mine().length, fake.objects.has(key), fake.objects.has(`cloudend/${p.sub}.json`)], [0, true, false]);
  await tester(boss, p.sub, false);
  assert.ok(fake.objects.has(key), 'nothing goes at once');
  await hours(2);
  assert.equal(mine().length, 1, 'told, once');
  now += 13 * 86400e3;
  await hours(1);
  assert.ok(fake.objects.has(key), 'two weeks');
  // Given again on the last day (or the version before ran for a while, which knows no testers): the count is off.
  await tester(boss, p.sub);
  now += 5 * 86400e3;
  await hours(2);
  assert.deepEqual([fake.objects.has(key), fake.objects.has(`cloudend/${p.sub}.json`)], [true, false]);
  await tester(boss, p.sub, false);
  await hours(2);
  now += 14 * 86400e3;
  await hours(2);
  assert.deepEqual([mine().length, fake.objects.has(key)], [2, false], 'two weeks anew, then they go');
});

test('Christmas, a prize: the tester\'s own words, not theirs', async () => {
  const p = await signIn(), week = cloudOf({ christmas: { from: '2020-01-01T00:00:00Z', until: '2090-01-01T00:00:00Z' } });
  await week.setTester(p.sub, true, 'x');
  assert.deepEqual([(await week.planOfSub(p.sub)).christmasUntil, (await week.planOfSub(p.sub)).from], [null, 'tester']);
  await putJson(`prizes/${p.sub}.json`, { sub: p.sub, month: '2026-11', from: '2026-12-01T00:00:00Z', until: soon() });
  assert.equal((await week.planOfSub(p.sub)).from, 'tester');
});

test('deleting the account removes the role, also one that is being given at that moment', async () => {
  const boss = await signIn(BOSS), p = await signIn();
  await tester(boss, p.sub);
  assert.equal((await p.call('DELETE', '/api/account')).status, 204);
  assert.equal(fake.objects.has(`roles/${p.sub}.json`), false);
  const again = await signIn(p.email, p.sub);
  assert.equal((await again.me()).user.tester, false, 'an account made anew is no tester');
  const put = s3.put;
  s3.put = async (key, ...a) => { const r = await put(key, ...a); if (key === `roles/${p.sub}.json`) await s3.delete(`accounts/${p.sub}.json`); return r; };
  try { assert.equal(await cloud.setTester(p.sub, true, 'x'), null); } finally { s3.put = put; }
  assert.equal(fake.objects.has(`roles/${p.sub}.json`), false);
  // Given while the deletion runs, after its first look at the role and before the account's record goes (review C389).
  const q = await signIn(), del = s3.delete;
  s3.delete = async (key) => { const r = await del(key); if (key === `links/${q.sub}.json`) await cloud.setTester(q.sub, true, 'x'); return r; };
  try { assert.equal((await q.call('DELETE', '/api/account')).status, 204); } finally { s3.delete = del; }
  assert.equal(fake.objects.has(`roles/${q.sub}.json`), false);
  assert.equal((await (await signIn(q.email, q.sub)).me()).user.tester, false);
});

test('the admin\'s lists and statistics: a tester is said, and is no paying member', async () => {
  const boss = await signIn(BOSS), p = await signIn();
  await tester(boss, p.sub);
  const sum = await (await boss.call('GET', '/api/admin/stats')).json(), row = sum.people.find((x) => x.id === `g:${p.sub}`);
  assert.ok(row.plan.tester.since);
  assert.deepEqual([row.plan.ownLevel, row.plan.paidLevel], ['free', null]);
  assert.deepEqual(row.plan, JSON.parse(JSON.stringify(await p.plan())), 'the list says what a fresh read of the account says');
  const { members } = await (await boss.call('GET', '/api/admin/members')).json();
  assert.equal(members.some((m) => m.email === p.email), false);
  const person = (plan) => ({ id: 'g:1', kind: 'account', first: Date.now(), last: Date.now(), steps: 15, plan });
  const last = (plan) => insights({ people: [person(plan)] }).periods[7].funnel.at(-1).people;
  assert.deepEqual([last({ level: 'legend', ownLevel: 'free', tester: { since: null } }), last({ level: 'legend', ownLevel: 'squad', tester: { since: null } }), last({ level: 'legend', ownLevel: 'legend' })], [0, 1, 1]);
});

// The rules (draw-rules.html, "Who can join") and the switch (draw.mjs TESTERS_OUT) are one change: neither is true without the other.
test('the draw: the rules and the privacy page say what the server does with a tester', () => {
  const page = (name) => readFileSync(new URL(`../${name}.html`, import.meta.url), 'utf8').replace(/\s+/g, ' ');
  const said = page('draw-rules').includes('Not open to testers of the site either: a player we made a tester has the Club Legend level free while they test, and is not drawn while they are one.');
  assert.equal(TESTERS_OUT, said);
  assert.equal(TESTERS_OUT, true);
  assert.ok(page('privacy').includes('If we made you a tester of the site, your account also keeps that and since when, until you delete the account.'));
});

test('the draw: a tester is not drawn and gets no news of it; no tester any more, they can win again, with no new entry', async () => {
  const boss = await signIn(BOSS), p = await signIn(), other = await signIn(), third = await signIn();
  assert.ok(p.sub < other.sub && other.sub < third.sub);     // the draw's order: the pick below is the first who can win, so p whenever they can
  const fakeDraw = await fakeS3(), store = createS3({ endpoint: fakeDraw.endpoint, bucket: fakeDraw.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  let now = Date.parse('2027-01-15T12:00:00Z');
  const mails = [], drawn = (month) => JSON.parse(fakeDraw.objects.get(`draws/${month}.json`).body.toString());
  const draw = createDraw({ s3: store, cloud, mail: { on: true, send: async (m) => { mails.push(m.to); return true; } }, now: () => now, first: '2027-01', site: 'https://cm0102.app', newsToken: (sub) => sub, pace: 0, pick: () => 0 });
  try {
    for (const x of [p, other, third]) assert.ok((await draw.join({ sub: x.sub, email: x.email, name: 'A Player' }, { notItaly: true, adult: true, showName: true, news: true, lang: 'en' })).ok);
    assert.equal((await draw.state({ sub: p.sub })).testersOut, true, 'the page asks this before it invites a tester (drawui.js)');
    await tester(boss, p.sub);
    now = Date.parse('2027-02-01T01:00:00Z');
    await draw.tick();
    await draw.newsSent();
    assert.deepEqual([drawn('2027-01').entries, drawn('2027-01').winner.sub], [2, other.sub]);
    assert.deepEqual([mails.includes(p.email), mails.includes(third.email)], [false, true], 'the news of the draw: not to a tester');
    assert.equal((await draw.state({ sub: p.sub })).joined, true, 'the entry stays');
    await tester(boss, p.sub, false);
    now = Date.parse('2027-03-01T01:00:00Z');
    await draw.tick();
    assert.deepEqual([drawn('2027-02').entries, drawn('2027-02').winner.sub], [2, p.sub], 'drawn again (the winner of January sits out)');
  } finally { fakeDraw.close(); }
});
