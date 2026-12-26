// The site's polls (polls.js, polls.mjs): the data's rules, what the server takes, counts and refuses, and that nothing of
// the player is stored.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { POLLS, askedOf, isOn } from '../polls.js';
import { FEATURES } from '../features.js';
import { ANSWERS_AN_HOUR, createPolls } from '../polls.mjs';
import { createApp } from '../server.mjs';
import { createStats } from '../stats.mjs';

const POLL = POLLS[0], ID = POLL.id;
const PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36';
const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';

// A store with versions, as the bucket: a put over another version than the named one gives null.
function memStore() {
  const files = new Map();
  let n = 0;
  return { files, text: () => [...files.values()].map((f) => f.body.toString()).join('\n'),
    get: async (k) => files.get(k)?.body ?? null,
    getWithEtag: async (k) => (files.has(k) ? { ...files.get(k) } : null),
    put: async (k, body, { ifMatch, ifAbsent } = {}) => {
      const there = files.get(k);
      if ((ifAbsent && there) || (ifMatch && there?.etag !== ifMatch)) return null;
      files.set(k, { body, etag: `"${++n}"` });
      return { etag: `"${n}"` };
    } };
}
const early = (state = 'open') => ({ allows: async (key, { admin = false } = {}) => key === POLL.key && (state === 'open' || admin),
  plan: async () => [{ key: POLL.key, state, legends: state === 'open' ? '2027-01-05' : null }] });
const make = (over = {}) => { const store = memStore(); return { store, polls: createPolls({ store, early: early(), log: () => {}, ...over }) }; };
const send = (polls, answers, who = {}) => polls.answer({ poll: ID, lang: 'en', answers, ...who.body }, { address: '203.0.113.9', ua: PC, ...who });
const status = (p) => p.then(() => 200, (e) => e.status);

test('the data: ids and keys of their own, a feature for everyone, questions with answers, crossings of real questions', () => {
  assert.equal(new Set(POLLS.map((p) => p.id)).size, POLLS.length);
  for (const p of POLLS) {
    assert.match(p.id, /^[a-z0-9-]{1,40}$/);
    assert.equal(FEATURES.find((f) => f.key === p.key)?.everyone, true, p.key);
    assert.ok(p.title && p.intro && p.card);
    assert.ok(p.until === null || /^\d{4}-\d{2}-\d{2}$/.test(p.until));
    const ids = p.questions.map((q) => q.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const q of p.questions) {
      assert.match(q.id, /^[a-z0-9-]+$/);
      assert.ok(q.text && q.answers.length > 1);
      assert.equal(new Set(q.answers.map((a) => a.id)).size, q.answers.length);
      for (const a of q.answers) { assert.match(a.id, /^[a-z0-9-]+$/); assert.ok(a.text); }
    }
    for (const pair of p.cross) assert.ok(pair.length === 2 && pair.every((x) => ids.includes(x)));
  }
});

test('"I prefer to play alone" ends the questions; the other answers, and none, do not', () => {
  assert.deepEqual(askedOf(POLL, { join: 'alone' }).map((q) => q.id), ['join']);
  for (const join of ['anyone', 'friends', 'maybe', undefined]) assert.equal(askedOf(POLL, { join }).length, 3);
});

test('until: the day it closes, 00:00 UTC', () => {
  const p = { ...POLL, until: '2027-02-01' };
  assert.equal(isOn(p, '2027-01-31'), true);
  assert.equal(isOn(p, '2027-02-01'), false);
  assert.equal(isOn({ ...p, until: null }, '2030-01-01'), true);
});

test('an answer is counted: the total, the day, each question by language, level and device, and the crossing', async () => {
  const { polls } = make({ now: () => Date.parse('2027-01-06T10:00:00Z') });
  await send(polls, { join: 'anyone', pace: 'daily', seasons: 'five' }, { level: 'legend', body: { lang: 'de' } });
  await send(polls, { join: 'anyone', pace: 'weekly' }, { ua: PHONE });
  await send(polls, { join: 'alone' });
  await send(polls, { seasons: 'one' });
  const { main, test: tests } = (await polls.results())[0];
  assert.equal(main.total, 4);
  assert.deepEqual(main.days, { '2027-01-06': 4 });
  assert.deepEqual(main.by, { lang: { de: 1, en: 3 }, level: { legend: 1, out: 3 }, device: { computer: 3, phone: 1 } });
  assert.deepEqual(main.questions.join.anyone, { n: 2, lang: { de: 1, en: 1 }, level: { legend: 1, out: 1 }, device: { computer: 1, phone: 1 } });
  assert.equal(main.questions.join.alone.n, 1);
  assert.equal(main.questions.pace.weekly.n, 1);
  assert.deepEqual(main.cross, { 'join*pace': { 'anyone*daily': 1, 'anyone*weekly': 1 } });
  assert.equal(tests.total, 0);
});

