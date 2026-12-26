// The Club Legends preview (preview.mjs, preview.js; web/deploy/README.md, "Preview"): the release of a site, the
// preview's gate, the release kept with each cloud save, the main site that never sends over nor brings in a save of a
// newer release, the reports marked Preview, and the feature that is the Club Legends' for good.
// Run: cd web && npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createCloud } from '../cloud.mjs';
import { createS3 } from '../s3.mjs';
import { createApp } from '../server.mjs';
import { STATE_KEY, createPreview, gameIn, gameOf, isNewer } from '../preview.mjs';
import { createEarly } from '../early.mjs';
import { createStats } from '../stats.mjs';
import { FEATURES } from '../features.js';
import { legendState } from '../early.js';
import { createCloudSync, planSync } from '../account.js';
import { fakeGoogle, fakeS3, fakeSaveBytes } from './fakes.mjs';
import { memFS } from './memfs.mjs';

test('the release of a site: bosman-base.txt or game.txt, and which is newer', () => {
  assert.equal(gameOf('# a comment 9.9.9\n94c47cdb51446b06a7d70fce8f23125dc945d04e Release 0.8.1 (tag v0.8.1)\n'), '0.8.1');
  assert.equal(gameOf('0.8.2\n'), '0.8.2');
  assert.equal(gameOf('no release here'), null);
  assert.equal(isNewer('0.8.2', '0.8.1'), true);
  assert.equal(isNewer('0.8.10', '0.8.9'), true, 'by number, not by letter');
  assert.equal(isNewer('0.8.1', '0.8.1'), false);
  assert.equal(isNewer('0.7.9', '0.8.1'), false);
  assert.equal(isNewer(undefined, '0.8.1'), false, 'a save from before the stamp is the oldest');
  assert.equal(isNewer('0.8.2', null), false, 'a site of no release takes every save as before');
  const dir = mkdtempSync(join(tmpdir(), 'cm0102-game-'));
  try {
    mkdirSync(join(dir, 'build'));
    mkdirSync(join(dir, 'docs/web-port'), { recursive: true });
    writeFileSync(join(dir, 'docs/web-port/bosman-base.txt'), 'abc Release 0.8.1 (tag v0.8.1)\n');
    assert.equal(gameIn(join(dir, 'build'), dir), '0.8.1', 'from the repository');
    writeFileSync(join(dir, 'build/game.txt'), '0.8.2\n');
    assert.equal(gameIn(join(dir, 'build'), dir), '0.8.2', 'the stage\'s game.txt first');
  } finally { rmSync(dir, { recursive: true, force: true }); }
  assert.match(gameIn('/nowhere', join(import.meta.dirname, '../..')), /^\d+\.\d+\.\d+$/, 'this repository names its release');
});

test('the preview says it runs (preview/state.json), and the main site offers it only while its release is newer', async () => {
  const objects = new Map();
  const s3 = { getBuffer: async (k) => objects.get(k) ?? null, put: async (k, b) => { objects.set(k, b); } };
  let clock = Date.parse('2026-12-08T10:00:00Z');
  const now = () => clock;
  await createPreview({ s3, game: '0.8.1', now }).mainRuns();          // the main site, at its start
  const preview = createPreview({ s3, channel: 'preview', url: 'https://preview.cm0102.app/', game: '0.8.2', now });
  const state = await preview.announce();
  assert.deepEqual(state, { url: 'https://preview.cm0102.app', game: '0.8.2', since: '2026-12-08T10:00:00.000Z', for: 'legends' });
  clock += 3600e3;
  assert.equal((await preview.announce()).since, '2026-12-08T10:00:00.000Z', 'a restart of the same release keeps its start');
  assert.equal(await preview.current(), null, 'the preview offers nothing itself');
  const main = createPreview({ s3, game: '0.8.1', now });
  assert.deepEqual(await main.current(), { url: 'https://preview.cm0102.app', game: '0.8.2', since: '2026-12-08T10:00:00.000Z' });
  const promoted = createPreview({ s3, game: '0.8.2', now });
  assert.equal(await promoted.current(), null, 'after the promote: the same release, nothing to offer');
  assert.equal(await createPreview({ s3: null, game: '0.8.1' }).current(), null, 'no bucket, no preview');
  assert.equal(await createPreview({ s3, channel: 'preview', url: null, game: '0.8.2' }).announce(), null, 'no address, nothing written');
  objects.set(STATE_KEY, Buffer.from(JSON.stringify({ url: 'javascript:alert(1)', game: '9.9.9' })));
  clock += 61e3;
  assert.equal(await main.current(), null, 'only an https address is offered');
});

