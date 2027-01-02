// The preview for every signed-in player (web/deploy/README.md, "Preview"; cloud-deploy.sh --preview --players): who the
// deploy may open it to, the gate, what a player who is no admin still cannot do, shut again, no search engine.
// Made-up accounts only. Run: cd web && npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCloud } from '../cloud.mjs';
import { createS3 } from '../s3.mjs';
import { createApp } from '../server.mjs';
import { createPreview, shareSite, weekLive } from '../preview.mjs';
import { createStats } from '../stats.mjs';
import { createBackgrounds } from '../backgrounds.mjs';
import { fakeGoogle, fakeS3 } from './fakes.mjs';

const WEB = join(dirname(fileURLToPath(import.meta.url)), '..');
const mem = () => {
  const objects = new Map();
  return { objects, getBuffer: async (k) => objects.get(k) ?? null, put: async (k, b) => { objects.set(k, b); } };
};
const at = (s3, game, audienceFor) => createPreview({ s3, channel: 'preview', url: 'https://preview.cm0102.app', game, audienceFor, cacheMs: 0 });

test('--players: every signed-in player on the main site\'s own release, by the deploy\'s flag only', async () => {
  const s3 = mem();
  await createPreview({ s3, game: '0.8.1' }).mainRuns();
  assert.equal(await at(s3, '0.8.1', 'players').audience(), 'players');
  assert.equal(await at(s3, '0.8.1', null).audience(), 'admins', 'never by itself');
  for (const odd of ['', 'Players', 'everyone', 'player']) assert.equal(await at(s3, '0.8.1', odd).audience(), 'admins', `"${odd}" is no flag`);
  assert.equal(await at(s3, '0.8.1', 'admins').audience(), 'admins', 'back to admins');
  assert.equal(await at(s3, '0.8.2', 'players').audience(), 'admins', 'a Bosman update goes to Club Legends first: refused, admins only');
  assert.equal(await at(mem(), '0.8.1', 'players').audience(), 'admins', 'the main site\'s release not known: the safe side');
});

test('the main site never offers a preview for the players', async () => {
  const s3 = mem(), main = createPreview({ s3, game: '0.8.1', cacheMs: 0 });
  await main.mainRuns();
  for (const game of ['0.8.1', '0.8.2']) {
    await at(s3, game, 'players').announce();
    assert.equal(await main.current(), null, game);
  }
});

test('Christmas on the preview: CM_CHRISTMAS_PREVIEW=off does not take the week from the players it is open to', () => {
  assert.equal(weekLive(null, {}), true, 'the main site');
  assert.equal(weekLive('preview', {}), true);
  assert.equal(weekLive('preview', { CM_CHRISTMAS_PREVIEW: 'off' }), false, 'for admins, or Club Legends: as before');
  assert.equal(weekLive('preview', { CM_CHRISTMAS_PREVIEW: 'off', CM_PREVIEW_FOR: 'players' }), true, 'the main site\'s levels');
});

test('C328: a link shared on the preview names the main site, which reads the same store', () => {
  assert.equal(shareSite(null, { CM_PUBLIC_URL: 'https://cm0102.app/' }), 'https://cm0102.app', 'the main site: its own address');
  assert.equal(shareSite(null, {}), '', 'no address set: the request\'s');
  assert.equal(shareSite('preview', { CM_PUBLIC_URL: 'https://preview.cm0102.app' }), 'https://cm0102.app');
  assert.equal(shareSite('preview', { CM_PUBLIC_URL: 'https://preview.example', CM_MAIN_URL: 'https://main.example/' }), 'https://main.example');
  const server = readFileSync(join(WEB, 'server.mjs'), 'utf8');
  assert.equal(server.match(/site: \(\) => shareSite\(channel, process\.env\)/g)?.length, 2, 'Season review\'s and the diary\'s links, and the year card\'s');
});

const ADMIN = { sub: '7000001', email: 'admin@example.com' }, PLAYER = { sub: '7000002', email: 'player@example.com' },
  LEGEND = { sub: '7000004', email: 'legend@example.com' };
