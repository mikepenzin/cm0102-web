// Tests of the Season review's share links (shares.mjs and its routes in server.mjs) against the stand-ins of Google and
// the store: a link made by a signed-in account (a Club Legend while Season review is early), the page of the link with
// the tags the apps read for the preview, the picture, the checks (a JPEG, its size, the title and text, this site), the
// cap of a day, and the shares gone with the account. Run: cd web && npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createShares, MAX_A_DAY, MAX_KEPT, MAX_PICTURE, sharePage } from '../shares.mjs';
import { createCloud } from '../cloud.mjs';
import { createEarly } from '../early.mjs';
import { createS3 } from '../s3.mjs';
import { createStats } from '../stats.mjs';
import { createApp } from '../server.mjs';
import { fakeEarly, fakeGoogle, fakeS3 } from './fakes.mjs';

let tmp, s3fake, google, s3, server, base, cloudApi, early;
const SITE = 'https://cm0102.app';

before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-shares-test-'));
  mkdirSync(join(tmp, 'game'));
  writeFileSync(join(tmp, 'manifest.tsv'), '');
  s3fake = await fakeS3();
  google = await fakeGoogle();
  s3 = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  early = createEarly({ s3, features: [{ key: 'season-review', name: 'Season review' }] });
  let shares = null;
  const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 'x'.repeat(40), google: google.google,
    log: () => {}, early, onAccountDeleted: (sub) => shares.forget(sub) });
  cloudApi = cloud;
  shares = createShares({ s3, userOf: (req) => cloud.liveUserOf(req), hasAccount: (sub) => cloud.hasAccount(sub), levelOf: async (user) => (await cloud.planOf(user)).level, early, site: () => SITE });
  server = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'),
    stats: createStats({ store: null }), cloud, shares, early });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); s3fake.close(); google.close(); rmSync(tmp, { recursive: true, force: true }); });

const jpeg = (n = 2000) => { const b = Buffer.alloc(n, 7); b[0] = 0xff; b[1] = 0xd8; b[2] = 0xff; return new Uint8Array(b); };
function browser() {
  const jar = new Map();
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
    get: (path, headers = {}) => fetch(path.startsWith('http') ? path : `${base}${path}`, { redirect: 'manual', headers: { cookie: cookie(), ...headers } }).then(keep),
    send: (method, path, body, headers = {}) => fetch(`${base}${path}`, { method, body, redirect: 'manual', headers: { cookie: cookie(), 'x-cm': '1', ...headers } }).then(keep),
    async signIn(user) {
      google.user = { email_verified: true, name: 'A Player', ...user };
      const start = await this.get('/auth/google/start?mode=page');
      const atGoogle = await fetch(start.headers.get('location'), { redirect: 'manual' });
      return this.get(atGoogle.headers.get('location'));
    },
  };
}
const TEXT = '🏆 Champions! Juventus won the Serie A 2001/02 with 78 points.\n⚽ Alessandro Del Piero scored 20 goals.\nCan you do better? Play Championship Manager 01/02 in your browser: https://cm0102.app';
const share = (b, { title = 'Champions! Juventus 2001/02', text = TEXT, body = jpeg(), headers = {} } = {}) =>
  b.send('POST', `/api/shares?${new URLSearchParams({ title, text, lang: 'en' })}`, body, { 'content-type': 'image/jpeg', ...headers });

// The day for everyone of the Season review, as an admin sets it: with the days there now.
const setDay = async (day) => { const f = (await early.plan()).find((x) => x.key === 'season-review'); return early.set(f.key, day, { legends: f.legends, everyone: f.everyone }); };

test('the page of a link: the tags the apps read, the picture, the text, the way to the game, all escaped', () => {
  const html = sharePage({ id: 'a1b2c3d4e5f60718', title: 'Champions! <Juve> 2001/02', text: TEXT, lang: 'en' }, SITE);
  assert.match(html, /<meta property="og:image" content="https:\/\/cm0102\.app\/s\/a1b2c3d4e5f60718\.jpg">/);
  assert.match(html, /<meta property="og:title" content="Champions! &lt;Juve&gt; 2001\/02">/);
  assert.match(html, /<meta property="og:description" content="🏆 Champions! Juventus won the Serie A 2001\/02 with 78 points\.">/);
  assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
  assert.match(html, /<meta property="og:url" content="https:\/\/cm0102\.app\/s\/a1b2c3d4e5f60718">/);
  assert.match(html, /<a class="play" href="\/">/);
  assert.ok(!html.includes('<Juve>'));
});

