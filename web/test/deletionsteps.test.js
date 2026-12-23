// An account's deletion on the preview, which makes no draw and no Christmas module but shares the store with the main
// site; and what a server does at its start with a cleanup another one left (server.mjs deletionSteps, forgetLeftovers).
// Made-up accounts only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deletionSteps, finishPending, forgetAccount, forgetLeftovers } from '../server.mjs';
import { recordKey } from '../christmas.mjs';
import { createS3 } from '../s3.mjs';
import { fakeS3 } from './fakes.mjs';

const ENTRY = 'draw/entries/7.json', XMAS = recordKey('7'), NOTE = 'forget/7.json';
const quiet = { log: () => {}, waits: [], exists: async () => false };
function memStore(objects = {}) {
  const m = new Map(Object.entries(objects).map(([k, v]) => [k, Buffer.from(JSON.stringify(v))]));
  return { m, async put(k, b) { m.set(k, Buffer.from(b)); }, async getBuffer(k) { await null; return m.get(k) ?? null; },
    async delete(k) { await null; m.delete(k); }, async list(p) { return [...m.keys()].filter((k) => k.startsWith(p)).map((key) => ({ key })); } };
}
const data = () => ({ [ENTRY]: { sub: '7', email: 'made.up@example.com' }, [XMAS]: { sub: '7' }, 'draw/entries/8.json': { sub: '8' } });
const steps = (s3) => deletionSteps({ s3 });                                  // the preview's: no draw, no christmas
const stepsOf = (s3) => JSON.parse(s3.m.get(NOTE)).steps;
const noteOf = (list, gen = 'g') => ({ [NOTE]: { steps: list, gen, at: '2026-12-22T10:00:00.000Z' } });

test('Delete Account without the draw and Christmas modules: the entry and the record go all the same, nobody else\'s', async () => {
  const s3 = memStore(data());
  const { failed } = await forgetAccount('7', steps(s3), { ...quiet, s3 });
  assert.deepEqual([failed, [...s3.m.keys()]], [[], ['draw/entries/8.json']]);
});

test('every step at once on a server without the modules: the careers, the draw entry, the Christmas record and the preview access', async () => {
  const calls = [], cloud = Object.fromEntries(['eraseBackups', 'eraseDeleted', 'eraseCareers', 'eraseTester'].map((n) => [n, async (sub) => { calls.push(`${n} ${sub}`); }]));
  const s3 = memStore({ ...data(), ...noteOf(['draw', 'christmas', 'backups', 'deletions', 'careers', 'tester']) });
  await forgetLeftovers(s3, deletionSteps({ s3, cloud }), quiet);
  assert.deepEqual([calls.sort(), [...s3.m.keys()]], [['eraseBackups 7', 'eraseCareers 7', 'eraseDeleted 7', 'eraseTester 7'], ['draw/entries/8.json']]);
});

test('with the modules there, their own forget runs', async () => {
  const calls = [], m = (n) => ({ forget: async (sub) => { calls.push(`${n} ${sub}`); } });
  await forgetAccount('7', deletionSteps({ s3: memStore(), draw: m('draw'), christmas: m('christmas') }), quiet);
  assert.deepEqual(calls.sort(), ['christmas 7', 'draw 7']);
});

test('a cleanup the main site left: a server without the modules finishes it whole, and the note goes', async () => {
  const s3 = memStore({ ...data(), ...noteOf(['draw', 'christmas']) });
  await forgetLeftovers(s3, steps(s3), quiet);
  assert.deepEqual([...s3.m.keys()], ['draw/entries/8.json']);
});

test('a step this server does not know (a newer server\'s) stays in the note, and the note is not written again at each start', async () => {
  const s3 = memStore({ ...data(), ...noteOf(['draw', 'later']) });
  const done = await forgetLeftovers(s3, steps(s3), quiet);
  await Promise.all(done.map((d) => d.retried));
  assert.deepEqual([stepsOf(s3), JSON.parse(s3.m.get(NOTE)).gen, s3.m.has(ENTRY), s3.m.has(XMAS)], [['later'], 'g', false, true]);
  const was = s3.m.get(NOTE);
  await forgetLeftovers(s3, steps(s3), quiet);
  assert.equal(s3.m.get(NOTE), was);
  let ran = 0;
  await forgetLeftovers(s3, { ...steps(s3), later: async () => { ran++; } }, quiet);
  assert.deepEqual([ran, s3.m.has(NOTE)], [1, false], 'the server that knows it finishes it');
});

