// Two devices of one account save the same game at the same moment (docs/investigations/cloud-save-race.md). The page's
// own sync (account.js) on both, the real server (cloud.mjs) and the stand-in store. Device B's sync is started right
// after the nth request that the server makes to the store for device A's upload, for every n; then A saves again. B's
// version is the newer one, so it must stay: under the name, or as "… (other device)".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { gunzipSync, gzipSync } from 'node:zlib';
import { writeZip } from '../zip.js';
import { fakeDataSet, fakeSaveBytes } from './fakes.mjs';
import { NAME, USER, device, realFetch, site } from './twodevices.mjs';

// Lets p run until it ends or stands still (behind the other's request).
const soon = (p) => Promise.race([p, new Promise((r) => setTimeout(r, 60))]);

async function round(t, way, n, rename) {
  const log = [], { watch, versions, store } = await site(t, way);
  store.faults.rename = rename;
  const a = device('A', log), b = device('B', log);
  const time = Date.now() - 3600e3;
  a.save(fakeSaveBytes(1), time);
  await a.run();
  b.save(fakeSaveBytes(1), time);
  await b.run();                                                   // the same version on both devices
  const theirs = fakeSaveBytes(3);
  a.save(fakeSaveBytes(2), time + 1000);
  b.save(theirs, time + 60000);
  // blind: A's server wrote over B's version without having looked at it: its last look at the save saw another one.
  const place = [...store.objects.keys()].find((k) => k.startsWith(`saves/${USER}/`)), put = store.objects.set.bind(store.objects);
  let i = 0, at = '', other = null, looked = null, blind = false;
  const look = (op, key, answer, server) => { if (op === 'head' && key === place && server === 0) looked = answer?.etag ?? null; };
  const isTheirs = (o) => Boolean(o) && gunzipSync(o.body).equals(theirs);
  store.objects.set = (key, o) => {
    const old = key === place ? store.objects.get(key) : null;
    if (isTheirs(old) && !isTheirs(o) && !String(old.etag).includes(String(looked).replaceAll('"', ''))) blind = true;
    return put(key, o);
  };
  watch.seen = async (op, key, to, answer, server) => {
    look(op, key, answer, server);
    if (other || ++i !== n) return;
    at = `${op} ${key.replace(USER, 'u').slice(0, 24)}`;
    other = b.run();
    await soon(other);
  };
  await a.run();
  const reached = Boolean(other);
  await other;
  watch.seen = async (op, key, to, answer, server) => look(op, key, answer, server);
  a.save(fakeSaveBytes(4), time + 2000);                           // A plays on, its clock still behind B's save
  await a.run();
  await b.run();
  await a.run();
  const kept = versions().some(([, v]) => v.equals(theirs));
  store.close();
  return { reached, at, kept, blind, log };
}
for (const [way, rename] of [['direct', 'yes'], ['server', 'yes'], ['machines', 'yes'], ['servers', 'yes'], ['servers', 'no'], ['machines', 'no'], ['machines', 'blind']])
  test(`another device's save is never lost, wherever its sync falls in this one's upload (${way}, rename: ${rename})`, async (t) => {
    // Two servers share no turn (the live site has two machines): between them the store's own condition on the write holds
    // (the version that was looked at, or none). Only a direct upload on a store that does not move a file on a condition is
    // copied without one: there a version written between the one's look and its write is still lost, and nothing else. By
    // what was written over, not by where B's sync began: on a busy machine B goes on while A does (soon).
    const mayBeBlind = way === 'machines' && rename !== 'yes';
    const lost = [];
    let n = 1;
    for (; n < 60; n++) {
      const r = await round(t, way, n, rename);
      if (!r.kept && !(r.blind && mayBeBlind)) lost.push(`${n} after ${r.at}${r.blind ? ', written over unseen' : ''}`);
      if (!r.reached) break;
    }
    assert.ok(n > 5 && n < 60, `the upload was met at each request (${n})`);
    assert.deepEqual(lost, []);
  });

// A phone that lost its connection: the head of the request and a part of its body came, and no more. The same file sent
// again must not wait behind it (review C419).
for (const [what, way, method, path, type] of [
  ['a data set through the server', 'server', 'PUT', '/api/datasets/Mine', 'application/zip'],
  ['the last step of a data set', 'direct', 'POST', '/api/datasets/Mine?direct=done', 'application/json'],
  ['a save through the server', 'server', 'PUT', `/api/saves/${NAME}`, 'application/gzip'],
  ['the last step of a save', 'direct', 'POST', `/api/saves/${NAME}?direct=done`, 'application/json'],
])
  test(`an upload that stands still does not hold the next one of the same file: ${what}`, async (t) => {
    const { base, cookie } = await site(t, way);
    const body = way === 'direct' ? Buffer.from('{"key":"none"}')
      : path.includes('/datasets/') ? Buffer.from(await writeZip(Object.entries(fakeDataSet()).map(([name, data]) => ({ name: 'Test/' + name, data }))))
        : gzipSync(fakeSaveBytes(1));
    const headers = { cookie, 'x-cm': '1', 'content-type': type };
    const stuck = http.request(base + path, { method, headers: { ...headers, 'content-length': body.length } });
    stuck.on('error', () => {});
    t.after(() => stuck.destroy());
    stuck.write(body.subarray(0, 8));
    await new Promise((r) => setTimeout(r, 200));
    const r = await realFetch(base + path, { method, headers, body, signal: AbortSignal.timeout(4000) }).then((x) => x.status, (e) => e.name);
    assert.equal(r, way === 'direct' ? 400 : 200);                 // the last step names no upload: refused, but answered
  });