test('the preview is the Club Legends\' for good: no day, never in early(), and its day cannot be set', async () => {
  const f = FEATURES.find((x) => x.key === 'preview');
  assert.equal(f?.legends, true);
  const objects = new Map();
  const s3 = { getWithEtag: async (k) => (objects.has(k) ? { body: objects.get(k), etag: 'e' } : null), put: async (k, b) => { objects.set(k, b); return true; } };
  const early = createEarly({ s3, features: [{ key: 'scout2', name: 'Scout 2' }, f], before: ['scout2', 'preview'] });
  assert.deepEqual(Object.keys(await early.early()), ['scout2']);
  assert.equal(JSON.parse(objects.get('early/features.json')).preview, undefined, 'no day written for it');
  await assert.rejects(early.set('preview', '2027-01-01'), /for good/);
  await assert.rejects(early.set('preview', null), /for good/);
  await assert.rejects(early.change([{ key: 'preview', legends: '2026-12-01', everyone: '2027-01-01', was: { legends: null, everyone: null } }]), /for good/);
  assert.equal(legendState({ early: { legend: true } }), 'early');
  assert.equal(legendState({ early: { legend: false } }), 'locked');
  assert.equal(legendState(null), 'locked');
});

test('a report of the preview says so (channel, release); the main site\'s does not', async () => {
  const stats = createStats({ tag: { channel: 'preview', game: '0.8.2' }, log: () => {} });
  await stats.report({ message: 'boom', engine: 'jspi x', anon: '12345678-1234-1234-1234-123456789abc' }, null, 'Chrome');
  await stats.send({ message: 'boom 2', anon: '12345678-1234-1234-1234-123456789abc' }, null, 'Chrome');
  const reports = (await stats.summary()).reports;
  assert.equal(reports.length, 2);
  assert.ok(reports.every((r) => r.channel === 'preview' && r.game === '0.8.2'), JSON.stringify(reports));
  const main = createStats({ log: () => {} });
  await main.report({ message: 'boom', anon: '12345678-1234-1234-1234-123456789abd' }, null, 'Chrome');
  assert.equal((await main.summary()).reports[0].channel, undefined);
});

// Two sites on one bucket: the main one (0.8.1, offers the preview) and the preview (0.8.2, CM_CHANNEL=preview).
let tmp, s3fake, google, main, prev, mainBase, prevBase, sites;
const LEGEND = 'legend@example.com', SQUAD = 'squad@example.com';
before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-preview-test-'));
  mkdirSync(join(tmp, 'game'));
  writeFileSync(join(tmp, 'manifest.tsv'), '');
  for (const [dir, game] of [['main', '0.8.1'], ['prev', '0.8.2']]) {
    mkdirSync(join(tmp, dir));
    writeFileSync(join(tmp, dir, 'game.txt'), `${game}\n`);
  }
  s3fake = await fakeS3();
  google = await fakeGoogle();
  const s3 = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  const site = (game, channel) => {
    const preview = createPreview({ s3, channel, url: 'https://preview.cm0102.app', game, cacheMs: 0 });
    const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 'x'.repeat(40),
      cloudUsers: [LEGEND, SQUAD], google: google.google, log: () => {}, isAdmin: (email) => email === LEGEND, game, preview });
    return { preview, cloud };
  };
  const m = site('0.8.1', null), p = site('0.8.2', 'preview');
  sites = { m, p, site };
  await m.preview.mainRuns();                                          // the main site, at its start
  await p.preview.announce();
  main = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'main'), manifestPath: join(tmp, 'manifest.tsv'), cloud: m.cloud });
  prev = createApp({ channel: 'preview', gameDir: join(tmp, 'game'), buildDir: join(tmp, 'prev'), manifestPath: join(tmp, 'manifest.tsv'), cloud: p.cloud });
  await new Promise((r) => main.listen(0, '127.0.0.1', r));
  await new Promise((r) => prev.listen(0, '127.0.0.1', r));
  mainBase = `http://127.0.0.1:${main.address().port}`;
  prevBase = `http://127.0.0.1:${prev.address().port}`;
});
after(() => { main.close(); prev.close(); s3fake.close(); google.close(); rmSync(tmp, { recursive: true, force: true }); });