test('a link: signed in, while early a Club Legend; the page and the picture for anyone', async () => {
  // Season review early (its day later): a Club Legend only.
  await setDay(new Date(Date.now() + 10 * 86400e3).toISOString().slice(0, 10));
  const nobody = browser();
  assert.equal((await share(nobody)).status, 401);
  const b = browser();
  await b.signIn({ sub: '3000001', email: 'free@example.com' });
  assert.equal((await share(b)).status, 403);
  await cloudApi.give('3000001', 'legend', 'test');
  const made = await share(b);
  assert.equal(made.status, 200);
  const { id, url } = await made.json();
  assert.match(id, /^[0-9a-f]{16}$/);
  assert.equal(url, `${SITE}/s/${id}`);
  // Anyone (no cookie): the page with its preview, and the picture.
  const page = await fetch(`${base}/s/${id}`);
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, new RegExp(`og:image" content="${SITE}/s/${id}\\.jpg"`));
  assert.match(html, /Alessandro Del Piero scored 20 goals/);
  const pic = await fetch(`${base}/s/${id}.jpg`);
  assert.equal(pic.headers.get('content-type'), 'image/jpeg');
  assert.equal(pic.headers.get('cache-control'), 'public, max-age=300');    // a deleted share is not kept for long
  assert.deepEqual(new Uint8Array(await pic.arrayBuffer()), jpeg());
  assert.equal((await fetch(`${base}/s/ffffffffffffffff`)).status, 404);
  assert.equal((await fetch(`${base}/s/ffffffffffffffff.jpg`)).status, 404);
  assert.equal((await fetch(`${base}/s/nope`)).status, 404);
  // Season review open to everyone: any signed-in account.
  await setDay(null);
  const c = browser();
  await c.signIn({ sub: '3000002', email: 'other@example.com' });
  assert.equal((await share(c)).status, 200);
});

test('a link takes a JPEG of its size with a title and a text, from this site only', async () => {
  await setDay(null);
  const b = browser();
  await b.signIn({ sub: '3000003', email: 'checks@example.com' });
  assert.equal((await share(b, { body: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]) })).status, 400);
  assert.equal((await share(b, { body: jpeg(MAX_PICTURE + 1) })).status, 413);
  assert.equal((await share(b, { title: '' })).status, 400);
  assert.equal((await share(b, { text: 'x'.repeat(601) })).status, 400);
  assert.equal((await share(b, { headers: { 'x-cm': '0' } })).status, 403);
  assert.equal((await share(b, { headers: { origin: 'https://elsewhere.example' } })).status, 403);
  assert.equal((await b.get('/api/shares')).status, 405);
});

test('at most MAX_A_DAY links a day; an account deleted takes its links with it', async () => {
  await setDay(null);
  const b = browser();
  await b.signIn({ sub: '3000004', email: 'many@example.com' });
  const ids = [];
  for (let i = 0; i < MAX_A_DAY; i++) ids.push((await (await share(b)).json()).id);
  assert.equal((await share(b)).status, 429);
  assert.equal((await fetch(`${base}/s/${ids[0]}`)).status, 200);
  assert.equal((await b.send('DELETE', '/api/account')).status, 204);
  assert.equal((await fetch(`${base}/s/${ids[0]}`)).status, 404);
  assert.equal((await fetch(`${base}/s/${ids.at(-1)}.jpg`)).status, 404);
  assert.equal(await s3.getBuffer('shares/users/3000004.json'), null);
});

test('shares made at the same time each keep their owner: the account\'s deletion takes them all', async () => {
  await setDay(null);
  const b = browser();
  await b.signIn({ sub: '3000005', email: 'quick@example.com' });
  const made = await Promise.all(Array.from({ length: 6 }, () => share(b)));
  const ids = await Promise.all(made.map(async (r) => (await r.json()).id));
  assert.equal(new Set(ids).size, 6);
  assert.equal((await s3.list('shares/users/3000005/')).length, 6);
  // A share of the first days, in the old index: found too.
  const old = 'abcdefabcdefabcd';
  await s3.put(`shares/${old}.jpg`, Buffer.from(jpeg()), { type: 'image/jpeg' });
  await s3.put(`shares/${old}.json`, Buffer.from(JSON.stringify({ title: 'T', text: 'x', lang: 'en', at: new Date().toISOString(), sub: '3000005' })));
  await s3.put('shares/users/3000005.json', Buffer.from(JSON.stringify({ ids: [{ id: old, at: new Date().toISOString() }] })));
  assert.equal((await b.send('DELETE', '/api/account')).status, 204);
  for (const id of [...ids, old]) assert.equal((await fetch(`${base}/s/${id}.jpg`)).status, 404, id);
  assert.equal((await s3.list('shares/users/3000005')).length, 0);
});