test('only what is on the lists: anything else is refused whole and nothing is stored', async () => {
  const { polls, store } = make();
  let n = 0;
  const bad = (answers, body = {}) => status(polls.answer({ poll: ID, lang: 'en', answers, ...body }, { address: `198.51.100.${++n}`, ua: PC }));
  assert.equal(await bad({}), 400);
  assert.equal(await bad(null), 400);
  assert.equal(await bad([]), 400);
  assert.equal(await bad('anyone'), 400);
  assert.equal(await bad({ join: 'something I typed' }), 400);
  assert.equal(await bad({ join: ['anyone'] }), 400);
  assert.equal(await bad({ join: 'anyone', mail: 'tom@example.com' }), 400);
  assert.equal(await bad({ join: 'constructor' }), 400);
  assert.equal(await bad(JSON.parse('{"__proto__":"anyone"}')), 400);
  assert.equal(await bad({ join: 'alone', pace: 'daily' }), 400, 'a question that was not asked');
  assert.equal(await bad({ join: 'anyone' }, { lang: 'xx' }), 400);
  assert.equal(await bad({ join: 'anyone' }, { lang: undefined }), 400);
  assert.equal(await bad({ join: 'anyone' }, { poll: 'another' }), 404);
  assert.equal(await status(polls.answer(null, { address: '192.0.2.1' })), 400);
  assert.equal(store.files.size, 0);
});

test('nothing of the player is in the store', async () => {
  const { polls, store } = make();
  await send(polls, { join: 'friends' }, { address: '203.0.113.77', level: 'squad', body: { email: 'tom@example.com', id: 'x1y2z3' } });
  const text = store.text();
  assert.ok(text.includes('friends'));
  for (const s of ['203.0.113', 'tom@', 'x1y2z3', 'Mozilla', 'Chrome', 'Windows']) assert.ok(!text.includes(s), s);
});

test('a limit for one address and one for all, in memory only, over within the hour', async () => {
  let t = Date.parse('2027-01-06T10:00:00Z');
  const { polls, store } = make({ now: () => t, allAnHour: ANSWERS_AN_HOUR + 5 });
  for (let i = 0; i < ANSWERS_AN_HOUR; i++) assert.equal(await status(send(polls, { join: 'maybe' })), 200);
  assert.equal(await status(send(polls, { join: 'maybe' })), 429);
  // Another address of the same IPv6 network is the same one; a stranger is not held back.
  assert.equal(await status(send(polls, { join: 'maybe' }, { address: '2001:db8:1:2::1' })), 200);
  for (let i = 0; i < 4; i++) assert.equal(await status(send(polls, { join: 'maybe' }, { address: `192.0.2.${i}` })), 200);
  assert.equal(await status(send(polls, { join: 'maybe' }, { address: '192.0.2.99' })), 429, 'all together');
  t += 3600e3;
  assert.equal(await status(send(polls, { join: 'maybe' })), 200);
  assert.equal(polls.remembered(), 1, 'the addresses of the hour before are gone');
  assert.ok(!store.text().includes('192.0.2'));
});

test('the preview, and an admin before the release, count apart; the main count has none of them', async () => {
  const store = memStore(), log = () => {};
  const main = createPolls({ store, early: early(), log }), preview = createPolls({ store, early: early(), channel: 'preview', log }), before = createPolls({ store, early: early('hidden'), log });
  await send(main, { join: 'anyone' });
  await send(preview, { join: 'alone' });
  await send(before, { join: 'alone' }, { admin: true });
  assert.equal(await status(send(before, { join: 'alone' })), 410, 'a player before the release');
  for (const p of [main, preview]) {
    const r = (await p.results())[0];
    assert.equal(r.main.total, 1);
    assert.equal(r.main.questions.join.alone, undefined);
    assert.equal(r.test.total, 2);
  }
});

