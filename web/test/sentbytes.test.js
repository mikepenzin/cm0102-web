// The bytes the server sends a day, by kind and region (sentbytes.mjs, stats.mjs bytesSent, server.mjs). Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createApp } from '../server.mjs';
import { createStats, mergeStats } from '../stats.mjs';
import { kindOf } from '../sentbytes.mjs';

const KEY = 'stats/stats.json', DAY = '2027-01-02', T0 = Date.parse(`${DAY}T10:00:00Z`), BIG = 30e6;
const memory = (objects = new Map()) => ({ objects, puts: 0, get: async (k) => objects.get(k) ?? null, async put(k, b) { if (k === KEY) this.puts++; objects.set(k, b); } });
const stored = (store) => JSON.parse(store.objects.get(KEY).toString());
const soon = async (cond) => { for (let i = 0; i < 200 && !cond(); i++) await new Promise((r) => setTimeout(r, 10)); assert.ok(cond(), 'in time'); };

test('each address of the site has its kind', () => {
  for (const [path, kind] of [['/game/Sounds/goal.wav', 'sounds'], ['/game/Pictures/bg01.rgn', 'pictures'], ['/game/History/ac_Trophy.hsr', 'pictures'], ['/game/Data/game.mbr', 'pictures'],
    ['/game/Data/staff.dat', 'game'], ['/game/cm0102.exe', 'game'], ['/engine/cm0102_recomp.wasm', 'engine'], ['/engine/asyncify/cm0102_recomp.js', 'engine'], ['/', 'page'], ['/loader.js', 'page'],
    ['/saves.js', 'page'], ['/app/main-X.js', 'page'], ['/files.json', 'page'], ['/api/saves/My%20Save.sav', 'saves'], ['/api/me', 'other'], ['/admin', 'other'], ['/admin-early.js', 'other'], ['/s/abc', 'other']])
    assert.equal(kindOf(path), kind, path);
});

// A site of two files, and what a client on a bare connection took of an answer.
async function site(t, stats) {
  const tmp = mkdtempSync(join(tmpdir(), 'cm0102-bytes-')), files = { 'cm0102.exe': Buffer.alloc(5000, 1), 'Sounds/goal.wav': Buffer.alloc(BIG, 2) };
  for (const [p, b] of Object.entries(files)) { mkdirSync(dirname(join(tmp, p)), { recursive: true }); writeFileSync(join(tmp, p), b); }
  writeFileSync(join(tmp, 'manifest.tsv'), Object.entries(files).map(([p, b]) => `${createHash('sha256').update(b).digest('hex')}\t${b.length}\t${p}\n`).join(''));
  const server = createApp({ gameDir: tmp, buildDir: join(tmp, 'none'), manifestPath: join(tmp, 'manifest.tsv'), stats, log: () => {} });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => { server.close(); server.closeAllConnections(); rmSync(tmp, { recursive: true, force: true }); });
  const { port } = server.address();
  const ask = (path, { region = 'fra', stop = Infinity } = {}) => new Promise((done, fail) => {
    let n = 0;
    const c = net.connect(port, '127.0.0.1', () => c.write(`GET ${path} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n${region ? `Fly-Region: ${region}\r\n` : ''}\r\n`));
    c.on('data', (b) => { n += b.length; if (n > stop) c.destroy(); });
    c.on('close', () => done(n));
    c.on('error', fail);
  });
  return { ask, port };
}

test('the bytes of an answer are those the client got, with its headers; of a cut download what left the server, not the whole file', async (t) => {
  const seen = [], { ask, port } = await site(t, { bytesSent: (...a) => seen.push(a) });
  const exe = await ask('/game/cm0102.exe');
  await soon(() => seen.length === 1);
  assert.deepEqual(seen.pop(), ['fra', 'game', exe]);
  const cut = await ask('/game/Sounds/goal.wav', { region: 'gru', stop: 2e6 });
  await soon(() => seen.length === 1);
  const [region, kind, n] = seen.pop();
  assert.deepEqual([region, kind], ['gru', 'sounds']);
  assert.ok(n >= cut && n < BIG / 2, `${n} bytes counted, ${cut} got, of ${BIG}`);       // the rest: on its way in the system's buffers
  for (const region of [null, 'Frankfurt', 'FRA']) await ask('/game/cm0102.exe', { region });
  await soon(() => seen.length === 3);
  assert.deepEqual([...new Set(seen.splice(0).map((s) => s[0]))], ['none'], 'no region of Fly');
  // Two answers on one connection, and Fly's health check between them, which is not counted.
  const agent = new http.Agent({ keepAlive: true, maxSockets: 1 });
  const get = (path) => new Promise((r) => http.get({ port, path, agent, headers: { 'Fly-Region': 'fra' } }, (res) => { let b = 0; res.on('data', (d) => { b += d.length; }); res.on('end', () => r(b)); }));
  for (const p of ['/game/cm0102.exe', '/healthz', '/game/cm0102.exe']) { await get(p); await new Promise((r) => setTimeout(r, 30)); }
  agent.destroy();
  assert.equal(seen.length, 2);
  for (const [, , bytes] of seen) assert.ok(bytes > 5000 && bytes < 5600, `${bytes}`);
});

