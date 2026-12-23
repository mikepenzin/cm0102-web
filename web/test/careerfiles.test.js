// The careers of the Career diary in the cloud (careerfiles.mjs; docs/superpowers/specs/2026-12-22-career-diary-design.md, slice S0):
// careers/<id>/<career>.json, one record each. The live site shares its store with the preview, so it deletes, counts,
// backs up, restores, exports and names them before the first one is written. While there is none, nothing changes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCloud } from '../cloud.mjs';
import { createS3 } from '../s3.mjs';
import { createCloudEnd } from '../cloudend.mjs';
import { createChristmas, recordKey } from '../christmas.mjs';
import { createDraw } from '../draw.mjs';
import { christmasMail, cloudEndMail, reminderMail } from '../drawmail.js';
import { fakeGoogle, fakeS3 } from './fakes.mjs';

const DAY = 86400000, HOUR = 3600000;
const id = (n) => n.toString(16).padStart(24, '0');
// A made-up career, and one removed from the diary (design, section 6: removed while gone > life; no name, no text left).
const career = (n, over = {}) => ({ v: 1, id: id(n), place: 0, life: 0, name: `Manager ${n}`, seen: 1, s: { '2001.9f3a2c1d': { y: 2001, club: [1, 'Harbour City'], pos: 1 } }, n: {}, tips: {}, ...over });
const removed = (n, over = {}) => ({ v: 1, id: id(n), place: 0, life: 0, gone: 1766400000000, keys: ['2001.9f3a2c1d'], ...over });
const keyOf = (sub, n) => `careers/${sub}/${id(n)}.json`;

async function setUp({ start = '2026-12-29T00:00:00Z', christmas = null } = {}) {
  const fake = await fakeS3();
  const s3 = createS3({ endpoint: fake.endpoint, bucket: fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  const google = await fakeGoogle();
  let now = Date.parse(start);
  const logs = [], mails = [], plans = {}, log = (t) => logs.push(t);
  const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 's'.repeat(40), google: google.google, log });
  const put = (key, body = 'x') => s3.put(key, Buffer.from(typeof body === 'string' ? body : JSON.stringify(body)), { type: 'application/json' });
  const at = (key, modified) => { fake.objects.get(key).modified = modified; };
  const keys = async (prefix) => (await s3.list(prefix)).map((o) => o.key).sort();
  const accounts = ['7', '8'].map((sub) => ({ sub, email: `${sub}@example.com`, name: 'P' }));
  for (const a of accounts) await put(`accounts/${a.sub}.json`, a);
  // The hourly rules on the real deletion, with made-up plans and a mailer that keeps what it would send.
  const asCloud = { planOfSub: async (sub) => plans[sub] ?? { cloud: false }, accounts: async () => accounts, dropCloudFiles: (sub) => cloud.dropCloudFiles(sub) };
  const mail = { on: true, send: async (m) => { mails.push(m); return true; } };
  const shared = { s3, cloud: asCloud, mail, log, now: () => now, site: 'https://cm0102.app', joinUrl: 'https://buymeacoffee.com/x/membership' };
  const xmas = christmas ? createChristmas(shared) : null;
  const end = createCloudEnd({ ...shared, christmas: xmas, from: '2026-12-29' });
  const draw = createDraw({ ...shared, first: '2026-12', pick: () => 0, pace: 0, newsToken: (s) => s, newsSub: (s) => s });
  return { fake, s3, cloud, google, logs, mails, plans, put, at, keys, end, xmas, draw, accounts,
    get now() { return now; }, set now(t) { now = typeof t === 'string' ? Date.parse(t) : t; },
    close: async () => { await fake.close(); google.server.close(); } };
}
const using = (opts, fn) => async () => { const s = await setUp(opts); try { await fn(s); } finally { await s.close(); } };

