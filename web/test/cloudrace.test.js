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
  let i = 0, at = '', other = null;
  // The one case that stays open: a direct upload, a store that does not move on a condition, two servers, and a version written between the
  // one's look at the save and its copy over it. Told by what happened, not by the request at which B was started: how far A
  // goes meanwhile depends on how busy the computer is.
  const looked = {}, unseen = [];
  const note = (op, key, arg, { server, r }) => {
    if (op === 'copy' && arg.startsWith('saves/')) {
      const c = store.copies.findLast((x) => x.key === arg);
      if (c.body && looked[server] !== undefined && c.over !== looked[server]) unseen.push(gunzipSync(c.body));
    }
    // The look counts only while it is the last thing this server asked for before the copy (a list may come between).
    if (op === 'head' && key.startsWith('saves/')) looked[server] = r?.etag ?? null; else if (op !== 'list') looked[server] = undefined;
  };
  watch.seen = async (op, key, arg, more) => {
    note(op, key, arg, more);
    if (other || ++i !== n) return;
    at = `${op} ${key.replace(USER, 'u').slice(0, 24)}`;
    other = b.run();
    await soon(other);
  };
  await a.run();
  const reached = Boolean(other);
  await other;
  watch.seen = async (...x) => note(...x);
  a.save(fakeSaveBytes(4), time + 2000);                           // A plays on, its clock still behind B's save
  await a.run();
  await b.run();
  await a.run();
  const kept = versions().some(([, v]) => v.equals(theirs));
  store.close();
  return { reached, at, kept, log, open: way === 'machines' && rename !== 'yes' && unseen.some((v) => v.equals(theirs)) };
}
for (const [way, rename] of [['direct', 'yes'], ['server', 'yes'], ['machines', 'yes'], ['servers', 'yes'], ['servers', 'no'], ['machines', 'no'], ['machines', 'blind']])
  test(`another device's save is never lost, wherever its sync falls in this one's upload (${way}, rename: ${rename})`, async (t) => {
    const lost = [];
    let n = 1;
    for (; n < 60; n++) {
      const r = await round(t, way, n, rename);
      if (!r.kept && !r.open) lost.push(`${n} after ${r.at}`);
      if (!r.reached) break;
    }
    assert.ok(n > 5 && n < 60, `the upload was met at each request (${n})`);
    // Two machines share no turn, and the live site has two: the store's own condition on the write (the version that was
    // looked at, or none) holds between them. On a store that has no rename on a condition, a version written between the
    // one's check and its copy is still lost (open, above); nothing else is, and what the page is told is its own version.
    assert.deepEqual(lost, []);
  });

// Data sets and tactics on two machines: while one has looked at the cloud's version and not yet written, another device's
// upload goes in on the other machine. The first is refused (409: its page keeps both, or merges), and the store still has
// the other's. Before, both had only a machine's own turn, or none.
const setZip = (history) => writeZip(Object.entries(fakeDataSet({ history })).map(([name, data]) => ({ name: `Test/${name}`, data }))).then((b) => Buffer.from(b));
const J = { 'content-type': 'application/json', 'x-cm': '1' };
const putSet = async (id, base, body, saved) => fetch('/api/datasets/Mine', { method: 'PUT', body, headers: { 'x-cm-game': id, 'x-cm': '1', 'content-type': 'application/zip', 'x-base-etag': base, 'x-save-time': String(saved) } });
const directSet = async (id, base, body, saved) => {
  const post = (how, b) => fetch(`/api/datasets/Mine?direct=${how}`, { method: 'POST', body: JSON.stringify(b), headers: { ...J, 'x-cm-game': id } });
  const link = await (await post('put', { size: body.length, saved, base })).json();
  assert.equal((await fetch(link.url, { method: 'PUT', headers: link.headers, body })).status, 200);
  return post('done', { key: link.key, base });
};
const putTactics = async (id, base, data, mtime) => fetch('/api/tactics', { method: 'PUT', headers: { ...J, 'x-cm-game': id, 'x-base-etag': base },
  body: JSON.stringify({ tactics: [{ name: `${id}.tct`, data: data.toString('base64'), mtime }], removed: {} }) });
for (const [what, prefix, send, make] of [['a data set through the server', 'sets/', putSet, setZip], ['a data set straight to the store', 'sets/', directSet, setZip],
  ['the tactics', 'tactics/', putTactics, async (n) => Buffer.alloc(20, n)]])
  for (const first of [true, false])
    test(`two machines: ${what}, ${first ? 'where there was none' : 'over a version'}: the later look wins nothing, and none is lost`, async (t) => {
      const { watch, store } = await site(t, 'machines');
      const now = Date.now(), base = first ? 'none' : (await (await send('A', 'none', await make(100), now)).json()).etag;
      const mine = await make(110), theirs = await make(120);
      const stored = () => [...store.objects].find(([k]) => k.startsWith(prefix))?.[1];
      let other = null, before = null;
      watch.before = async (op, key, arg, server) => {           // A's write: the first that goes to the file itself
        if (server !== 'A' || other || !['put', 'copy'].includes(op) || !(op === 'copy' ? arg : key).startsWith(prefix)) return;
        other = await send('B', base, theirs, now + 2);
        before = stored().etag;
      };
      const r = await send('A', base, mine, now + 1);
      assert.equal(other?.status, 200, 'the other device\'s went in');
      assert.equal(stored().etag, before, 'and is still there');
      assert.equal(r.status, 409);
    });

// Two different sets of one size, their files of one time: the version that went in first was taken for the one refused, and
// its page told "in the cloud". The zip's own SHA-256 tells them apart. A set that is there without one is another version.
for (const [what, way, send] of [['through the server', 'servers', putSet], ['straight to the store', 'machines', directSet]])
  for (const from of ['nothing', 'a version', 'a version from before the fingerprints'])
    test(`two machines: two sets of one size and time, over ${from}, ${what}: the one that is not in is refused`, async (t) => {
      const { watch, store } = await site(t, way), now = Date.now();
      const stored = () => [...store.objects].find(([k]) => k.startsWith('sets/'))?.[1];
      const base = from === 'nothing' ? 'none' : (await (await send('A', 'none', await setZip(100), now)).json()).etag;
      if (from.endsWith('fingerprints')) delete stored().meta['x-amz-meta-sha256'];
      const files = fakeDataSet({ history: 110 }), zipOf = async (n) => Buffer.from(await writeZip(Object.entries(files).map(([name, data]) => {
        const d = Uint8Array.from(data);
        if (name === 'second_names.dat') d[0] = 64 + n;
        return { name: `Test/${name}`, data: d };
      })));
      const mine = await zipOf(1), theirs = await zipOf(2);
      assert.equal(mine.length, theirs.length);
      assert.ok(!mine.equals(theirs));
      let other = null;
      watch.before = async (op, key, arg, server) => {
        if (server !== 'A' || other || op !== 'put' || !key.startsWith('sets/')) return;
        other = await send('B', base, theirs, now + 1);
      };
      const r = await send('A', base, mine, now + 1);
      assert.equal(other?.status, 200);
      assert.deepEqual([r.status, stored().body.equals(theirs)], [409, true]);
      // The very same set again, whose answer was lost, is still told as in.
      other = null;
      const same = await zipOf(3), etag = stored().etag;
      watch.before = async (op, key, arg, server) => {
        if (server !== 'A' || other || op !== 'put' || !key.startsWith('sets/')) return;
        other = await send('B', etag, same, now + 2);
      };
      assert.equal((await send('A', etag, same, now + 2)).status, 200);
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
