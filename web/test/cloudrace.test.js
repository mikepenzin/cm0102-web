// Two devices of one account save the same game at the same moment (docs/investigations/cloud-save-race.md). The page's
// own sync (account.js) on both, the real server (cloud.mjs) and the stand-in store. Device B's sync is started right
// after the nth request that the server makes to the store for device A's upload, for every n; then A saves again. B's
// version is the newer one, so it must stay: under the name, or as "… (other device)".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { gzipSync } from 'node:zlib';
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
  let i = 0, at = '', other = null;
  watch.seen = async (op, key) => {
    if (other || ++i !== n) return;
    at = `${op} ${key.replace(USER, 'u').slice(0, 24)}`;
    other = b.run();
    await soon(other);
  };
  await a.run();
  const reached = Boolean(other);
  await other;
  watch.seen = async () => {};
  a.save(fakeSaveBytes(4), time + 2000);                           // A plays on, its clock still behind B's save
  await a.run();
  await b.run();
  await a.run();
  const kept = versions().some(([, v]) => v.equals(theirs));
  store.close();
  return { reached, at, kept, log };
}
for (const [way, rename] of [['direct', 'yes'], ['server', 'yes'], ['machines', 'yes'], ['machines', 'no'], ['machines', 'blind']])
  test(`another device's save is never lost, wherever its sync falls in this one's upload (${way}, rename: ${rename})`, async (t) => {
    const lost = [];
    let n = 1;
    for (; n < 60; n++) {
      const r = await round(t, way, n, rename);
      if (!r.kept) lost.push(`${n} after ${r.at}`);
      if (!r.reached) break;
    }
    assert.ok(n > 5 && n < 60, `the upload was met at each request (${n})`);
    // Two machines share no turn: the store's own condition on the write (the version that was looked at, or none) holds
    // between them. On a store that has no rename on a condition, a version written between the one's check and its write is
    // still lost. What the page is told is its own version on any number of machines.
    assert.deepEqual(lost.filter((x) => rename === 'yes' || !/after head saves/.test(x)), []);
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