test('an account keeps its last MAX_KEPT shares: a newer one removes the oldest', async () => {
  let clock = Date.parse('2026-12-01T00:00:00Z');
  const sh = createShares({ s3, userOf: () => ({ sub: '3000006' }), now: () => clock, site: () => SITE });
  const make = () => new Promise((resolve) => {
    const res = { writeHead() {}, end: (b) => resolve(JSON.parse(b)) };
    const req = Object.assign((async function* () { yield Buffer.from(jpeg()); })(), { headers: { 'x-cm': '1', host: 'x' }, method: 'POST', resume() {} });
    sh.handle(req, res, new URL('http://x/api/shares?title=T&text=x&lang=en'));
  });
  const ids = [];
  for (let i = 0; i < MAX_KEPT + 1; i++) { ids.push((await make()).id); clock += 3600e3; }
  assert.equal((await s3.list('shares/users/3000006/')).length, MAX_KEPT);
  assert.equal(await s3.getBuffer(`shares/${ids[0]}.jpg`), null);
  assert.ok(await s3.getBuffer(`shares/${ids[1]}.jpg`));
  await sh.forget('3000006');
});

// R1 of docs/cm0102-web-re-review-2026-12-05.md.
test('a session of a deleted account (another device keeps its cookie) makes no share', async () => {
  await setDay(null);
  const a = browser(), b = browser();
  await a.signIn({ sub: '3000007', email: 'two@example.com' });
  await b.signIn({ sub: '3000007', email: 'two@example.com' });
  assert.equal((await a.send('DELETE', '/api/account')).status, 204);
  const r = await share(b);
  assert.equal(r.status, 401);
  assert.equal((await s3.list('shares/users/3000007/')).length, 0);
});

test('a share made while its account is deleted goes with the account', async () => {
  let alive = true, release, held;
  const gate = new Promise((r) => { release = r; }), reached = new Promise((r) => { held = r; });
  // The store: the share's picture waits until the account's deletion has run beside it.
  const slow = { ...s3, list: (...a) => s3.list(...a), getBuffer: (...a) => s3.getBuffer(...a), delete: (...a) => s3.delete(...a),
    put: async (key, ...rest) => { if (/^shares\/[0-9a-f]{16}\.jpg$/.test(key)) { held(); await gate; } return s3.put(key, ...rest); } };
  const sh = createShares({ s3: slow, userOf: () => ({ sub: '3000008' }), hasAccount: async () => alive, site: () => SITE });
  const done = new Promise((resolve) => {
    const res = { writeHead() {}, end: (b) => resolve(b) };
    const req = Object.assign((async function* () { yield Buffer.from(jpeg()); })(), { headers: { 'x-cm': '1', host: 'x' }, method: 'POST', resume() {} });
    sh.handle(req, res, new URL('http://x/api/shares?title=T&text=x&lang=en'));
  });
  await reached;
  alive = false;                                       // the account record is gone, then its shares (cloud.mjs)
  await sh.forget('3000008');
  release();
  await done;
  assert.equal((await s3.list('shares/users/3000008/')).length, 0);
  const left = (await s3.list('shares/')).filter((o) => /^shares\/[0-9a-f]{16}\.(jpg|json)$/.test(o.key));
  for (const o of left) assert.ok(!(await s3.getBuffer(o.key.replace(/\.jpg$/, '.json')))?.toString().includes('3000008'), o.key);
});

test('shares sent all at once keep the cap of a day (R2 of the review of 5 December)', async () => {
  await setDay(null);
  const b = browser();
  await b.signIn({ sub: '3000009', email: 'burst@example.com' });
  const made = await Promise.all(Array.from({ length: MAX_A_DAY + 10 }, () => share(b)));
  const codes = made.map((r) => r.status);
  assert.equal(codes.filter((c) => c === 200).length, MAX_A_DAY, codes.join(','));
  assert.equal(codes.filter((c) => c === 429).length, 10);
  assert.equal((await s3.list('shares/users/3000009/')).length, MAX_A_DAY);
});

