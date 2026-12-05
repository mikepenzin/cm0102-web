// Tests of the background pictures (backgrounds.mjs and its routes in server.mjs) against the stand-ins of Google and
// the store: the admin's sets (made, pictures and thumbnails added, published, changed, removed), the list and the
// pictures for everyone, and a Club Legend's own pictures (Club Legends only, a JPEG, its size, the cap, gone with the
// account). Run: cd web && npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createBackgrounds, MAX_OWN_PICTURE, MAX_SET_PICTURES, setName } from '../backgrounds.mjs';
import { createCloud } from '../cloud.mjs';
import { createS3 } from '../s3.mjs';
import { createStats } from '../stats.mjs';
import { createApp } from '../server.mjs';
import { fakeGoogle, fakeS3 } from './fakes.mjs';

const TOKEN = 't'.repeat(24);
let tmp, s3fake, google, s3, server, base, cloudApi, direct = false;
const logs = [];

before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-backgrounds-test-'));
  mkdirSync(join(tmp, 'game'));
  writeFileSync(join(tmp, 'manifest.tsv'), '');
  s3fake = await fakeS3();
  google = await fakeGoogle();
  s3 = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  const admins = new Set(['boss@example.com']);
  const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 'x'.repeat(40), google: google.google,
    log: () => {}, isAdmin: (email) => admins.has(email) });
  cloudApi = cloud;
  // As server.mjs makes it: the admin is an account of the admin emails or the token.
  const backgrounds = createBackgrounds({ s3, presign: (m, k, o) => s3.presign(m, k, o), isDirect: () => direct, log: (t) => logs.push(t),
    userOf: (req) => cloud.liveUserOf(req), levelOf: async (user) => (await cloud.planOf(user)).level,
    isAdmin: (req) => req.headers.authorization === `Bearer ${TOKEN}` || admins.has(String(cloud.userOf(req)?.email ?? '').toLowerCase()) });
  server = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'),
    stats: createStats({ store: null }), adminToken: TOKEN, admins: [...admins], cloud, backgrounds });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); s3fake.close(); google.close(); rmSync(tmp, { recursive: true, force: true }); });

// A JPEG as far as the server looks (its first three bytes), n bytes long.
const jpeg = (n = 600, fill = 7) => { const b = Buffer.alloc(n, fill); b[0] = 0xff; b[1] = 0xd8; b[2] = 0xff; return new Uint8Array(b); };
const hex = (n) => n.toString(16).padStart(16, '0');
const admin = (path, { method = 'GET', body, headers = {} } = {}) => fetch(`${base}${path}`, { method,
  body: body === undefined ? undefined : body instanceof Uint8Array ? body : JSON.stringify(body),
  headers: { authorization: `Bearer ${TOKEN}`, ...(body && !(body instanceof Uint8Array) ? { 'content-type': 'application/json' } : {}),
    ...(body instanceof Uint8Array ? { 'content-type': 'image/jpeg' } : {}), ...headers } });
const sets = async () => (await (await fetch(`${base}/api/backgrounds`)).json()).sets;

// A browser of the site: its cookies, and the sign-in with the stand-in Google.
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
const putMine = (b, id, body = jpeg(), headers = {}) => b.send('PUT', `/api/backgrounds/mine/${id}`, body, { 'content-type': 'image/jpeg', ...headers });

test('a set\'s name: 1 to 60 letters, no control characters', () => {
  assert.equal(setName(' Grounds \u0007'), 'Grounds');
  assert.equal(setName(''), null);
  assert.equal(setName('x'.repeat(61)), null);
  assert.equal(setName(5), null);
});

test('no sets at first; only the admin makes one', async () => {
  assert.deepEqual(await sets(), []);
  assert.equal((await fetch(`${base}/api/admin/backgrounds`)).status, 401);
  assert.equal((await fetch(`${base}/api/admin/backgrounds`, { method: 'POST', body: '{"name":"x"}', headers: { 'x-cm': '1' } })).status, 401);
  const player = browser();
  await player.signIn({ sub: '2000001', email: 'player@example.com' });
  assert.equal((await player.get('/api/admin/backgrounds')).status, 403, 'a signed-in player is not an admin');
  assert.equal((await player.send('POST', '/api/admin/backgrounds', '{"name":"x"}', { 'content-type': 'application/json' })).status, 403);
  assert.equal((await admin('/api/admin/backgrounds', { method: 'POST', body: { name: '' } })).status, 400);
  assert.deepEqual((await (await admin('/api/admin/backgrounds')).json()).sets, []);
});

