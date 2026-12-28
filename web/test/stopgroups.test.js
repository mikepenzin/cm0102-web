// The three groups of sudden stops and crashes in Admin (stopgroups.mjs). Made-up reports only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStats } from '../stats.mjs';
import { stopGroups, stopOf } from '../stopgroups.mjs';

const stop = (x = {}) => ({ id: 'a:1', at: '2026-12-26T10:00:00.000Z', message: 'sudden stop: the last visit stopped while in the game', browser: 'Chrome 159 · Android', cause: { kind: 'stop' }, release: '0123456789ab', ...x });

test('which group: a match or the box of a game that ran is a crash, a start that failed is none, the rest is not clear', () => {
  assert.equal(stopOf(stop({ chrome: 'oom' })), 'chrome');
  assert.equal(stopOf(stop({ chrome: 'none', release: undefined })), 'chrome', 'a match counts from any version');
  for (const [kind, key] of [['box', 'error'], ['crash', 'error'], ['badcall', 'error'], ['memory', 'memory'], ['device', 'start'], ['note', null]]) assert.equal(stopOf(stop({ cause: { kind } })), key, kind);
  // An error of the page is a crash only when a game ran (review C374).
  const page = (message) => stopOf(stop({ message, cause: { kind: 'page' } }));
  for (const m of ['The game stopped: TypeError: x is null', 'A game file could not be read: HTTP 503.']) assert.equal(page(m), 'page', m);
  for (const m of ['A game file did not load: TypeError: Failed to fetch.', 'A game file did not load: TypeError: Load failed.', 'The engine did not load: The server did not give x.wasm.', 'The page did not start: Error: HTTP 503.', '12 game files are missing or of another size: x', 'The server does not answer: TypeError', 'Not enough memory for every player: x']) assert.equal(page(m), 'start', m);
  assert.equal(stopOf(stop({ sent: true, cause: { kind: 'crash' } })), null, 'the page sent its own report of it');
  assert.equal(stopOf(stop({ message: 'sudden stop: the last visit stopped while in the game (in the background)' })), 'away');
  assert.equal(stopOf(stop({ release: undefined })), 'old', 'a version that counts normal closes too');
  assert.equal(stopOf(stop({ release: undefined, noted: true })), 'noword', 'no version, but the page has the last note: the corrected main site (C581)');
  assert.equal(stopOf(stop({ release: undefined, noted: true, browser: 'Safari 18 · iPhone' })), 'silent');
  assert.equal(stopOf(stop()), 'noword');
  // A page with the last note that could not read it: a normal close may be told as a stop, whatever the version and the browser.
  for (const x of [{}, { release: undefined }, { browser: 'Safari 18 · iPhone' }]) assert.equal(stopOf(stop({ unread: 'too slow', ...x })), 'unread');
  assert.equal(stopOf(stop({ unread: 'too slow', chrome: 'oom' })), 'chrome', 'a match says more');
  for (const b of ['Safari 18 · iPhone', 'Chrome 159 · iPhone', 'other · iPad', 'Safari 18 · Mac', 'Firefox 146 · Windows', 'other · Linux']) assert.equal(stopOf(stop({ browser: b })), 'silent', b);
  for (const b of ['Edge 159 · Windows', 'Opera 120 · Mac', 'Chrome 159 · ChromeOS']) assert.equal(stopOf(stop({ browser: b })), 'noword', b);
});