// Shared careers (kind=career; the Career diary's design, section 7).
const inHand = ({ sub, level = 'legend', early: e = null, s3: store = s3, clock, create = createShares }) => {
  const sh = create({ s3: store, userOf: () => ({ sub }), levelOf: async () => level, early: e, now: () => clock.t, site: () => SITE });
  const make = (kind) => new Promise((resolve) => {
    const res = { writeHead(s) { this.s = s; }, end(b) { resolve({ status: this.s, ...JSON.parse(b) }); } };
    const req = Object.assign((async function* () { yield Buffer.from(jpeg()); })(), { headers: { 'x-cm': '1', host: 'x' }, method: 'POST', resume() {} });
    sh.handle(req, res, new URL(`http://x/api/shares?title=T&text=x&lang=en${kind ? `&kind=${kind}` : ''}`));
  });
  return { sh, make };
};

test('careers and seasons each keep their own newest MAX_KEPT; the account\'s deletion takes both', async () => {
  const clock = { t: Date.parse('2026-12-01T00:00:00Z') }, sub = '3000010', { sh, make } = inHand({ sub, clock });
  const made = { season: [], career: [] };
  const go = async (kind) => { const r = await make(kind === 'career' ? 'career' : ''); assert.equal(r.status, 200); made[kind].push(r.id); clock.t += 3600e3; };
  await go('season'); await go('career');
  const left = async (kind) => (await Promise.all(made[kind].map(async (id) => ((await s3.getBuffer(`shares/${id}.jpg`)) ? 1 : 0)))).reduce((a, b) => a + b, 0);
  for (let i = 0; i < MAX_KEPT; i++) await go('career');
  assert.deepEqual([await left('career'), await left('season')], [MAX_KEPT, 1], '101 careers leave 100, and the older season');
  assert.equal(await s3.getBuffer(`shares/${made.career[0]}.jpg`), null, 'the oldest went');
  for (let i = 0; i < MAX_KEPT; i++) await go('season');
  assert.deepEqual([await left('career'), await left('season')], [MAX_KEPT, MAX_KEPT], 'and the other way round');
  // The owner's object: the key as ever, the word in it for a career only.
  const own = await s3.list(`shares/users/${sub}/`);
  assert.ok(own.every((o) => /\/\d{13}-[0-9a-f]{16}$/.test(o.key)));
  const of = (id) => own.find((o) => o.key.endsWith(id));
  assert.deepEqual([(await s3.getBuffer(of(made.career.at(-1)).key)).toString(), of(made.season.at(-1)).size], ['career', 0]);
  await sh.forget(sub);
  assert.deepEqual([await left('career'), await left('season'), (await s3.list(`shares/users/${sub}`)).length], [0, 0, 0]);
});

test('MAX_A_DAY is one limit for seasons and careers together', async () => {
  const clock = { t: Date.parse('2026-12-01T00:00:00Z') }, { sh, make } = inHand({ sub: '3000011', clock });
  for (let i = 0; i < MAX_A_DAY; i++) assert.equal((await make(i % 2 ? 'career' : '')).status, 200);
  assert.deepEqual([(await make('career')).status, (await make('')).status], [429, 429]);
  await sh.forget('3000011');
});

test('a career\'s link has the Career diary\'s own gate: a Club Legend while it is early or not known here', async () => {
  const clock = { t: Date.parse('2026-12-20T00:00:00Z') }, days = (d) => fakeEarly(() => d, { now: () => clock.t }), OPEN = '2026-12-01';
  const status = async (level, e, kind) => { const x = inHand({ sub: '3000012', level, early: e, clock }), r = await x.make(kind); await x.sh.forget('3000012'); return r.status; };
  const diaryEarly = days({ 'career-diary': '2027-01-16', 'season-review': OPEN }), reviewEarly = days({ 'career-diary': OPEN, 'season-review': '2027-01-16' });
  assert.deepEqual([await status('free', diaryEarly, 'career'), await status('legend', diaryEarly, 'career'), await status('free', diaryEarly, '')], [403, 200, 200]);
  assert.deepEqual([await status('free', reviewEarly, 'career'), await status('free', reviewEarly, '')], [200, 403]);
  assert.deepEqual([await status('free', days({ 'season-review': OPEN }), 'career'), await status('legend', days({ 'season-review': OPEN }), 'career')], [403, 200], 'not in features.js yet');
  assert.equal(await status('free', diaryEarly, 'other'), 200, 'any other kind: a season, as ever');
});