test('the admin makes a set, adds pictures and thumbnails, publishes it; everyone lists it and gets the pictures', async () => {
  const made = await admin('/api/admin/backgrounds', { method: 'POST', body: { name: ' English grounds ' } });
  assert.equal(made.status, 201);
  const set = await made.json();
  assert.match(set.id, /^[0-9a-f]{16}$/);
  assert.equal(set.name, 'English grounds');
  assert.equal(set.published, false);
  assert.deepEqual(set.pictures, []);
  const [a, b] = [hex(0xa1), hex(0xb2)], picA = jpeg(5000, 1), picB = jpeg(4000, 2), thumbA = jpeg(300, 3);
  let r = await admin(`/api/admin/backgrounds/${set.id}/pictures/${a}?w=2560&h=1600`, { method: 'PUT', body: picA });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { id: a, w: 2560, h: 1600, size: 5000 });
  assert.equal((await admin(`/api/admin/backgrounds/${set.id}/pictures/${a}/thumb`, { method: 'PUT', body: thumbA })).status, 200);
  assert.equal((await admin(`/api/admin/backgrounds/${set.id}/pictures/${b}?w=800&h=600`, { method: 'PUT', body: picB })).status, 200);
  assert.ok(s3fake.objects.has(`backgrounds/sets/${set.id}/${a}.jpg`) && s3fake.objects.has(`backgrounds/sets/${set.id}/${a}.thumb.jpg`));
  // Checked: the size given, a JPEG, its size, a thumbnail of a picture of the set.
  assert.equal((await admin(`/api/admin/backgrounds/${set.id}/pictures/${hex(3)}?w=0&h=600`, { method: 'PUT', body: picB })).status, 400);
  assert.equal((await admin(`/api/admin/backgrounds/${set.id}/pictures/${hex(3)}?w=4001&h=600`, { method: 'PUT', body: picB })).status, 400);
  assert.equal((await admin(`/api/admin/backgrounds/${set.id}/pictures/${hex(3)}?w=800&h=600`, { method: 'PUT', body: new Uint8Array([0x89, 0x50, 0x4e, 0x47]) })).status, 400);
  assert.equal((await admin(`/api/admin/backgrounds/${set.id}/pictures/${hex(3)}?w=800&h=600`, { method: 'PUT', body: jpeg((8 << 20) + 1) })).status, 413);
  assert.equal((await admin(`/api/admin/backgrounds/${set.id}/pictures/${a}/thumb`, { method: 'PUT', body: jpeg((200 << 10) + 1) })).status, 413);
  assert.equal((await admin(`/api/admin/backgrounds/${set.id}/pictures/${hex(3)}/thumb`, { method: 'PUT', body: thumbA })).status, 404);
  assert.equal((await admin(`/api/admin/backgrounds/${hex(9)}/pictures/${a}?w=1&h=1`, { method: 'PUT', body: picA })).status, 404, 'no such set');
  // Not published: not listed, its pictures for the admin only.
  assert.deepEqual(await sets(), []);
  assert.equal((await fetch(`${base}/api/backgrounds/sets/${set.id}/${a}.jpg`)).status, 404);
  assert.equal((await admin(`/api/backgrounds/sets/${set.id}/${a}.jpg`)).status, 200, 'the admin sees it');
  r = await admin(`/api/admin/backgrounds/${set.id}`, { method: 'PATCH', body: { published: true } });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).published, true);
  assert.deepEqual(await sets(), [{ id: set.id, name: 'English grounds', pictures: [{ id: a, w: 2560, h: 1600 }, { id: b, w: 800, h: 600 }] }]);
  r = await fetch(`${base}/api/backgrounds/sets/${set.id}/${a}.jpg`);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'image/jpeg');
  assert.match(r.headers.get('cache-control'), /max-age=604800/);
  assert.ok(Buffer.from(await r.arrayBuffer()).equals(Buffer.from(picA)));
  assert.ok(Buffer.from(await (await fetch(`${base}/api/backgrounds/sets/${set.id}/${a}.thumb.jpg`)).arrayBuffer()).equals(Buffer.from(thumbA)));
  assert.equal((await fetch(`${base}/api/backgrounds/sets/${set.id}/${b}.thumb.jpg`)).status, 404, 'no thumbnail sent');
  assert.equal((await fetch(`${base}/api/backgrounds/sets/${set.id}/${hex(7)}.jpg`)).status, 404, 'not in the set');
  // Straight from the store: a signed link.
  assert.deepEqual(await (await fetch(`${base}/api/backgrounds/sets/${set.id}/${a}.jpg?direct=get`)).json(), { direct: false });
  direct = true;
  const link = await (await fetch(`${base}/api/backgrounds/sets/${set.id}/${a}.jpg?direct=get`)).json();
  direct = false;
  assert.equal(link.direct, true);
  assert.ok(Buffer.from(await (await fetch(link.url)).arrayBuffer()).equals(Buffer.from(picA)));
  assert.match(logs.join(' '), /backgrounds: set English grounds published/);
});