test('a deletion takes the careers to the 30-day backup, removed ones too, and only that account\'s', using({}, async (s) => {
  await s.put(keyOf('7', 1), career(1)); await s.put(keyOf('7', 2), removed(2)); await s.put(keyOf('78', 3), career(3)); await s.put(keyOf('8', 4), career(4));
  await s.cloud.dropCloudFiles('7');
  assert.deepEqual(await s.keys('careers/'), [keyOf('7', 1), keyOf('78', 3), keyOf('8', 4)].slice(1).sort());
  const [b] = await s.cloud.backupsOf('7');
  assert.equal(b.files, 2);
  assert.deepEqual(await s.keys('backup/'), [`backup/7/${b.at}/${keyOf('7', 1)}`, `backup/7/${b.at}/${keyOf('7', 2)}`]);
}));

test('the account\'s own deletion erases its careers at once, with no backup', using({}, async (s) => {
  await s.put(keyOf('7', 1), career(1)); await s.put(keyOf('7', 2), removed(2));
  await s.cloud.dropCloudFiles('7', { backup: false });
  assert.deepEqual([await s.keys('careers/'), await s.keys('backup/')], [[], []]);
}));

test('a restore brings the careers back as they were; one kept again since is not overwritten; day 30 purges the rest', using({}, async (s) => {
  await s.put(keyOf('7', 1), career(1)); await s.put(keyOf('7', 2), career(2));
  await s.cloud.dropCloudFiles('7');
  await s.put(keyOf('7', 2), career(2, { name: 'Played on' }));
  const [b] = await s.cloud.backupsOf('7');
  assert.deepEqual(await s.cloud.restoreBackup('7', b.at), { restored: 1, skipped: 1 });
  assert.deepEqual(JSON.parse((await s.s3.getBuffer(keyOf('7', 1))).toString()), career(1));
  assert.equal(JSON.parse((await s.s3.getBuffer(keyOf('7', 2))).toString()).name, 'Played on');
  assert.equal((await s.cloud.purgeBackups({ now: Date.now() + 31 * DAY })).purged, 1);
}));

test('a restore still refuses a career of another account in the backup', using({}, async (s) => {
  const at = '2026-12-01T00-00-00-000Z';
  await s.put(`backup/7/${at}/${keyOf('8', 1)}`, career(1));
  await assert.rejects(s.cloud.restoreBackup('7', at), /unexpected backup target/);
  assert.deepEqual(await s.keys('careers/'), []);
}));

test('Cloud Saves ended, only careers: the email names those not removed, two weeks, then they go to the backup', using({}, async (s) => {
  for (const [n, r] of [[1, career(1)], [2, career(2)], [3, removed(3)], [4, removed(4, { life: 1766500000000 })]]) await s.put(keyOf('7', n), r);
  await s.end.tick(); s.now += HOUR; await s.end.tick();
  assert.deepEqual(s.mails.map((m) => m.to), ['7@example.com']);
  assert.match(s.mails[0].text, /Your files in the cloud: 3 careers of your diary\./, 'one brought back (life after gone) counts, a removed one does not');
  assert.match(s.mails[0].html, /3 careers of your diary/);
  s.now += 13 * DAY; await s.end.tick();
  assert.equal((await s.keys('careers/7/')).length, 4, 'not before the day');
  s.now += DAY; await s.end.tick();
  assert.deepEqual(await s.keys('careers/7/'), []);
  assert.equal((await s.keys('backup/7/')).length, 4);
}));

test('removed careers alone: no email; they go at the second look, as an empty tactics record does', using({}, async (s) => {
  await s.put(keyOf('7', 1), removed(1)); await s.put(keyOf('7', 2), removed(2));
  await s.end.tick();
  assert.equal((await s.keys('careers/7/')).length, 2, 'the first look only notes it');
  s.now += HOUR; await s.end.tick();
  assert.deepEqual([s.mails.length, await s.keys('careers/7/'), await s.keys('cloudend/')], [0, [], []]);
}));

test('a damaged career counts as one: the account is told, never a silent deletion', using({}, async (s) => {
  await s.put(keyOf('7', 1), 'not json'); await s.put(keyOf('7', 2), removed(2));
  await s.end.tick(); s.now += HOUR; await s.end.tick();
  assert.deepEqual(s.mails.map((m) => m.to), ['7@example.com']);
  assert.match(s.mails[0].text, /1 career of your diary/);
  assert.equal((await s.keys('careers/')).length, 2);
}));