test('the numbers: stops and players, the few who had most of them, the reasons; no id leaves', () => {
  const rows = [...Array(44).fill(0).map(() => stop({ id: 'a:A' })), ...Array(10).fill(0).map(() => stop({ id: 'g:B' })), stop({ id: 'a:C' }),
    stop({ id: 'a:b2', chrome: 'oom' }), stop({ id: 'g:B', chrome: 'oom' }), stop({ id: 'a:D', chrome: 'none', at: '2026-12-20T10:00:00.000Z' }), stop({ id: 'a:D', cause: { kind: 'device' }, at: '2026-12-19T10:00:00.000Z' })];
  const s = stopGroups(rows, (id) => (id === 'a:b2' ? 'g:B' : id)), of = (k) => s.rows.find((r) => r.key === k);
  assert.equal(s.since, '2026-12-19T10:00:00.000Z'); assert.equal(s.of, 59);
  assert.deepEqual(of('noword'), { key: 'noword', group: 'unclear', n: 55, people: 3, many: { people: 2, n: 54 } });
  assert.deepEqual(of('chrome'), { key: 'chrome', group: 'crash', n: 3, people: 2, reasons: { oom: 2, none: 1 } });
  assert.deepEqual(of('start'), { key: 'start', group: 'start', n: 1, people: 1 });
  assert.deepEqual(s.groups, { crash: { n: 3, people: 2 }, unclear: { n: 55, people: 3 } });
  assert.ok(!/a:|g:/.test(JSON.stringify(s)));
  assert.deepEqual(stopGroups([], (x) => x), { since: null, of: 0, groups: { crash: { n: 0, people: 0 }, unclear: { n: 0, people: 0 } }, rows: [] });
});

test('from the reports themselves: a Chrome crash near the stop, the version, the visits beside them', async () => {
  let t = Date.parse('2026-12-26T10:00:00Z');
  const s = createStats({ now: () => t, log: () => {} }), id = (n) => `${String(n).padStart(8, '0')}-2222-4333-8444-555555555555`;
  const UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36';
  const report = (n, more = {}) => s.report({ anon: id(n), message: 'sudden stop: the last visit stopped while in the game', where: 'sudden stop', log: ['page: the last visit was last alive 0 min ago, 3 min after it began loading; its last log lines:'], ...more }, null, UA);
  for (const n of [1, 2, 3]) await s.beat({ anon: id(n), session: `s${n}`, seconds: 60 }, null, UA);
  await s.crash([{ type: 'crash', url: 'https://cm0102.app/', user_agent: UA, age: 1000, body: { reason: 'oom', visibility_state: 'visible' } }], null, 'x');
  await report(1, { release: '0123456789ab' }); t += 3600e3;
  await report(2, { release: '0123456789ab' }); await report(3);
  await s.report({ anon: id(4), message: 'sudden stop: the last visit stopped while in the game', where: 'sudden stop', log: ['page: the last visit was last alive 0 min ago', 'page: the last note says: here'] }, null, UA);
  await s.report({ anon: id(5), release: '0123456789ab', message: 'sudden stop: the last visit stopped while in the game', where: 'sudden stop', log: ['page: the last visit was last alive 0 min ago', 'page: the last note was not read: failed (UnknownError)'] }, null, UA);
  // The line in the stopped visit's own log is of the stop before it: only the report's last line counts (C392).
  const own = 'page: the last note was not read: ';
  for (const [n, log] of [[6, [`${own}too slow`, 'page: memory at the last breadcrumb']], [7, [`${own}too slow`, `${own}of an earlier visit`]], [8, [`${own}not kept to the end`]], [9, [`${own}<b>`]]])
    await s.report({ anon: id(n), release: '0123456789ab', message: 'sudden stop: the last visit stopped while in the game', where: 'sudden stop', log: ['page: the last visit was last alive 0 min ago', ...log] }, null, UA);
  const { stops, reports } = await s.summary();
  assert.deepEqual(stops.rows.map((r) => [r.key, r.n]), [['chrome', 1], ['noword', 4], ['unread', 3], ['old', 1]]);
  assert.deepEqual(reports.map((r) => r.unread).filter(Boolean).sort(), ['failed (UnknownError)', 'not kept to the end', 'of an earlier visit'], 'why, for the list');
  assert.equal(stops.visits, 3);
  assert.deepEqual(reports.map((r) => r.stop).sort(), ['chrome', 'noword', 'noword', 'noword', 'noword', 'old', 'unread', 'unread', 'unread'], 'each report says its group, for the list');
});