test('the admin renames a set, removes a picture, the set; newest first; the page cannot', async () => {
  const set = (await (await admin('/api/admin/backgrounds')).json()).sets[0];
  const second = await (await admin('/api/admin/backgrounds', { method: 'POST', body: { name: 'Stadiums' } })).json();
  await admin(`/api/admin/backgrounds/${second.id}/pictures/${hex(0xc3)}?w=1280&h=800`, { method: 'PUT', body: jpeg() });
  await admin(`/api/admin/backgrounds/${second.id}`, { method: 'PATCH', body: { published: true } });
  assert.deepEqual((await sets()).map((s) => s.name), ['Stadiums', 'English grounds'], 'the newest first');
  assert.equal((await admin(`/api/admin/backgrounds/${set.id}`, { method: 'PATCH', body: { name: 'x'.repeat(61) } })).status, 400);
  assert.equal((await admin(`/api/admin/backgrounds/${set.id}`, { method: 'PATCH', body: { published: 'yes' } })).status, 400);
  assert.equal((await (await admin(`/api/admin/backgrounds/${set.id}`, { method: 'PATCH', body: { name: 'Grounds' } })).json()).name, 'Grounds');
  // From a page without the token or the header: refused.
  assert.equal((await fetch(`${base}/api/admin/backgrounds/${set.id}`, { method: 'DELETE' })).status, 401);
  const a = set.pictures[0].id;
  assert.equal((await admin(`/api/admin/backgrounds/${set.id}/pictures/${a}`, { method: 'DELETE' })).status, 200);
  assert.ok(!s3fake.objects.has(`backgrounds/sets/${set.id}/${a}.jpg`) && !s3fake.objects.has(`backgrounds/sets/${set.id}/${a}.thumb.jpg`));
  assert.deepEqual((await sets()).find((s) => s.id === set.id).pictures.map((p) => p.id), [set.pictures[1].id]);
  assert.equal((await admin(`/api/admin/backgrounds/${second.id}`, { method: 'DELETE' })).status, 200);
  assert.ok(![...s3fake.objects.keys()].some((k) => k.startsWith(`backgrounds/sets/${second.id}/`)), 'its files are gone');
  assert.deepEqual((await sets()).map((s) => s.name), ['Grounds']);
  assert.equal((await admin(`/api/admin/backgrounds/${second.id}`, { method: 'PATCH', body: { name: 'x' } })).status, 404);
});

test('a set holds at most 40 pictures; one again is fine', async () => {
  const set = await (await admin('/api/admin/backgrounds', { method: 'POST', body: { name: 'Full' } })).json();
  for (let i = 0; i < MAX_SET_PICTURES; i++) assert.equal((await admin(`/api/admin/backgrounds/${set.id}/pictures/${hex(0x100 + i)}?w=8&h=5`, { method: 'PUT', body: jpeg(10) })).status, 200);
  const over = await admin(`/api/admin/backgrounds/${set.id}/pictures/${hex(0x200)}?w=8&h=5`, { method: 'PUT', body: jpeg(10) });
  assert.equal(over.status, 409);
  assert.equal((await over.json()).error, 'at most 40 pictures in a set');
  assert.equal((await admin(`/api/admin/backgrounds/${set.id}/pictures/${hex(0x100)}?w=16&h=10`, { method: 'PUT', body: jpeg(20) })).status, 200, 'the same id again');
  const full = (await (await admin('/api/admin/backgrounds')).json()).sets.find((s) => s.id === set.id);
  assert.equal(full.pictures.length, 40);
  assert.deepEqual(full.pictures[0], { id: hex(0x100), w: 16, h: 10, size: 20 });
  await admin(`/api/admin/backgrounds/${set.id}`, { method: 'DELETE' });
});