// game: the release the page loaded, as account.js names it on each sync call (x-cm-game).
function browser(at, game = null) {
  const jar = new Map();
  const tab = game ? { 'x-cm-game': game } : {};
  const keep = (r) => {
    for (const c of r.headers.getSetCookie()) {
      const [pair, ...attrs] = c.split('; ');
      const [k, v] = [pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1)];
      if (attrs.includes('Max-Age=0') || v === '') jar.delete(k); else jar.set(k, v);
    }
    return r;
  };
  const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
  return {
    get: (path) => fetch(path.startsWith('http') ? path : `${at}${path}`, { redirect: 'manual', headers: { cookie: cookie(), ...tab } }).then(keep),
    send: (method, path, body, headers = {}) => fetch(`${at}${path}`, { method, body, redirect: 'manual', headers: { cookie: cookie(), 'x-cm': '1', ...tab, ...headers } }).then(keep),
    async signIn(user) {
      google.user = user;
      const start = await this.get('/auth/google/start?mode=page');
      const atGoogle = await fetch(start.headers.get('location'), { redirect: 'manual' });
      return this.get(atGoogle.headers.get('location'));
    },
  };
}

test('the preview\'s game is for a Club Legend or an admin; the page and the sign-in are for everyone; the main site is as before', async () => {
  for (const path of ['/files.json', '/engine/cm0102_recomp.wasm', '/game/Data/index.dat']) {
    const r = await fetch(`${prevBase}${path}`);
    assert.equal(r.status, 403, path);
    assert.deepEqual(await r.json(), { error: 'the preview is for Club Legends', preview: true, for: 'legends', signedIn: false, main: 'https://cm0102.app' });
  }
  assert.equal((await fetch(`${prevBase}/`)).status, 200, 'the page');
  assert.equal((await fetch(`${prevBase}/preview.js`)).status, 200);
  const squad = browser(prevBase, '0.8.2');
  await squad.signIn({ sub: '3000001', email: SQUAD, email_verified: true, name: 'Squad' });
  const r = await squad.get('/files.json');
  assert.equal(r.status, 403, 'a Squad Player');
  assert.equal((await r.json()).signedIn, true);
  const legend = browser(prevBase, '0.8.2');
  await legend.signIn({ sub: '3000002', email: LEGEND, email_verified: true, name: 'Legend' });
  const files = await legend.get('/files.json');
  assert.equal(files.status, 200, 'a Club Legend (an admin is one)');
  assert.deepEqual([(await files.json()).channel, 0], ['preview', 0]);
  const mainFiles = await fetch(`${mainBase}/files.json`);
  assert.equal(mainFiles.status, 200, 'the main site: for everyone, signed out too');
  const j = await mainFiles.json();
  assert.deepEqual([j.game, j.channel], ['0.8.1', null]);
});

test('the main site offers the preview while it runs: in /api/me, with its release and address', async () => {
  const out = await (await fetch(`${mainBase}/api/me`)).json();
  assert.deepEqual(out.preview, { url: 'https://preview.cm0102.app', game: '0.8.2', since: out.preview.since });
  const b = browser(mainBase);
  await b.signIn({ sub: '3000003', email: SQUAD, email_verified: true, name: 'Squad' });
  assert.equal((await (await b.get('/api/me')).json()).preview.game, '0.8.2', 'everyone signed in sees it (the locked line)');
  assert.equal((await (await fetch(`${prevBase}/api/me`)).json()).preview, undefined, 'the preview offers nothing');
});

