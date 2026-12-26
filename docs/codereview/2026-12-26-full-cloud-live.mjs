// The runs of C563 and C564 (docs/codereview/2026-12-25-full-disk-to-cloud.md). Put it in web/test/ of claude/full-cloud-conflict-live, then node web/test/2026-12-26-full-cloud-live.mjs
// A save changed on two devices while the cloud has no place left (the most saves an account keeps), or one that a new save
// wants too: this device's never goes over the other's before that one's copy is in the cloud. Whole devices
// (account.js createCloudSync, a file system each, a restart is a new one on the same files) against the real server
// (cloud.mjs, server.mjs) and the stand-in store.
const hooks = { b: [], a: [], e: [] }; const before = (f) => hooks.b.push(f), after = (f) => hooks.a.push(f), afterEach = (f) => hooks.e.push(f);
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCloud } from '../cloud.mjs';
import { createS3 } from '../s3.mjs';
import { createApp } from '../server.mjs';
import { createCloudSync } from '../account.js';
import { fakeGoogle, fakeS3, fakeSaveBytes } from './fakes.mjs';
import { memFS } from './memfs.mjs';

let tmp, google;
const realFetch = globalThis.fetch, realTimeout = globalThis.setTimeout, open = [];
// The pauses before a request is tried again (3 and 10 s) take no time here.
globalThis.setTimeout = (f, ms, ...rest) => realTimeout(f, ms === 3000 || ms === 10000 ? 0 : ms, ...rest);
before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-full-test-'));
  mkdirSync(join(tmp, 'game'));
  writeFileSync(join(tmp, 'manifest.tsv'), '');
  google = await fakeGoogle();
});
afterEach(() => { globalThis.fetch = realFetch; for (const c of open.splice(0)) c.close(); });
after(() => { globalThis.setTimeout = realTimeout; google.close(); rmSync(tmp, { recursive: true, force: true }); });

const T = 1765000000000, OTHER = 'Career (other device).sav';
const v1 = fakeSaveBytes(1, 9000), phones = fakeSaveBytes(2, 9000), laptops = fakeSaveBytes(3, 9000), small = fakeSaveBytes(4, 100);

// A cloud that keeps max saves, with a career played on on a phone and, a little earlier, on a laptop that also has a new
// small save. filled: other saves in the cloud beside the career.
// changed: false: the laptop's career is as it was, and only the phone played on.
async function conflict(max, filled, { changed = true } = {}) {
  const s3fake = await fakeS3(), s3 = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 'x'.repeat(40), cloudUsers: ['player@example.com'],
    google: google.google, log: () => {}, maxSaves: max });
  const server = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'), cloud });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  open.push(server, s3fake);
  const base = `http://127.0.0.1:${server.address().port}`;
  await cloud.directReady;
  const crumbs = (r) => r.headers.getSetCookie().map((c) => c.split('; ')[0]).filter((c) => !c.endsWith('=')).join('; ');
  const start = await realFetch(`${base}/auth/google/start?mode=page`, { redirect: 'manual' });
  const back = await realFetch(start.headers.get('location'), { redirect: 'manual' });
  const cookie = crumbs(await realFetch(back.headers.get('location'), { redirect: 'manual', headers: { cookie: crumbs(start) } }));
  globalThis.fetch = (url, opts = {}) => (String(url).startsWith('http') ? realFetch(url, opts)
    : realFetch(`${base}${url}`, { ...opts, headers: { ...Object.fromEntries(new Headers(opts.headers ?? {})), cookie } }));

  const toasts = [], lines = [], device = (FS, id) => createCloudSync({ FS, sync: () => {}, log: (l) => { lines.push(l); if (process.env.NOTE_LOG) console.log(l); }, toast: (text) => toasts.push(text), account: 'player@example.com', device: { id, name: id } });
  const save = (FS, name, bytes, at) => { FS.writeFile(`/user/${name}`, bytes); FS.utime(`/user/${name}`, at, at); };
  const phoneFS = memFS(), laptopFS = memFS();
  save(laptopFS, 'Career.sav', v1, T);
  for (let i = 0; i < filled; i++) save(laptopFS, `Filler ${i}.sav`, fakeSaveBytes(10 + i), T);
  await device(laptopFS, 'laptop').run({ replace: true });
  await device(phoneFS, 'phone').run({ replace: true });
  save(phoneFS, 'Career.sav', phones, T + 90000);
  await device(phoneFS, 'phone').run({ replace: false });
  if (changed) save(laptopFS, 'Career.sav', laptops, T + 60000);
  save(laptopFS, 'Small.sav', small, T + 60000);
  const objects = () => [...s3fake.objects].filter(([k]) => /^(saves|backup)\//.test(k));
  const inCloud = (bytes) => objects().filter(([, o]) => { try { return gunzipSync(o.body ?? o.bytes ?? o.data).equals(Buffer.from(bytes)); } catch { return false; } }).map(([k]) => k.split('/').at(-1) && (k.startsWith('backup/') ? 'kept: ' : '') + Buffer.from(k.split('/').at(-1).split('.')[0], 'base64url').toString());
  return { s3fake, toasts, lines, inCloud, laptopFS, laptop: () => device(laptopFS, 'laptop'), device, phoneFS, save, copies: () => [...laptopFS.files.keys()].filter((p) => /other device/.test(p)).map((p) => p.slice(6)) };
}


for (const f of hooks.b) await f();
{ const c = await conflict(2, 1); let at = T + 90000; const lap = c.laptop(), ph = c.device(c.phoneFS, 'phone');
  for (let i = 1; i <= 5; i++) { await lap.run({ replace: false }); at += 60000; c.save(c.phoneFS, 'Career.sav', Buffer.concat([Buffer.from(phones), Buffer.from('p' + i)]), at); await ph.run({ replace: false }); }
  await lap.run({ replace: false });
  console.log('phone plays on 5 times, the laptop stays open: copies on the laptop', JSON.stringify(c.copies()), 'on the phone', [...c.phoneFS.files.keys()].filter((p) => /other/.test(p)).length);
  console.log('told on both:', JSON.stringify(Object.entries(c.toasts.reduce((o, x) => { o[x] = (o[x] ?? 0) + 1; return o; }, {})))); }
{ const c = await conflict(2, 1); await c.laptop().run({ replace: false }); const before = c.inCloud(phones);
  c.laptopFS.unlink(`/user/${OTHER}`);           // its record cannot be read any more: not in the list of saves, but known as unreadable
  const s = createCloudSync({ FS: c.laptopFS, sync: () => {}, log: () => {}, toast: () => {}, account: 'player@example.com', device: { id: 'laptop', name: 'laptop' }, unreadable: () => new Map([[OTHER, { size: phones.length, mtime: T + 90000 }]]) });
  await s.run({ replace: true }); console.log('copy unreadable at the next start: the phone\'s career in the cloud before', before, 'after', c.inCloud(phones)); }
for (const f of hooks.e) await f(); for (const f of hooks.a) await f(); process.exit(0);