test('own pictures: signed out 401, a free player or a Squad Player 403', async () => {
  assert.equal((await fetch(`${base}/api/backgrounds/mine`)).status, 401);
  assert.equal((await fetch(`${base}/api/backgrounds/mine/${hex(1)}`, { method: 'PUT', body: jpeg(), headers: { 'x-cm': '1' } })).status, 401);
  const free = browser();
  await free.signIn({ sub: '2000002', email: 'free@example.com' });
  let r = await free.get('/api/backgrounds/mine');
  assert.equal(r.status, 403);
  assert.deepEqual(await r.json(), { error: 'Club Legends only' });
  assert.equal((await putMine(free, hex(1))).status, 403);
  const squad = browser();
  await squad.signIn({ sub: '2000003', email: 'squad@example.com' });
  await cloudApi.give('2000003', 'squad', 'test');
  assert.equal((await squad.get('/api/backgrounds/mine')).status, 403);
  assert.equal((await putMine(squad, hex(1))).status, 403);
  assert.ok(![...s3fake.objects.keys()].some((k) => k.startsWith('backgrounds/users/')));
});

test('own pictures: a Club Legend adds, lists, gets, replaces and deletes; a JPEG, 2 MB, 12 at most', async () => {
  const b = browser();
  await b.signIn({ sub: '2000004', email: 'legend@example.com' });
  await cloudApi.give('2000004', 'legend', 'test');
  assert.deepEqual(await (await b.get('/api/backgrounds/mine')).json(), { pictures: [], deleted: [] });
  const pic = jpeg(3000, 4);
  let r = await putMine(b, hex(1), pic);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { id: hex(1), size: 3000 });
  assert.ok(s3fake.objects.has(`backgrounds/users/2000004/${hex(1)}.jpg`));
  r = await b.get(`/api/backgrounds/mine/${hex(1)}`);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'image/jpeg');
  assert.ok(Buffer.from(await r.arrayBuffer()).equals(Buffer.from(pic)));
  direct = true;
  const link = await (await b.get(`/api/backgrounds/mine/${hex(1)}?direct=get`)).json();
  direct = false;
  assert.ok(Buffer.from(await (await fetch(link.url)).arrayBuffer()).equals(Buffer.from(pic)));
  const list = (await (await b.get('/api/backgrounds/mine')).json()).pictures;
  assert.equal(list.length, 1);
  assert.equal(list[0].id, hex(1));
  assert.equal(list[0].size, 3000);
  assert.ok(Date.parse(list[0].added));
  // Not a JPEG, too large, a wrong id, not from the page.
  assert.equal((await putMine(b, hex(2), new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2]))).status, 400);
  assert.equal((await putMine(b, hex(2), jpeg(MAX_OWN_PICTURE + 1))).status, 413);
  assert.equal((await putMine(b, 'nothex')).status, 400);
  assert.equal((await putMine(b, hex(2), jpeg(), { 'x-cm': '' })).status, 403, 'not from this site');
  assert.equal((await b.get('/api/backgrounds/mine/0000000000000099')).status, 404);
  // Twelve at most; the same id again is a replacement.
  for (let i = 2; i <= 12; i++) assert.equal((await putMine(b, hex(i))).status, 200);
  r = await putMine(b, hex(13));
  assert.equal(r.status, 409);
  assert.deepEqual(await r.json(), { error: 'at most 12 pictures' });
  r = await putMine(b, hex(5), jpeg(700, 9));
  assert.equal(r.status, 200);
  assert.equal((await r.json()).size, 700);
  assert.equal((await (await b.get('/api/backgrounds/mine')).json()).pictures.length, 12);
  // Delete.
  r = await b.send('DELETE', `/api/backgrounds/mine/${hex(1)}`);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { deleted: true });
  assert.ok(!s3fake.objects.has(`backgrounds/users/2000004/${hex(1)}.jpg`));
  assert.equal((await putMine(b, hex(13))).status, 200, 'room again');
  // Another account sees none of them.
  const other = browser();
  await other.signIn({ sub: '2000005', email: 'other@example.com' });
  await cloudApi.give('2000005', 'legend', 'test');
  assert.deepEqual(await (await other.get('/api/backgrounds/mine')).json(), { pictures: [], deleted: [] });
  assert.equal((await other.get(`/api/backgrounds/mine/${hex(2)}`)).status, 404);
});

