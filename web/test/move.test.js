// The move to the new address (move.js): the dates of each step, which names a moved file takes, which settings go.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addMonths, movePhase, moveDates, moveFromEnv, planMove, movableSetting, moveSummary, takesSetting } from '../move.js';

const move = { to: 'https://cm0102.app', from: ['https://cm0102-web.fly.dev'], start: '2026-12-01' };

test('the dates: three months of both addresses, two of moving only, then the old address sends visitors on', () => {
  assert.equal(addMonths('2026-12-01', 4), '2027-04-01');
  assert.equal(addMonths('2026-10-31', 4), '2027-02-28', 'the last day of a shorter month');
  assert.deepEqual(moveDates(move), { start: '2026-12-01', stops: '2027-03-01', ends: '2027-05-01' });
  const at = (d, origin = move.from[0]) => movePhase(move, origin, Date.parse(`${d}T12:00:00Z`));
  assert.equal(at('2026-11-30'), null, 'before the day: nothing');
  assert.equal(at('2026-12-01'), 'notice');
  assert.equal(at('2027-02-28'), 'notice');
  assert.equal(at('2027-03-01'), 'moveOnly');
  assert.equal(at('2027-04-30'), 'moveOnly');
  assert.equal(at('2027-05-01'), 'gone');
  assert.equal(at('2026-12-05', 'https://cm0102.app'), 'new');
  assert.equal(at('2026-11-30', 'https://cm0102.app'), null, 'the new address before the day: nothing either');
  assert.equal(at('2026-12-05', 'https://elsewhere.example'), null);
  assert.equal(movePhase(null, move.from[0]), null, 'no move set: nothing');
});

test('the names: nothing is overwritten; a file there already the same is left; a data set that differs moves whole under a new name', () => {
  const file = (key, size = 10, mtime = 1, db = 'vault') => ({ db, key, size, mtime });
  const incoming = [
    file('/user/Alpha.sav'),                                   // not there
    file('/user/Beta.sav', 10, 1),                             // there, the same
    file('/user/Gamma.sav', 20, 2),                            // there, another
    file('/user/backups/Gamma.sav.1', 5, 1),
    { db: 'idbfs', key: '/user/Databases', dir: true },
    { db: 'idbfs', key: '/user/Databases/Mine', dir: true },
    file('/user/Databases/Mine/club.dat', 7, 1),               // the set differs in one file: it moves whole, renamed
    file('/user/Databases/Mine/staff.dat', 9, 1),
    file('/user/Databases/Mine/.notes', 3, 1, 'idbfs'),
    file('/user/Databases/Same/club.dat', 7, 1),               // the same set: left
    file('/user/settings.txt', 100, 5, 'idbfs'),               // there: the new address keeps its own
    { db: 'vault', key: '~part:abc:000000', part: true },
  ];
  const existing = new Map([
    ['vault /user/Beta.sav', { size: 10, mtime: 1 }], ['vault /user/Gamma.sav', { size: 21, mtime: 3 }],
    ['vault /user/Gamma (moved).sav', { size: 1, mtime: 1 }],
    ['idbfs /user/Databases', { dir: true }], ['vault /user/Databases/Mine/club.dat', { size: 8, mtime: 1 }],
    ['vault /user/Databases/Same/club.dat', { size: 7, mtime: 1 }], ['idbfs /user/settings.txt', { size: 90, mtime: 9 }],
  ]);
  const plan = planMove(incoming, existing);
  const to = (db, key) => plan.get(`${db} ${key}`);
  assert.equal(to('vault', '/user/Alpha.sav'), '/user/Alpha.sav');
  assert.equal(to('vault', '/user/Beta.sav'), null, 'the same file there: left');
  assert.equal(to('vault', '/user/Gamma.sav'), '/user/Gamma (moved 2).sav', 'another file there: a name of its own, never over one');
  assert.equal(to('vault', '/user/backups/Gamma.sav.1'), '/user/backups/Gamma.sav.1');
  assert.equal(to('idbfs', '/user/Databases'), null, 'a folder there: left');
  assert.equal(to('idbfs', '/user/Databases/Mine'), '/user/Databases/Mine (moved)');
  assert.equal(to('vault', '/user/Databases/Mine/club.dat'), '/user/Databases/Mine (moved)/club.dat');
  assert.equal(to('vault', '/user/Databases/Mine/staff.dat'), '/user/Databases/Mine (moved)/staff.dat', 'every file of the set');
  assert.equal(to('idbfs', '/user/Databases/Mine/.notes'), '/user/Databases/Mine (moved)/.notes', 'its notes too');
  assert.equal(to('vault', '/user/Databases/Same/club.dat'), null);
  assert.equal(to('idbfs', '/user/settings.txt'), null, 'the game\'s settings there: the new address keeps its own');
  assert.equal(to('vault', '~part:abc:000000'), '~part:abc:000000', 'a part keeps its key (its id is random)');
});

