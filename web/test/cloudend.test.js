// When Cloud Saves end (cloudend.mjs; the terms, from 29 December 2026): for each account with cloud saves and no Cloud
// Saves a goodbye email (sorry to see you go, tell us why, the day the cloud saves go, join again), and two weeks later their deletion,
// unless the account has Cloud Saves again. A draw winner's prize keeps its own rule (draw.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeS3 } from './fakes.mjs';
import { createS3 } from '../s3.mjs';
import { createCloudEnd } from '../cloudend.mjs';

async function setUp() {
  const fake = await fakeS3();
  const s3 = createS3({ endpoint: fake.endpoint, bucket: fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  let now = Date.parse('2026-11-30T10:00:00Z');
  const mails = [], dropped = [];
  const mailer = { on: true, fail: false, send: async (m) => { if (mailer.fail) return false; mails.push(m); return true; } };
  const plans = { 1: { cloud: true }, 2: { cloud: false }, 3: { cloud: false }, 4: { cloud: false }, 5: { cloud: true } };
  const accounts = ['1', '2', '3', '4', '5'].map((sub) => ({ sub, email: `${sub}@example.com`, name: `P ${sub}` }));
  // planOf(sub, f): f answers for the account in place of plans. unread(re): the reads of the keys that match fail, null: none do.
  const answers = {};
  let unreadable = null;
  const getBuffer = s3.getBuffer;
  s3.getBuffer = async (key) => { if (unreadable?.test(key)) throw new Error(`get ${key}: HTTP 500`); return getBuffer.call(s3, key); };
  const cloud = { planOfSub: async (sub) => (answers[sub] ? answers[sub]() : plans[sub] ?? null), accounts: async () => accounts, dropCloudFiles: async (sub) => { dropped.push(sub); } };
  const end = createCloudEnd({ s3, cloud, mail: mailer, now: () => now,
    from: '2026-12-29', contact: 'hello@cm0102.app', site: 'https://cm0102.app', joinUrl: 'https://buymeacoffee.com/x/membership', log: () => {} });
  const put = (key) => s3.put(key, Buffer.from('x'), { type: 'application/octet-stream' });
  // 1: a member with cloud saves; 2: stopped paying, cloud saves; 3: no Cloud Saves and no cloud files; 4: a draw winner
  // whose prize has its own rule; 5: a member with no cloud files.
  for (const k of ['saves/1/a.gz', 'saves/2/a.gz', 'saves/2/b.gz', 'sets/2/s.zip', 'saves/4/a.gz']) await put(k);
  await s3.put('prizes/4.json', Buffer.from(JSON.stringify({ sub: '4', deleteAfter: '2027-01-14T00:00:00Z' })), { type: 'application/json' });
  return { fake, s3, end, mails, dropped, plans, mailer, planOf: (sub, f) => { answers[sub] = f; }, unread: (re) => { unreadable = re; }, at: (iso) => { now = Date.parse(iso); }, close: () => fake.close() };
}

test('before the day: nothing at all (no email to anyone, nothing deleted)', async () => {
  const s = await setUp();
  try {
    await s.end.tick();
    assert.deepEqual([s.mails.length, s.dropped.length], [0, 0]);
  } finally { await s.close(); }
});

test('from the day: an account with cloud saves and no Cloud Saves is told the day; two weeks on they go, unless it joined again', async () => {
  const s = await setUp();
  try {
    s.at('2026-12-29T00:00:00Z');
    await s.end.tick();
    assert.equal(s.mails.length, 0, 'seen once without Cloud Saves: not told yet (a failed read must not tell a member)');
    s.at('2026-12-29T01:00:00Z');
    await s.end.tick();
    assert.deepEqual(s.mails.map((m) => m.to), ['2@example.com'], 'only the account that stopped paying (not the member, not the winner, not one with nothing)');
    assert.match(s.mails[0].subject, /Sorry to see you go: download your cloud files before 12 January 2027/);
    assert.match(s.mails[0].text, /2 saves · 1 data set\./, 'each kind named');
    assert.match(s.mails[0].text, /Deletion can start on 12 January 2027: download them before 12 January 2027/);
    assert.match(s.mails[0].text, /hello@cm0102\.app/, 'where to write');
    assert.equal(s.mails[0].replyTo, 'hello@cm0102.app', 'a reply reaches the developer');
    assert.match(s.mails[0].html, /Join again/);
    assert.match(s.mails[0].html, /buymeacoffee\.com\/x\/membership/);
    await s.end.tick();
    assert.equal(s.mails.length, 1, 'told once');
    s.at('2027-01-12T00:30:00Z');
    await s.end.tick();
    assert.deepEqual(s.dropped, [], 'not before the day and hour');
    s.at('2027-01-12T01:30:00Z');
    await s.end.tick();
    assert.deepEqual(s.dropped, ['2'], 'deleted');
    await s.end.tick();
    assert.deepEqual(s.dropped, ['2'], 'once');
  } finally { await s.close(); }
});

test('joining again within the two weeks keeps the cloud saves; ending again later starts two new weeks', async () => {
  const s = await setUp();
  try {
    s.at('2026-12-29T00:00:00Z');
    await s.end.tick();
    s.at('2026-12-29T01:00:00Z');
    await s.end.tick();
    s.plans[2] = { cloud: true };
    s.at('2027-01-05T00:00:00Z');
    await s.end.tick();
    s.at('2027-01-20T00:00:00Z');
    await s.end.tick();
    assert.deepEqual(s.dropped, [], 'a member again: kept');
    s.plans[2] = { cloud: false };
    const before = s.mails.length;
    await s.end.tick();
    s.at('2027-01-20T01:00:00Z');
    await s.end.tick();
    assert.equal(s.mails.length, before + 1, 'ended again: told again');
    assert.match(s.mails.at(-1).subject, /before 3 February 2027/);
    // A member whose membership could not be read once: never told.
    s.plans[1] = { cloud: false };              // as planOf answers when the membership's read failed
    s.at('2027-01-21T00:00:00Z');
    await s.end.tick();
    s.plans[1] = { cloud: true };
    s.at('2027-01-21T01:00:00Z');
    await s.end.tick();
    assert.ok(!s.mails.some((m) => m.to === '1@example.com' && /will be deleted/.test(m.subject)), 'the member is not told');
  } finally { await s.close(); }
});

test('C236: deleted once, a member again, then ended again: told again, and two weeks later deleted again', async () => {
  const s = await setUp();
  try {
    for (const t of ['2026-12-29T00:00:00Z', '2026-12-29T01:00:00Z', '2027-01-12T01:30:00Z']) { s.at(t); await s.end.tick(); }
    assert.deepEqual([s.mails.length, s.dropped], [1, ['2']]);
    for (const t of ['2027-01-20T00:00:00Z', '2027-01-20T01:00:00Z']) { s.at(t); await s.end.tick(); }
    assert.deepEqual([s.mails.length, s.dropped], [1, ['2']], 'still without Cloud Saves: nothing more');
    s.plans[2] = { cloud: true };                         // a member again, with a new cloud save
    s.at('2027-02-01T00:00:00Z'); await s.end.tick();
    await s.s3.put('saves/2/c.gz', Buffer.from('x'), { type: 'application/octet-stream' });
    s.plans[2] = { cloud: false };
    for (const t of ['2027-03-01T00:00:00Z', '2027-03-01T01:00:00Z']) { s.at(t); await s.end.tick(); }
    assert.equal(s.mails.length, 2, 'told again');
    assert.match(s.mails[1].subject, /15 March 2027/);
    s.at('2027-03-15T00:30:00Z'); await s.end.tick();
    assert.deepEqual(s.dropped, ['2'], 'not before the two weeks');
    s.at('2027-03-15T01:30:00Z'); await s.end.tick();
    assert.deepEqual(s.dropped, ['2', '2']);
  } finally { await s.close(); }
});

test('C236: a draw prize\'s cloud saves deleted once, a member since, then ended: the rule for everyone, not passed by', async () => {
  const s = await setUp();
  try {
    await s.s3.put('prizes/4.json', Buffer.from(JSON.stringify({ sub: '4', reminded: '2026-12-27T00:00:00Z', deleteAfter: '2027-01-14T00:00:00Z', deleted: '2027-01-14T00:10:00Z' })), { type: 'application/json' });
    for (const t of ['2027-03-01T00:00:00Z', '2027-03-01T01:00:00Z']) { s.at(t); await s.end.tick(); }
    assert.ok(s.mails.some((m) => m.to === '4@example.com'), 'told');
    s.at('2027-03-15T01:30:00Z'); await s.end.tick();
    assert.ok(s.dropped.includes('4'));
  } finally { await s.close(); }
});

test('the two weeks start only when the email is accepted: a failed send is tried again each hour, and nothing is deleted meanwhile', async () => {
  const s = await setUp();
  try {
    s.mailer.fail = true;
    s.at('2026-12-29T00:00:00Z'); await s.end.tick();
    s.at('2026-12-29T01:00:00Z'); await s.end.tick();
    assert.equal(s.mails.length, 0, 'not sent');
    s.at('2027-01-20T00:00:00Z'); await s.end.tick();
    assert.deepEqual(s.dropped, [], 'three weeks of failed sends: nothing deleted (the player was never told)');
    s.mailer.fail = false;
    s.at('2027-01-20T01:00:00Z'); await s.end.tick();
    assert.equal(s.mails.length, 1, 'sent at last');
    assert.match(s.mails[0].subject, /before 3 February 2027/, 'two weeks from the day it was sent');
    s.at('2027-02-02T00:00:00Z'); await s.end.tick();
    assert.deepEqual(s.dropped, []);
    s.at('2027-02-03T01:30:00Z'); await s.end.tick();
    assert.deepEqual(s.dropped, ['2']);
  } finally { await s.close(); }
});

test('no mailer (no key): no one is told, so nothing is ever deleted', async () => {
  const s = await setUp();
  try {
    s.mailer.on = false; s.mailer.fail = true;
    for (const d of ['2026-12-29T00:00:00Z', '2026-12-29T01:00:00Z', '2027-03-01T00:00:00Z']) { s.at(d); await s.end.tick(); }
    assert.deepEqual(s.dropped, []);
  } finally { await s.close(); }
});

test('an account whose only cloud file is its year ledger (yearbook.js): the ledger goes an hour after, with no email (review C95)', async () => {
  const s = await setUp();
  try {
    await s.s3.put('yearledger/3.json', Buffer.from('{"ledger":{"v":1,"careers":{}}}'), { type: 'application/json' });
    await s.s3.put('yearledger/1.json', Buffer.from('{"ledger":{"v":1,"careers":{}}}'), { type: 'application/json' });
    s.at('2026-12-29T00:00:00Z');
    await s.end.tick();
    assert.ok(await s.s3.head('yearledger/3.json'), 'not at the first sight (a failed read of a plan must not delete)');
    s.at('2026-12-29T01:00:00Z');
    await s.end.tick();
    assert.equal(await s.s3.head('yearledger/3.json').catch(() => null), null, 'deleted');
    assert.ok(await s.s3.head('yearledger/1.json'), 'a member keeps theirs');
    assert.ok(!s.mails.some((m) => m.to === '3@example.com'), 'no email for a ledger alone');
    assert.ok(!s.dropped.includes('3'));
    await s.end.tick();
    assert.ok(!s.mails.some((m) => m.to === '3@example.com'));
  } finally { await s.close(); }
});

test('a prize under the rules of its draw (terms original): its cloud saves are left alone until the day its email named', async () => {
  const s = await setUp();
  try {
    await s.s3.put('prizes/4.json', Buffer.from(JSON.stringify({ sub: '4', month: '2026-11', until: '2026-12-31T00:06:00.000Z', reminded: '2026-12-26T01:00:00.000Z',
      deleteAfter: null, terms: 'original', keepUntil: '2027-12-31T00:06:00.000Z' })), { type: 'application/json' });
    for (const t of ['2026-12-29T00:00:00Z', '2026-12-29T01:00:00Z', '2027-06-01T00:00:00Z', '2027-06-01T01:00:00Z']) { s.at(t); await s.end.tick(); }
    assert.ok(!s.mails.some((m) => m.to === '4@example.com'), 'no goodbye before keepUntil');
    s.at('2027-07-01T00:00:00Z');
    await s.end.tick();
    assert.ok(!s.dropped.includes('4'), 'nothing deleted');
    s.at('2027-12-31T01:00:00Z'); await s.end.tick();
    s.at('2027-12-31T02:00:00Z'); await s.end.tick();
    assert.ok(s.mails.some((m) => m.to === '4@example.com'), 'after it, the rule for every account: told first');
    assert.ok(!s.dropped.includes('4'), 'and still nothing deleted the same day');
  } finally { await s.close(); }
});

test('C124: a prize drawn before the cut-off that the draw has not decided yet (no date, no terms, not handed over): left alone', async () => {
  const s = await setUp();
  try {
    await s.s3.put('prizes/4.json', Buffer.from(JSON.stringify({ sub: '4', month: '2026-11', from: '2026-12-01T00:06:00.000Z', until: '2026-12-31T00:06:00.000Z' })),
      { type: 'application/json' });
    for (let d = 0; d < 21; d++) for (const h of ['00:10', '01:20']) { s.at(new Date(Date.parse(`2026-12-31T${h}:00Z`) + d * 86400000).toISOString()); await s.end.tick(); }
    assert.ok(!s.mails.some((m) => m.to === '4@example.com'), 'no goodbye');
    assert.ok(!s.dropped.includes('4'), 'nothing deleted in three weeks');
  } finally { await s.close(); }
});

test('an account with only cloud tactics (no save): told, the tactics counted and named, never "0 saves"', async () => {
  const s = await setUp();
  try {
    const tct = Buffer.alloc(1476, 1).toString('base64');
    await s.s3.put('tactics/3.json', Buffer.from(JSON.stringify({ tactics: [{ name: 'a.tct', data: tct, mtime: 1 }, { name: 'b.tct', data: tct, mtime: 2 }], removed: {} })), { type: 'application/json' });
    s.at('2026-12-29T00:00:00Z');
    await s.end.tick();
    s.at('2026-12-29T01:00:00Z');
    await s.end.tick();
    const m = s.mails.find((x) => x.to === '3@example.com');
    assert.ok(m, 'told');
    assert.match(m.text, /Your files in the cloud: 2 tactics\./);
    assert.doesNotMatch(`${m.subject}${m.text}${m.html}`, /\b0 saves?\b/);
  } finally { await s.close(); }
});

// Review C172: a tactics record with no tactics (every tactic removed) is nothing to download: no email (it would send
// the player to Account for nothing), and the record goes at the second look, as a year ledger alone does. A record that
// cannot be read is still counted: told, and deleted after the two weeks.
test('an empty tactics record alone: no email, deleted at the second look; one not readable is still told', async () => {
  const s = await setUp();
  try {
    await s.s3.put('tactics/3.json', Buffer.from(JSON.stringify({ tactics: [], removed: { 'a.tct': 1 } })), { type: 'application/json' });
    s.at('2026-12-29T00:00:00Z');
    await s.end.tick();
    s.at('2026-12-29T01:00:00Z');
    await s.end.tick();
    assert.ok(!s.mails.some((m) => m.to === '3@example.com'), 'not told');
    assert.equal(await s.s3.head('tactics/3.json').catch(() => null), null, 'the empty record deleted');
    assert.equal(await s.s3.head('cloudend/3.json').catch(() => null), null, 'no record left');
    assert.ok(s.mails.some((m) => m.to === '2@example.com'), 'the others as before');
  } finally { await s.close(); }
  const u = await setUp();
  try {
    await u.s3.put('tactics/3.json', Buffer.from('not json'), { type: 'application/json' });
    u.at('2026-12-29T00:00:00Z');
    await u.end.tick();
    u.at('2026-12-29T01:00:00Z');
    await u.end.tick();
    assert.ok(u.mails.some((m) => m.to === '3@example.com'), 'an unreadable record: told');
    assert.ok(await u.s3.head('tactics/3.json'), 'and kept until the two weeks end');
  } finally { await u.close(); }
});

// Review C378: planOfSub does not throw when a part of the rights was not read (cloud.mjs planOf): it answers cloud: false
// with readFailed. That is no answer, at any look: nothing is noted, told, deleted or changed for the account.
const UNREAD = { cloud: false, readFailed: true };
const recordOf = async (s, sub) => { const b = await s.s3.getBuffer(`cloudend/${sub}.json`); return b ? JSON.parse(b.toString()) : null; };

test('C378: a paying member whose rights are not read at two looks: no note, no email', async () => {
  const s = await setUp();
  try {
    s.plans[1] = UNREAD;
    for (const t of ['2026-12-29T00:00:00Z', '2026-12-29T01:00:00Z', '2026-12-29T02:00:00Z']) { s.at(t); await s.end.tick(); }
    assert.ok(!s.mails.some((m) => m.to === '1@example.com'), 'not told');
    assert.equal(await recordOf(s, '1'), null, 'not noted');
    assert.ok(s.mails.some((m) => m.to === '2@example.com'), 'the ended membership is told as before');
  } finally { await s.close(); }
});

test('C378: rights that can never be read, for more than two weeks: nothing at all; the ended membership told and deleted', async () => {
  const s = await setUp();
  try {
    s.plans[1] = UNREAD;
    for (let h = 0; h <= 16 * 24; h += 6) { s.at(new Date(Date.parse('2026-12-29T00:00:00Z') + h * 3600000).toISOString()); await s.end.tick(); }
    assert.deepEqual(s.mails.map((m) => m.to).filter((to) => to !== '4@example.com'), ['2@example.com']);
    assert.deepEqual(s.dropped.filter((sub) => sub !== '4'), ['2']);
    assert.equal(await recordOf(s, '1'), null);
  } finally { await s.close(); }
});

test('C378: told, and the rights not read when the day has come: kept, the record as it was; read again, deleted', async () => {
  const s = await setUp();
  try {
    for (const t of ['2026-12-29T00:00:00Z', '2026-12-29T01:00:00Z']) { s.at(t); await s.end.tick(); }
    const rec = await recordOf(s, '2');
    assert.ok(rec.deleteAfter);
    s.plans[2] = UNREAD;
    s.at('2027-01-12T01:30:00Z'); await s.end.tick();
    assert.deepEqual([s.dropped, await recordOf(s, '2')], [[], rec]);
    // Read in the walk and not at the look just before the deletion.
    let looks = 0;
    s.planOf('2', () => (++looks % 2 ? { cloud: false, readFailed: false } : UNREAD));
    s.at('2027-01-12T02:30:00Z'); await s.end.tick();
    assert.deepEqual([looks, s.dropped, await recordOf(s, '2')], [2, [], rec]);
    s.planOf('2', null);
    s.plans[2] = { cloud: false, readFailed: false };
    s.at('2027-01-12T03:30:00Z'); await s.end.tick();
    assert.deepEqual(s.dropped, ['2']);
  } finally { await s.close(); }
});

test('C378: a note from before counts again only at a look that was read; Cloud Saves seen in a part that was read take the record away', async () => {
  const s = await setUp();
  try {
    s.at('2026-12-29T00:00:00Z'); await s.end.tick();
    s.plans[2] = UNREAD;
    s.at('2026-12-29T01:00:00Z'); await s.end.tick();
    assert.equal(s.mails.length, 0);
    s.plans[2] = { cloud: true, readFailed: true };        // the membership read, the gift not: it has Cloud Saves for sure
    s.at('2026-12-29T02:00:00Z'); await s.end.tick();
    assert.equal(await recordOf(s, '2'), null);
  } finally { await s.close(); }
});

test('C378: the account\'s own record not read is not "never told": no second email, the day stays', async () => {
  const s = await setUp();
  try {
    for (const t of ['2026-12-29T00:00:00Z', '2026-12-29T01:00:00Z']) { s.at(t); await s.end.tick(); }
    const rec = await recordOf(s, '2');
    s.unread(/^cloudend\/2\.json$/);
    s.at('2026-12-30T00:00:00Z'); await s.end.tick();
    s.unread(null);
    assert.deepEqual(await recordOf(s, '2'), rec, 'not written over');
    s.at('2026-12-30T01:00:00Z'); await s.end.tick();
    assert.equal(s.mails.length, 1);
  } finally { await s.close(); }
});

test('C378: a prize not read is not "no prize": the winner is not told by this rule', async () => {
  const s = await setUp();
  try {
    s.unread(/^prizes\/4\.json$/);
    for (const t of ['2026-12-29T00:00:00Z', '2026-12-29T01:00:00Z']) { s.at(t); await s.end.tick(); }
    s.unread(null);
    assert.ok(!s.mails.some((m) => m.to === '4@example.com'));
    assert.equal(await recordOf(s, '4'), null);
  } finally { await s.close(); }
});

test('C378: tactics not read are not "no tactics": the year ledger beside them stays, and the account is told an hour on', async () => {
  const s = await setUp();
  try {
    await s.s3.put('tactics/3.json', Buffer.from(JSON.stringify({ tactics: [{ name: 'a.tct' }] })), { type: 'application/json' });
    await s.s3.put('yearledger/3.json', Buffer.from('{}'), { type: 'application/json' });
    s.at('2026-12-29T00:00:00Z'); await s.end.tick();
    s.unread(/^tactics\/3\.json$/);
    s.at('2026-12-29T01:00:00Z'); await s.end.tick();
    s.unread(null);
    assert.ok(await s.s3.head('yearledger/3.json'), 'the ledger stays');
    assert.ok(s.mails.some((m) => m.to === '2@example.com'), 'the others go on');
    s.at('2026-12-29T02:00:00Z'); await s.end.tick();
    assert.match(s.mails.find((m) => m.to === '3@example.com').text, /1 tactic\./);
  } finally { await s.close(); }
});

test('C378: planOfSub says of every record it could not read that it was not read', async () => {
  const s = await setUp();
  const { createCloud } = await import('../cloud.mjs');
  const { memberKey } = await import('../billing.mjs');
  try {
    const cloud = createCloud({ s3: s.s3, clientId: 'x', clientSecret: 'x', sessionSecret: 'x'.repeat(40), direct: false, log: () => {},
      coffee: { secret: 'x', url: 'https://buymeacoffee.com/x/membership', levels: { legacyCloud: null, names: ['Supporter', 'Squad Player', 'Club Legend'] } } });
    const json = (key, v) => s.s3.put(key, Buffer.from(JSON.stringify(v)), { type: 'application/json' });
    await json('accounts/7.json', { sub: '7', email: '7@example.com' });
    await json('links/7.json', { sub: '7', member: 'a'.repeat(64) });
    await json(`members/${'a'.repeat(64)}.json`, { on: false });
    assert.deepEqual((({ cloud: c, readFailed }) => ({ cloud: c, readFailed }))(await cloud.planOfSub('7')), { cloud: false, readFailed: false });
    for (const key of [memberKey('7@example.com'), 'links/7.json', `members/${'a'.repeat(64)}.json`, 'grants/7.json', 'prizes/7.json']) {
      s.unread(new RegExp(`^${key.replace(/[.]/g, '\\.')}$`));
      assert.equal((await cloud.planOfSub('7')).readFailed, true, key);
    }
    s.unread(/^accounts\/7\.json$/);
    await assert.rejects(cloud.planOfSub('7'), 'the account itself: it throws');
  } finally { s.unread(null); await s.close(); }
});
