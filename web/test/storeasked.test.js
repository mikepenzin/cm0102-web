// The requests the server makes of its store a day, by the part that asks and by class (storeasked.mjs, s3.mjs, stats.mjs). Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createS3 } from '../s3.mjs';
import { createStats, mergeStats, statsStore } from '../stats.mjs';
import { asking, askedAs, countAsked, takeAsked } from '../storeasked.mjs';
import { fakeS3 } from './fakes.mjs';

const KEY = 'stats/stats.json', today = () => new Date().toISOString().slice(0, 10);
const counts = () => Object.fromEntries(takeAsked().get(today()) ?? []);
async function store(t, options) {
  const fake = await fakeS3(options);
  t.after(() => fake.close());
  takeAsked();
  return { fake, client: (part) => createS3({ endpoint: fake.endpoint, bucket: fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true, part }) };
}

test('a write, a copy, a move and each page of a list are writes; a read and a look are reads; a deletion is neither; a try again counts', async (t) => {
  const { fake, client } = await store(t, { pageSize: 2 }), s3 = client('cloud');
  for (const k of ['a', 'b', 'c']) await s3.put(`saves/1/${k}`, Buffer.from(k));
  assert.deepEqual(counts(), { 'cloud writes': 3 });
  await s3.copy('saves/1/a', 'saves/1/d'); await s3.rename('saves/1/d', 'saves/1/e');
  assert.deepEqual(counts(), { 'cloud writes': 2 });
  assert.equal((await s3.list('saves/1/')).length, 4);
  assert.deepEqual(counts(), { 'cloud writes': 2 }, 'two pages of two');
  await s3.getBuffer('saves/1/a'); await s3.head('saves/1/a'); await s3.getWithEtag('none'); await s3.getStart('saves/1/a', 1); (await s3.get('saves/1/a')).resume();
  assert.deepEqual(counts(), { 'cloud reads': 5 });
  await s3.delete('saves/1/a');
  assert.deepEqual(counts(), {});
  fake.faults.failGets = 1;
  await s3.getBuffer('saves/1/b');
  assert.deepEqual(counts(), { 'cloud reads': 2 });
  s3.presign('GET', 'saves/1/b');
  await client().head('saves/1/b');
  assert.deepEqual(counts(), { 'other reads': 1 }, 'a client of no part');
});

test('a job\'s requests are its own, also those of its timers and through another part; the outermost part counts', async (t) => {
  const { client } = await store(t), cloud = client('cloud'), shared = client(), draw = askedAs(shared, 'draw');
  await draw.head('x'); await shared.head('x');
  assert.deepEqual(counts(), { 'draw reads': 1, 'other reads': 1 });
  await asking('cloudend', () => new Promise((done, fail) => { setTimeout(() => { Promise.all([cloud.head('x'), draw.list('draws/'), shared.head('x')]).then(done, fail); }, 5); }));
  assert.deepEqual(counts(), { 'cloudend reads': 2, 'cloudend writes': 1 });
  await cloud.head('x');
  assert.deepEqual(counts(), { 'cloud reads': 1 }, 'after it, the client\'s own again');
  assert.equal(draw.host, shared.host);
  assert.equal(askedAs(null, 'draw'), null, 'a server without a store');
});

test('the counts go with a write of the statistics and make none of their own, but when the server stops', async (t) => {
  const { fake, client } = await store(t), own = client('stats'), s = createStats({ store: statsStore(own), takeAsked, log: () => {} });
  await s.ready;
  const puts = () => fake.requests.filter((r) => r.startsWith('PUT') && r.includes(KEY)).length, stored = () => JSON.parse(fake.objects.get(KEY).body.toString());
  await client('cloud').head('saves/1/private-name.gz');
  assert.equal(await s.flush(), false);
  assert.equal(puts(), 0, 'an idle server writes nothing');
  assert.equal((await s.summary()).days.at(-1).asked, undefined, 'the admin page shows what is written');
  await s.choice(true);
  assert.equal(await s.flush(), true);
  assert.equal(stored().days[today()].asked['cloud reads'], 1);
  assert.ok(stored().days[today()].asked['stats reads'] >= 1, 'its own too');
  assert.doesNotMatch(JSON.stringify(stored()), /private-name/);
  await client('cloud').put('a', Buffer.from('a'));
  await s.stop();
  assert.equal(stored().days[today()].asked['cloud writes'], 1);
  assert.equal(puts(), 2);
});

test('two machines add up, each request once, also after a write that failed', async () => {
  const objects = new Map(), memory = { get: async (k) => objects.get(k) ?? null, put: async (k, b) => { objects.set(k, b); } }, D = today();
  const of = (n) => () => { const m = new Map([[D, new Map([['draw reads', n]])]]); n = 0; return m; };
  const a = createStats({ store: memory, takeAsked: of(5), log: () => {} }), b = createStats({ store: memory, takeAsked: of(7), log: () => {} });
  await Promise.all([a.ready, b.ready]);
  const put = memory.put;
  memory.put = async () => { throw new Error('the store is away'); };
  await a.stop();
  memory.put = put;
  await a.stop(); await b.stop();
  assert.equal(JSON.parse(objects.get(KEY).toString()).days[D].asked['draw reads'], 12);
  assert.deepEqual(mergeStats({ people: {}, days: {} }, { people: {}, days: { [D]: { seconds: 1 } } }, JSON.parse(objects.get(KEY).toString())).days[D].asked, { 'draw reads': 12 });
});

test('the counts go after 90 days', async () => {
  const objects = new Map(), T0 = Date.parse('2027-01-02T10:00:00Z');
  let now = T0;
  const s = createStats({ store: { get: async (k) => objects.get(k) ?? null, put: async (k, b) => { objects.set(k, b); } }, now: () => now, log: () => {},
    takeAsked: () => new Map(now === T0 ? [['2027-01-02', new Map([['draw reads', 1]])]] : []) });
  await s.ready;
  await s.stop();
  assert.equal(JSON.parse(objects.get(KEY).toString()).days['2027-01-02'].asked['draw reads'], 1);
  now += 92 * 86400e3;
  await s.choice(true);
  await s.stop();
  assert.deepEqual(JSON.parse(objects.get(KEY).toString()).days['2027-01-02'].asked ?? {}, {});
});