test('a store that fails for a moment: no email and no deletion for that account until the next hour; the others go on', using({}, async (s) => {
  await s.put(keyOf('7', 1), removed(1)); await s.put(keyOf('8', 1), career(1));
  await s.end.tick();
  s.fake.faults.failGets = 9; s.fake.faults.failGetMatch = /^careers\/7\//;
  s.now += HOUR; await s.end.tick();
  assert.deepEqual([s.mails.map((m) => m.to), (await s.keys('careers/')).length], [['8@example.com'], 2]);
  s.fake.faults.failGets = 0;
  s.now += HOUR; await s.end.tick();
  assert.deepEqual([s.mails.length, await s.keys('careers/')], [1, [keyOf('8', 1)]]);
}));

test('after Christmas: an account whose only file is a career gets the Christmas email, which names it; removed ones alone get none', using({ start: '2026-12-23T10:00:00Z', christmas: true }, async (s) => {
  await s.xmas.tick();                                                             // the list of who had files before: nobody
  await s.put(keyOf('7', 1), career(1)); s.at(keyOf('7', 1), '2026-12-26T10:00:00.000Z');
  await s.put(keyOf('8', 1), removed(1)); s.at(keyOf('8', 1), '2026-12-26T10:00:00.000Z');
  s.now = '2027-01-02T00:30:00Z';
  await s.xmas.tick();
  assert.deepEqual(s.mails.map((m) => m.to), ['7@example.com']);
  assert.equal(s.mails[0].subject, 'Hope you enjoyed Christmas as a Club Legend');
  assert.match(s.mails[0].text, /The careers of your diary/);
  assert.doesNotMatch(s.mails[0].text, /\.sav/, 'it has no save: no word of how to download one');
  assert.equal(await s.s3.getBuffer(recordKey('8')), null);
  const { deleteAfter } = JSON.parse((await s.s3.getBuffer(recordKey('7'))).toString());
  s.now = Date.parse(deleteAfter) + HOUR;
  await s.xmas.tick();
  assert.deepEqual(await s.keys('careers/7/'), []);
  assert.equal((await s.keys('backup/7/')).length, 1);
}));

test('after Christmas: careers the store does not give wait for the next hour, and the other accounts do not wait for them', using({ start: '2026-12-23T10:00:00Z', christmas: true }, async (s) => {
  await s.xmas.tick();
  for (const sub of ['7', '8']) { await s.put(keyOf(sub, 1), career(1)); s.at(keyOf(sub, 1), '2026-12-26T10:00:00.000Z'); }
  s.now = '2027-01-02T00:30:00Z';
  s.fake.faults.failGets = 9; s.fake.faults.failGetMatch = /^careers\/7\//;
  await s.xmas.tick();
  assert.deepEqual(s.mails.map((m) => m.to), ['8@example.com']);
  s.fake.faults.failGets = 0;
  s.now = '2027-01-02T01:30:00Z';
  await s.xmas.tick();
  assert.deepEqual(s.mails.map((m) => m.to), ['8@example.com', '7@example.com']);
}));

test('a career from before Christmas counts as a file from before: the rule for every account keeps it', using({ start: '2026-12-24T05:00:00Z', christmas: true }, async (s) => {
  await s.put(keyOf('7', 1), career(1)); s.at(keyOf('7', 1), '2026-12-23T12:00:00.000Z');
  await s.put(keyOf('8', 1), removed(1)); s.at(keyOf('8', 1), '2026-12-23T12:00:00.000Z');
  await s.xmas.tick();
  assert.deepEqual(JSON.parse((await s.s3.getBuffer('christmas/2026/had.json')).toString()).subs, ['7']);
}));

