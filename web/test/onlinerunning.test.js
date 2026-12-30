// How many games a restart of online play's relay would end: the relay's GET /v1/running (online.mjs), the site's
// admin route GET /api/admin/online-running (server.mjs, onlinepass.mjs askRunning), and the deploy guard that reads it
// (web/deploy/online/deploy.sh: refuses, waits or forces). Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
import { createOnline } from '../online.mjs';
import { askRunning, runningToken, signPass } from '../onlinepass.mjs';
import { createApp } from '../server.mjs';
import { fakeS3 } from './fakes.mjs';

const SECRET = 'a-test-secret-of-some-length';
const SITE = 'https://cm0102.app';
const ADMIN = 'an-admin-token-of-16-chars';
const freePort = () => new Promise((ok) => { const s = http.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });
const until = async (f) => { for (let i = 0; i < 200 && !f(); i++) await new Promise((r) => setTimeout(r, 10)); assert.ok(f()); };

async function relay() {
  const online = createOnline({ secret: SECRET, origins: [SITE], trustProxy: false, log: () => {} });
  await new Promise((r) => online.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${online.server.address().port}`;
  const call = async (method, path, body, headers = {}) => {
    const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: res.status, body: await res.json().catch(() => null) };
  };
  const ws = (path, headers) => new Promise((resolve, reject) => {
    const w = new WebSocket(base.replace('http', 'ws') + path, { headers });
    w.once('open', () => resolve(w));
    w.once('unexpected-response', (_q, r) => reject(new Error(`refused ${r.statusCode}`)));
  });
  const running = async () => (await call('GET', '/v1/running', undefined, { Authorization: `Bearer ${runningToken(SECRET)}` })).body;
  return { online, base, call, ws, running, stop: () => online.close() };
}
const game = { gameId: 'save-0001-abc', name: 'Sunday League', hostName: 'Matt', version: '0.8.1', database: '3.9.68',
  season: 2001, day: '2001-07-14', humanClubs: ['Arsenal'], freeSeats: 15, managersOnline: 1 };

test('the relay\'s count: none, a host alone, a game with a joiner, after the host leaves; counts only', async () => {
  const s = await relay();
  try {
    assert.deepEqual(await s.running(), { running: 0, games: 0, hosts: 0, managers: 0 }, 'no games');
    const { code, hostToken } = (await s.call('POST', '/v1/games', { ...game, hostPass: signPass(SECRET, 'g1', Date.now()) })).body;
    assert.deepEqual(await s.running(), { running: 0, games: 1, hosts: 0, managers: 0 }, 'registered, the host not connected');
    const host = await s.ws(`/v1/games/${code}/relay?role=host&token=${hostToken}`, { Origin: SITE });
    assert.deepEqual(await s.running(), { running: 0, games: 1, hosts: 1, managers: 0 }, 'a host alone: a restart cuts nobody off');
    const { ticket } = (await s.call('POST', `/v1/games/${code}/join`, { version: '0.8.1', name: 'Sam' })).body;
    const m = await s.ws(`/v1/games/${code}/relay?role=manager&ticket=${ticket}`);
    await until(() => s.online.counts().games === 1);
    assert.deepEqual(await s.running(), { running: 1, games: 1, hosts: 1, managers: 1 }, 'a game with a joiner');
    const gone = new Promise((r) => m.once('close', r));
    host.close(1000);                                   // the host stops hosting: the game ends
    await gone;
    await until(() => s.online.counts().games === 0);
    assert.deepEqual(await s.running(), { running: 0, games: 0, hosts: 0, managers: 0 }, 'after the host leaves');
  } finally { s.stop(); }
});

test('the relay\'s count is refused without the key made from the secret, and to other methods', async () => {
  const s = await relay();
  try {
    assert.equal((await s.call('GET', '/v1/running')).status, 403, 'no key');
    assert.equal((await s.call('GET', '/v1/running', undefined, { Authorization: 'Bearer wrong' })).status, 403, 'a wrong key');
    assert.equal((await s.call('GET', '/v1/running', undefined, { Authorization: `Bearer ${SECRET}` })).status, 403, 'the secret itself is not the key');
    assert.equal((await s.call('GET', '/v1/running', undefined, { Authorization: `Bearer ${runningToken('another-secret-of-some-length')}` })).status, 403);
    assert.equal((await s.call('POST', '/v1/running', {}, { Authorization: `Bearer ${runningToken(SECRET)}` })).status, 405);
  } finally { s.stop(); }
});

test('the site\'s admin route asks the relay: the admin token only, counts only', async () => {
  const s = await relay();
  const tmp = mkdtempSync(join(tmpdir(), 'cm0102-running-test-'));
  mkdirSync(join(tmp, 'game')); mkdirSync(join(tmp, 'build'));
  writeFileSync(join(tmp, 'game', 'cm0102.exe'), 'MZ');
  writeFileSync(join(tmp, 'm.tsv'), 'x\t2\tcm0102.exe\n');
  const { createStats } = await import('../stats.mjs');
  let moves = null;
  const site = createApp({ cloud: { storeMoves: () => moves, userOf: () => null }, gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'm.tsv'), stats: createStats(),
    adminToken: ADMIN, supportToken: 'a-support-token-of-16-chars', onlineRunning: () => askRunning({ secret: SECRET, onlineUrl: s.base }) });
  await new Promise((r) => site.listen(0, '127.0.0.1', r));
  const at = `http://127.0.0.1:${site.address().port}/api/admin/online-running`;
  try {
    const ok = await fetch(at, { headers: { Authorization: `Bearer ${ADMIN}` } });
    assert.equal(ok.status, 200);
    assert.deepEqual(await ok.json(), { running: 0, games: 0, hosts: 0, managers: 0 });
    assert.equal((await fetch(at)).status, 401, 'signed out');
    const sup = { Authorization: 'Bearer a-support-token-of-16-chars' };
    const viaSupport = await fetch(at, { headers: sup });
    assert.equal(viaSupport.status, 200, 'the support token reads the count');
    assert.deepEqual(await viaSupport.json(), { running: 0, games: 0, hosts: 0, managers: 0 });
    moves = 'sent yes, moved NO, copied yes';
    assert.deepEqual(await (await fetch(at, { headers: sup })).json(), { running: 0, games: 0, hosts: 0, managers: 0, store: moves }, 'what the store does with a move, beside the count');
    moves = null;
    assert.equal((await fetch(at, { method: 'POST', headers: sup })).status, 403, 'not a non-GET');
    assert.equal((await fetch(at.replace('online-running', 'backups'), { headers: sup })).status, 403, 'not another admin route');
    assert.equal((await fetch(at.replace('online-running', 'draw'), { method: 'POST', headers: sup })).status, 403, 'not a POST elsewhere');
    // A relay with another secret, or none answering: the site says so, the guard reads no count.
    assert.equal((await askRunning({ secret: 'another-secret-of-some-length', onlineUrl: s.base })).status, 502);
    assert.equal((await askRunning({ secret: SECRET, onlineUrl: 'http://127.0.0.1:9' })).status, 502);
    assert.equal((await askRunning({ secret: SECRET, onlineUrl: null })).status, 404);
  } finally { site.close(); s.stop(); rmSync(tmp, { recursive: true, force: true }); }
});