test('own pictures: a deletion leaves a marker, so a stale copy on another device is not sent up again', async () => {
  const b = browser();
  await b.signIn({ sub: '2000014', email: 'marker@example.com' });
  await cloudApi.give('2000014', 'legend', 'test');
  assert.equal((await putMine(b, hex(41))).status, 200);
  assert.equal((await putMine(b, hex(42))).status, 200);
  assert.equal((await b.send('DELETE', `/api/backgrounds/mine/${hex(41)}`)).status, 200);
  const list = await (await b.get('/api/backgrounds/mine')).json();
  assert.deepEqual(list.pictures.map((p) => p.id), [hex(42)]);
  assert.deepEqual(list.deleted, [hex(41)], 'the list names the deleted picture');
  const again = await putMine(b, hex(41));
  assert.equal(again.status, 410, 'another device sends its old copy up: gone, not stored');
  assert.ok(!s3fake.objects.has(`backgrounds/users/2000014/${hex(41)}.jpg`));
  assert.equal((await b.send('DELETE', `/api/backgrounds/mine/${hex(41)}`)).status, 200, 'deleting it again is fine');
  assert.deepEqual((await (await b.get('/api/backgrounds/mine')).json()).deleted, [hex(41)], 'one marker');
});

test('an admin account has own pictures too', async () => {
  const b = browser();
  await b.signIn({ sub: '2000006', email: 'boss@example.com' });
  assert.equal((await putMine(b, hex(1))).status, 200);
  assert.equal((await (await b.get('/api/backgrounds/mine')).json()).pictures.length, 1);
});

test('a deleted account takes its own pictures with it', async () => {
  const b = browser();
  await b.signIn({ sub: '2000004', email: 'legend@example.com' });
  assert.ok([...s3fake.objects.keys()].some((k) => k.startsWith('backgrounds/users/2000004/')));
  assert.equal((await b.send('DELETE', '/api/account')).status, 204);
  assert.ok(![...s3fake.objects.keys()].some((k) => k.startsWith('backgrounds/users/2000004/')), 'its pictures are gone');
  assert.ok([...s3fake.objects.keys()].some((k) => k.startsWith('backgrounds/users/2000006/')), 'another account\'s stay');
});

test('a deleted account\'s session kept on another device adds no own picture (R1 of the review of 5 December)', async () => {
  const a = browser(), b = browser();
  await a.signIn({ sub: '2000016', email: 'boss@example.com' });   // an admin: own pictures whatever the level
  await b.signIn({ sub: '2000016', email: 'boss@example.com' });
  assert.equal((await a.send('DELETE', '/api/account')).status, 204);
  assert.equal((await putMine(b, hex(7))).status, 401);
  assert.ok(![...s3fake.objects.keys()].some((k) => k.startsWith('backgrounds/users/2000016/')));
});

test('a request of another account than the one signed in now (two tabs, R7 of the review of 5 December): refused, nothing kept or sent', async () => {
  const b = browser();
  await b.signIn({ sub: '2000017', email: 'boss@example.com' });            // the cookie: this account now
  await b.signIn({ sub: '2000017', email: 'boss@example.com' });
  const other = { 'x-cm-account': 'someone.else@example.com' };          // the page's round is for another account
  assert.equal((await putMine(b, hex(8), jpeg(), other)).status, 409);
  assert.ok(!s3fake.objects.has(`backgrounds/users/2000017/${hex(8)}.jpg`));
  assert.equal((await b.get('/api/backgrounds/mine', other)).status, 409);
  assert.equal((await b.send('DELETE', `/api/backgrounds/mine/${hex(8)}`, undefined, other)).status, 409);
  // Its own name (any case): as usual.
  assert.equal((await putMine(b, hex(8), jpeg(), { 'x-cm-account': 'Boss@Example.com' })).status, 200);
});