test('a draw prize that ends: its reminder names the careers that go with it', using({ start: '2026-12-28T10:00:00Z' }, async (s) => {
  const prize = (sub) => s.put(`prizes/${sub}.json`, { sub, month: '2026-12', from: '2026-12-01T00:00:00Z', until: '2026-12-31T00:00:00Z' });
  await prize('7'); await prize('8');
  for (const sub of ['7', '8']) await s.put(`draw/entries/${sub}.json`, { sub, email: `${sub}@example.com`, lang: 'en' });
  await s.put(keyOf('7', 1), career(1)); await s.put(keyOf('8', 1), removed(1));
  await s.draw.tick();
  const to = (sub) => s.mails.find((m) => m.to === `${sub}@example.com`);
  assert.match(to('7').text, /The careers of your diary/);
  assert.match(to('7').html, /The careers of your diary/);
  assert.doesNotMatch(to('8').text, /diary/i);
}));

test('no careers: every email is word for word the one of today', () => {
  const t = (en, vars) => (vars ? en.replace(/\{(\w+)\}/g, (_, k) => vars[k]) : en), tn = (n, f) => t(n === 1 ? f.one : f.other, { n });
  const site = 'https://cm0102.app', joinUrl = 'https://buymeacoffee.com/x/membership', email = 'p@example.com';
  const end = { email, saves: 2, tactics: 1, sets: 1, pictures: 1, on: '12 January 2027', site, contact: 'hello@example.com', joinUrl };
  const xmas = { until: '15 January 2027', email, site, joinUrl }, prize = { until: '31 December 2026', keepUntil: '14 January 2027', email, joinUrl, site };
  for (const [make, args] of [[(x) => cloudEndMail(t, tn, x), end], [(x) => christmasMail(t, x), xmas], [(x) => reminderMail(t, x), prize]]) {
    const m = make(args);
    assert.deepEqual(make({ ...args, careers: 0 }), m);
    assert.doesNotMatch(`${m.subject}${m.text}${m.html}`, /diary|career \w* ?of/i);
    assert.notDeepEqual(make({ ...args, careers: 1 }), m, 'and with one it says so');
  }
});