// --- The deploy guard, with a stand-in count and a stand-in fly ---
const SCRIPT = fileURLToPath(new URL('../deploy/online/deploy.sh', import.meta.url));
async function guard(answers, args, env = {}, risesDuringStage = false) {
  const tmp = mkdtempSync(join(tmpdir(), 'cm0102-guard-test-'));
  const log = join(tmp, 'fly.log');
  writeFileSync(join(tmp, 'fly.sh'), `#!/bin/sh\necho "$@" >> "${log}"\n`);
  chmodSync(join(tmp, 'fly.sh'), 0o755);
  const staged = join(tmp, 'staged');
  writeFileSync(join(tmp, 'stage.sh'), `#!/bin/sh\ntouch "${staged}"\n`);
  chmodSync(join(tmp, 'stage.sh'), 0o755);
  let asked = 0;
  const srv = http.createServer((req, res) => {
    // risesDuringStage: no game runs until staging has happened, then one does (a game starts while npm ci runs).
    const a = risesDuringStage ? (existsSync(staged) ? 1 : 0) : answers[Math.min(asked, answers.length - 1)];
    asked++;
    res.writeHead(a === null ? 500 : 200, { 'Content-Type': 'application/json' });
    res.end(a === null ? '{"error":"x"}' : JSON.stringify({ running: a, games: a, hosts: a, managers: a }));
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  try {
    const r = await new Promise((resolve) => execFile('bash', [SCRIPT, ...args], { env: { ...process.env, CM_ADMIN_TOKEN: '',
      CM_RUNNING_URL: `http://127.0.0.1:${srv.address().port}/api/admin/online-running`, CM_FLY: join(tmp, 'fly.sh'), CM_STAGE: risesDuringStage ? join(tmp, 'stage.sh') : 'true',
      CM_STAGE_DIR: tmp, CM_WAIT_SECONDS: '0', ...env } }, (err, stdout, stderr) => resolve({ code: err ? err.code : 0, out: stdout + stderr })));
    return { ...r, asked, fly: existsSync(log) ? readFileSync(log, 'utf8').trim() : '' };
  } finally { srv.close(); rmSync(tmp, { recursive: true, force: true }); }
}

test('the guard: no game running, it deploys; games running, it refuses and says how many', async () => {
  const none = await guard([0], ['deploy', '--local-only']);
  assert.deepEqual([none.code, none.fly], [0, 'deploy -a cm0102-online --local-only'], none.out);
  const two = await guard([2], ['deploy']);
  assert.equal(two.code, 1);
  assert.equal(two.fly, '', 'nothing deployed');
  assert.match(two.out, /2 game\(s\) running on cm0102-online/);
  const unknown = await guard([null], ['deploy']);
  assert.deepEqual([unknown.code, unknown.fly], [1, ''], 'a count it cannot read stops it');
  assert.match(unknown.out, /cannot read how many games run/);
});

test('the guard: --wait asks until none runs; its timeout stops it; --force goes on', async () => {
  const waited = await guard([2, 1, 0], ['--wait', 'deploy']);
  assert.deepEqual([waited.code, waited.asked, waited.fly], [0, 3, 'deploy -a cm0102-online'], waited.out);
  const late = await guard([1], ['--wait', '--timeout', '0', 'deploy'], { CM_WAIT_SECONDS: '1' });
  assert.deepEqual([late.code, late.fly], [2, ''], late.out);
  assert.match(late.out, /still running/);
  const forced = await guard([3], ['--force', 'deploy']);
  assert.deepEqual([forced.code, forced.fly], [0, 'deploy -a cm0102-online'], forced.out);
  assert.match(forced.out, /--force: going on, 3 running game\(s\)/);
});

test('the guard: a game that starts while staging runs is caught, because the count is read after staging', async () => {
  const r = await guard([0], ['deploy'], {}, true);
  assert.equal(r.fly, '', 'fly deploy not called');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /1 game\(s\) running on cm0102-online/);
  const waited = await guard([0], ['--wait', '--timeout', '0', 'deploy'], { CM_WAIT_SECONDS: '1' }, true);
  assert.deepEqual([waited.code, waited.fly], [2, ''], waited.out);
});

test('the guard: fly secrets set restarts the machine too, so it is guarded the same way', async () => {
  const ok = await guard([0], ['secrets', 'set', 'CM_ONLINE_PC_ARM_SECONDS=300']);
  assert.deepEqual([ok.code, ok.fly], [0, 'secrets set CM_ONLINE_PC_ARM_SECONDS=300 -a cm0102-online'], ok.out);
  const busy = await guard([1], ['secrets', 'set', 'CM_ONLINE_PC_ARM_SECONDS=300']);
  assert.deepEqual([busy.code, busy.fly], [1, '']);
  assert.equal((await guard([0], ['secrets', 'set'])).code, 64, 'nothing to set');
  assert.equal((await guard([0], ['restart'])).code, 64, 'only deploy and secrets set');
});

test('the real server tries the store\'s move at its start, with no upload: the answers are in the log and in the admin route, and the small files are gone', async () => {
  const f = await fakeS3({ refusesOver: 'copied' }), dir = mkdtempSync(join(tmpdir(), 'cm-move-')), port = await freePort();
  writeFileSync(join(dir, 'cm0102.exe'), 'x');
  const p = spawn(process.execPath, ['server.mjs'], { cwd: fileURLToPath(new URL('..', import.meta.url)), stdio: ['ignore', 'pipe', 'pipe'],
    env: { PATH: process.env.PATH, PORT: String(port), CM_GAME_DIR: dir, CM_WEB_SKIP_VERIFY: '1', BUCKET_NAME: f.bucket, AWS_ENDPOINT_URL_S3: f.endpoint, CM_ADMIN_TOKEN: ADMIN,
      AWS_ACCESS_KEY_ID: 'tid_test', AWS_SECRET_ACCESS_KEY: 'tsec_test', CM_S3_PATH_STYLE: '1', GOOGLE_CLIENT_ID: 'x', GOOGLE_CLIENT_SECRET: 'x', CM_SESSION_SECRET: 'a made up secret, long enough for a test' } });
  let out = '';
  for (const o of [p.stdout, p.stderr]) o.on('data', (d) => { out += d; });
  try {
    for (let i = 0; i < 100 && !out.includes("(the bucket's location"); i++) await new Promise((ok) => setTimeout(ok, 100));
    assert.match(out, /over a file that was moved there: yes; over a file that was copied there: NO/, out.slice(-800));
    const r = await fetch(`http://127.0.0.1:${port}/api/admin/online-running`, { headers: { Authorization: `Bearer ${ADMIN}` } });
    assert.deepEqual([r.status, (await r.json()).store], [404, 'sent yes, moved yes, copied NO'], 'without online play too');
    assert.deepEqual([...f.objects.keys()].filter((k) => k.startsWith('meta/probe-rename')), []);
  } finally { p.kill('SIGKILL'); f.close(); rmSync(dir, { recursive: true, force: true }); }
});