test('each save keeps its release; the main site never sends over a save of the preview\'s, and lists it as newer', async () => {
  const user = { sub: '3000010', email: LEGEND, email_verified: true, name: 'Legend' };
  const p = browser(prevBase, '0.8.2'), m = browser(mainBase);
  await p.signIn(user);
  await m.signIn(user);
  const raw = fakeSaveBytes(31), gz = gzipSync(raw);
  // The main site's save first: stamped 0.8.1. The preview may send over it (an older release).
  let r = await m.send('PUT', '/api/saves/Career.sav', gz, { 'x-base-etag': 'none', 'x-save-time': '1765000000000' });
  assert.equal(r.status, 200, await r.clone().text());
  const key = `saves/3000010/${Buffer.from('Career.sav').toString('base64url')}.gz`;
  assert.equal(s3fake.objects.get(key).meta['x-amz-meta-game'], '0.8.1', 'the release that made it');
  const mainList = (await (await p.get('/api/saves')).json()).saves;
  assert.equal(mainList[0].newer, undefined, 'the preview takes the main site\'s save');
  r = await p.send('PUT', '/api/saves/Career.sav', gzipSync(fakeSaveBytes(32)), { 'x-base-etag': mainList[0].etag, 'x-save-time': '1765000100000' });
  assert.equal(r.status, 200, await r.clone().text());
  // On the main site: listed as newer, and never sent over, through the server or straight.
  const list = (await (await m.get('/api/saves')).json()).saves;
  assert.deepEqual([list[0].name, list[0].game, list[0].newer], ['Career.sav', '0.8.2', true]);
  r = await m.send('PUT', '/api/saves/Career.sav', gzipSync(fakeSaveBytes(33)), { 'x-base-etag': list[0].etag, 'x-save-time': '1765000200000' });
  assert.equal(r.status, 409);
  assert.deepEqual(await r.json(), { error: 'newer', game: '0.8.2' });
  r = await m.send('PUT', '/api/saves/Career.sav', gzipSync(fakeSaveBytes(33)), { 'x-save-time': '1765000200000' });
  assert.equal(r.status, 409, 'without a base etag too');
  r = await m.send('POST', '/api/saves/Career.sav?direct=put', JSON.stringify({ size: 100, rawSize: raw.length, saved: 1765000200000, base: list[0].etag }), { 'content-type': 'application/json' });
  if (r.status !== 200 || (await r.clone().json()).direct !== false) {
    assert.equal(r.status, 409, 'straight to the store: no link');
    assert.equal((await r.json()).error, 'newer');
  }
  // The direct link of the preview names its release.
  r = await p.send('POST', '/api/saves/Other.sav?direct=put', JSON.stringify({ size: 100, rawSize: raw.length, saved: 1765000300000, base: 'none' }), { 'content-type': 'application/json' });
  const link = await r.json();
  if (link.direct) assert.equal(link.headers['x-amz-meta-game'], '0.8.2');
});

test('the page\'s plan: a save of a newer release stays in the cloud; one played here goes aside before the game starts', () => {
  const c = { etag: '"P1"', rawSize: 10, saved: 9000, game: '0.8.2', newer: true };
  const l = { size: 20, mtime: 8000 };
  let plan = planSync(new Map(), new Map([['Career.sav', c]]), {});
  assert.deepEqual(plan.jobs, [], 'never brought here');
  plan = planSync(new Map([['Career.sav', l]]), new Map([['Career.sav', c]]), { 'Career.sav': { etag: '"M1"', size: 20, mtime: 8000 } });
  assert.deepEqual(plan.jobs, [], 'unchanged here: nothing moves');
  const changed = { 'Career.sav': { etag: '"M1"', size: 10, mtime: 1000 } };
  plan = planSync(new Map([['Career.sav', l]]), new Map([['Career.sav', c]]), changed);
  assert.deepEqual(plan.jobs.map((j) => `${j.do} ${j.name}`), ['aside Career.sav']);
  plan = planSync(new Map([['Career.sav', l]]), new Map([['Career.sav', c]]), changed, { replace: false });
  assert.deepEqual(plan.jobs, [], 'while the game runs it waits');
  plan = planSync(new Map([['Career.sav', l]]), new Map([['Career.sav', c]]), {});
  assert.deepEqual(plan.jobs.map((j) => j.do), ['aside'], 'never synced here: the game here goes aside too');
  const same = { ...c, newer: undefined };
  plan = planSync(new Map(), new Map([['Career.sav', same]]), {});
  assert.deepEqual(plan.jobs.map((j) => j.do), ['down'], 'once this site runs that release: like any other save');
});

