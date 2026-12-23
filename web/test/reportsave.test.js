// The save of an error report for the support token (server.mjs, /api/admin/report-save; web/README.md, "Support
// token"): only the report's own account, only the cloud save it saved last at or before the report, nothing else.
// Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { sealer } from '../auth.mjs';
import { createCloud } from '../cloud.mjs';
import { createS3 } from '../s3.mjs';
import { createApp } from '../server.mjs';
import { createStats, reportInLog } from '../stats.mjs';
import { fakeGoogle, fakeS3 } from './fakes.mjs';

const memoryStore = () => { const m = new Map(); return { m, get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); } }; };
const SUPPORT = 'support-token-of-16-chars', ADMIN = 'a-token-of-16-chars-or-more', SECRET = 'x'.repeat(40);
const ANON = '11111111-2222-4333-8444-555555555555';
const PLAYER = '1000001', OTHER = '2000002';
const b64u = (s) => Buffer.from(s).toString('base64url');

test('the support token gets the save of a report, and nothing of any other account', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'cm-report-save-'));
  const gameDir = join(tmp, 'game'), buildDir = join(tmp, 'build');
  mkdirSync(gameDir); mkdirSync(buildDir);
  writeFileSync(join(gameDir, 'cm0102.exe'), 'x');
  const manifestPath = join(tmp, 'm.tsv');
  writeFileSync(manifestPath, 'x\t2\tcm0102.exe\n');
  const s3fake = await fakeS3({ pageSize: 2 }), google = await fakeGoogle();
  const s3 = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  const logs = [];
  const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: SECRET, google: google.google, log: () => {} });
  let t = Date.parse('2026-12-07T01:00:00Z');
  const stats = createStats({ store: memoryStore(), now: () => t });
  const save = async (sub, name, saved, text) => s3.put(`saves/${sub}/${b64u(name)}.gz`, gzipSync(Buffer.from(text)),
    { type: 'application/gzip', metadata: { 'raw-size': String(text.length), saved: String(saved) } });
  // The player's saves: one before the report, one older, one changed after it; another account's save is newer still.
  await save(PLAYER, 'Leeds 2002-11-01.sav', t - 3600e3, 'the game in play');
  await save(PLAYER, 'Old.sav', t - 86400e3, 'an older game');
  await save(PLAYER, 'Later.sav', t + 3600e3, 'saved after the report');
  await save(OTHER, 'Theirs.sav', t - 60e3, 'another player\'s game');
  const { key } = await stats.report({ message: 'memory access out of bounds', log: ['a'], engine: 'v1' }, { sub: PLAYER }, '', { account: true });
  t += 60e3;
  const { key: anonKey } = await stats.report({ anon: ANON, message: 'boom', log: ['a'], engine: 'v1' }, null);
  t += 60e3;
  const { key: earlyKey } = await stats.report({ message: 'boom', log: ['a'], engine: 'v1' }, { sub: OTHER }, '', { account: true });
  const server = createApp({ gameDir, buildDir, manifestPath, stats, cloud, adminToken: ADMIN, supportToken: SUPPORT, log: (s) => logs.push(s) });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const get = (k, headers = { authorization: `Bearer ${SUPPORT}` }) => fetch(`${base}/api/admin/report-save?key=${encodeURIComponent(k)}`, { headers });
  try {
    const r = await get(key);
    assert.equal(r.status, 200, 'the support token gets the save of the report');
    assert.equal(decodeURIComponent(r.headers.get('x-save-name')), 'Leeds 2002-11-01.sav', 'the save saved last before the report');
    assert.equal(Number(r.headers.get('x-saved')), Date.parse('2026-12-07T00:00:00Z'), 'with its time');
    assert.equal(gunzipSync(Buffer.from(await r.arrayBuffer())).toString(), 'the game in play');
    assert.ok(logs.some((l) => l.includes(reportInLog(key)) && l.includes('Leeds 2002-11-01.sav')), 'each use is logged: the report and the file');
    assert.ok(!logs.some((l) => l.includes('@')), 'with no email');

    assert.equal((await get(key, { authorization: `Bearer ${ADMIN}` })).status, 200, 'the admin token too');
    assert.equal((await get(anonKey)).status, 404, 'a report without an account has no save');
    assert.equal((await get(earlyKey)).status, 200, 'another report gets its own account\'s save');
    assert.equal(decodeURIComponent((await get(earlyKey)).headers.get('x-save-name')), 'Theirs.sav');

    // Tampering: other keys, paths and parameters reach nothing.
    for (const k of ['reports/2026-12-07/1-zzzzzz.json', `../saves/${OTHER}/${b64u('Theirs.sav')}.gz`, `saves/${OTHER}/${b64u('Theirs.sav')}.gz`,
      `${key}/../x.json`, `${key}?sub=${OTHER}`, 'reports/states.json', ''])
      assert.equal((await get(k)).status, 404, `no save for the key ${k}`);
    const extra = await fetch(`${base}/api/admin/report-save?key=${encodeURIComponent(anonKey)}&sub=${PLAYER}&name=Old.sav`, { headers: { authorization: `Bearer ${SUPPORT}` } });
    assert.equal(extra.status, 404, 'no parameter but the key counts');
    assert.equal((await fetch(`${base}/api/admin/report-save?key=${encodeURIComponent(key)}`, { method: 'POST', headers: { authorization: `Bearer ${SUPPORT}` } })).status, 405, 'GET only');

    // A report whose account saved nothing before it: 404.
    t = Date.parse('2026-12-06T00:00:00Z');
    const { key: before } = await stats.report({ message: 'boom', log: ['a'], engine: 'v1' }, { sub: PLAYER }, '', { account: true });
    assert.equal((await get(before)).status, 404, 'no save from before the report');

    // No token, another bearer, a player's own session: refused.
    assert.equal((await get(key, {})).status, 401, 'no token');
    assert.equal((await get(key, { authorization: 'Bearer not-the-token-of-16-chars' })).status, 403, 'another bearer');
    const cookie = `cm_session=${sealer(SECRET).seal('s', { sub: PLAYER, email: 'player@example.com', name: 'A Player' }, 3600)}`;
    // A session of the player (signed out here, as its account has no record: 401; signed in, 'not an admin': 403).
    assert.ok([401, 403].includes((await get(key, { cookie })).status), 'the player\'s own session is refused');
  } finally {
    server.close(); s3fake.close(); google.close();
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('a report that names the save in play: that save of the report\'s account, else the newest before it', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'cm-report-play-'));
  const gameDir = join(tmp, 'game'), buildDir = join(tmp, 'build');
  mkdirSync(gameDir); mkdirSync(buildDir);
  writeFileSync(join(gameDir, 'cm0102.exe'), 'x');
  const manifestPath = join(tmp, 'm.tsv');
  writeFileSync(manifestPath, 'x\t2\tcm0102.exe\n');
  const s3fake = await fakeS3({ pageSize: 2 }), google = await fakeGoogle();
  const s3 = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: SECRET, google: google.google, log: () => {} });
  const t = Date.parse('2026-12-07T01:00:00Z');
  const store = memoryStore();
  const stats = createStats({ store, now: () => t });
  const save = async (sub, name, saved, text) => s3.put(`saves/${sub}/${b64u(name)}.gz`, gzipSync(Buffer.from(text)),
    { type: 'application/gzip', metadata: { 'raw-size': String(text.length), saved: String(saved) } });
  await save(PLAYER, 'Leeds.sav', t - 86400e3, 'the game in play');          // older than the newest: chosen by name
  await save(PLAYER, 'Newest.sav', t - 60e3, 'the newest before the report');
  await save(OTHER, 'Theirs.sav', t - 60e3, 'another player\'s game');
  const make = async (play) => (await stats.report({ message: 'boom', log: ['a'], engine: 'v1', play }, { sub: PLAYER }, '', { account: true })).key;
  const server = createApp({ gameDir, buildDir, manifestPath, stats, cloud, supportToken: SUPPORT, log: () => {} });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const get = (k) => fetch(`${base}/api/admin/report-save?key=${encodeURIComponent(k)}`, { headers: { authorization: `Bearer ${SUPPORT}` } });
  try {
    const named = await make('Leeds.sav');
    assert.equal(JSON.parse(store.m.get(named).toString()).play, 'Leeds.sav', 'the report keeps the name');
    let r = await get(named);
    assert.equal(r.status, 200);
    assert.equal(decodeURIComponent(r.headers.get('x-save-name')), 'Leeds.sav', 'the save the report names');
    assert.equal(r.headers.get('x-save-chosen'), 'named');
    assert.equal(gunzipSync(Buffer.from(await r.arrayBuffer())).toString(), 'the game in play');

    // A report the player sent (Send to the developer): the player chose what goes with it (its own saveUrl), so this
    // route serves nothing for it, whatever the account keeps (code review C39).
    const sent = (await stats.send({ message: 'boom', log: ['a'], engine: 'v1', play: 'Leeds.sav' }, { sub: PLAYER })).key;
    assert.equal(JSON.parse(store.m.get(sent).toString()).id, `g:${PLAYER}`, 'a sent report of the account');
    const sentAnswer = await get(sent);
    assert.equal(sentAnswer.status, 404, 'a sent report: 404, though the account has saves');
    await sentAnswer.arrayBuffer();

    // A guest's report keeps no save name (code review C40): the route could never use it.
    const guest = (await stats.report({ anon: ANON, message: 'boom', log: ['a'], engine: 'v1', play: 'John Smith Leeds.sav' }, null)).key;
    assert.ok(!('play' in JSON.parse(store.m.get(guest).toString())), 'no save name in a guest\'s report');

    r = await get(await make('Gone.sav'));
    assert.equal(decodeURIComponent(r.headers.get('x-save-name')), 'Newest.sav', 'the named save is gone: the newest before');
    assert.equal(r.headers.get('x-save-chosen'), 'before');
    await r.arrayBuffer();

    // Crafted names: the report keeps none of them, and the route never reaches the other account.
    for (const play of ['Theirs.sav', `../${OTHER}/${b64u('Theirs.sav')}`, `../../saves/${OTHER}/Theirs.sav`, `${OTHER}/Theirs.sav`, 'a\\..\\Theirs.sav', 'x'.repeat(200) + '.sav', 7]) {
      const k = await make(play);
      const kept = JSON.parse(store.m.get(k).toString()).play;
      assert.ok(kept === undefined || kept === 'Theirs.sav', `${String(play).slice(0, 40)}: only a plain save name is kept`);
      r = await get(k);
      const body = gunzipSync(Buffer.from(await r.arrayBuffer())).toString();
      assert.notEqual(body, 'another player\'s game', `${String(play).slice(0, 40)}: never the other account's save`);
      assert.equal(decodeURIComponent(r.headers.get('x-save-name')), 'Newest.sav', 'the newest of the report\'s own account');
    }
  } finally {
    server.close(); s3fake.close(); google.close();
    rmSync(tmp, { recursive: true, force: true });
  }
});
