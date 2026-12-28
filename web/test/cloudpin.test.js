// The store names a version (HEAD, the list) and refuses that very version in a condition (If-Match), for good. A player's phone, 27 December
// 2026: at each sync the cloud's save was asked for nine times, was refused nine times, and nothing went on. Why the store did so is not
// known. The page's own sync on two devices, the real server, the stand-in store.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { fakeSaveBytes } from './fakes.mjs';
import { NAME, USER, device, site } from './twodevices.mjs';

// The page's fingerprints come from a worker (sha256.js), which Node has not.
globalThis.Worker = class { async postMessage({ id, blob }) { const sha = createHash('sha256').update(Buffer.from(await blob.arrayBuffer())).digest('hex'); this.onmessage({ data: { id, sha } }); } };
const T = Date.now() - 3600e3, ODD = '"0123456789abcdef0123456789abcdef"', OTHER = 'Career (other device).sav';
const inCloud = (store) => [...store.objects].find(([k]) => k === `saves/${USER}/${Buffer.from(NAME).toString('base64url')}.gz`);
const post = (how, body) => fetch(`/api/saves/${encodeURIComponent(NAME)}?direct=${how}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-cm': '1', 'x-cm-game': 'A' }, body: JSON.stringify(body) });
// Both devices have version 1; B's version 2 is in the cloud, A has 3. later: whose clock is ahead.
async function bothChanged(t, way, later, more) {
  const log = [], s = await site(t, way, more), a = device('A', log), b = device('B', []);
  a.save(fakeSaveBytes(1), T);
  await a.run();
  await b.run({ replace: true });
  b.save(fakeSaveBytes(2), T + (later === 'B' ? 60000 : 1000));
  await b.run();
  a.save(fakeSaveBytes(3), T + (later === 'B' ? 1000 : 60000));
  return { ...s, a, b, log };
}

test('a version whose pin the store refuses for good comes through the server, and the log says what was refused', async (t) => {
  const log = [], { store } = await site(t, 'direct'), a = device('A', log), b = device('B', log);
  a.save(fakeSaveBytes(1), T);
  await a.run();
  inCloud(store)[1].pin = ODD;
  await b.run({ replace: true });
  assert.ok(b.read().equals(fakeSaveBytes(1)), log.join('\n'));
  const lines = log.filter((l) => /changed in the cloud while it was fetched/.test(l)), { etag } = inCloud(store)[1];
  assert.equal(lines.length, 3, 'three links, as before');
  assert.match(lines[0], /HTTP 412/);
  assert.ok(lines[0].includes(etag.slice(0, 6)) && !lines[0].includes(etag.slice(0, 9)), 'the start of the ETag, not all of it');
  assert.ok(log.some((l) => /came from the cloud .*through the server/.test(l)));
});

test('both changed, and only the pin of a download is refused: one sync keeps the other version and sends the save here', async (t) => {
  const { store, versions, a, log } = await bothChanged(t, 'direct', 'B');
  inCloud(store)[1].pin = ODD;
  await a.run({ replace: true });
  const now = new Map(versions());
  assert.ok(now.get(NAME)?.equals(fakeSaveBytes(3)), log.join('\n'));
  assert.ok(now.get(OTHER)?.equals(fakeSaveBytes(2)));
  assert.deepEqual(a.names(), [OTHER, NAME]);
});

for (const way of ['direct', 'server']) for (const later of ['A', 'B'])
  test(`the store refuses the upload too, for good: nothing is lost, and no sync makes one more copy (${way}, ${later}'s is the later)`, async (t) => {
    const logs = [], { store, versions, a, log } = await bothChanged(t, way, later, { logs });
    inCloud(store)[1].real = ODD;
    for (let i = 0; i < 4; i++) await a.run({ replace: i < 2, force: true });
    assert.ok(a.read().equals(fakeSaveBytes(3)), 'the save here');
    assert.ok(versions().some(([n, v]) => n === NAME && v.equals(fakeSaveBytes(2))), 'the cloud\'s, where it was');
    assert.ok(a.names().length <= 2, `one copy at the most: ${a.names()}\n${log.join('\n')}`);
    assert.ok(versions().length <= 2, `${versions().map(([n]) => n)}`);
    assert.deepEqual([...store.objects.keys()].filter((k) => k.startsWith('incoming/')), []);
    assert.ok(logs.some((l) => /refuses the version it names/.test(l)), logs.join('\n'));
    assert.ok(log.some((l) => /the cloud refused .* over the very version it has/.test(l)), log.join('\n'));
    inCloud(store)[1].real = undefined;                             // the store agrees with itself again: it goes
    await a.run({ force: true });
    assert.ok(new Map(versions()).get(NAME).equals(fakeSaveBytes(3)), log.join('\n'));
  });

