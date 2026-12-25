// The developer's answer to a report (web/README.md, "Answers to reports"): the admin writes one on a report, it is kept
// in reports/answers.json by the id of the report's player, and the page of that player (the account signed in, or the
// browser's id) gets it and marks it seen. Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MAX_ANSWER, createStats } from '../stats.mjs';
import { createApp } from '../server.mjs';

const A = '11111111-2222-4333-8444-555555555555', B = '99999999-2222-4333-8444-555555555555';
const memoryStore = () => { const m = new Map(); return { m, get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); },
  list: async (p) => [...m.keys()].filter((k) => k.startsWith(p)).map((key) => ({ key })), delete: async (k) => { m.delete(k); } }; };

test('an answer: kept by the id of the report\'s player, only that id gets it, seen marks it, a new text is unseen again', async () => {
  let t = Date.parse('2026-12-08T10:00:00Z');
  const store = memoryStore();
  const s = createStats({ store, now: () => t });
  const guest = await s.send({ anon: A, note: 'it stopped', log: ['a'] }, null);
  const account = await s.send({ anon: B, note: 'a question', log: ['b'] }, { sub: '42', email: 'p@example.com' });
  const auto = await s.report({ anon: A, message: 'The game stopped: RuntimeError', log: ['c'] }, null);
  const nobody = await s.send({ note: 'no id' }, null);                       // a:unknown: nobody to answer
  assert.deepEqual(await s.answersOf([`a:${A}`]), [], 'none at first');
  t += 1000;
  assert.equal((await s.setAnswer(guest.key, '  Fixed in 0.8.2: start a new game.  ', 'admin')).answer.text, 'Fixed in 0.8.2: start a new game.', 'trimmed');
  assert.ok((await s.setAnswer(account.key, 'Yes, it is in Settings, Options.', 'admin')).answer);
  assert.ok((await s.setAnswer(auto.key, 'This one is fixed too.', 'admin')).answer, 'an automatic report has an id as well');
  assert.equal((await s.setAnswer(nobody.key, 'x', 'admin')).error, 'this report has no player id: an answer cannot reach anyone');
  assert.equal((await s.setAnswer('reports/2026-12-08/1-nope.json', 'x', 'admin')).status, 404);
  assert.equal((await s.setAnswer(guest.key, 'x'.repeat(MAX_ANSWER + 1), 'admin')).error, `an answer may have ${MAX_ANSWER} characters at most`);
  const mine = await s.answersOf([`a:${A}`]);
  assert.deepEqual(mine.map((a) => [a.key, a.text, a.seen]).sort(), [[auto.key, 'This one is fixed too.', false], [guest.key, 'Fixed in 0.8.2: start a new game.', false]].sort());
  assert.deepEqual((await s.answersOf(['g:42'])).map((a) => a.text), ['Yes, it is in Settings, Options.'], 'the account\'s, not the browser it sent from');
  assert.deepEqual(await s.answersOf([`a:${B}`]), [], 'the browser of the account\'s report gets nothing: the answer is the account\'s');
  assert.deepEqual(await s.answersOf(['g:43', 'a:unknown', '']), [], 'another account, no id');
  // Seen: only the ids given mark their own answers.
  await s.markSeen(['g:42'], [guest.key]);
  assert.ok((await s.answersOf([`a:${A}`])).every((a) => !a.seen), 'another id cannot mark them');
  await s.markSeen([`a:${A}`], [guest.key]);
  assert.deepEqual((await s.answersOf([`a:${A}`])).map((a) => [a.key, a.seen]).sort(), [[auto.key, false], [guest.key, true]].sort());
  // A new text: unseen again. An empty one takes the answer away.
  await s.setAnswer(guest.key, 'Fixed in 0.8.3 after all.', 'admin');
  assert.deepEqual((await s.answersOf([`a:${A}`])).find((a) => a.key === guest.key), { key: guest.key, text: 'Fixed in 0.8.3 after all.', at: new Date(t).toISOString(), seen: false });
  await s.setAnswer(auto.key, '   ', 'admin');
  assert.deepEqual((await s.answersOf([`a:${A}`])).map((a) => a.key), [guest.key]);
  // The admin's list: each report's answer, by key; another machine reads the same from the store.
  await s.flush();
  const again = createStats({ store, now: () => t });
  assert.equal((await again.answers())[guest.key].text, 'Fixed in 0.8.3 after all.');
  assert.equal((await again.answers())[auto.key], undefined);
  assert.equal((await again.errorsList()).find((r) => r.key === account.key)?.answer?.text, 'Yes, it is in Settings, Options.');
  // An account deleted: its answers go. Answers older than the reports (90 days) go at the next change.
  await s.forget('42');
  assert.deepEqual(await s.answersOf(['g:42']), []);
  t += 91 * 86400000;
  const late = await s.send({ anon: B, note: 'later' }, null);
  await s.setAnswer(late.key, 'Thanks.', 'admin');
  assert.deepEqual(await s.answersOf([`a:${A}`]), [], 'older than 90 days: gone');
  assert.equal((await s.answersOf([`a:${B}`])).length, 1);
});