for (const [there, aside] of [[[], 'Career (main site).sav'], [['Career (main site).sav'], 'Career (main site) (2).sav']]) test(`the sync sets the game played here aside as "<name> (main site).sav" and sends it under that name${there.length ? '; not the name of a save that cannot be read here (review C565)' : ''}`, async () => {
  const realFetch = globalThis.fetch, puts = [];
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
  globalThis.fetch = async (url, opts = {}) => {
    const u = new URL(url, 'http://page'), method = opts.method ?? 'GET';
    if (u.pathname === '/api/saves' && method === 'GET') return json({ saves: [{ name: 'Career.sav', etag: '"P1"', rawSize: 9, saved: 9000, game: '0.8.2', newer: true }], maxSaves: 30, store: 's1' });
    if (method === 'PUT') { puts.push(decodeURIComponent(u.pathname.split('/').pop())); return json({ etag: '"A1"', size: 10 }); }
    if (u.searchParams.get('direct') === 'put') return json({ direct: false });
    return json({ error: 'not here' }, 404);
  };
  try {
    const FS = memFS(), toasts = [];
    FS.writeFile('/user/Career.sav', fakeSaveBytes(40));
    FS.utime('/user/Career.sav', 8000, 8000);
    FS.writeFile('/user/.cloud-sync.json', JSON.stringify({ account: 'a@example.com', store: 's1', saves: { 'Career.sav': { etag: '"M1"', size: 1, mtime: 1000 } } }));
    const sync = createCloudSync({ FS, sync: () => {}, log: () => {}, toast: (t) => toasts.push(t), account: 'a@example.com', unreadable: () => new Map(there.map((n) => [n, { size: 9, mtime: 1 }])) });
    const jobs = await sync.run({ replace: true });
    assert.deepEqual(jobs.map((j) => `${j.do} ${j.name}`), ['aside Career.sav']);
    assert.equal(FS.files.has('/user/Career.sav'), false, 'the preview\'s name is free here');
    assert.equal(FS.files.has(`/user/${aside}`), true, 'the game played here is kept');
    assert.deepEqual(puts, [aside], 'sent under its new name, never over the preview\'s');
    assert.equal(toasts.length, 1);
    assert.deepEqual(sync.newer(), [{ name: 'Career.sav', game: '0.8.2' }]);
    const again = await sync.run({ replace: true });
    assert.deepEqual(again.map((j) => j.do), [], 'the next sync moves nothing');
  } finally { globalThis.fetch = realFetch; }
});

test('C30: a save the preview sent after the list is not fetched into the main site: the server refuses it, the page writes nothing', async () => {
  const user = { sub: '3000020', email: LEGEND, email_verified: true, name: 'Legend' };
  const p = browser(prevBase, '0.8.2'), m = browser(mainBase);
  await p.signIn(user);
  await m.signIn(user);
  let r = await p.send('PUT', '/api/saves/Race.sav', gzipSync(fakeSaveBytes(41)), { 'x-base-etag': 'none', 'x-save-time': '1765000400000' });
  assert.equal(r.status, 200);
  r = await m.get('/api/saves/Race.sav');
  assert.equal(r.status, 409, 'through the server');
  assert.deepEqual(await r.json(), { error: 'newer', game: '0.8.2' });
  r = await m.get('/api/saves/Race.sav?direct=get');
  assert.ok(r.status === 409 || (await r.clone().json()).direct === false, 'no link to it either');
  if (r.status === 409) assert.equal((await r.json()).error, 'newer');
  r = await m.get('/api/saves/Race.sav?file=1');
  assert.equal(r.status, 200, 'the player\'s own download (Saved games, Download) still gets it');
});

test('C30: the page\'s down() of a save that became newer after the list writes nothing; kept twice sends nothing', async () => {
  const realFetch = globalThis.fetch, sent = [];
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
  globalThis.fetch = async (url, opts = {}) => {
    const u = new URL(url, 'http://page'), method = opts.method ?? 'GET';
    if (u.pathname === '/api/saves' && method === 'GET') return json({ saves: [{ name: 'Race.sav', etag: '"M2"', rawSize: 9, saved: 9000, game: '0.8.1' }], maxSaves: 30, store: 's1' });
    if (method === 'GET' && u.pathname.startsWith('/api/saves/')) return json({ error: 'newer', game: '0.8.2' }, 409);
    if (method !== 'GET') { sent.push(u.pathname); return json({ etag: '"X"', size: 1 }); }
    return json({ error: 'not here' }, 404);
  };
  try {
    for (const local of [false, true]) {
      const FS = memFS();
      if (local) {
        FS.writeFile('/user/Race.sav', fakeSaveBytes(42));
        FS.utime('/user/Race.sav', 8000, 8000);
        FS.writeFile('/user/.cloud-sync.json', JSON.stringify({ account: 'a@example.com', store: 's1', saves: { 'Race.sav': { etag: '"M1"', size: 1, mtime: 1000 } } }));
      }
      const sync = createCloudSync({ FS, sync: () => {}, log: () => {}, toast: () => {}, account: 'a@example.com' });
      const jobs = await sync.run({ replace: true });
      assert.deepEqual(jobs.map((j) => j.do), [local ? 'both' : 'down']);
      const files = [...FS.files.keys()].filter((f) => f.endsWith('.sav'));
      assert.deepEqual(files, local ? ['/user/Race.sav'] : [], 'nothing of the newer release written here');
      assert.deepEqual(sent, [], 'and nothing sent with this site\'s stamp');
    }
  } finally { globalThis.fetch = realFetch; }
});