for (const way of ['direct', 'server'])
  test(`refused once, and the version it names is the one that was looked at: asked again, and it goes in (${way})`, async (t) => {
    const { store, versions, a, watch, log } = await bothChanged(t, way, 'A');
    const o = inCloud(store)[1];
    o.real = ODD;
    let refused = 0;
    watch.seen = async (op, key, to, { r }) => { if ((op === 'rename' ? to : key).startsWith('saves/') && (r === 'taken' || r === null)) { refused++; o.real = undefined; } };
    await a.run();
    assert.equal(refused, 1);
    assert.ok(new Map(versions()).get(NAME).equals(fakeSaveBytes(3)), log.join('\n'));
    assert.deepEqual(a.names(), [NAME]);
  });

// The tester's own case, if the store refuses their uploads as well: 90 MB each minute (review C623). A sync a minute, as loader.js does it.
for (const later of ['A', 'B', 'own']) for (const holdBig of [true, false])
  test(`refused for good: it is sent once more after 10 minutes, not at each sync (${later === 'own' ? 'this device\'s own version in the cloud' : `${later}'s is the later`}, ${holdBig ? 'a computer' : 'a phone'}, review C623)`, async (t) => {
    const { store, versions, a: first, watch, log } = await bothChanged(t, 'direct', later === 'B' ? 'B' : 'A'), a = later === 'own' ? device('A', log, [], { holdBig }) : device('A', log, [], { holdBig, from: first });
    if (later === 'own') { await a.run({ replace: true }); a.save(fakeSaveBytes(3), T + 90000); }
    inCloud(store)[1].real = ODD;
    t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
    const later10 = () => t.mock.timers.setTime(Date.now() + 11 * 60000);
    let sent = 0;
    watch.seen = async (op, key, to) => { if (op === 'rename' && to === inCloud(store)[0]) sent++; };
    const syncs = async (n, opts) => { const was = sent; let jobs; for (let i = 0; i < n; i++) { jobs = await a.run(opts); t.mock.timers.setTime(Date.now() + 60000); } return [(sent - was) / 2, jobs]; };   // each upload is asked for twice (writeSave)
    const [once, jobs] = await syncs(9);
    assert.equal(once, 1, log.join('\n'));
    assert.deepEqual([jobs.failed, jobs.refused], [[NAME], [NAME]], 'the page knows that it waits');
    assert.equal((await syncs(3))[0], 1, 'after 10 minutes once more');
    assert.equal((await syncs(1, { force: true }))[0], holdBig ? 1 : 0, 'the tab is left: a computer tries at once, a phone (each look at another app) does not');
    later10();
    inCloud(store)[1].real = undefined;
    await syncs(1);
    assert.ok(new Map(versions()).get(NAME).equals(fakeSaveBytes(3)), 'the store agrees again: it is in');
    a.save(fakeSaveBytes(4), T + 120000);
    await syncs(1);
    assert.ok(new Map(versions()).get(NAME).equals(fakeSaveBytes(4)), 'and the next one goes at once');
  });

test('a refused upload leaves the reason in the server\'s log: before it was sent, or at its end; no name of a save', async (t) => {
  const logs = [], { store } = await site(t, 'direct', { logs }), a = device('A', []);
  a.save(fakeSaveBytes(1), T);
  await a.run();
  const { etag } = inCloud(store)[1];
  assert.equal((await post('put', { size: 10, rawSize: 10, saved: T, base: '"other"' })).status, 409);
  const line = logs.find((l) => /refused before it was sent/.test(l));
  assert.ok(line?.includes(etag.slice(0, 6)) && !line.includes(etag.slice(0, 9)), logs.join('\n'));
  inCloud(store)[1].real = ODD;
  a.save(fakeSaveBytes(2), T + 1000);
  await a.run();
  assert.ok(logs.some((l) => /refused at its end/.test(l)), logs.join('\n'));
  assert.ok(!logs.some((l) => l.includes('Career')));
});