test('answers: at most 20 a player, the newest kept', async () => {
  let t = Date.parse('2026-12-08T10:00:00Z');
  const s = createStats({ store: memoryStore(), now: () => t });
  const keys = [];
  for (let i = 0; i < 22; i++) { t += 1000; const { key } = await s.send({ anon: A, note: String(i) }, null); keys.push(key); await s.setAnswer(key, `answer ${i}`, 'admin'); }
  const mine = await s.answersOf([`a:${A}`]);
  assert.equal(mine.length, 20);
  assert.deepEqual(mine.map((a) => a.text).slice(0, 2), ['answer 21', 'answer 20'], 'the newest first');
  assert.ok(!mine.some((a) => a.text === 'answer 0' || a.text === 'answer 1'));
});

test('the routes: the admin answers (not the support token, not a player); a page gets its own answers only and marks them seen', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'cm-answers-'));
  const gameDir = join(tmp, 'game'), buildDir = join(tmp, 'build');
  mkdirSync(gameDir); mkdirSync(buildDir);
  writeFileSync(join(gameDir, 'cm0102.exe'), 'x');
  const manifestPath = join(tmp, 'm.tsv');
  writeFileSync(manifestPath, 'x\t2\tcm0102.exe\n');
  const stats = createStats({ store: memoryStore() });
  const guest = await stats.send({ anon: A, note: 'it stopped' }, null);
  const account = await stats.send({ anon: B, note: 'a question' }, { sub: '2', email: 'p@example.com' });
  const signedIn = (req) => (req.headers.cookie === 'admin' ? { sub: '1', email: 'boss@example.com' } : req.headers.cookie === 'user' ? { sub: '2', email: 'p@example.com' } : null);
  const cloud = { userOf: signedIn, handle: (req, res) => { res.writeHead(404); res.end(); } };
  const SUPPORT = 'support-token-of-16-chars', ADMIN = 'a-token-of-16-chars-or-more';
  const logs = [];
  const server = createApp({ gameDir, buildDir, manifestPath, stats, cloud, admins: ['Boss@example.com'], adminToken: ADMIN, supportToken: SUPPORT, log: (l) => logs.push(l) });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const answer = (headers, body) => fetch(`${base}/api/admin/report-answer`, { method: 'PUT', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  const mine = (headers = {}, anon = null) => fetch(`${base}/api/report/answers${anon ? `?anon=${anon}` : ''}`, { headers: { 'x-cm': '1', ...headers } });
  const seen = (headers, body) => fetch(`${base}/api/report/answers/seen`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-cm': '1', ...headers }, body: JSON.stringify(body) });
  try {
    const text = 'Fixed: <b>start</b> a new game & "see"';
    assert.equal((await answer({ 'x-cm': '1' }, { key: guest.key, text })).status, 401, 'not signed in');
    assert.equal((await answer({ cookie: 'user', 'x-cm': '1' }, { key: guest.key, text })).status, 403, 'a player');
    assert.equal((await answer({ authorization: `Bearer ${SUPPORT}` }, { key: guest.key, text })).status, 403, 'the support token');
    assert.equal((await answer({ cookie: 'admin' }, { key: guest.key, text })).status, 403, 'not from the admin page');
    assert.equal((await answer({ cookie: 'admin', 'x-cm': '1', origin: 'https://evil.example' }, { key: guest.key, text })).status, 403, 'from another site');
    assert.equal((await answer({ cookie: 'admin', 'x-cm': '1' }, { key: guest.key, text: 'x'.repeat(MAX_ANSWER + 1) })).status, 400, 'too long');
    assert.equal((await answer({ cookie: 'admin', 'x-cm': '1' }, { key: guest.key, text })).status, 200);
    assert.equal((await answer({ authorization: `Bearer ${ADMIN}` }, { key: account.key, text: 'Yours.' })).status, 200, 'the admin token');
    assert.ok(logs.some((l) => l.includes(guest.key)) && !logs.some((l) => l.includes(text) || l.includes(A) || l.includes('p@example.com')), 'the log names the report, not the text or the player');
    // The admin's list shows the answer.
    const list = await (await fetch(`${base}/api/admin/errors`, { headers: { authorization: `Bearer ${ADMIN}` } })).json();
    assert.equal(list.reports.find((r) => r.key === guest.key).answer.text, text);
    // The page: its own answers only.
    assert.equal((await fetch(`${base}/api/report/answers?anon=${A}`)).status, 403, 'not from this site');
    assert.deepEqual((await (await mine({}, A)).json()).answers.map((a) => a.text), [text], 'the guest, by the browser\'s id; the text as written');
    assert.deepEqual((await (await mine({}, B)).json()).answers, [], 'another browser');
    assert.deepEqual((await (await mine({}, 'not-an-id')).json()).answers, [], 'no id');
    assert.deepEqual((await (await mine()).json()).answers, [], 'no id at all');
    assert.deepEqual((await (await mine({ cookie: 'user' })).json()).answers.map((a) => a.text), ['Yours.'], 'the account, by its session');
    assert.deepEqual((await (await mine({ cookie: 'user' }, A)).json()).answers.map((a) => a.text).sort(), ['Yours.', text].sort(), 'signed in on the browser that sent one as a guest: both');
    assert.equal((await mine({ cookie: 'user' })).headers.get('cache-control'), 'no-store');
    // Seen: by its own id only.
    assert.equal((await seen({ cookie: 'user' }, { keys: [guest.key] })).status, 204);
    assert.equal((await (await mine({}, A)).json()).answers[0].seen, false, 'the account cannot mark the guest\'s');
    assert.equal((await fetch(`${base}/api/report/answers/seen`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ anon: A, keys: [guest.key] }) })).status, 403, 'not from this site');
    assert.equal((await seen({}, { anon: A, keys: [guest.key] })).status, 204);
    assert.equal((await (await mine({}, A)).json()).answers[0].seen, true);
    assert.equal((await seen({}, { anon: A, keys: 'nope' })).status, 400);
  } finally {
    server.close();
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('answers go with the reports after 90 days, at the daily clean-up, with no other change', async () => {
  let t = Date.parse('2026-12-08T10:00:00Z');
  const store = memoryStore();
  const s = createStats({ store, now: () => t });
  const { key } = await s.send({ anon: A, note: 'x' }, null);
  await s.setAnswer(key, 'An answer.', 'admin');
  await s.flush();
  assert.equal(JSON.parse(store.m.get('reports/answers.json'))[`a:${A}`].length, 1);
  t += 91 * 86400000;
  await s.flush();
  assert.deepEqual(JSON.parse(store.m.get('reports/answers.json')), {}, 'gone from the store');
});

// Review C73: two machines change reports/answers.json at once. The write names the version it read (If-Match, or
// If-None-Match for a new file); a write that another came before (412: the store's put gives null) reads again and
// applies its change again, three times at most, then refuses (503) rather than drop the other's change.
const versionedStore = () => {
  const m = new Map(), etags = new Map();
  let n = 0, beforePut = null;
  const store = {
    m,
    get: async (k) => m.get(k) ?? null,
    getWithEtag: async (k) => (m.has(k) ? { body: m.get(k), etag: etags.get(k) } : null),
    put: async (k, v, opts = {}) => {
      if (beforePut) { const f = beforePut; beforePut = null; await f(k); }
      if (opts.ifMatch && etags.get(k) !== opts.ifMatch) return null;
      if (opts.ifAbsent && m.has(k)) return null;
      m.set(k, v); etags.set(k, `"${++n}"`);
      return { etag: etags.get(k) };
    },
    list: async (p) => [...m.keys()].filter((k) => k.startsWith(p)).map((key) => ({ key })), delete: async (k) => { m.delete(k); etags.delete(k); },
    // f(key) runs just before the next put (another machine's write in between).
    meanwhile(f) { beforePut = f; },
  };
  return store;
};

test('answers: a write another machine came before is applied again, both answers kept (C73)', async () => {
  const store = versionedStore();
  const t = Date.parse('2026-12-08T10:00:00Z');
  const one = createStats({ store, now: () => t }), two = createStats({ store, now: () => t });
  const a = await one.send({ anon: A, note: 'first' }, null), b = await two.send({ anon: B, note: 'second' }, null);
  await one.setAnswer(a.key, 'Answer A.', 'admin');                       // the file exists: the next writes need If-Match
  await two.answersOf([`a:${A}`]);                                        // the other machine has read it too
  // While machine one writes its answer to B's report, machine two writes a new answer to A's report first.
  store.meanwhile(async () => { await two.setAnswer(a.key, 'Answer A, again.', 'admin'); });
  const r = await one.setAnswer(b.key, 'Answer B.', 'admin');
  assert.equal(r.answer?.text, 'Answer B.');
  const all = JSON.parse(store.m.get('reports/answers.json'));
  assert.deepEqual([all[`a:${A}`]?.[0]?.text, all[`a:${B}`]?.[0]?.text], ['Answer A, again.', 'Answer B.'], 'both changes kept');
  // A new file: two first writers; the second reads the first's and adds to it (If-None-Match).
  const store2 = versionedStore();
  const x = createStats({ store: store2, now: () => t }), y = createStats({ store: store2, now: () => t });
  const ka = await x.send({ anon: A, note: '1' }, null), kb = await y.send({ anon: B, note: '2' }, null);
  store2.meanwhile(async () => { await y.setAnswer(kb.key, 'From y.', 'admin'); });
  await x.setAnswer(ka.key, 'From x.', 'admin');
  const both = JSON.parse(store2.m.get('reports/answers.json'));
  assert.deepEqual([both[`a:${A}`]?.[0]?.text, both[`a:${B}`]?.[0]?.text], ['From x.', 'From y.']);
  // Seen, with another machine's answer written in between: the seen flag and the new answer both stay.
  store.meanwhile(async () => { await two.setAnswer(b.key, 'Answer B, better.', 'admin'); });
  await one.markSeen([`a:${A}`], [a.key]);
  const after = JSON.parse(store.m.get('reports/answers.json'));
  assert.deepEqual([after[`a:${A}`][0].seen, after[`a:${B}`][0].text], [true, 'Answer B, better.']);
});

test('answers: beaten three times in a row, the change is refused (503), not written over the others (C73)', async () => {
  const store = versionedStore();
  const t = Date.parse('2026-12-08T10:00:00Z');
  const s = createStats({ store, now: () => t, log: () => {} });
  const { key } = await s.send({ anon: A, note: 'x' }, null);
  await s.setAnswer(key, 'First.', 'admin');
  const put = store.put;
  let tries = 0;
  store.put = async (k, v, o) => { if (k === 'reports/answers.json') { tries++; return null; } return put(k, v, o); };
  const r = await s.setAnswer(key, 'Second.', 'admin');
  assert.equal(r.status, 503);
  assert.equal(tries, 3);
  assert.equal(JSON.parse(store.m.get('reports/answers.json'))[`a:${A}`][0].text, 'First.');
});

test('an answer that the support token wrote is marked for the page, and nobody else\'s name is told', async () => {
  const s = createStats({ log: () => {} }), { key } = await s.send({ anon: A, message: 'x', log: [] }, null, '');
  await s.setAnswer(key, 'Fixed', 'support');
  assert.deepEqual((await s.answersOf([`a:${A}`])).map(({ text, site, by }) => [text, site, by]), [['Fixed', true, undefined]]);
  await s.markSeen([`a:${A}`], [key]);
  assert.equal((await s.answersOf([`a:${A}`]))[0].site, true, 'seen: the mark stays');
  await s.setAnswer(key, 'Fixed now', 'boss@example.com');
  assert.deepEqual(Object.keys((await s.answersOf([`a:${A}`]))[0]).sort(), ['at', 'key', 'seen', 'text'], 'an admin\'s: as before');
});