// Account: the server's side (cloud.mjs), through its own routes.
async function signedIn(s, user) {
  const http = await import('node:http');
  const server = http.createServer((req, res) => s.cloud.handle(req, res, new URL(req.url, `http://${req.headers.host}`)));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`, jar = {};
  const call = async (path, init = {}) => {
    const r = await fetch(new URL(path, base), { redirect: 'manual', ...init, headers: { cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), ...init.headers } });
    for (const c of r.headers.getSetCookie()) { const [, k, v] = /^([^=]+)=([^;]*)/.exec(c); jar[k] = v; }
    return r;
  };
  s.google.user = { email_verified: true, name: 'Made Up', ...user };
  const there = await fetch((await call('/auth/google/start?mode=page')).headers.get('location'), { redirect: 'manual' });
  await call(there.headers.get('location'));
  return { call, base, close: () => server.close() };
}

test('Account without Cloud Saves: the careers left are counted with their day, and downloaded in one file, read only', using({}, async (s) => {
  const b = await signedIn(s, { sub: '7', email: '7@example.com' });
  try {
    await s.put(keyOf('7', 1), career(1)); await s.put(keyOf('7', 2), career(2, { v: 9, later: { a: 1 } })); await s.put(keyOf('7', 3), removed(3)); await s.put(keyOf('8', 4), career(4));
    await s.put('cloudend/7.json', { seen: '2026-12-29T00:00:00Z', told: '2026-12-29T01:00:00Z', deleteAfter: '2027-01-12T01:00:00.000Z' });
    const { user } = await (await b.call('/api/me')).json();
    assert.equal(user.cloud, false);
    assert.deepEqual(user.kept, { count: 0, tactics: 0, sets: 0, careers: 2, until: '2027-01-12T01:00:00.000Z' });
    const r = await b.call('/api/careers?file=1');
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { careers: [career(1), career(2, { v: 9, later: { a: 1 } })] }, 'as they are stored, a newer version too; no removed one');
    assert.equal((await fetch(`${b.base}/api/careers?file=1`)).status, 401, 'signed out');
    for (const method of ['PUT', 'DELETE']) assert.ok((await b.call('/api/careers?file=1', { method, headers: { 'x-cm': '1' }, ...(method === 'PUT' ? { body: '{}' } : {}) })).status >= 400, method);
    assert.equal((await s.keys('careers/7/')).length, 3, 'nothing changed');
  } finally { b.close(); }
}));

test('the export gives a damaged career as its text beside the others, and fails whole when the store does', using({}, async (s) => {
  const b = await signedIn(s, { sub: '7', email: '7@example.com' });
  try {
    await s.put(keyOf('7', 1), career(1)); await s.put(keyOf('7', 2), 'not json');
    assert.deepEqual(await (await b.call('/api/careers?file=1')).json(), { careers: [career(1)], damaged: [{ id: id(2), text: 'not json' }] });
    s.fake.faults.failGets = 9; s.fake.faults.failGetMatch = /careers\/7\//;
    assert.equal((await b.call('/api/careers?file=1')).status, 502, 'never a file with a career missing');
  } finally { b.close(); }
}));

test('no careers: Account\'s answer is today\'s, with files and without; removed ones alone count as none', using({}, async (s) => {
  const b = await signedIn(s, { sub: '7', email: '7@example.com' });
  try {
    await s.put(keyOf('7', 1), removed(1));
    assert.equal((await (await b.call('/api/me')).json()).user.kept, null);
  } finally { b.close(); }
  const c = await signedIn(s, { sub: '8', email: '8@example.com' });
  try {
    await s.put('saves/8/a.gz');
    assert.deepEqual((await (await c.call('/api/me')).json()).user.kept, { count: 1, tactics: 0, sets: 0, until: null });
  } finally { c.close(); }
}));

test('careers the store does not give for a moment never hide the saves left in the cloud from Account', using({}, async (s) => {
  const b = await signedIn(s, { sub: '7', email: '7@example.com' });
  try {
    await s.put('saves/7/a.gz'); await s.put(keyOf('7', 1), career(1));
    s.fake.faults.failGets = 9; s.fake.faults.failGetMatch = /careers\/7\//;
    assert.equal((await (await b.call('/api/me')).json()).user.kept?.count, 1);
  } finally { b.close(); }
}));

test('Delete Account: the careers and their earlier backups are gone when it answers', using({}, async (s) => {
  const b = await signedIn(s, { sub: '7', email: '7@example.com' });
  try {
    await s.put(keyOf('7', 1), career(1)); await s.cloud.dropCloudFiles('7'); await s.put(keyOf('7', 2), career(2));
    assert.equal((await b.call('/api/account', { method: 'DELETE', headers: { 'x-cm': '1' } })).status, 204);
    assert.deepEqual([await s.keys('careers/7/'), await s.keys('backup/7/')], [[], []]);
    assert.doesNotMatch(s.logs.join('\n'), /Manager|Harbour|example\.com/, 'no name, club or email in the log');
  } finally { b.close(); }
}));

test('C237: a career that goes up while the account is deleted is emptied again after the account\'s record is gone', using({}, async (s) => {
  const { deletionSteps, forgetAccount, forgetLeftovers } = await import('../server.mjs');
  await s.put(keyOf('7', 1), career(1)); await s.put(keyOf('70', 1), career(1));
  await s.cloud.dropCloudFiles('7', { backup: false });
  await s.put(keyOf('7', 2), career(2));                                            // the late write
  await s.s3.delete('accounts/7.json');
  const steps = deletionSteps({ cloud: s.cloud });
  assert.ok(steps.careers, 'the step exists');
  await forgetAccount('7', steps, { s3: s.s3, log: () => {}, waits: [], exists: async () => false });
  assert.deepEqual(await s.keys('careers/'), [keyOf('70', 1)], 'and only that account\'s');
  // Left by a restart: taken up again.
  await s.put(keyOf('7', 3), career(3));
  await s.put('forget/7.json', { steps: ['careers'], gen: 'g1', at: new Date().toISOString() });
  await forgetLeftovers(s.s3, steps, { exists: async () => false, log: () => {}, waits: [] });
  assert.deepEqual([await s.keys('careers/7/'), await s.keys('forget/')], [[], []]);
}));
