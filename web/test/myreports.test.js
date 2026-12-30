// The reports a player sent, in Help (stats.mjs sentBy, server.mjs /api/report/mine, myreports.js). Made-up reports only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStats } from '../stats.mjs';
import { createApp } from '../server.mjs';
import { fixLive, reportState } from '../causestate.mjs';
import { rowsOf } from '../myreports.js';
import { fakeEarly } from './fakes.mjs';
import { versionedStore } from './memstore.mjs';

const A = '12345678-1234-4234-8234-123456789abc', B = '22345678-1234-4234-8234-123456789abc';
const T = Date.parse('2026-12-01T12:00:00Z');
const version = (n) => ({ release: String(n).repeat(12), game: '0.8.1', engines: { jspi: (T + n).toString(36) } });
const box = { message: 'The game stopped: RuntimeError: unreachable', where: 'the error box; page x', log: ['page: at f_0051cb90@x.wasm:wasm-function[1]:0x1'] };

test('a player sees their own sent reports only: the day, their words, the state in a player\'s terms, whether answered', async () => {
  let t = T;
  const s = createStats({ store: versionedStore(), now: () => (t += 1000), version: version(1) });
  const mine = [];
  for (const note of ['one', 'two', 'three', 'four', 'five', 'six']) mine.push((await s.send({ note, log: [] }, { sub: '11' })).key);
  await s.send({ note: 'a guest', anon: A }, null);
  await s.report({ ...box, message: 'automatic' }, { sub: '11' }, '', { account: true });
  for (const [i, state] of ['fixed', 'nofix', 'notneeded', 'feature', 'claude'].entries()) await s.setState(mine[i], state, 'boss@example.com');
  await s.setAnswer(mine[1], 'It is so in the original.', 'boss@example.com');
  const list = await s.sentBy(['g:11']);
  assert.deepEqual(list.map((r) => [r.text, r.status]), [['six', 'received'], ['five', 'received'], ['four', 'idea'], ['three', 'closed'], ['two', 'closed'], ['one', 'fixed']]);
  assert.ok(list[4].answered);
  assert.deepEqual([...new Set(list.flatMap((r) => Object.keys(r)))].sort(), ['answered', 'at', 'status', 'text'], 'no key, id, cause or admin');
  assert.deepEqual((await s.sentBy([`a:${A}`])).map((r) => r.text), ['a guest']);
  assert.deepEqual(await s.sentBy([`a:${B}`]), []);
  assert.deepEqual(await s.sentBy([]), []);
});

test('fixed in the next version: so until that version is live', async () => {
  let t = T;
  const store = versionedStore(), at = (v) => createStats({ store, now: () => (t += 1000), version: v });
  const s = at(version(1));
  await s.noteVersion();
  await s.send({ ...box, anon: A }, null);
  await s.setCause((await s.causes())[0].id, 'fixed', 'x', 'next');
  assert.equal((await s.sentBy([`a:${A}`]))[0].status, 'next');
  await s.flush();
  const later = at(version(2));
  await later.noteVersion();
  const [r] = await later.sentBy([`a:${A}`]);
  assert.deepEqual([r.status, r.text], ['fixed', box.message], 'no note: what the box said');
});

test('a fix that is on the preview only is not there for players yet', () => {
  const v = { ...version(1), live: null, preview: 5 }, versions = { list: [v] };
  assert.equal(fixLive(v, versions), false);
  assert.equal(fixLive(v, { list: [{ ...v, live: 9 }] }), true, 'the same version, live since');
  assert.equal(fixLive(null, versions), true);
  assert.deepEqual(reportState({ at: '2026-01-01' }, null, { history: [{ state: 'fixed', at: '2026-01-02', fix: v }] }, versions), { state: 'fixed', soon: true });
});

test('by route: from this site\'s page, the session\'s account or that browser\'s id, Club Legends first', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'cm-mine-')), gameDir = join(tmp, 'game'), buildDir = join(tmp, 'build');
  mkdirSync(gameDir); mkdirSync(buildDir);
  writeFileSync(join(gameDir, 'cm0102.exe'), 'x');
  const manifestPath = join(tmp, 'm.tsv');
  writeFileSync(manifestPath, 'x\t2\tcm0102.exe\n');
  const stats = createStats({ store: versionedStore() });
  await stats.send({ note: 'of the account' }, { sub: '11' });
  await stats.send({ note: 'of the browser', anon: A }, null);
  const users = { legend: { sub: '11' }, free: { sub: '12' } };
  const cloud = { userOf: (r) => users[r.headers.cookie] ?? null, liveUserOf: async (r) => users[r.headers.cookie] ?? null, planOf: async (u) => ({ level: u.sub === '11' ? 'legend' : 'free' }), statsOf: async () => 'on' };
  let day = '2999-01-01';
  const early = fakeEarly(() => ({ 'my-reports': day }));
  const server = createApp({ gameDir, buildDir, manifestPath, stats, cloud, early });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const ask = async (cookie, anon, headers = { 'x-cm': '1' }) => {
    const r = await fetch(`http://127.0.0.1:${server.address().port}/api/report/mine${anon ? `?anon=${anon}` : ''}`, { headers: { ...headers, cookie } });
    return [r.status, (await r.json()).reports?.map((x) => x.text)];
  };
  try {
    assert.deepEqual(await ask('legend'), [200, ['of the account']]);
    assert.deepEqual(await ask('legend', A), [200, ['of the account']], 'signed in: the account\'s only');
    assert.equal((await ask('free'))[0], 403);
    assert.equal((await ask('', A))[0], 403);
    assert.equal((await ask('legend', null, {}))[0], 403, 'not from this site\'s page');
    day = '2020-01-01';
    assert.deepEqual(await ask('free'), [200, []]);
    assert.deepEqual(await ask('', A), [200, ['of the browser']]);
    assert.deepEqual(await ask('', B), [200, []]);
    assert.deepEqual(await ask('', 'reports'), [200, []]);
  } finally { server.close(); rmSync(tmp, { recursive: true, force: true }); }
});

test('the page draws only what it knows', () => {
  assert.deepEqual(rowsOf(null), []);
  assert.deepEqual(rowsOf([{ at: 'x' }, { at: '2026-12-01T00:00:00Z', text: 5, status: 'fixed', answered: 'y', key: 'k' }], () => 'day'), [{ when: 'day', text: '', status: 'fixed', answered: true }]);
});