test('the totals of a day reach the store, by region and kind, and nothing else of a request', async (t) => {
  const store = memory(), s = createStats({ store, now: () => T0, log: () => {} });
  await s.ready;
  const { ask } = await site(t, s), got = await ask('/game/cm0102.exe') + await ask('/game/cm0102.exe');
  await new Promise((r) => setTimeout(r, 50));
  await s.stop();
  assert.deepEqual(stored(store).days[DAY].sent, { 'fra game': got });
  assert.doesNotMatch(store.objects.get(KEY).toString(), /cm0102\.exe|127\.0\.0\.1/);
  assert.deepEqual((await s.summary()).days.at(-1).sent, { 'fra game': got });
});

test('the counts alone are written every ten minutes, with other changes at once, and when the server stops', async () => {
  let now = T0;
  const store = memory(), s = createStats({ store, now: () => now, log: () => {} });
  await s.ready;
  s.bytesSent('fra', 'game', 100);
  now += 2 * 60e3;
  assert.equal(await s.flush(), false);
  assert.equal((await s.summary()).days.at(-1).sent, undefined, 'not before: the admin page\'s own question would change its answer each time');
  now += 2 * 60e3;
  assert.equal(await s.flush(), false);
  now += 7 * 60e3;
  assert.equal(await s.flush(), true);
  assert.equal(stored(store).days[DAY].sent['fra game'], 100);
  s.bytesSent('fra', 'game', 1);
  await s.choice(true);
  assert.equal(await s.flush(), true, 'with an answer to the question about the statistics');
  assert.equal(stored(store).days[DAY].sent['fra game'], 101);
  s.bytesSent('fra', 'page', 7);
  await s.stop();
  assert.deepEqual(stored(store).days[DAY].sent, { 'fra game': 101, 'fra page': 7 });
  assert.equal(store.puts, 3);
});

test('two machines: the bytes of both, each once, also when a write fails; a machine of before leaves them', async () => {
  const store = memory(), a = createStats({ store, now: () => T0, log: () => {} }), b = createStats({ store, now: () => T0, log: () => {} });
  await Promise.all([a.ready, b.ready]);
  a.bytesSent('fra', 'game', 100); b.bytesSent('fra', 'game', 30); b.bytesSent('gru', 'sounds', 5);
  await a.stop(); await b.stop();
  a.bytesSent('fra', 'game', 1);
  const put = store.put;
  store.put = async () => { throw new Error('the store is away'); };
  await a.stop();
  store.put = put;
  await a.stop(); await b.stop();
  assert.deepEqual(stored(store).days[DAY].sent, { 'fra game': 131, 'gru sounds': 5 });
  // The server of the release before, at the same time, does not know them: its day has none, and theirs stay.
  const base = { people: {}, days: {} }, mine = { people: {}, days: { [DAY]: { seconds: 60 } } };
  assert.deepEqual(mergeStats(base, mine, stored(store)).days[DAY].sent, { 'fra game': 131, 'gru sounds': 5 });
});

test('the counts go after 90 days, and the regions of a day have a bound', async () => {
  let now = T0;
  const store = memory(), s = createStats({ store, now: () => now, log: () => {} });
  await s.ready;
  for (let i = 0; i < 100; i++) s.bytesSent(`a${String.fromCharCode(97 + i % 26)}${String.fromCharCode(97 + Math.floor(i / 26))}`, 'page', 1);
  await s.stop();
  const sent = stored(store).days[DAY].sent;
  assert.equal(Object.keys(sent).length, 61);
  assert.equal(sent['none page'], 40);
  now += 92 * 86400e3;
  s.bytesSent('fra', 'page', 1);
  await s.stop();
  assert.equal(Object.keys(stored(store).days[DAY].sent ?? {}).length, 0);
});
