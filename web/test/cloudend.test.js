// When Cloud Saves end (cloudend.mjs; the terms, from 29 December 2026): the notice of the change once, then for each
// account with cloud saves and no Cloud Saves an email with the day they go, and two weeks later their deletion,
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
  const plans = { 1: { cloud: true }, 2: { cloud: false }, 3: { cloud: false }, 4: { cloud: false }, 5: { cloud: true } };
  const accounts = ['1', '2', '3', '4', '5'].map((sub) => ({ sub, email: `${sub}@example.com`, name: `P ${sub}` }));
  const cloud = { planOfSub: async (sub) => plans[sub] ?? null, accounts: async () => accounts, dropCloudFiles: async (sub) => { dropped.push(sub); } };
  const end = createCloudEnd({ s3, cloud, mail: { on: true, send: async (m) => { mails.push(m); return true; } }, now: () => now,
    from: '2026-12-29', site: 'https://cm0102.app', joinUrl: 'https://buymeacoffee.com/x/membership', log: () => {} });
  const put = (key) => s3.put(key, Buffer.from('x'), { type: 'application/octet-stream' });
  // 1: a member with cloud saves; 2: stopped paying, cloud saves; 3: no Cloud Saves and no cloud files; 4: a draw winner
  // whose prize has its own rule; 5: a member with no cloud files.
  for (const k of ['saves/1/a.gz', 'saves/2/a.gz', 'saves/2/b.gz', 'sets/2/s.zip', 'saves/4/a.gz']) await put(k);
  await s3.put('prizes/4.json', Buffer.from(JSON.stringify({ sub: '4', deleteAfter: '2027-01-14T00:00:00Z' })), { type: 'application/json' });
  return { fake, s3, end, mails, dropped, plans, at: (iso) => { now = Date.parse(iso); }, close: () => fake.close() };
}

test('before the day: one notice of the change to every account with cloud saves, nothing deleted', async () => {
  const s = await setUp();
  try {
    await s.end.tick();
    assert.deepEqual(s.mails.map((m) => m.to).sort(), ['1@example.com', '2@example.com', '4@example.com'], 'the accounts with cloud saves');
    assert.match(s.mails[0].subject, /A change to Cloud Saves/);
    assert.match(s.mails[0].text, /From 29 December 2026/);
    assert.match(s.mails[0].html, /two weeks/);
    await s.end.tick();
    assert.equal(s.mails.length, 3, 'once');
    assert.deepEqual(s.dropped, []);
  } finally { await s.close(); }
});

test('from the day: an account with cloud saves and no Cloud Saves is told the day; two weeks on they go, unless it joined again', async () => {
  const s = await setUp();
  try {
    await s.end.tick();                                // the notice
    s.mails.length = 0;
    s.at('2026-12-29T00:00:00Z');
    await s.end.tick();
    assert.equal(s.mails.length, 0, 'seen once without Cloud Saves: not told yet (a failed read must not tell a member)');
    s.at('2026-12-29T01:00:00Z');
    await s.end.tick();
    assert.deepEqual(s.mails.map((m) => m.to), ['2@example.com'], 'only the account that stopped paying (not the member, not the winner, not one with nothing)');
    assert.match(s.mails[0].subject, /Your cloud saves will be deleted on 12 January 2027/);
    assert.match(s.mails[0].text, /2 saves/);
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
    assert.match(s.mails.at(-1).subject, /3 February 2027/);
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
