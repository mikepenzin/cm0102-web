// The flush of the statistics object (stats.mjs flush) writes with If-Match on the version it read: a write of another
// writer between its read and its write (another machine, or the one-off scrub of the reports, scrub-reports.mjs) is
// merged in, not written over. Run: cd web && npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createS3 } from '../s3.mjs';
import { createStats, statsStore } from '../stats.mjs';
import { scrubReports } from '../scrub-reports.mjs';
import { fakeS3 } from './fakes.mjs';

const A = '11111111-2222-4333-8444-555555555555', B = '99999999-2222-4333-8444-555555555555';
const KEY = 'stats/stats.json';
let fake, s3;
before(async () => {
  fake = await fakeS3();
  s3 = createS3({ endpoint: fake.endpoint, bucket: fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
});
after(() => fake.close());
const read = async (key) => JSON.parse((await s3.getBuffer(key)).toString());

test('a flush in flight while the scrub writes keeps the scrubbed entries and its own new entry', async () => {
  fake.objects.clear();
  const t0 = Date.parse('2026-12-08T10:00:00Z');
  const s = createStats({ store: statsStore(s3), now: () => t0, flushMs: 0, log: () => {} });
  await s.ready;
  await s.report({ anon: A, message: 'load failed: /user/Example Club 2002.sav', log: ['recomp: load /user/Example Club 2002.sav'] }, null);
  // Written before the server scrubbed names: put the names back in the stored report and the entry, as old ones have.
  const [old] = s.data.reports;
  old.message = 'load failed: /user/Example Club 2002.sav';
  await s.flush();
  const rep = await read(old.key);
  await s3.put(old.key, Buffer.from(JSON.stringify({ ...rep, message: old.message, log: ['recomp: load /user/Example Club 2002.sav'] }, null, 1)));
  assert.match((await read(KEY)).reports[0].message, /Example/);

  // A new report on this machine; its flush reads the object, then the scrub writes, then the flush writes.
  await s.report({ anon: B, message: 'a new one', log: [] }, null);
  const real = s3.put.bind(s3);
  let once = true;
  s3.put = async (key, body, opts) => {
    if (key === KEY && once) {
      once = false;
      s3.put = real;
      const r = await scrubReports(s3, { write: true, log: () => {} });
      assert.equal(r.ok, true);
    }
    return real(key, body, opts);
  };
  try { assert.equal(await s.flush(), true); } finally { s3.put = real; }
  const st = await read(KEY);
  assert.deepEqual(st.reports.map((e) => e.message).sort(), ['a new one', 'load failed: /user/[a save]']);
  assert.equal(st.days['2026-12-08'].reports, 2, 'the counts once, not twice');
  assert.deepEqual(s.data.reports.map((e) => e.message).sort(), ['a new one', 'load failed: /user/[a save]'], 'and in memory');
  assert.doesNotMatch(JSON.stringify(st), /Example/);
});

test('a flush that loses every try keeps its changes for the next one', async () => {
  fake.objects.clear();
  const t0 = Date.parse('2026-12-08T10:00:00Z');
  const s = createStats({ store: statsStore(s3), now: () => t0, flushMs: 0, log: () => {} });
  await s.ready;
  await s.report({ anon: A, message: 'first', log: [] }, null);
  await s.flush();
  await s.report({ anon: B, message: 'second', log: [] }, null);
  const real = s3.put.bind(s3);
  let n = 0;
  s3.put = async (key, body, opts) => {                                    // another writer before each try
    if (key === KEY) { n++; const o = await read(KEY); await real(KEY, Buffer.from(JSON.stringify({ ...o, other: n }))); }
    return real(key, body, opts);
  };
  try { assert.equal(await s.flush(), false); } finally { s3.put = real; }
  assert.ok(n >= 2 && n <= 5, `a few tries, not endless (${n})`);
  assert.equal(await s.flush(), true, 'the next flush writes them');
  const st = await read(KEY);
  assert.deepEqual(st.reports.map((e) => e.message).sort(), ['first', 'second']);
  assert.equal(st.days['2026-12-08'].reports, 2);
  assert.equal(st.other, n, 'the other writer\'s last change kept');
});

test('the first flush to a store with no object does not write over one made meanwhile', async () => {
  fake.objects.clear();
  const s = createStats({ store: statsStore(s3), flushMs: 0, log: () => {} });
  await s.ready;
  await s.report({ anon: A, message: 'mine', log: [] }, null);
  const real = s3.put.bind(s3);
  let once = true;
  s3.put = async (key, body, opts) => {
    if (key === KEY && once) {
      once = false;
      await real(KEY, Buffer.from(JSON.stringify({ version: 1, people: {}, days: {}, today: { day: '2026-12-08', ids: [] },
        reports: [{ at: '2026-12-08T09:00:00.000Z', id: `a:${B}`, message: 'theirs', key: 'reports/2026-12-08/1-zzzzzz.json' }] })));
    }
    return real(key, body, opts);
  };
  try { assert.equal(await s.flush(), true); } finally { s3.put = real; }
  assert.deepEqual((await read(KEY)).reports.map((e) => e.message).sort(), ['mine', 'theirs']);
});