test('a step that fails beside one not known: both stay, also after a later try', async () => {
  const s3 = memStore({ ...data(), ...noteOf(['draw', 'christmas', 'later']) });
  let tries = 0;
  const mine = { ...steps(s3), christmas: async () => { if (tries++ < 1) throw new Error('store down'); }, draw: async () => { throw new Error('store down'); } };
  const [r] = await forgetLeftovers(s3, mine, { ...quiet, waits: [0] });
  assert.deepEqual(stepsOf(s3), ['draw', 'christmas', 'later']);
  await r.retried;
  assert.deepEqual(stepsOf(s3), ['draw', 'later']);
});

test('a new sign-in while a step this server does not know is left: refused, and the note stays with it', async () => {
  const s3 = memStore({ ...data(), ...noteOf(['draw', 'later']) });
  await assert.rejects(finishPending('7', steps(s3), { s3, log: () => {} }), /later/);
  assert.deepEqual([stepsOf(s3), s3.m.has(ENTRY)], [['later'], false]);
});

test('both servers start at the same moment: all is erased and no note is left; one that fails its step leaves nothing out', async () => {
  const P = await import('../server.mjs?machine=preview'), M = await import('../server.mjs?machine=main');
  for (const [failsOn, late] of [[null, 0], ['P', 0], ['M', 0], ['P', 5], ['M', 5]]) {
    const s3 = memStore({ ...data(), ...noteOf(['draw', 'christmas']) });
    const on = (who) => { const all = steps(s3); return who !== failsOn ? all : { ...all, draw: async () => { await new Promise((ok) => setTimeout(ok, late)); throw new Error('store down'); } }; };
    const r = await Promise.all([P.forgetLeftovers(s3, on('P'), quiet), M.forgetLeftovers(s3, on('M'), quiet)]);
    await Promise.all(r.flat().map((d) => d.retried));
    assert.deepEqual([s3.m.has(ENTRY), s3.m.has(XMAS)], [false, false], `${failsOn} ${late}`);
    await P.forgetLeftovers(s3, steps(s3), quiet);                    // a note the failing one wrote after goes at the next start
    assert.ok(!s3.m.has(NOTE));
  }
});

test('the real server, as the preview and as the main site: a left draw and Christmas step are done at its start', async () => {
  const f = await fakeS3(), dir = mkdtempSync(join(tmpdir(), 'cm-start-'));
  writeFileSync(join(dir, 'cm0102.exe'), 'x');
  const s3 = createS3({ endpoint: f.endpoint, bucket: f.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  const start = async (channel, sub) => {
    for (const [k, v] of Object.entries({ [`draw/entries/${sub}.json`]: { sub }, [recordKey(sub)]: { sub }, [`forget/${sub}.json`]: { steps: ['draw', 'christmas'], gen: 'g' } }))
      await s3.put(k, JSON.stringify(v), { type: 'application/json' });
    const p = spawn(process.execPath, ['server.mjs'], { cwd: fileURLToPath(new URL('..', import.meta.url)), stdio: ['ignore', 'pipe', 'pipe'],
      env: { PATH: process.env.PATH, PORT: '0', CM_CHANNEL: channel, CM_GAME_DIR: dir, CM_WEB_SKIP_VERIFY: '1', BUCKET_NAME: f.bucket, AWS_ENDPOINT_URL_S3: f.endpoint,
        AWS_ACCESS_KEY_ID: 'tid_test', AWS_SECRET_ACCESS_KEY: 'tsec_test', CM_S3_PATH_STYLE: '1', GOOGLE_CLIENT_ID: 'x', GOOGLE_CLIENT_SECRET: 'x', CM_SESSION_SECRET: 'a made up secret, long enough for a test' } });
    let out = '';
    for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { out += d; });
    try {
      for (let i = 0; i < 150 && f.objects.has(`forget/${sub}.json`); i++) await new Promise((ok) => setTimeout(ok, 100));
      assert.deepEqual([...f.objects.keys()].filter((k) => k.endsWith(`/${sub}.json`)), [], `${channel || 'main'}: ${out.slice(-600)}`);
    } finally { p.kill('SIGKILL'); }
  };
  try { await Promise.all([start('preview', '71'), start('', '72')]); } finally { f.close(); rmSync(dir, { recursive: true, force: true }); }
});
