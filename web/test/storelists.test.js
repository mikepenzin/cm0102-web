// The hourly jobs ask the store for lists, not for each account (storelists.mjs; cloudend.mjs, christmas.mjs, cloud.mjs purgeBackups
// and sweepMembers), and still read the account itself before an email or a deletion. Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { memberKey } from '../billing.mjs';
import { createCloud } from '../cloud.mjs';
import { createCloudEnd } from '../cloudend.mjs';
import { createChristmas } from '../christmas.mjs';
import { createS3 } from '../s3.mjs';
import { ownersOfFiles } from '../storelists.mjs';
import { fakeS3 } from './fakes.mjs';

const HOUR = 3600e3, DAY = 24 * HOUR, T0 = Date.parse('2027-02-10T12:00:00Z');

const levels = { legacyCloud: null, names: ['supporter', 'squad player', 'club legend'] };

// A site of n accounts: one in ten a member with five saves; the store behind it, and a server (start makes another, as a restart does).
async function site(t, n, { pageSize = 1000, kept = false } = {}) {
  const fake = await fakeS3({ pageSize }), mails = [];
  t.after(() => fake.close());
  const s3 = () => createS3({ endpoint: fake.endpoint, bucket: fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  let now = T0;
  const json = (key, v) => { const body = Buffer.from(JSON.stringify(v)); fake.objects.set(key, { body, etag: `"${createHash('md5').update(body).digest('hex')}"`, type: 'application/json', meta: {}, modified: new Date(now).toISOString() }); };
  const email = (i) => `p${i}@example.com`;
  const member = (i, on = true) => json(memberKey(email(i)), { on, email: email(i), level: 'Squad Player', until: on ? null : '2027-02-01T00:00:00Z', status: on ? 'active' : 'ended', at: '2027-01-01T00:00:00Z' });
  for (let i = 1; i <= n; i++) {
    json(`accounts/${i}.json`, { sub: String(i), email: email(i), created: '2026-11-02T00:00:00Z' });
    if (i % 10) continue;
    member(i);
    for (let j = 0; j < 5; j++) json(`saves/${i}/${j}.gz`, {});
    if (kept) json(`backup/${i}/2027-02-09T00-00-00-000Z/saves/${i}/0.gz`, {});
  }
  const mail = { on: true, fail: false, send: async (m) => { if (mail.fail) return false; mails.push({ ...m, at: now }); return true; } };
  function start() {
    const store = s3(), log = () => {};
    const cloud = createCloud({ s3: store, clientId: 'x', clientSecret: 'x', sessionSecret: 'x'.repeat(40), log, direct: false, levels });
    const christmas = createChristmas({ s3: store, cloud, mail, now: () => now, log });
    const end = createCloudEnd({ s3: store, cloud, mail, now: () => now, log, christmas, from: '2026-12-29' });
    return { cloud, christmas, end, store };
  }
  const has = (prefix) => [...fake.objects.keys()].filter((k) => k.startsWith(prefix)).length;
  // The requests of run(): { writes (PUT, a list), reads, lists }.
  const asked = async (run) => {
    const from = fake.requests.length;
    await run();
    const r = fake.requests.slice(from), lists = r.filter((x) => x.includes('list-type')).length;
    return { lists, writes: lists + r.filter((x) => x.startsWith('PUT')).length, reads: r.filter((x) => /^(GET|HEAD)/.test(x)).length - lists, of: r };
  };
  const read = (key) => (fake.objects.has(key) ? JSON.parse(fake.objects.get(key).body.toString()) : null);
  return { fake, json, member, start, has, asked, mails, mail, read, tick: (ms) => { now += ms; }, get now() { return now; } };
}

test('a quiet hour of the end of Cloud Saves asks for lists only, as many for 200 accounts as for 20, and none for one account', async (t) => {
  const seen = [];
  for (const n of [20, 200]) {
    const s = await site(t, n), { end, christmas } = s.start();
    for (let i = 0; i < 2; i++) { await end.tick(); await christmas.tick(); }
    seen.push([await s.asked(() => end.tick()), await s.asked(() => christmas.tick())]);
  }
  for (const [end, christmas] of seen) {
    assert.equal(end.reads, 0);
    assert.ok(end.lists <= 16, `${end.lists} lists`);
    assert.equal(end.writes, end.lists);
    assert.ok(!end.of.some((r) => /prefix=(saves|sets|careers|tactics|backgrounds%2Fusers)%2F\d/.test(r)), 'none of one account');
    assert.ok(christmas.reads === 0 && christmas.writes <= 2, JSON.stringify(christmas));
  }
  assert.equal(seen[0][0].lists, seen[1][0].lists);
});

test('the first look after a start reads each record once, and the files of no account without any', async (t) => {
  const s = await site(t, 100), { end } = s.start(), first = await s.asked(() => end.tick());
  assert.ok(first.reads <= 100 + 10 + 5, `${first.reads} reads for 100 accounts and 10 memberships`);
  assert.ok(first.lists <= 16, `${first.lists} lists`);
});

test('a membership that ended while the server was stopped: seen at the first look, told an hour on, two whole weeks, then gone', async (t) => {
  const s = await site(t, 20);
  await s.start().end.tick();
  s.member(10, false);
  s.tick(3 * DAY);
  const { end } = s.start();                              // another server
  await end.tick();
  assert.ok(s.read('cloudend/10.json').seen, 'at the first look');
  assert.equal(s.mails.length, 0);
  s.tick(HOUR);
  await end.tick();
  const told = s.now, rec = s.read('cloudend/10.json');
  assert.deepEqual(s.mails.map((m) => m.as), ['10']);
  assert.equal(Date.parse(rec.deleteAfter), told + 14 * DAY);
  s.tick(14 * DAY - HOUR);
  const late = s.start().end;                             // a restart in between
  await late.tick();
  assert.equal(s.has('saves/10/'), 5, 'an hour before the day: all there');
  s.tick(HOUR);
  await late.tick();
  assert.equal(s.has('saves/10/'), 0);
  assert.equal(s.has('saves/20/'), 5, 'the other member\'s stay');
  assert.equal(s.mails.length, 1);
});

test('each way back to Cloud Saves within the two weeks takes the record away: a membership, a gift, a tester, a prize', async (t) => {
  const s = await site(t, 50), { end } = s.start(), subs = ['10', '20', '30', '40'];
  for (const i of subs) s.member(Number(i), false);
  await end.tick(); s.tick(HOUR); await end.tick();
  assert.equal(s.mails.length, 4);
  s.tick(5 * DAY);
  s.member(10);
  s.json('grants/20.json', { sub: '20', level: 'squad', at: '2027-02-15T00:00:00Z' });
  s.json('roles/30.json', { sub: '30', rights: [{ right: 'tester', since: '2027-02-15T00:00:00Z' }] });
  s.json('prizes/40.json', { sub: '40', month: '2027-01', level: 'legend', from: '2026-01-01T00:00:00Z', until: '2099-01-01T00:00:00Z' });
  await end.tick();
  assert.deepEqual(subs.map((i) => s.read(`cloudend/${i}.json`)), [null, null, null, null]);
  s.tick(20 * DAY);
  await end.tick();
  assert.deepEqual(subs.map((i) => s.has(`saves/${i}/`)), [5, 5, 5, 5]);
  s.fake.objects.delete('roles/30.json');                 // and the role taken back: two new weeks
  await end.tick(); s.tick(HOUR); await end.tick();
  assert.equal(Date.parse(s.read('cloudend/30.json').deleteAfter), s.now + 14 * DAY);
  assert.equal(s.mails.length, 5);
});

test('a list of before never tells nor deletes: a member again between the lists and the look stays', async (t) => {
  const s = await site(t, 20), { end, store } = s.start();
  s.member(10, false); s.member(20, false);
  await end.tick();
  s.tick(HOUR);
  // 10 pays again the moment after the memberships were listed: the list says ended.
  const list = store.list;
  store.list = async (p) => { const r = await list(p); if (p === 'cloudend/') s.member(10); return r; };
  await end.tick();
  assert.deepEqual(s.mails.map((m) => m.as), ['20']);
  s.tick(14 * DAY);
  store.list = async (p) => { const r = await list(p); if (p === 'cloudend/') s.member(20); return r; };
  await end.tick();
  assert.equal(s.has('saves/20/'), 5);
});

test('a list that fails: nobody is told and nothing goes that hour; the next one does it', async (t) => {
  const s = await site(t, 20), { end } = s.start();
  s.member(10, false);
  await end.tick(); s.tick(HOUR);
  for (const p of ['accounts', 'members', 'cloudend', 'saves', 'christmas', 'prizes', 'roles', 'grants', 'links']) {
    s.fake.faults.failLists = new RegExp(`^${p}/`);
    await end.tick().catch(() => {});
    await new Promise((r) => setTimeout(r, 50));          // the other lists of that hour end: the next hour asks its own
    assert.equal(s.mails.length, 0, p);
  }
  s.fake.faults.failLists = null;
  await end.tick();
  assert.equal(s.mails.length, 1);
});

test('each kind of cloud file alone is found; an account with none gets no record', async (t) => {
  const s = await site(t, 9), { end, store } = s.start();
  for (const [i, key] of ['saves/1/a.gz', 'sets/2/a.zip', 'backgrounds/users/3/0123456789abcdef.jpg', 'careers/4/c.json', 'tactics/5.json', 'yearledger/6.json'].entries()) s.json(key, { i });
  assert.deepEqual([...await ownersOfFiles(store)].sort(), ['1', '2', '3', '4', '5', '6']);
  await end.tick();
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((i) => s.read(`cloudend/${i}.json`)), [1, 2, 3, 4, 5, 6]);
});

test('the backups: one list for the accounts; one missing from it is read before its backups go, and a list cut short or failed erases nothing', async (t) => {
  const s = await site(t, 60, { kept: true }), { cloud, store } = s.start();
  const quiet = await s.asked(() => cloud.purgeBackups({ now: s.now }));
  assert.equal(quiet.reads, 0);
  assert.ok(quiet.writes <= 3, `${quiet.writes}`);
  const list = store.list;
  store.list = async (p) => (p === 'accounts/' ? (await list(p)).slice(0, 3) : list(p));                       // cut short
  assert.deepEqual(await cloud.purgeBackups({ now: s.now }), { purged: 0, markers: 0 });
  store.list = async (p) => { if (p === 'accounts/') throw new Error('the store is away'); return list(p); };
  assert.deepEqual(await cloud.purgeBackups({ now: s.now }), { purged: 0, markers: 0 });
  store.list = list;
  s.fake.objects.delete('accounts/10.json'); s.fake.objects.delete('accounts/20.json');
  const getBuffer = store.getBuffer;
  store.getBuffer = async (k) => { if (k === 'accounts/20.json') throw new Error('the store is away'); return getBuffer(k); };
  assert.equal((await cloud.purgeBackups({ now: s.now })).purged, 1, 'the one that is surely gone');
  assert.deepEqual([s.has('backup/10/'), s.has('backup/20/')], [0, 1]);
  store.list = async (p) => { if (p === 'accounts/') throw new Error('the store is away'); return list(p); };
  await cloud.purgeBackups({ now: s.now + 31 * DAY });
  assert.equal(s.has('backup/'), 0, '30 days on they go, whatever the list of the accounts says');
});

test('lists of more than one page tell the same', async (t) => {
  const s = await site(t, 50, { pageSize: 7, kept: true }), { end, cloud } = s.start();
  s.member(50, false);
  await end.tick(); s.tick(HOUR); await end.tick();
  assert.deepEqual(s.mails.map((m) => m.as), ['50']);
  assert.deepEqual(await cloud.purgeBackups({ now: s.now }), { purged: 0, markers: 0 });
});

test('the sweep of the memberships reads none that runs, and each again before it goes', async (t) => {
  const s = await site(t, 100), { cloud } = s.start();
  await cloud.sweepMembers();
  assert.equal((await s.asked(() => cloud.sweepMembers())).reads, 0);
  s.json(memberKey('nobody@example.com'), { on: false, email: 'nobody@example.com', level: 'Squad Player', until: '2027-01-01T00:00:00Z' });
  assert.equal(await cloud.sweepMembers(), 1);
  assert.equal(s.has('members/'), 10);
});
