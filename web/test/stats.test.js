// Tests of the statistics (web/stats.mjs) and their routes in the server: heartbeats, the link of a browser to an
// account, the days, error reports, the admin's access. Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { browserGroups, browserOf, createStats, mergeStats } from '../stats.mjs';
import { createApp } from '../server.mjs';

const A = '11111111-2222-4333-8444-555555555555', B = '99999999-2222-4333-8444-555555555555';
const memoryStore = () => { const m = new Map(); return { m, get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); },
  list: async (p) => [...m.keys()].filter((k) => k.startsWith(p)).map((key) => ({ key })), delete: async (k) => { m.delete(k); } }; };
const state = (n) => ({ saves: { n, bytes: n * 1000 }, older: { n: 1, bytes: 500 }, sets: { n: 0, bytes: 0 } });

test('heartbeats: play time, visits and days per person; an anonymous browser that signs in counts with its account', async () => {
  let t = Date.parse('2026-11-10T10:00:00Z');
  const s = createStats({ now: () => t });
  assert.equal(await s.beat({ anon: 'nope' }, null), 'no browser id');
  assert.equal(await s.beat({ anon: A, session: 's1', seconds: 60, state: state(3), engine: 'v1' }, null, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/142.0.0.0 Safari/537.36'), null);
  await s.beat({ anon: A, session: 's1', seconds: 9999 }, null);          // at most 180 s a beat
  let p = s.data.people[`a:${A}`];
  assert.equal(p.seconds, 240);
  assert.equal(p.sessions, 1);
  assert.equal(p.days, 1);
  assert.deepEqual(p.saves, { n: 3, bytes: 3000 });
  assert.equal(p.browser, 'Chrome 142 · Mac');
  t += 86400000;                                                          // the next day, a new visit, signed in
  await s.beat({ anon: A, session: 's2', seconds: 30, cloud: true }, { sub: '42', email: 'Mike@Example.com', name: 'Mike' });
  const g = s.data.people['g:42'];
  assert.equal(g.kind, 'account');
  assert.equal(g.cloud, true);
  assert.deepEqual(g.devices, [`a:${A}`]);
  assert.equal(s.data.people[`a:${A}`].account, 'g:42', 'the browser points at the account');
  await s.beat({ anon: B, session: 's3', seconds: 10, state: state(2) }, null);
  const sum = await s.summary();
  assert.equal(sum.totals.saves, 2, 'saves of the people: the linked browser\'s count with its account, not twice');
  assert.equal(sum.totals.savesBytes, 2000);
  assert.equal(sum.totals.hours, 280 / 3600, 'hours of every record');
  assert.equal(sum.totals.people, 2, 'the account and the other browser; the first browser counts with the account');
  assert.equal(sum.totals.accounts, 1);
  assert.equal(sum.totals.anonymous, 1);
  assert.equal(sum.totals.activeToday, 2);
  assert.equal(sum.days.length, 2);
  assert.equal(sum.days[0].active, 1, 'yesterday: one browser');
  assert.equal(sum.days[0].seconds, 240);
  assert.equal(sum.days[0].new, 1);
  assert.equal(sum.days[1].new, 2);
  // An account that is deleted goes; its browser no longer points at it.
  await s.forget('42');
  assert.equal(s.data.people['g:42'], undefined);
  assert.equal(s.data.people[`a:${A}`].account, undefined);
  p = (await s.summary()).totals;
  assert.equal(p.people, 2);
});

test('the store: written when changed, read back, pruned after 400 days; reports kept as files', async () => {
  let t = Date.parse('2026-01-01T00:00:00Z');
  const store = memoryStore();
  const s = createStats({ store, now: () => t });
  assert.equal(await s.flush(), false, 'nothing to write');
  await s.beat({ anon: A, session: 'x', seconds: 60, state: state(1) }, null);
  const { key } = await s.report({ anon: A, message: 'The game stopped: RuntimeError', log: ['a', 'b'], engine: 'v1' }, null);
  assert.match(key, /^reports\/2026-01-01\/\d+-[a-z0-9]+\.json$/);
  assert.deepEqual((await s.reportFile(key)).log, ['a', 'b']);
  assert.equal(await s.reportFile('../accounts/x.json'), null, 'only report files');
  assert.equal(await s.flush(), true);
  const again = createStats({ store, now: () => t });
  await again.ready;
  assert.equal(again.data.people[`a:${A}`].seconds, 60);
  assert.equal((await again.summary()).reports.length, 1);
  assert.equal(again.data.people[`a:${A}`].reports, 1);
  t += 401 * 86400000;
  await again.beat({ anon: B, session: 'y', seconds: 1 }, null);
  await again.flush();
  assert.equal(again.data.people[`a:${A}`], undefined, 'idle for 400 days: gone');
  assert.equal(store.m.has(key), false, 'the report file went after 90 days');
  assert.equal((await again.summary()).reports.length, 0);
  assert.ok(again.data.people[`a:${B}`]);
});

test('two machines write the same object: the counts of both stay', async () => {
  let t = Date.parse('2026-11-10T10:00:00Z');
  const store = memoryStore();
  const one = createStats({ store, now: () => t }), two = createStats({ store, now: () => t });
  await Promise.all([one.ready, two.ready]);
  await one.beat({ anon: A, session: 's1', seconds: 60, state: state(2) }, null);
  await two.beat({ anon: A, session: 's2', seconds: 30 }, null);           // the same browser, a visit on the other machine
  await two.beat({ anon: B, session: 's3', seconds: 10 }, null);
  await one.report({ anon: A, message: 'one', log: [] }, null);
  await two.report({ anon: B, message: 'two', log: [] }, null);
  assert.equal(await one.flush(), true);
  assert.equal(await two.flush(), true);
  const read = async () => { const c = createStats({ store, now: () => t }); await c.ready; return c; };
  let c = await read();
  assert.equal(c.data.people[`a:${A}`].seconds, 90, 'both machines\' play');
  assert.equal(c.data.people[`a:${A}`].sessions, 2);
  assert.equal(c.data.people[`a:${A}`].reports, 1);
  assert.deepEqual(c.data.people[`a:${A}`].saves, { n: 2, bytes: 2000 }, 'the state of the first machine: the second had none');
  assert.equal(c.data.people[`a:${B}`].seconds, 10);
  assert.equal(c.data.days['2026-11-10'].seconds, 100);
  assert.equal(c.data.days['2026-11-10'].new, 2, 'A was new on both machines: one new person');
  assert.deepEqual(c.data.reports.map((r) => r.message).sort(), ['one', 'two']);
  assert.equal((await c.summary()).totals.activeToday, 2);
  // More play on the first machine: added to what the store holds now, once.
  t += 60000;
  await one.beat({ anon: A, session: 's1', seconds: 10 }, null);
  await one.flush();
  assert.equal(await two.flush(), false, 'nothing new on the second');
  c = await read();
  assert.equal(c.data.people[`a:${A}`].seconds, 100);
  assert.equal(c.data.people[`a:${A}`].sessions, 2);
  // An account deleted on one machine goes, though the other machine still had it.
  await two.beat({ anon: B, session: 's4', seconds: 5 }, { sub: '7', email: 'x@example.com', name: 'X' });
  await two.flush();
  await one.flush();
  await one.beat({ anon: A, session: 's1', seconds: 1 }, null);
  await one.flush();                                                      // the first machine now holds g:7 too
  await two.forget('7');
  await two.flush();
  await one.beat({ anon: A, session: 's1', seconds: 1 }, null);
  await one.flush();
  c = await read();
  assert.equal(c.data.people['g:7'], undefined);
  assert.equal(c.data.people[`a:${B}`].account, undefined);
  assert.equal(c.data.people[`a:${A}`].seconds, 102);
});

test('browserOf: the browser and the system in a few words', () => {
  assert.equal(browserOf('Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'), 'Safari 18 · iPad');
  assert.equal(browserOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36 Edg/142.0.0.0'), 'Edge 142 · Windows');
  assert.equal(browserOf('Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0'), 'Firefox 140 · Linux');
});

test('the routes: a beat only from the page, the admin data only for an admin', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'cm0102-stats-test-'));
  const gameDir = join(tmp, 'game'), buildDir = join(tmp, 'build');
  mkdirSync(gameDir); mkdirSync(buildDir);
  writeFileSync(join(gameDir, 'cm0102.exe'), 'MZ');
  const manifestPath = join(tmp, 'm.tsv');
  writeFileSync(manifestPath, 'x\t2\tcm0102.exe\n');
  const stats = createStats();
  const signedIn = (req) => (req.headers.cookie === 'admin' ? { sub: '1', email: 'boss@example.com' } : req.headers.cookie === 'user' ? { sub: '2', email: 'p@example.com' } : null);
  const plans = { 2: { cloud: false, from: null, given: false, until: null }, 3: { cloud: true, from: 'given', given: true, until: null, level: 'squad' } };
  // The account records (cloud.mjs accounts): 2 sends statistics, 3 said No to them (a player the admin must still see).
  const records = [{ sub: '2', email: 'p@example.com', name: 'P', created: '2026-11-01T10:00:00.000Z', seen: '2026-11-20T10:00:00.000Z' },
    { sub: '3', email: 'quiet@example.com', name: 'Quiet One', created: '2026-11-02T10:00:00.000Z', seen: '2026-11-21T10:00:00.000Z' }];
  const cloud = { userOf: signedIn, handle: (req, res) => { res.writeHead(404); res.end(); },
    planOfSub: async (sub) => plans[sub] ?? null, accounts: async () => records,
    give: async (sub, level, by) => { if (!plans[sub]) return null; plans[sub] = { cloud: Boolean(level), from: level ? 'given' : null, given: Boolean(level), until: null, by, level }; return plans[sub]; } };
  const server = createApp({ gameDir, buildDir, manifestPath, stats, cloud, admins: ['Boss@example.com'], adminToken: 'a-token-of-16-chars-or-more' });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const beat = (headers, body = { anon: A, session: 's', seconds: 60 }) => fetch(`${base}/api/stats/beat`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
    assert.equal((await beat({})).status, 403, 'without the header of the page');
    assert.equal((await beat({ 'x-cm': '1', origin: 'https://evil.example' })).status, 403, 'from another site');
    assert.equal((await beat({ 'x-cm': '1' })).status, 204);
    assert.equal((await beat({ 'x-cm': '1', cookie: 'user' })).status, 204);
    assert.equal((await beat({ 'x-cm': '1' }, { anon: 'x' })).status, 400);
    const files = await (await fetch(`${base}/files.json`)).json();
    assert.deepEqual(files.stats, { mode: 'optin' }, 'the page asks first, by default');
    // The answers to the question, with no id: counted for the day, nothing of the player kept.
    const choice = (headers, body) => fetch(`${base}/api/stats/choice`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
    assert.equal((await choice({}, { choice: 'off' })).status, 403, 'only from the page');
    assert.equal((await choice({ 'x-cm': '1' }, { choice: 'maybe' })).status, 400);
    for (const c of ['off', 'off', 'on']) assert.equal((await choice({ 'x-cm': '1' }, { choice: c })).status, 204);
    // A browser that moved its saves to the new address (move.js): counted for the day, with no id.
    const moved = (headers, body) => fetch(`${base}/api/stats/moved`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
    assert.equal((await moved({}, { saves: 3 })).status, 403, 'only from the page');
    assert.equal((await moved({ 'x-cm': '1' }, { saves: 3, sets: 1 })).status, 204);
    assert.equal((await moved({ 'x-cm': '1' }, { saves: 'x' })).status, 204, 'a count that is not one counts as none');
    assert.equal((await fetch(`${base}/api/admin/stats`)).status, 401);
    assert.equal((await fetch(`${base}/api/admin/stats`, { headers: { cookie: 'user' } })).status, 403);
    const asAdmin = await fetch(`${base}/api/admin/stats`, { headers: { cookie: 'admin' } });
    assert.equal(asAdmin.status, 200);
    const sum = await asAdmin.json();
    assert.equal(sum.totals.people, 2, 'the browser signed in, and the account that sends no statistics: two people');
    assert.equal(sum.totals.accounts, 2, 'both accounts');
    const quiet = sum.people.find((p) => p.id === 'g:3');
    assert.deepEqual(quiet && { kind: quiet.kind, email: quiet.email, name: quiet.name, first: quiet.first, last: quiet.last, noStats: quiet.noStats, seconds: quiet.seconds },
      { kind: 'account', email: 'quiet@example.com', name: 'Quiet One', first: Date.parse('2026-11-02T10:00:00.000Z'), last: Date.parse('2026-11-21T10:00:00.000Z'), noStats: true, seconds: 0 },
      'an account that said No to the statistics is listed: what the account record holds, no play');
    assert.deepEqual(quiet.plan, plans[3], 'with its plan');
    assert.equal(sum.people.filter((p) => p.id === 'g:2').length, 1, 'an account that sends statistics is listed once');
    assert.equal(stats.data.people['g:3'], undefined, 'nothing of it goes into the statistics');
    assert.equal(sum.totals.hours, 120 / 3600, 'its play before and after the sign-in');
    assert.deepEqual([sum.totals.allowed30, sum.totals.declined30], [1, 2], 'one yes, two no');
    assert.deepEqual([sum.totals.moved, sum.totals.movedSaves], [2, 3], 'two browsers moved, with three saves');
    assert.equal(sum.people.length, 3, 'the answers add no person (the browser, its account, the quiet account)');
    assert.equal((await fetch(`${base}/api/admin/stats`, { headers: { authorization: 'Bearer a-token-of-16-chars-or-more' } })).status, 200);
    assert.deepEqual(sum.people.find((p) => p.id === 'g:2').plan, plans[2], 'each account with its plan');
    assert.equal(stats.data.people['g:2'].plan, undefined, 'the plan is not kept in the statistics');
    // Give Cloud Saves: an admin, from the admin page (its header), to an account that exists.
    const give = (headers, body) => fetch(`${base}/api/admin/cloud`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
    assert.equal((await give({ cookie: 'user', 'x-cm': '1' }, { id: 'g:2', on: true })).status, 403, 'not an admin');
    assert.equal((await give({ cookie: 'admin' }, { id: 'g:2', on: true })).status, 403, 'not from the admin page');
    assert.equal((await give({ cookie: 'admin', 'x-cm': '1', origin: 'https://evil.example' }, { id: 'g:2', on: true })).status, 403, 'from another site');
    assert.equal((await give({ cookie: 'admin', 'x-cm': '1' }, { id: 'a:x', on: true })).status, 400, 'only accounts');
    assert.equal((await give({ cookie: 'admin', 'x-cm': '1' }, { id: 'g:404', on: true })).status, 404);
    const given = await give({ cookie: 'admin', 'x-cm': '1' }, { id: 'g:2', on: true });
    assert.equal(given.status, 200);
    assert.deepEqual((await given.json()).plan, { cloud: true, from: 'given', given: true, until: null, by: 'boss@example.com', level: 'squad' }, 'on true: Squad Player');
    assert.equal((await (await give({ cookie: 'admin', 'x-cm': '1' }, { id: 'g:2', level: 'legend' })).json()).plan.level, 'legend');
    assert.equal((await give({ cookie: 'admin', 'x-cm': '1' }, { id: 'g:2', level: 'supporter' })).status, 400, 'only Squad Player or Club Legend');
    assert.equal((await give({ cookie: 'admin', 'x-cm': '1' }, { id: 'g:2' })).status, 400);
    assert.equal((await give({ authorization: 'Bearer a-token-of-16-chars-or-more', 'x-cm': '1' }, { id: 'g:2', on: false })).status, 200, 'the token too');
    assert.equal(plans[2].by, 'the admin token');
    assert.equal((await fetch(`${base}/api/admin/stats`, { headers: { authorization: 'Bearer wrong' } })).status, 403);
    const page = await fetch(`${base}/admin`);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /CM 01\/02 admin/);
    const rep = await fetch(`${base}/api/report`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-cm': '1' }, body: JSON.stringify({ anon: A, message: 'stopped', log: ['x'] }) });
    assert.equal(rep.status, 201);
    assert.equal((await stats.summary()).reports[0].message, 'stopped');
  } finally {
    server.close();
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('an account counted for statistics: its beat needs no browser id; one that turned them off is not counted; one not told yet needs the browser\'s yes', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'cm0102-stats-test-'));
  const gameDir = join(tmp, 'game'), buildDir = join(tmp, 'build');
  mkdirSync(gameDir); mkdirSync(buildDir);
  writeFileSync(join(gameDir, 'cm0102.exe'), 'MZ');
  const manifestPath = join(tmp, 'm.tsv');
  writeFileSync(manifestPath, 'x\t2\tcm0102.exe\n');
  const stats = createStats();
  const users = { on: { sub: '2', email: 'on@example.com' }, off: { sub: '4', email: 'off@example.com' }, untold: { sub: '5', email: 'untold@example.com' } };
  const statsBy = { 2: 'on', 4: 'off' };
  const cloud = { userOf: (req) => users[req.headers.cookie] ?? null, handle: (req, res) => { res.writeHead(404); res.end(); },
    statsOf: async (sub) => statsBy[sub] ?? null };
  const server = createApp({ gameDir, buildDir, manifestPath, stats, cloud, admins: [], adminToken: '' });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const beat = (cookie, body) => fetch(`${base}/api/stats/beat`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-cm': '1', ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) });
  try {
    assert.equal((await beat('on', { session: 's1', seconds: 60 })).status, 204, 'counted: no browser id needed');
    assert.equal(stats.data.people['g:2'].seconds, 60);
    assert.equal((await beat('off', { anon: A, session: 's2', seconds: 60 })).status, 204, 'turned off: taken and dropped');
    assert.equal(stats.data.people['g:4'], undefined, 'nothing of an account that turned them off');
    assert.equal(stats.data.people[`a:${A}`], undefined, 'nor of its browser');
    assert.equal((await beat('untold', { session: 's3', seconds: 60 })).status, 400, 'not told yet: only with the browser\'s yes (its id)');
    assert.equal((await beat('untold', { anon: A, session: 's3', seconds: 60 })).status, 204);
    assert.equal(stats.data.people['g:5'].seconds, 60);
    assert.equal((await beat(null, { session: 's4', seconds: 60 })).status, 400, 'no account, no browser id');
    // Error reports follow the same answer: counted accounts need no browser id, an account that is off sends none.
    const report = (cookie, body) => fetch(`${base}/api/report`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-cm': '1', ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) });
    const before = stats.data.reports.length;
    assert.equal((await report('on', { message: 'stopped on', log: ['x'] })).status, 201, 'a counted account: kept without a browser id');
    assert.equal(stats.data.reports[0].id, 'g:2');
    assert.equal(stats.data.people['g:2'].reports, 1);
    assert.equal((await report('off', { anon: A, message: 'stopped off', log: ['x'] })).status, 204, 'an account that is off: taken and dropped');
    assert.equal(stats.data.reports.length, before + 1, 'nothing kept of it');
    assert.equal((await report('untold', { message: 'x' })).status, 400, 'not told yet: only with the browser\'s yes');
    assert.equal((await report(null, { message: 'x' })).status, 400, 'no account, no browser id');
  } finally {
    server.close();
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('a report the player sends: a note and a long log, a save by a signed link with its token, a link for the admin', async () => {
  let t = Date.parse('2026-11-13T20:00:00Z');
  const store = memoryStore();
  const signed = [];
  store.head = async (k) => (store.m.has(k) ? { size: store.m.get(k).length } : null);
  store.presign = (method, key, { headers = {} } = {}) => { signed.push([method, key, headers]); return { url: `https://store.example/${key}?sig=${method}`, headers: { ...headers, host: 'store.example' } }; };
  const s = createStats({ store, now: () => t });
  const log = Array.from({ length: 2500 }, (_, i) => `line ${i}`);
  const sent = await s.send({ message: 'The game stopped: RuntimeError', note: 'I loaded BIF.\nThen it stopped.', log, engine: 'jspi v1', where: 'the error box' },
    null, 'Mozilla/5.0 (Windows NT 10.0) Chrome/142.0');
  assert.match(sent.key, /^reports\/2026-11-13\/\d+-[a-z0-9]+\.json$/);
  assert.equal(sent.saves, true);
  assert.match(sent.token, /^[0-9a-f]{32}$/);
  const file = JSON.parse(store.m.get(sent.key).toString());
  assert.equal(file.log.length, 2000, 'the last 2,000 lines');
  assert.equal(file.log.at(-1), 'line 2499');
  assert.equal(file.note, 'I loaded BIF.\nThen it stopped.', 'the note keeps its lines');
  assert.equal(file.id, 'a:unknown', 'no id without the statistics');
  assert.equal(s.data.reports[0].sent, true);
  // The save: only with the token; the link signs the packed size.
  assert.equal((await s.saveLink({ key: sent.key, token: 'nope', size: 10 })).status, 403);
  assert.equal((await s.saveLink({ key: '../accounts/x.json', token: sent.token, size: 10 })).status, 404);
  assert.equal((await s.saveLink({ key: sent.key, token: sent.token, size: 500 << 20 })).status, 413);
  const link = await s.saveLink({ key: sent.key, token: sent.token, name: 'BIF (2).sav', size: 1234, rawSize: 177 << 20 }, true);
  const saveKey = sent.key.replace(/\.json$/, '.sav.gz');
  assert.match(link.url, new RegExp(`${saveKey.replace(/[.()]/g, '\\$&')}\\?sig=PUT`));
  assert.equal(link.headers['content-length'], undefined, 'the browser sets the length itself');
  assert.deepEqual(signed[0], ['PUT', saveKey, { 'content-type': 'application/gzip', 'content-length': 1234 }]);
  assert.equal((await s.saveDone({ key: sent.key, token: sent.token })).status, 404, 'not there yet');
  store.m.set(saveKey, Buffer.alloc(1234));
  assert.equal((await s.saveDone({ key: sent.key, token: sent.token })).ok, true);
  assert.equal((await s.saveLink({ key: sent.key, token: sent.token, size: 10 })).status, 403, 'the token is gone once the save arrived');
  const admin = await s.reportFile(sent.key);
  assert.equal(admin.token, undefined);
  assert.deepEqual({ ...admin.save, key: undefined }, { name: 'BIF (2).sav', size: 1234, rawSize: 177 << 20, key: undefined, done: true });
  assert.match(admin.saveUrl, /\?sig=GET$/);
  assert.deepEqual(s.data.reports[0].save, { name: 'BIF (2).sav', size: 1234, rawSize: 177 << 20 });
  // Without a store, a report has no token: the log only.
  assert.equal((await createStats({ now: () => t }).send({ log: ['x'] }, null, '')).saves, false);
  // A store the page may not reach (no CORS rules: direct off), or one that signs no links: the save goes through the
  // server (saveBody), after saveLink announced it.
  const plain = createStats({ store: memoryStore(), now: () => t });
  const viaServer = await plain.send({ log: ['x'] }, null, '');
  assert.equal(viaServer.saves, true);
  const bytes = (buf) => async () => buf;
  assert.equal((await plain.saveBody({ key: viaServer.key, token: viaServer.token }, bytes(Buffer.from('gz')), 2)).status, 400, 'announced first');
  assert.deepEqual(await plain.saveLink({ key: viaServer.key, token: viaServer.token, name: 'St-Etienne 2002-02-13.sav', size: 20, rawSize: 0 }, true), { direct: false });
  assert.equal((await plain.saveBody({ key: viaServer.key, token: 'nope' }, bytes(Buffer.from('gz')), 2)).status, 403);
  assert.deepEqual(await plain.saveBody({ key: viaServer.key, token: viaServer.token }, bytes(Buffer.alloc(20, 1)), 20), { status: 200, ok: true, size: 20 });
  const viaFile = await plain.reportFile(viaServer.key);
  assert.deepEqual([viaFile.save.done, viaFile.save.size, viaFile.save.rawSize, viaFile.token], [true, 20, 0, undefined]);
  assert.equal(viaFile.saveUrl, undefined, 'a store that signs no links gives the admin no link');
  // At most SENT_SAVES_A_DAY links a day.
  let refused = null;
  for (let i = 0; i < 45 && !refused; i++) {
    const r = await s.send({ log: [] }, null, '');
    const l = await s.saveLink({ key: r.key, token: r.token, name: 'x.sav', size: 10 }, true);
    if (l.status === 503) refused = i;
  }
  assert.equal(refused, 39, 'the 41st save of the day is turned away');
  t += 86400000;
  const next = await s.send({ log: [] }, null, '');
  assert.ok((await s.saveLink({ key: next.key, token: next.token, name: 'x.sav', size: 10 }, true)).url, 'a new day');
  // The report files and saves go after 90 days.
  t += 91 * 86400000;
  await s.beat({ anon: A, session: 'z', seconds: 1 }, null);
  await s.flush();
  assert.equal(store.m.has(saveKey), false, 'the save went with its report');
});

test('a save through the server: checked before its bytes are read, and only of the announced size', async () => {
  const t = Date.parse('2026-11-14T10:00:00Z');
  const s = createStats({ store: memoryStore(), now: () => t });
  const sent = await s.send({ log: [] }, null, '');
  await s.saveLink({ key: sent.key, token: sent.token, name: 'BIF.sav', size: 20, rawSize: 100 }, false);
  let reads = 0;
  const reader = (buf) => async () => { reads++; return buf; };
  assert.equal((await s.saveBody({ key: sent.key, token: 'nope' }, reader(Buffer.alloc(20)), 20)).status, 403);
  assert.equal(reads, 0, 'a wrong token: the bytes are not read');
  assert.equal((await s.saveBody({ key: sent.key, token: sent.token }, reader(Buffer.alloc(150 << 20)), 150 << 20)).status, 400, 'more than announced');
  assert.equal(reads, 0, 'a length other than the announced one: the bytes are not read');
  assert.equal((await s.saveBody({ key: sent.key, token: sent.token }, reader(Buffer.alloc(19)), 20)).status, 400, 'fewer bytes came than the length said');
  assert.deepEqual(await s.saveBody({ key: sent.key, token: sent.token }, reader(Buffer.alloc(20, 1)), 20), { status: 200, ok: true, size: 20 });
});

test('sent reports: at most 200 a day on a machine, then refused until the next day', async () => {
  let t = Date.parse('2026-11-14T10:00:00Z');
  const s = createStats({ store: memoryStore(), now: () => t });
  let refused = null;
  for (let i = 0; i < 205 && refused === null; i++) {
    const r = await s.send({ log: ['x'] }, null, '');
    if (r.error) refused = { i, r };
  }
  assert.equal(refused?.i, 200, 'the 201st of the day');
  assert.equal(refused.r.status, 429);
  t += 86400000;
  assert.ok((await s.send({ log: [] }, null, '')).key, 'a new day');
});

test('a sent save through the server goes by way of a file on disk: one larger than the memory allows is taken', async () => {
  // The live site's store does not let the page in, so a 446 MB save (Hertha BSC 2011-12-11.sav, 15 November 2026) went
  // through the server, which held it in memory and took 150 MB at most.
  const tmp = mkdtempSync(join(tmpdir(), 'cm0102-stats-test-'));
  const gameDir = join(tmp, 'game'), buildDir = join(tmp, 'build');
  mkdirSync(gameDir); mkdirSync(buildDir);
  writeFileSync(join(gameDir, 'cm0102.exe'), 'MZ');
  const manifestPath = join(tmp, 'm.tsv');
  writeFileSync(manifestPath, 'x\t2\tcm0102.exe\n');
  const { readFileSync, readdirSync } = await import('node:fs');
  const store = memoryStore();
  store.head = async (k) => (store.m.has(k) ? { size: store.m.get(k).length } : null);
  store.putFile = async (k, v) => { store.m.set(k, v?.path ? readFileSync(v.path) : v); };
  const stats = createStats({ store });
  const server = createApp({ gameDir, buildDir, manifestPath, stats });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (path, body, headers = { 'content-type': 'application/json' }) => fetch(`${base}${path}`, { method: 'POST', headers: { ...headers, 'x-cm': '1' }, body });
  const spooled = () => readdirSync(tmpdir()).filter((n) => n.startsWith('cm0102-sent-')).length;
  try {
    const before = spooled();
    const sent = await (await post('/api/report/send', JSON.stringify({ log: ['x'], note: 'Unable to upload save to cloud' }))).json();
    const size = (150 << 20) + 4096;
    const link = await (await post('/api/report/save', JSON.stringify({ key: sent.key, token: sent.token, name: 'Hertha BSC 2011-12-11.sav', size, rawSize: 446 << 20 }))).json();
    assert.deepEqual(link, { direct: false }, 'no direct uploads here: through the server');
    const r = await post(`/api/report/save-body?key=${encodeURIComponent(sent.key)}&token=${sent.token}`, Buffer.alloc(size, 7), { 'content-type': 'application/gzip' });
    assert.equal(r.status, 200, await r.text());
    const saved = store.m.get(sent.key.replace(/\.json$/, '.sav.gz'));
    assert.equal(saved?.length, size);
    assert.equal(saved[size - 1], 7);
    assert.equal(spooled(), before, 'the file on disk goes once the save is in the store');
  } finally {
    server.close();
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('the browser\'s language: kept with the person, counted over the last 30 days', async () => {
  let t = Date.parse('2026-11-22T10:00:00Z');
  const s = createStats({ now: () => t });
  const id = (n) => `11111111-2222-4333-8444-5555555555${String(n).padStart(2, '0')}`;
  await s.beat({ anon: id(1), session: 'x', seconds: 1, lang: 'de' }, null);
  t -= 40 * 86400000;
  await s.beat({ anon: id(2), session: 'x', seconds: 1, lang: 'fr-FR' }, null);       // 40 days ago: not counted
  t += 40 * 86400000;
  await s.beat({ anon: id(3), session: 'x', seconds: 1, lang: 'pt-BR' }, null);
  await s.beat({ anon: id(4), session: 'x', seconds: 1, lang: 'pt-PT' }, null);
  await s.beat({ anon: id(5), session: 'x', seconds: 1 }, null);
  await s.beat({ anon: id(6), session: 'x', seconds: 1, lang: 'x'.repeat(40) }, null);
  assert.equal(s.data.people[`a:${id(6)}`].lang, 'x'.repeat(16));
  assert.equal(s.data.people[`a:${id(3)}`].lang, 'pt-BR');
  const { languages } = await s.summary();
  assert.deepEqual(languages, [{ lang: '?', people: 1 }, { lang: 'de', people: 1 }, { lang: 'pt-BR', people: 1 }, { lang: 'pt-PT', people: 1 }, { lang: 'xxxxxxxxxxxxxxxx', people: 1 }]);
});

test('Portuguese is told apart: pt-BR and pt-PT each on their own, any other pt as pt; the other languages by their first part', async () => {
  const s = createStats({ now: () => Date.parse('2026-11-22T10:00:00Z') });
  const langs = ['pt-BR', 'pt-br', 'pt_BR', 'pt-PT', 'pt-PT', 'pt', 'pt-AO', 'de-DE', 'de-AT', 'en-GB', 'fi', 'ptx-BR'];
  for (const [i, lang] of langs.entries()) await s.beat({ anon: `11111111-2222-4333-8444-5555555555${String(i).padStart(2, '0')}`, session: 'x', seconds: 1, lang }, null);
  const { languages } = await s.summary();
  assert.deepEqual(Object.fromEntries(languages.map((l) => [l.lang, l.people])), { 'pt-BR': 3, 'pt-PT': 2, pt: 2, de: 2, en: 1, fi: 1, ptx: 1 });
  assert.equal(languages.reduce((n, l) => n + l.people, 0), langs.length);
});

// docs/features/angular/moving-the-screens.md, section 5 (claude/angular-plan): how many players have an older browser.
test('browserGroups: people by browser and version, 1 or 2 never as a number, what gives no engine version not known', () => {
  const list = (o) => Object.entries(o).flatMap(([b, n]) => Array.from({ length: n }, () => b));
  const rows = browserGroups([...list({ 'Chrome 159 · Windows': 5, 'Chrome 119 · Android': 1, 'Edge 118 · Windows': 2, 'Edge 109 · Windows': 1, 'Chrome 108 · Mac': 2,
    'Firefox 119 · Linux': 3, 'Firefox 115 · Mac': 1, 'Safari 17 · iPhone': 4, 'Safari 16 · iPhone': 3, 'Safari 15 · iPhone': 1, 'Safari 14 · iPhone': 3,
    'Safari 16 · iPad': 3, 'Safari 26 · Mac': 3, 'Chrome 142 · iPhone': 4, 'other · iPad': 1, 'other · iPhone': 6, 'Opera 120 · Windows': 3 }), undefined, '']);
  const of = (name) => Object.fromEntries(rows.find((r) => r.family === name).versions.map((v) => [v.name, v.people]));
  assert.deepEqual(of('Chrome, Edge'), { '119 and later': 6, '109 to 118': 3, 'before 109': 'fewer than 3' });
  assert.deepEqual(of('Firefox'), { '119 and later': 3, '115 to 118': 'fewer than 3', 'before 115': 0 });
  assert.deepEqual(of('Safari on iPhone'), { '17 and later': 4, 16: 3, 15: 'fewer than 3', 'before 15': 3 });
  assert.deepEqual(of('Safari on iPad'), { '17 and later': 0, 16: 3, 15: 0, 'before 15': 0 });
  // An iPad's Safari asks for the desktop site and calls itself a Mac: the row says that both are in it (review C414).
  assert.deepEqual(of('Safari on Mac, and most iPads'), { '17 and later': 3, 16: 0, 15: 0, 'before 15': 0 });
  const iPad = browserOf('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Safari/605.1.15');
  assert.deepEqual(browserGroups([iPad, iPad, iPad]).find((r) => r.family.includes('most iPads')).versions.find((v) => v.name === '16'), { name: '16', people: 3 });
  assert.deepEqual(of('Not known'), { 'Chrome on iPhone and iPad': 4, 'iPhone and iPad: other browsers, apps, the Home Screen': 7, 'other browsers': 5 });
});

test('the browsers of the summary: the last 30 days, a linked browser with its account, only numbers', async () => {
  let t = Date.parse('2026-12-23T10:00:00Z');
  const s = createStats({ now: () => t }), chrome = (v) => `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${v}.0.0.0 Safari/537.36`;
  const id = (n) => `11111111-2222-4333-8444-5555555555${String(n).padStart(2, '0')}`;
  t -= 40 * 86400000;
  await s.beat({ anon: id(1), session: 'x', seconds: 1 }, null, chrome(90));          // 40 days ago: not counted
  t += 40 * 86400000;
  for (const n of [2, 3, 4, 5]) await s.beat({ anon: id(n), session: 'x', seconds: 1 }, null, chrome(109));
  s.data.people[`a:${id(5)}`].account = 'g:1';                                         // linked: counts with its account
  const { browsers } = await s.summary();
  assert.deepEqual(browsers[0], { family: 'Chrome, Edge', versions: [{ name: '119 and later', people: 0 }, { name: '109 to 118', people: 3 }, { name: 'before 109', people: 0 }] });
  assert.equal(JSON.stringify(browsers).includes(id(2)), false);
});

test('the support token: the error reports and one report to read, nothing else of the admin page', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'cm-support-'));
  const gameDir = join(tmp, 'game'), buildDir = join(tmp, 'build');
  mkdirSync(gameDir); mkdirSync(buildDir);
  writeFileSync(join(gameDir, 'cm0102.exe'), 'x');
  const manifestPath = join(tmp, 'm.tsv');
  writeFileSync(manifestPath, 'x\t2\tcm0102.exe\n');
  const stats = createStats({ store: memoryStore() });
  const { key } = await stats.report({ anon: A, message: 'The game stopped: RuntimeError', log: ['a', 'b'], engine: 'v1' }, null);
  const SUPPORT = 'support-token-of-16-chars', ADMIN = 'a-token-of-16-chars-or-more';
  const server = createApp({ gameDir, buildDir, manifestPath, stats, adminToken: ADMIN, supportToken: SUPPORT });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const as = (token, path, opts = {}) => fetch(`${base}${path}`, { ...opts, headers: { authorization: `Bearer ${token}`, ...opts.headers } });
  try {
    const list = await as(SUPPORT, '/api/admin/errors');
    assert.equal(list.status, 200);
    const { reports } = await list.json();
    assert.deepEqual(reports.map((r) => [r.key, r.message]), [[key, 'The game stopped: RuntimeError']], 'the reports, newest first');
    const one = await as(SUPPORT, `/api/admin/report?key=${encodeURIComponent(key)}`);
    assert.equal(one.status, 200);
    assert.deepEqual((await one.json()).log, ['a', 'b']);
    for (const [path, opts] of [['/api/admin/stats'], ['/api/admin/members'], ['/api/admin/early'], ['/api/admin/backgrounds'],
      ['/api/admin/cloud', { method: 'POST', body: '{}' }], ['/api/admin/errors', { method: 'POST', body: '{}' }]]) {
      assert.equal((await as(SUPPORT, path, opts)).status, 403, `${opts?.method ?? 'GET'} ${path}: not with the support token`);
    }
    assert.equal((await as('another-token-of-16-chars', '/api/admin/errors')).status, 403, 'a wrong token');
    assert.equal((await fetch(`${base}/api/admin/errors`)).status, 401, 'no token');
    assert.equal((await as(ADMIN, '/api/admin/errors')).status, 200, 'the admin token reads them too');
  } finally {
    server.close();
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('a report\'s state: open until set; fixed, no fix or no need to fix; kept in the store; in the admin page\'s summary', async () => {
  const store = memoryStore();
  const s = createStats({ store });
  const { key } = await s.report({ anon: A, message: 'The game stopped: RuntimeError', log: ['a'], engine: 'v1' }, null);
  assert.deepEqual(await s.states(), {}, 'every report is open at first');
  assert.equal((await s.setState(key, 'fixed', 'boss@example.com')).state, 'fixed');
  assert.equal((await s.setState(key, 'maybe', 'x')).error, 'a state: open, fixed, nofix, notneeded, feature or claude');
  assert.equal((await s.setState(key, 'feature', 'x')).state, 'feature', 'a report that is really a feature request');
  assert.equal((await s.setState(key, 'fixed', 'boss@example.com')).state, 'fixed');
  assert.equal((await s.setState('reports/../x.json', 'fixed', 'x')).error, 'no such report');
  await s.flush();
  const again = createStats({ store });                    // another machine, or after a restart: read from the store
  assert.equal((await again.states())[key].state, 'fixed');
  assert.equal((await again.states())[key].by, 'boss@example.com');
  await again.setState(key, 'open', 'boss@example.com');
  assert.deepEqual(await again.states(), {}, 'open again: no entry');
  await again.setState(key, 'notneeded', 'boss@example.com');
  assert.equal((await again.summary()).reports[0].state, 'notneeded', 'the summary\'s reports carry it');
  // Several at once (the Errors tab's selection): one write; a key that is no report is refused alone.
  const { key: second } = await again.report({ anon: A, message: 'Another', log: ['b'], engine: 'v1' }, null);
  const both = await again.setStates([key, second, 'reports/2026-01-01/1-nosuch.json', 'x'], 'claude', 'boss@example.com');
  assert.deepEqual(both.saved, [key, second]);
  assert.deepEqual(both.failed, [{ key: 'reports/2026-01-01/1-nosuch.json', error: 'no such report' }, { key: 'x', error: 'no such report' }]);
  assert.deepEqual(Object.values(await again.states()).map((x) => x.state), ['claude', 'claude']);
  assert.equal((await createStats({ store }).states())[second].by, 'boss@example.com', 'in the store');
  assert.match((await again.setStates([key], 'maybe', 'x')).error, /^a state:/);
  assert.match((await again.setStates([], 'fixed', 'x')).error, /1 to 100/);
  assert.match((await again.setStates(Array.from({ length: 101 }, (_, i) => `k${i}`), 'fixed', 'x')).error, /1 to 100/);
  assert.deepEqual((await again.setStates(['nope'], 'fixed', 'x')).saved, [], 'none of them a report: nothing written');
  await again.setStates([key, second], 'open', 'x');
  assert.deepEqual(await again.states(), {}, 'open again: no entries');
  await again.setState(key, 'notneeded', 'boss@example.com');
});

test('a report\'s state by route: the admin page or the token; the support token too, and still nothing else', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'cm-state-'));
  const gameDir = join(tmp, 'game'), buildDir = join(tmp, 'build');
  mkdirSync(gameDir); mkdirSync(buildDir);
  writeFileSync(join(gameDir, 'cm0102.exe'), 'x');
  const manifestPath = join(tmp, 'm.tsv');
  writeFileSync(manifestPath, 'x\t2\tcm0102.exe\n');
  const stats = createStats({ store: memoryStore() });
  const { key } = await stats.report({ anon: A, message: 'boom', log: ['a'], engine: 'v1' }, null);
  const SUPPORT = 'support-token-of-16-chars', ADMIN = 'a-token-of-16-chars-or-more';
  const server = createApp({ gameDir, buildDir, manifestPath, stats, adminToken: ADMIN, supportToken: SUPPORT });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const put = (token, body) => fetch(`${base}/api/admin/errors`, { method: 'PUT', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  try {
    assert.equal((await put(SUPPORT, { key, state: 'fixed' })).status, 200, 'the support token marks a report it fixed');
    const { reports } = await (await fetch(`${base}/api/admin/errors`, { headers: { authorization: `Bearer ${SUPPORT}` } })).json();
    assert.equal(reports[0].state, 'fixed', 'the list carries the state');
    assert.equal((await put(ADMIN, { key, state: 'nofix' })).status, 200);
    assert.equal((await put(ADMIN, { key, state: 'maybe' })).status, 400);
    assert.equal((await put(ADMIN, { key: 'reports/2026-01-01/1-zzzzzz.json', state: 'fixed' })).status, 404, 'no such report');
    // Several at once (the page's selection): { keys, state } -> { saved, failed }, by the same people.
    const many = await put(ADMIN, { keys: [key, 'reports/2026-01-01/1-zzzzzz.json'], state: 'claude' });
    assert.equal(many.status, 200);
    assert.deepEqual(await many.json(), { state: 'claude', saved: [key], failed: [{ key: 'reports/2026-01-01/1-zzzzzz.json', error: 'no such report' }] });
    assert.equal((await (await fetch(`${base}/api/admin/errors`, { headers: { authorization: `Bearer ${SUPPORT}` } })).json()).reports[0].state, 'claude');
    assert.equal((await put(SUPPORT, { keys: [key], state: 'fixed' })).status, 200, 'the support token too, as for one');
    assert.equal((await put(ADMIN, { keys: [key], state: 'maybe' })).status, 400);
    assert.equal((await put(ADMIN, { keys: Array.from({ length: 101 }, (_, i) => `k${i}`), state: 'fixed' })).status, 400, 'at most 100');
    assert.equal((await put('another-token-of-16-chars', { keys: [key], state: 'open' })).status, 403);
    const page = (headers) => fetch(`${base}/api/admin/errors`, { method: 'PUT', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify({ keys: [key], state: 'open' }) });
    assert.equal((await page({})).status, 401, 'no one');
    assert.equal((await fetch(`${base}/api/admin/errors`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: '{}' })).status, 401);
    assert.equal((await fetch(`${base}/api/admin/stats`, { headers: { authorization: `Bearer ${SUPPORT}` } })).status, 403, 'still nothing else');
  } finally {
    server.close();
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('the support token\'s small reads: the list by state and a number, a report\'s last log lines; Ask Claude', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'cm-small-'));
  const gameDir = join(tmp, 'game'), buildDir = join(tmp, 'build');
  mkdirSync(gameDir); mkdirSync(buildDir);
  writeFileSync(join(gameDir, 'cm0102.exe'), 'x');
  const manifestPath = join(tmp, 'm.tsv');
  writeFileSync(manifestPath, 'x\t2\tcm0102.exe\n');
  const stats = createStats({ store: memoryStore() });
  const log = Array.from({ length: 50 }, (_, i) => `line ${i}`);
  const keys = [];
  for (const m of ['one', 'two', 'three']) keys.push((await stats.report({ anon: A, message: m, log, engine: 'v1' }, null)).key);
  const SUPPORT = 'support-token-of-16-chars';
  const server = createApp({ gameDir, buildDir, manifestPath, stats, supportToken: SUPPORT });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const auth = { authorization: `Bearer ${SUPPORT}` };
  const get = (q) => fetch(`${base}${q}`, { headers: auth });
  try {
    const put = await fetch(`${base}/api/admin/errors`, { method: 'PUT', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify({ key: keys[0], state: 'claude' }) });
    assert.equal(put.status, 200, 'Ask Claude is a state');
    let { reports } = await (await get('/api/admin/errors?state=claude')).json();
    assert.deepEqual(reports.map((r) => r.message), ['one'], 'only the reports in that state');
    ({ reports } = await (await get('/api/admin/errors?state=open&limit=1')).json());
    assert.equal(reports.length, 1, 'no more than the limit');
    assert.equal(reports[0].message, 'three', 'the newest first');
    assert.equal((await get('/api/admin/errors?state=maybe')).status, 400);
    assert.equal((await get('/api/admin/errors?limit=0')).status, 400);
    const full = await (await get(`/api/admin/report?key=${encodeURIComponent(keys[1])}`)).json();
    assert.equal(full.log.length, 50, 'the whole log without tail');
    const tail = await (await get(`/api/admin/report?key=${encodeURIComponent(keys[1])}&tail=5`)).json();
    assert.deepEqual(tail.log, ['line 45', 'line 46', 'line 47', 'line 48', 'line 49'], 'its last lines');
    assert.equal(tail.logLines, 50, 'and how many there are');
    assert.equal((await get(`/api/admin/report?key=${encodeURIComponent(keys[1])}&tail=x`)).status, 400);
  } finally {
    server.close();
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('a report\'s state: a states file that cannot be read is not written over', async () => {
  const store = memoryStore();
  const s = createStats({ store });
  const one = (await s.report({ anon: A, message: 'one', log: ['a'], engine: 'v1' }, null)).key;
  const two = (await s.report({ anon: A, message: 'two', log: ['a'], engine: 'v1' }, null)).key;
  await s.setState(one, 'fixed', 'boss@example.com');
  const before = store.m.get('reports/states.json').toString();
  const get = store.get;
  store.get = async (k) => { if (k === 'reports/states.json') throw new Error('storage down'); return get(k); };
  const r = await s.setState(two, 'nofix', 'boss@example.com');
  assert.equal(r.status, 503, 'the change fails, to be made again');
  assert.equal(store.m.get('reports/states.json').toString(), before, 'the file stays as it was');
  store.get = get;
  assert.equal((await s.setState(two, 'nofix', 'boss@example.com')).state, 'nofix', 'and works again once storage reads');
  assert.equal(JSON.parse(store.m.get('reports/states.json'))[one].state, 'fixed', 'the earlier state kept');
});

test('a report\'s state goes with its report after 90 days', async () => {
  const store = memoryStore();
  let t = Date.parse('2026-01-01T12:00:00Z');
  const s = createStats({ store, now: () => t });
  const old = (await s.report({ anon: A, message: 'old', log: ['a'], engine: 'v1' }, null)).key;
  await s.setState(old, 'fixed', 'boss@example.com');
  t += 60 * 86400000;
  const recent = (await s.report({ anon: A, message: 'recent', log: ['a'], engine: 'v1' }, null)).key;
  await s.setState(recent, 'nofix', 'boss@example.com');
  t += 31 * 86400000;
  await s.flush();
  assert.equal(store.m.has(old), false, 'the old report file went');
  const left = JSON.parse(store.m.get('reports/states.json'));
  assert.equal(left[old], undefined, 'its state, who set it and when, too');
  assert.equal(left[recent].state, 'nofix', 'a newer report keeps its state');
});

test('an automatic report keeps no name of a save or a data set, even from a page of before (redact.js)', async () => {
  const store = memoryStore();
  const s = createStats({ store, now: () => Date.parse('2026-12-08T10:00:00Z') });
  const { key } = await s.report({ anon: A, message: 'The game stopped: /user/Leeds 2003.sav', engine: 'v1',
    log: ['page: the vault: Leeds 2003.sav (77 MB)', 'page: the vault: Databases/My squads: 20 files (20 MB)', 'recomp: progress: x'] }, null);
  const r = await s.reportFile(key);
  assert.deepEqual(r.log, ['page: the vault: [a save] (77 MB)', 'page: the vault: Databases/[a data set]: 20 files (20 MB)', 'recomp: progress: x']);
  assert.equal(r.message, 'The game stopped: /user/[a save]');
  assert.ok(!JSON.stringify((await s.summary()).reports).includes('Leeds'), 'nor the list');
});

test('the counts of a version (the first hours after a deploy): its visits, those that reached the game, its reports and sudden stops, beside the 7 days before', async () => {
  let t = Date.parse('2027-01-04T10:00:00Z');
  const OLD = { release: '0123456789ab', game: '0.8.1', engines: { jspi: 'mold1', asyncify: 'mold2' } }, NEW = { release: 'ba9876543210', game: '0.8.1', engines: { jspi: 'mnew1', asyncify: 'mnew2' } };
  const store = memoryStore(), log = () => {};
  const id = (n) => `${String(n).padStart(8, '0')}-2222-4333-8444-555555555555`;
  const visit = (s, n, engine, more = {}) => s.beat({ anon: id(n), session: `s${n}-${t}`, seconds: 60, engine, ...more }, null);
  const old = createStats({ store, log, now: () => t, version: OLD });
  await old.noteVersion();
  for (let n = 1; n <= 4; n++) await visit(old, n, 'jspi mold1', { game: true });
  await old.report({ anon: id(1), message: 'The game stopped: x', engine: 'jspi mold1', where: 'fail' }, null);
  await old.flush();
  t += 86400e3;                                                      // the next day the new version goes live
  const s = createStats({ store, log, now: () => t, version: NEW });
  await s.noteVersion();
  await visit(s, 1, 'jspi mold1', { game: true });                    // a tab still open from before
  await visit(s, 2, 'jspi mnew1');
  await s.beat({ anon: id(2), session: `s2-${t}`, seconds: 60, engine: 'jspi mnew1', game: true }, null);
  await s.beat({ anon: id(2), session: `s2-${t}`, seconds: 60, engine: 'jspi mnew1', game: true }, null);       // once a visit
  await visit(s, 3, 'asyncify mnew2');                                // did not reach the game
  await s.beat({ anon: id(4), session: 'x', seconds: 60, engine: 'something else' }, null);                       // no engine of ours
  await s.report({ anon: id(3), message: 'The engine did not load', engine: 'asyncify mnew2', where: 'fail' }, null);
  await s.report({ anon: id(2), message: 'sudden stop: the last visit stopped while in the game', engine: 'jspi mnew1', where: 'sudden stop' }, null);
  const { byVersion } = await s.summary();
  assert.deepEqual(byVersion.versions.map(({ live, ...v }) => v), [
    { release: NEW.release, game: '0.8.1', visits: 2, games: 1, reports: 2, stops: 1, people: 2 },
    { release: OLD.release, game: '0.8.1', visits: 5, games: 5, reports: 1, stops: 0, people: 1 }]);
  assert.deepEqual(byVersion.before, { days: 1, visits: 4, reports: 1 }, 'the days before the newest version went live, of every version');
  // Stored in between: the next visit of the same player is counted as well.
  await s.flush(); t += 600e3;
  await visit(s, 2, 'jspi mnew1', { game: true }); await s.flush();
  t += 600e3; await visit(s, 2, 'jspi mnew1'); await s.flush();
  await s.beat({ anon: id(2), session: `s2-${t}`, seconds: 60, engine: 'jspi mnew1', game: true }, null);
  assert.deepEqual([(await s.summary()).byVersion.versions[0]].map((v) => [v.visits, v.games]), [[4, 3]]);
  // A report that a player sent counts too, as it does in the days before (review C514).
  const had = (await s.summary()).byVersion.versions[0].reports;
  await s.send({ anon: id(2), message: 'The game stopped: y', engine: 'jspi mnew1', where: 'the error box', log: [] }, null, '');
  assert.equal((await s.summary()).byVersion.versions[0].reports, had + 1, 'a sent report is counted with its version');
  // Many versions on the preview in between: the live one before keeps its line (review C516).
  for (let n = 0; n < 25; n++) { t += 60e3; await createStats({ store, log, now: () => t, version: { release: `c${String(n).padStart(11, '0')}`, engines: { jspi: `mpre${n}` } }, tag: { channel: 'preview' } }).noteVersion(); }
  t += 3600e3;
  assert.deepEqual((await createStats({ store, log, now: () => t, version: NEW }).summary()).byVersion.versions.map((v) => v.release), [NEW.release, OLD.release]);
  // The preview's players are not the main site's.
  const p = createStats({ store: memoryStore(), log, now: () => t, version: NEW, tag: { channel: 'preview' } });
  await visit(p, 5, 'jspi mnew1', { game: true });
  assert.equal(p.data.days['2027-01-05'].by, undefined);
  // Two machines: both counts stay.
  const base = { people: {}, days: { d: { by: { 'jspi m1': { visits: 1 } } } } }, side = (n) => ({ people: {}, today: { day: 'd', ids: [] }, days: { d: { by: { 'jspi m1': { visits: 1 + n, reports: n }, [`jspi x${n}`]: { visits: n } } } } });
  assert.deepEqual(mergeStats(base, side(2), side(3)).days.d.by, { 'jspi m1': { visits: 6, reports: 5 }, 'jspi x3': { visits: 3 }, 'jspi x2': { visits: 2 } });
});