test('C29: a preview withdrawn without a promote: no offer on the main site, its saves held for good but downloadable, its address sends to the main site', async () => {
  const { m, p, site } = sites;
  await p.preview.withdraw();
  assert.equal(await m.preview.current(), null, 'no offer');
  assert.equal((await (await fetch(`${mainBase}/api/me`)).json()).preview, undefined);
  const user = { sub: '3000010', email: LEGEND, email_verified: true, name: 'Legend' };
  const b = browser(mainBase);
  await b.signIn(user);
  const career = (await (await b.get('/api/saves')).json()).saves.find((x) => x.name === 'Career.sav');
  assert.deepEqual([career.game, career.newer, career.withdrawn], ['0.8.2', true, true], 'held, and said to be of a withdrawn preview');
  assert.equal((await b.get('/api/saves/Career.sav?file=1')).status, 200, 'a download for the player');
  // Held on the main site for good, whatever preview runs next; a site of that very number takes its own saves.
  assert.equal(await m.preview.held('0.8.2'), true);
  assert.equal(await m.preview.held('0.8.1'), false);
  const same = site('0.8.2', null);
  assert.equal(await same.preview.held('0.8.2'), false, 'never locked out of the saves it makes itself');
  assert.equal(await createPreview({ s3: p.preview.s3, channel: 'preview', url: 'https://preview.cm0102.app', game: '0.8.2', cacheMs: 0 }).announce(), null,
    'a withdrawn number is not offered again');
  // The stopped preview (CM_PREVIEW_STOPPED) sends every visitor to the main site, Fly's check aside.
  const stopped = createApp({ channel: 'preview', stopped: true, gameDir: join(tmp, 'game'), buildDir: join(tmp, 'prev'), manifestPath: join(tmp, 'manifest.tsv'), cloud: p.cloud });
  await new Promise((r) => stopped.listen(0, '127.0.0.1', r));
  try {
    const at = `http://127.0.0.1:${stopped.address().port}`;
    const r = await fetch(`${at}/files.json`, { redirect: 'manual' });
    assert.equal(r.status, 302);
    assert.equal(r.headers.get('location'), 'https://cm0102.app/');
    assert.equal((await fetch(`${at}/healthz`)).status, 200);
  } finally { stopped.close(); }
  // A new preview of the next release is offered again.
  const next = createPreview({ s3: p.preview.s3, channel: 'preview', url: 'https://preview.cm0102.app', game: '0.8.3', cacheMs: 0 });
  await next.announce();
  assert.equal((await m.preview.current())?.game, '0.8.3');
});

test('C29 (again): a preview already promoted cannot be withdrawn: the main site\'s own release never goes on the withdrawn list', async () => {
  const objects = new Map();
  const s3 = { getBuffer: async (k) => objects.get(k) ?? null, put: async (k, b) => { objects.set(k, b); } };
  const main = createPreview({ s3, game: '0.8.2', cacheMs: 0 });
  await main.mainRuns();                                         // the main site, at its start: it runs 0.8.2 now
  const preview = createPreview({ s3, channel: 'preview', url: 'https://preview.cm0102.app', game: '0.8.2', cacheMs: 0 });
  assert.equal(await preview.withdraw(), null, 'refused: everyone has that release');
  assert.equal(objects.has('preview/withdrawn.json'), false);
  const later = createPreview({ s3, game: '0.8.3', cacheMs: 0 });
  assert.equal(await later.held('0.8.2'), false, 'the main site moves on: its saves of 0.8.2 are its own');
  // A preview ahead of the main site is withdrawn as before.
  const ahead = createPreview({ s3, channel: 'preview', url: 'https://preview.cm0102.app', game: '0.8.4', cacheMs: 0 });
  assert.ok(await ahead.withdraw());
  assert.equal(await later.held('0.8.4'), true);
});