test('the settings that go: the page\'s choices, not its state', () => {
  for (const k of ['cm0102-lang', 'cm0102-stats', 'cm0102-anon', 'cm0102-tour-seen', 'cm0102-news-seen', 'cm0102-news-seen-features', 'cm0102-attribute-colours', 'cm0102-bar-folded', 'cm0102-shortlist-manager:Mine.sav'])
    assert.ok(movableSetting(k), k);
  for (const k of ['cm0102-visit', 'cm0102-vault', 'cm0102-start-reload', 'cm0102-cloud-kept', 'cm0102-moved', 'other']) assert.ok(!movableSetting(k), k);
});

test('the summary counts saves, older copies, data sets, tactics and other files; not the game\'s own settings', () => {
  const keys = ['/user/A.sav', '/user/B.sav', '/user/backups/A.sav.1', '/user/Databases/X/a.dat', '/user/Databases/X/b.dat', '/user/Databases/Y/a.dat',
    '/user/tactics/4-4-2X.tct', '/user/settings.txt', '/user/game.cfg', '/user/other/x.bin'];
  assert.deepEqual(moveSummary(keys), { saves: 2, older: 1, sets: 2, tactics: 1, other: 1 });
});

test('the server: files.json names the move; after five months the old address sends every visitor to the new one', async () => {
  const { createApp } = await import('../server.mjs');
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const tmp = mkdtempSync(join(tmpdir(), 'cm0102-move-test-'));
  mkdirSync(join(tmp, 'game')); mkdirSync(join(tmp, 'build'));
  writeFileSync(join(tmp, 'game', 'cm0102.exe'), 'MZ');
  writeFileSync(join(tmp, 'm.tsv'), 'x\t2\tcm0102.exe\n');
  let now = Date.parse('2026-12-10T00:00:00Z');
  const server = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'm.tsv'),
    move: { to: 'https://cm0102.app', from: ['https://old.example'], start: '2026-12-01' }, now: () => now });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  // A request with another Host (fetch does not let a page set it): node's http.
  const { request } = await import('node:http');
  const get = (path, host) => new Promise((ok, bad) => {
    const r = request(`${base}${path}`, { headers: host ? { host } : {} }, (res) => {
      let body = ''; res.on('data', (c) => { body += c; });
      res.on('end', () => ok({ status: res.statusCode, headers: { get: (k) => res.headers[k] }, json: async () => JSON.parse(body) }));
    });
    r.on('error', bad); r.end();
  });
  try {
    const files = await (await get('/files.json')).json();
    assert.deepEqual(files.move, { to: 'https://cm0102.app', from: ['https://old.example'], start: '2026-12-01', stops: '2027-03-01', ends: '2027-05-01' });
    assert.equal((await get('/', 'old.example')).status, 200, 'the notice period: the old address runs the page');
    const www = await get('/terms', 'www.cm0102.app');
    assert.equal(www.status, 301, 'www: one address (the sign-in knows only that one)');
    assert.equal(www.headers.get('location'), 'https://cm0102.app/terms');
    now = Date.parse('2027-05-02T00:00:00Z');
    const r = await get('/pricing?x=1', 'old.example');
    assert.equal(r.status, 301, 'five months on: sent on');
    assert.equal(r.headers.get('location'), 'https://cm0102.app/pricing?x=1');
    assert.equal((await get('/', 'cm0102.app')).status, 200, 'the new address itself: served');
    assert.equal((await get('/healthz', 'old.example')).status, 200, 'Fly\'s check still answers');
  } finally {
    server.close();
    rmSync(tmp, { recursive: true, force: true });
  }
});