let tmp, s3fake, google, s3, prev, main, audience = 'players', clock = 0;
async function site(channel, opts = {}) {
  const isAdmin = (e) => e === ADMIN.email;
  const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: `${channel}`.padEnd(40, 'x'), google: google.google,
    log: () => {}, isAdmin, game: '0.8.1', pretendOn: channel === 'preview' });
  const backgrounds = createBackgrounds({ s3, log: () => {}, userOf: (req) => cloud.liveUserOf(req), levelOf: async (u) => (await cloud.planOf(u)).level,
    isAdmin: (req) => isAdmin(cloud.userOf(req)?.email) });
  const app = createApp({ channel, previewAudience: async () => { if (audience === 'throws') throw new Error('x'); return audience; }, admins: [ADMIN.email], adminToken: 'a made up admin token',
    stats: createStats({ log: () => {} }), backgrounds, gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'), cloud, log: () => {}, ...opts });
  await new Promise((r) => app.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.address().port}`;
  const signIn = async (who) => {
    google.user = { ...who, email_verified: true, name: 'Made Up' };
    const jar = [], hop = async (url) => { const r = await fetch(url, { redirect: 'manual', headers: { cookie: jar.join('; ') } }); jar.push(...r.headers.getSetCookie().map((c) => c.split(';')[0])); return r; };
    const back = (await fetch((await hop(`${base}/auth/google/start?mode=page`)).headers.get('location'), { redirect: 'manual' })).headers.get('location');
    await hop(back);
    return (path, o = {}) => fetch(`${base}${path}`, { redirect: 'manual', ...o, headers: { cookie: jar.join('; '), ...o.headers },
      ...(o.body ? { body: JSON.stringify(o.body) } : {}) });
  };
  return { app, cloud, signIn, out: (path, o) => fetch(`${base}${path}`, o) };
}
const GAME = ['/files.json', '/engine/cm0102_recomp.wasm', '/game/Data/a.dat'];
const codes = async (as) => Promise.all(GAME.map(async (p) => (await as(p)).status));
const all = (n) => GAME.map(() => n), IN = all(200), SHUT = all(403);
// The minute's memory of an account, gone: what the preview's server does a minute later.
async function aMinuteLater(fn) { const real = Date.now; clock += 61000; Date.now = () => real() + clock; try { return await fn(); } finally { Date.now = real; } }

before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-players-'));
  mkdirSync(join(tmp, 'game', 'Data'), { recursive: true });
  mkdirSync(join(tmp, 'build'));
  writeFileSync(join(tmp, 'game', 'Data', 'a.dat'), 'x');
  writeFileSync(join(tmp, 'manifest.tsv'), `${'0'.repeat(64)}\t1\tData/a.dat\n`);
  for (const f of ['cm0102_recomp.js', 'cm0102_recomp.wasm']) writeFileSync(join(tmp, 'build', f), 'x');
  s3fake = await fakeS3();
  google = await fakeGoogle();
  s3 = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  prev = await site('preview');
  main = await site(null);
  await s3.put(`grants/${LEGEND.sub}.json`, Buffer.from(JSON.stringify({ sub: LEGEND.sub, by: 'test', at: '2026-12-01T00:00:00Z', level: 'legend' })), { type: 'application/json' });
});
after(() => { prev.app.close(); main.app.close(); s3fake.close(); google.close(); rmSync(tmp, { recursive: true, force: true }); });

test('the gate: every signed-in player, nobody signed out; back to --admins shuts the players out at the next request', async () => {
  const admin = await prev.signIn(ADMIN), player = await prev.signIn(PLAYER), legend = await prev.signIn(LEGEND);
  assert.deepEqual([await codes(admin), await codes(player), await codes(legend), await codes(prev.out)], [IN, IN, IN, SHUT]);
  const no = await (await prev.out('/files.json')).json();
  assert.deepEqual([no.preview, no.for, no.signedIn, no.main, no.files], [true, 'players', false, 'https://cm0102.app', undefined]);
  assert.equal((await (await player('/files.json')).json()).testSite, true, 'the page shows its notice');
  assert.equal((await (await admin('/files.json')).json()).testSite, undefined, 'an admin gets none');
  for (const cookie of ['cm_session=made.up', 'cm_session=', 'x=1'])
    assert.equal((await prev.out('/files.json', { headers: { cookie } })).status, 403, `an unreadable session: ${cookie}`);
  for (const shut of ['admins', 'throws']) {
    audience = shut;
    try { assert.deepEqual([await codes(admin), await codes(player), await codes(legend), await codes(prev.out)], [IN, SHUT, SHUT, SHUT], shut); } finally { audience = 'players'; }
  }
});

test('CM_PUBLIC_FILES ..._admins: the public address for admins alone; a player, a Club Legend and a tester get the list of the setting off', async () => {
  const logs = [], on = { publicFiles: { base: 'https://a.example', kinds: ['dat'], share: 100, admins: true }, publicLogMs: 20, log: (t) => logs.push(t) };
  const p = await site('preview', on), m = await site(null, on);
  const TESTER = { sub: '7000005', email: 'tester@example.com' };
  try {
    const list = async (as) => (await as('/files.json')).text(), off = async (who) => list(await prev.signIn(who));
    await p.signIn(TESTER);
    await p.cloud.setTester(TESTER.sub, true, 'test');
    const admin = await p.signIn(ADMIN), others = [];
    for (const who of [PLAYER, LEGEND, TESTER]) {
      const as = await p.signIn(who), got = await list(as);
      assert.doesNotMatch(got, /a\.example|"(sha256|publicFiles)":/, who.email);
      assert.equal(got, await off(who), `${who.email}: nothing differs`);
      others.push(as);
    }
    assert.equal(await p.cloud.isTester({ sub: TESTER.sub, email: TESTER.email }), true, 'it is a tester');
    const info = JSON.parse(await list(admin));
    assert.deepEqual([info.publicFiles, info.files.find((f) => f.path === 'Data/a.dat').sha256, info.testSite], ['https://a.example', '0'.repeat(64), undefined]);
    assert.doesNotMatch(await list(await m.signIn(ADMIN)), /a\.example|"(sha256|publicFiles)":/, 'the main site asks nobody who they are: off, also for an admin');
    for (const as of others) await (await as('/game/Data/a.dat')).text();
    await (await (await m.signIn(ADMIN))('/game/Data/a.dat')).text();
    await new Promise((ok) => setTimeout(ok, 80));
    assert.deepEqual(logs.filter((l) => /^public game files/.test(l)), [], 'what the others download as always is not counted');
    await (await admin('/game/Data/a.dat')).text();
    await new Promise((ok) => setTimeout(ok, 80));
    assert.deepEqual(logs.filter((l) => /^public game files/.test(l)), ['public game files: 1 (0 MB) went out from this server']);
    audience = 'admins';
    try { assert.equal(JSON.parse(await list(admin)).publicFiles, 'https://a.example', 'a preview for admins too'); } finally { audience = 'players'; }
  } finally { p.app.close(); m.app.close(); }
});

test('a deleted account\'s old session, and a store that does not answer, let nobody in', async () => {
  const player = await prev.signIn(PLAYER), admin = await prev.signIn(ADMIN);
  assert.deepEqual(await codes(player), IN);
  await aMinuteLater(async () => {
    Object.assign(s3fake.faults, { failGets: 200, failGetMatch: /^accounts\// });
    try { assert.deepEqual([await codes(player), await codes(admin)], [all(503), IN], 'the store down: no player, and not told to sign in; the admin is in by the session'); }
    finally { Object.assign(s3fake.faults, { failGets: 0, failGetMatch: null }); }
    assert.deepEqual(await codes(player), IN, 'it answers again');
  });
  s3fake.objects.delete(`accounts/${PLAYER.sub}.json`);          // deleted on the other site
  await aMinuteLater(async () => {
    const r = await player('/files.json');
    assert.deepEqual([r.status, (await r.json()).signedIn], [403, false], 'the box with Sign in');
    assert.deepEqual(await codes(player), SHUT);
  });
});

test('a player who is no admin reaches nothing of the admin\'s: every /api/admin route the server\'s code names, with every method', async () => {
  const player = await prev.signIn(PLAYER), legend = await prev.signIn(LEGEND);
  const routes = new Set(readdirSync(WEB).filter((f) => f.endsWith('.mjs')).flatMap((f) => readFileSync(join(WEB, f), 'utf8').match(/\/api\/admin\/[a-z/-]+/g) ?? []));
  assert.ok(routes.size >= 16 && routes.has('/api/admin/stats') && routes.has('/api/admin/pretend') && routes.has('/api/admin/cloud'), `${routes.size} routes`);
  for (const as of [player, legend]) for (const path of routes) for (const method of ['GET', 'POST', 'PUT', 'DELETE']) {
    const r = await as(path, { method, headers: { 'x-cm': '1', 'content-type': 'application/json' }, ...(method === 'GET' ? {} : { body: { id: `g:${PLAYER.sub}`, level: 'legend', day: '2026-12-25' } }) });
    assert.ok([401, 403, 404, 405].includes(r.status) && !(method === 'POST' && path === '/api/admin/pretend' && r.status !== 403), `${method} ${path}: ${r.status}`);
  }
  assert.equal((await player('/api/admin/stats')).status, 403);
  assert.equal((await player('/api/admin/cloud', { method: 'POST', headers: { 'x-cm': '1' }, body: { id: `g:${PLAYER.sub}`, level: 'legend' } })).status, 403);
  assert.equal(s3fake.objects.has(`grants/${PLAYER.sub}.json`), false, 'no level given');
});

test('the main site\'s levels: a player is Free there and here, a Club Legend a Club Legend', async () => {
  for (const [who, level] of [[PLAYER, 'free'], [LEGEND, 'legend']]) {
    const [a, b] = await Promise.all([await main.signIn(who), await prev.signIn(who)].map(async (as) => (await as('/api/me')).json()));
    assert.deepEqual([a.user.level, a.user.cloud, a.user.admin], [b.user.level, b.user.cloud, b.user.admin]);
    assert.equal(b.user.level, level);
    assert.equal(b.pretend ?? null, null);
  }
});

test('no search engine: every answer of the preview says noindex, the main site\'s none', async () => {
  for (const path of ['/', '/privacy', '/robots.txt', '/llms.txt', '/files.json', '/nothing-here', '/og-image.png']) {
    assert.equal((await prev.out(path)).headers.get('x-robots-tag'), 'noindex, nofollow', path);
    assert.equal((await main.out(path)).headers.get('x-robots-tag'), null, `main ${path}`);
  }
  // A crawler reads that word only on a page it may fetch, so robots.txt does not shut it out.
  assert.match(await (await prev.out('/robots.txt')).text(), /^Allow: \/$/m);
});
