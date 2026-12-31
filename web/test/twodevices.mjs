// Two devices of one account against the real server and the stand-in store: the page's own sync (account.js) on both
// (cloudrace.test.js, replaced.test.js).
import { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCloud } from '../cloud.mjs';
import { createS3 } from '../s3.mjs';
import { createApp } from '../server.mjs';
import { createCloudSync } from '../account.js';
import { fakeGoogle, fakeS3 } from './fakes.mjs';
import { memFS } from './memfs.mjs';

export const NAME = 'Career.sav', USER = '7000001';
export const realFetch = globalThis.fetch;
const tmp = mkdtempSync(join(tmpdir(), 'cm0102-race-'));
mkdirSync(join(tmp, 'game'));
writeFileSync(join(tmp, 'manifest.tsv'), '');
after(() => { globalThis.fetch = realFetch; rmSync(tmp, { recursive: true, force: true }); });

// way: 'direct' (straight to the store), 'server' (through it); 'machines' and 'servers': the same two, device B on a second
// server of the same store. seen(op, key, arg, { server, r }) is told of each request once the store has answered: which server made it ('A',
// 'B'), and the answer.
// logs: the servers' log lines go there.
export async function site(t, way, { logs = [], store: kind = {} } = {}) {
  const store = await fakeS3(kind), google = await fakeGoogle();
  const s3 = createS3({ endpoint: store.endpoint, bucket: store.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  const watch = { seen: async () => {}, before: async () => {} };
  // before(op, key, to, server, opts): each request before it goes; it may throw, as a store that fails.
  const watched = (server) => Object.fromEntries(Object.entries(s3).map(([op, f]) => [op, typeof f !== 'function' || op === 'presign' ? f : async (...args) => {
    await watch.before(op, String(args[0]), args[1], server, args[2]);
    const r = await f(...args);
    await watch.seen(op, String(args[0]), args[1], { server, r });
    return r;
  }]));
  let cloud;
  const clouds = [];
  const serve = async (server) => {
    cloud = createCloud({ s3: watched(server), clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 'x'.repeat(40),
      cloudFor: 'everyone', google: google.google, log: (l) => logs.push(l), settleMs: 20, direct: way.startsWith('server') ? false : 'given' });
    clouds.push(cloud);
    assert.equal(await cloud.directReady, !way.startsWith('server'));
    const app = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'), cloud });
    await new Promise((r) => app.listen(0, '127.0.0.1', r));
    t.after(() => app.close());
    return `http://127.0.0.1:${app.address().port}`;
  };
  t.after(() => { store.close(); google.close(); });
  const base = await serve('A'), at = { A: base, B: ['machines', 'servers'].includes(way) ? await serve('B') : base };
  google.user = { sub: USER, email: 'two@example.com', email_verified: true, name: 'Two' };
  let cookie = '';
  const step = (url) => realFetch(url, { redirect: 'manual', headers: { cookie } }).then((r) => {
    for (const c of r.headers.getSetCookie()) cookie = [cookie, c.split(';')[0]].filter(Boolean).join('; ');
    return r.headers.get('location');
  });
  const toGoogle = await step(`${base}/auth/google/start?mode=page`);
  await step((await realFetch(toGoogle, { redirect: 'manual' })).headers.get('location'));
  globalThis.fetch = (url, opts = {}) => (String(url).startsWith('/')
    ? realFetch(at[opts.headers?.['x-cm-game']] + url, { ...opts, headers: { ...opts.headers, cookie, 'x-cm-game': '' } }) : realFetch(url, opts));
  const versions = () => [...store.objects].filter(([k]) => k.startsWith(`saves/${USER}/`)).map(([k, o]) => [Buffer.from(k.split('/')[2].slice(0, -3), 'base64url').toString(), gunzipSync(o.body)]);
  return { store, watch, versions, base, cookie, s3, cloud, clouds };
}
// from: a device whose files this one goes on with (its page loaded again).
export function device(id, log, toasts = [], { from = null, holdBig = true, onTry = () => {} } = {}) {
  const FS = from?.FS ?? memFS();
  const sync = createCloudSync({ FS, sync: () => {}, log: (l) => log.push(`${id}: ${l}`), toast: (text) => toasts.push(`${id}: ${text}`), account: 'two@example.com', device: { id: `device-${id}-0001`, name: id },
    holdBig, onTry, game: id });                                                   // the tab's release: here it tells the two devices' calls apart
  return {
    sync, FS,
    save(bytes, time, name = NAME) { FS.writeFile(`/user/${name}`, bytes); FS.utime(`/user/${name}`, time, time); },
    run: (opts = {}) => sync.run({ replace: false, ...opts }),
    names: () => FS.readdir('/user').filter((n) => n.endsWith('.sav')).sort(),
    read: (name = NAME) => Buffer.from(FS.readFile(`/user/${name}`)),
  };
}