// The owner's period (8 December 2026): the old address runs the game and Cloud Saves 12 months, then shows only the
// card, and never sends visitors on (CM_MOVE_STOPS_MONTHS=12, CM_MOVE_ENDS_MONTHS=none).
test('a longer period: CM_MOVE_STOPS_MONTHS and CM_MOVE_ENDS_MONTHS (none: never sent on)', () => {
  const env = { CM_MOVE_DATE: '2026-11-29', CM_PUBLIC_URL: 'https://cm0102.app', FLY_APP_NAME: 'cm0102-web' };
  const base = moveFromEnv(env);
  assert.deepEqual(base, { to: 'https://cm0102.app', from: ['https://cm0102-web.fly.dev'], start: '2026-11-29' }, 'unset: as before');
  assert.deepEqual(moveDates(base), { start: '2026-11-29', stops: '2027-02-28', ends: '2027-04-29' });
  assert.equal(moveFromEnv(env, 'preview'), null, 'never on the preview');
  assert.equal(moveFromEnv({ ...env, CM_MOVE_DATE: 'soon' }), null);
  const long = moveFromEnv({ ...env, CM_MOVE_STOPS_MONTHS: '12', CM_MOVE_ENDS_MONTHS: 'none' });
  assert.deepEqual(moveDates(long), { start: '2026-11-29', stops: '2027-11-29', ends: null });
  const at = (d, m = long) => movePhase(m, 'https://cm0102-web.fly.dev', Date.parse(`${d}T12:00:00Z`));
  assert.equal(at('2027-02-28'), 'notice', 'past the old 3 months: still the game');
  assert.equal(at('2027-04-29'), 'notice', 'past the old 5 months: still the game, not sent on');
  assert.equal(at('2027-11-28'), 'notice');
  assert.equal(at('2027-11-29'), 'moveOnly', '12 months on: the card only');
  assert.equal(at('2040-01-01'), 'moveOnly', 'never gone');
  // The page gets the dates from files.json (ends null) and works the phase out from them the same way.
  assert.equal(at('2040-01-01', { ...long, ...moveDates(long) }), 'moveOnly');
  assert.equal(at('2027-06-01', { ...long, ...moveDates(long) }), 'notice');
  // Ends as a number of months; a value that makes no sense is the default.
  assert.equal(moveDates(moveFromEnv({ ...env, CM_MOVE_STOPS_MONTHS: '12', CM_MOVE_ENDS_MONTHS: '18' })).ends, '2028-05-29');
  assert.deepEqual(moveDates(moveFromEnv({ ...env, CM_MOVE_STOPS_MONTHS: 'x', CM_MOVE_ENDS_MONTHS: '-1' })), moveDates(base));
  assert.equal(moveDates(moveFromEnv({ ...env, CM_MOVE_STOPS_MONTHS: '12' })).ends, '2027-11-29', 'ends never before stops');
});

test('the server with the longer period: no 301 at any date; the card only after 12 months; the old address keeps Cloud Saves', async () => {
  const { createApp } = await import('../server.mjs');
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const tmp = mkdtempSync(join(tmpdir(), 'cm0102-move-long-'));
  mkdirSync(join(tmp, 'game')); mkdirSync(join(tmp, 'build'));
  writeFileSync(join(tmp, 'game', 'cm0102.exe'), 'MZ');
  writeFileSync(join(tmp, 'm.tsv'), 'x\t2\tcm0102.exe\n');
  let now = Date.parse('2026-12-10T00:00:00Z');
  const move = moveFromEnv({ CM_MOVE_DATE: '2026-11-29', CM_PUBLIC_URL: 'https://cm0102.app', CM_MOVE_OLD: 'https://old.example',
    CM_MOVE_STOPS_MONTHS: '12', CM_MOVE_ENDS_MONTHS: 'none' });
  const server = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'm.tsv'), move, now: () => now });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const { request } = await import('node:http');
  const get = (path, host) => new Promise((ok, bad) => {
    const r = request(`${base}${path}`, { headers: host ? { host } : {} }, (res) => {
      let body = ''; res.on('data', (c) => { body += c; });
      res.on('end', () => ok({ status: res.statusCode, json: async () => JSON.parse(body) }));
    });
    r.on('error', bad); r.end();
  });
  try {
    const files = await (await get('/files.json')).json();
    assert.deepEqual(files.move, { to: 'https://cm0102.app', from: ['https://old.example'], start: '2026-11-29', stops: '2027-11-29', ends: null });
    for (const d of ['2026-12-10', '2027-04-30', '2027-11-30', '2031-01-01']) {
      now = Date.parse(`${d}T12:00:00Z`);
      assert.equal((await get('/pricing', 'old.example')).status, 200, `${d}: served, never sent on`);
    }
    assert.equal(movePhase(files.move, 'https://old.example', Date.parse('2027-12-01T00:00:00Z')), 'moveOnly', 'the page: the card only');
  } finally {
    server.close();
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('the note of a poll goes along, and an answer sent at either address counts as sent (C589)', () => {
  const k = 'cm0102-poll:2026-12-online-worlds';
  assert.ok(movableSetting(k));
  assert.ok(takesSetting(k, 'seen', null));
  assert.ok(takesSetting(k, 'sent', 'seen'), 'sent at the old address wins');
  assert.ok(!takesSetting(k, 'seen', 'sent'), 'sent at the new address stays');
  assert.ok(takesSetting('cm0102-lang', 'de', null));
  assert.ok(!takesSetting('cm0102-lang', 'de', 'en'), 'a choice made at the new address stays');
  assert.ok(!takesSetting('cm0102-visit', '1', null));
});