test('closed: by its day, or by the owner who takes the release back', async () => {
  const data = [{ ...POLL, until: '2027-02-01' }];
  const { polls } = make({ polls: data, now: () => Date.parse('2027-02-01T00:00:01Z') });
  assert.equal(await status(send(polls, { join: 'anyone' })), 410);
  assert.equal(await status(send(make({ early: early('hidden') }).polls, { join: 'anyone' })), 410);
});

test('two machines at once: no answer is lost; a store that fails is said so, in the answer and in the admin\'s result', async () => {
  const store = memStore(), a = createPolls({ store, early: early(), log: () => {} }), b = createPolls({ store, early: early(), log: () => {} });
  await Promise.all([1, 2, 3, 4].flatMap((i) => [send(a, { join: 'maybe' }, { address: `192.0.2.${i}` }), send(b, { join: 'maybe' }, { address: `192.0.2.${i}` })]));
  assert.equal((await a.results())[0].main.total, 8);
  const broken = createPolls({ store: { ...store, getWithEtag: async () => { throw new Error('down'); }, get: async () => { throw new Error('down'); } }, early: early(), log: () => {} });
  assert.equal(await status(send(broken, { join: 'maybe' })), 503);
  assert.equal(await status(broken.results()), 503);
});

// Through the server: who may post, and who reads the result.
test('POST /api/poll and GET /api/admin/polls', async (t) => {
  const tmp = mkdtempSync(join(tmpdir(), 'cm0102-polls-'));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  for (const d of ['game', 'build', 'build/seasons']) mkdirSync(join(tmp, d));
  for (const f of ['rules', 'names', 'clubs', 'club_records']) writeFileSync(join(tmp, 'build/seasons', `${f}.tsv`), 'x\n');
  writeFileSync(join(tmp, 'game/cm0102.exe'), 'MZ');
  writeFileSync(join(tmp, 'manifest.tsv'), `${createHash('sha256').update('MZ').digest('hex')}\t2\tcm0102.exe\n`);
  for (const f of ['cm0102_recomp.js', 'cm0102_recomp.wasm']) writeFileSync(join(tmp, 'build', f), 'x');
  const { polls } = make(), players = { p1: { ownLevel: 'squad' }, p2: { ownLevel: 'free', readFailed: true } };
  const cloud = { userOf: (req) => (req.headers.cookie ? { sub: req.headers.cookie, email: 'tom@example.com' } : null), planOf: async (u) => players[u.sub] };
  const server = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'), polls, cloud, stats: createStats(), adminToken: 'a'.repeat(20), log: () => {} });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const s = { base: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
  try {
    const post = (headers, body) => fetch(`${s.base}/api/poll`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
    const good = { poll: ID, lang: 'en', answers: { join: 'friends' } };
    assert.equal((await post({}, good)).status, 403, 'not from the page');
    assert.equal((await post({ 'x-cm': '1', origin: 'https://evil.example' }, good)).status, 403);
    assert.equal((await post({ 'x-cm': '1', origin: 'null' }, good)).status, 403);
    assert.equal((await fetch(`${s.base}/api/poll`)).status, 405);
    assert.equal((await post({ 'x-cm': '1' }, { ...good, more: 'x'.repeat(3000) })).status, 413);
    const ok = await post({ 'x-cm': '1' }, good);
    assert.equal(ok.status, 204);
    assert.equal(ok.headers.get('set-cookie'), null);
    assert.equal((await fetch(`${s.base}/api/admin/polls`)).status, 401);
    const r = await (await fetch(`${s.base}/api/admin/polls`, { headers: { authorization: `Bearer ${'a'.repeat(20)}` } })).json();
    assert.equal(r.polls[0].main.total, 1);
    assert.equal(r.polls[0].state, 'open');
    for (const cookie of ['p1', 'p2']) assert.equal((await post({ 'x-cm': '1', cookie }, good)).status, 204);
    assert.deepEqual((await polls.results())[0].main.by.level, { out: 1, squad: 1, unread: 1 }, 'the account gives its own level only');
    assert.equal((await (await fetch(`${s.base}/files.json`)).json()).polls, true);
  } finally { s.close(); }
});
